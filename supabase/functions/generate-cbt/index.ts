// @ts-nocheck
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { text, title = 'Lecture Handout', count = 10 } = await req.json();
    if (!text || text.trim().length < 100) {
      return new Response(
        JSON.stringify({ error: 'PDF text is too short or unreadable (scanned image PDF).' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const apiKey = Deno.env.get('GEMINI_API_KEY');
    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: 'Server missing GEMINI_API_KEY secret.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const prompt = `You are a university Computer Science lecturer at Usmanu Danfodiyo University Sokoto (UDUS).
Generate exactly ${Math.min(20, Math.max(5, Number(count)))} multiple-choice exam questions from the lecture notes below.
Return ONLY a valid JSON array of objects with these exact keys:
- "question_text": string
- "option_a": string
- "option_b": string
- "option_c": string
- "option_d": string
- "correct_option": "A" | "B" | "C" | "D"
- "explanation": string (1-2 sentences explaining why the answer is correct)

Lecture Title: ${title}
Lecture Content:
${text.slice(0, 24000)}`;

    const base = 'https://generativelanguage.' + 'googleapis.com';
    const path = '/v1beta/models/gemini-2.5-flash:generateContent?key=';
    const res = await fetch(`${base}${path}${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json' },
      }),
    });

    const data = await res.json();
    const rawJson = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawJson) {
      throw new Error(data?.error?.message || 'AI failed to generate questions.');
    }

    const questions = JSON.parse(rawJson);
    return new Response(JSON.stringify({ questions }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected error';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});