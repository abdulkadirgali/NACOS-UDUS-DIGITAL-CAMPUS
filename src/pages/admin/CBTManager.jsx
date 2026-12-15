import { useCallback, useEffect, useRef, useState } from 'react';
import { FileUp, Sparkles } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { extractTextFromPdf } from '../../lib/pdfExtractor';
import { DEPARTMENTS, LEVELS } from '../../lib/constants';
import Alert from '../../components/common/Alert';

const EMPTY_EXAM = { title: '', department: '', level: '', duration_minutes: '30', passing_score: '70' };
const EMPTY_QUESTION = { question_text: '', option_a: '', option_b: '', option_c: '', option_d: '', points: '1', order_index: '1', answer: 'A' };

export default function CBTManager() {
  const { user } = useAuth();
  const [exams, setExams] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [exam, setExam] = useState(EMPTY_EXAM);
  const [questions, setQuestions] = useState([]);
  const [question, setQuestion] = useState(EMPTY_QUESTION);
  const [questionId, setQuestionId] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const [pdfFile, setPdfFile] = useState(null);
  const [aiCount, setAiCount] = useState('10');
  const [generating, setGenerating] = useState(false);

  const questionRequest = useRef(0);

  const loadExams = useCallback(async () => {
    const { data, error: fetchError } = await supabase.from('cbt_exams').select('*').order('title');
    if (fetchError) setError(fetchError.message);
    else setExams(data);
  }, []);

  const loadQuestions = useCallback(async (examId) => {
    const request = ++questionRequest.current;
    if (!examId) { setQuestions([]); return; }
    const { data, error: fetchError } = await supabase.from('cbt_questions')
      .select('*').eq('exam_id', examId).order('order_index');
    if (request !== questionRequest.current) return;
    if (fetchError) { setError(fetchError.message); return; }
    if (!data.length) { setQuestions([]); return; }
    const { data: answers, error: answerError } = await supabase.from('cbt_answers')
      .select('question_id, correct_option').in('question_id', data.map((item) => item.id));
    if (request !== questionRequest.current) return;
    if (answerError) { setError(answerError.message); return; }
    setQuestions(data.map((item) => ({
      ...item, answer: answers.find((answer) => answer.question_id === item.id)?.correct_option || '',
    })));
  }, []);

  useEffect(() => { loadExams(); }, [loadExams]);
  useEffect(() => { loadQuestions(selectedId); }, [loadQuestions, selectedId]);
  const selected = exams.find((item) => item.id === selectedId);

  const selectExam = (id) => {
    questionRequest.current += 1;
    setSelectedId(id);
    const value = exams.find((item) => item.id === id);
    setExam(value ? { ...value, department: value.department || '', level: value.level || '' } : EMPTY_EXAM);
    setQuestion(EMPTY_QUESTION);
    setQuestionId(null);
    setError('');
    setNotice('');
  };
  const saveExam = async (event) => {
    event.preventDefault();
    setBusy(true); setError(''); setNotice('');
    const patch = {
      title: exam.title.trim(), department: exam.department || null, level: exam.level || null,
      duration_minutes: Number(exam.duration_minutes), passing_score: Number(exam.passing_score),
    };
    const request = selectedId
      ? supabase.from('cbt_exams').update(patch).eq('id', selectedId)
      : supabase.from('cbt_exams').insert({ ...patch, is_active: false, created_by: user.id });
    const { data, error: saveError } = await request.select().single();
    setBusy(false);
    if (saveError) { setError(saveError.message); return; }
    setSelectedId(data.id);
    setExam({ ...data, department: data.department || '', level: data.level || '' });
    setNotice('Exam saved.');
    await loadExams();
  };

  const setPublished = async () => {
    setBusy(true); setError(''); setNotice('');
    const { error: saveError } = await supabase.from('cbt_exams')
      .update({ is_active: !selected.is_active }).eq('id', selected.id);
    setBusy(false);
    if (saveError) setError(saveError.message);
    else { setNotice(selected.is_active ? 'Exam unpublished.' : 'Exam published.'); await loadExams(); }
  };

  const generateFromPdf = async (event) => {
    event.preventDefault();
    if (!selectedId || !pdfFile) return;
    setGenerating(true);
    setError('');
    setNotice('');

    try {
      const text = await extractTextFromPdf(pdfFile);
      const { data, error: fnError } = await supabase.functions.invoke('generate-cbt', {
        body: { text, title: selected?.title || pdfFile.name, count: Number(aiCount) || 10 },
      });

      if (fnError) {
        let detail = fnError.message;
        try {
          const body = await fnError.context?.json?.();
          if (body?.error) detail = body.error;
        } catch {
          // ignore parse error
        }
        throw new Error(detail);
      }
      if (data?.error) throw new Error(data.error);
      if (!Array.isArray(data?.questions) || !data.questions.length) {
        throw new Error('No questions returned from AI.');
      }

      let order = questions.length + 1;
      for (const q of data.questions) {
        const { error: rpcError } = await supabase.rpc('save_cbt_question', {
          p_exam_id: selectedId,
          p_question_id: null,
          p_question: String(q.question_text || '').trim(),
          p_a: String(q.option_a || '').trim(),
          p_b: String(q.option_b || '').trim(),
          p_c: String(q.option_c || '').trim(),
          p_d: String(q.option_d || '').trim(),
          p_points: 1,
          p_order: order++,
          p_answer: ['A', 'B', 'C', 'D'].includes(q.correct_option) ? q.correct_option : 'A',
        });
        if (rpcError) throw new Error(rpcError.message);
      }

      setPdfFile(null);
      setNotice(`Generated and added ${data.questions.length} questions from PDF. Review them below before publishing.`);
      await loadQuestions(selectedId);
    } catch (err) {
      setError(err.message || 'Failed to generate questions from PDF.');
    } finally {
      setGenerating(false);
    }
  };
  const saveQuestion = async (event) => {
    event.preventDefault();
    setBusy(true); setError(''); setNotice('');
    const { error: saveError } = await supabase.rpc('save_cbt_question', {
      p_exam_id: selectedId, p_question_id: questionId, p_question: question.question_text.trim(),
      p_a: question.option_a.trim(), p_b: question.option_b.trim(), p_c: question.option_c.trim(),
      p_d: question.option_d.trim(), p_points: Number(question.points),
      p_order: Number(question.order_index), p_answer: question.answer,
    });
    setBusy(false);
    if (saveError) { setError(saveError.message); return; }
    setQuestionId(null);
    setQuestion({ ...EMPTY_QUESTION, order_index: String(questions.length + 1) });
    setNotice('Question and answer saved.');
    await loadQuestions(selectedId);
  };

  const removeQuestion = async (item) => {
    if (!window.confirm('Delete this question? Existing exam results may no longer correspond to the current questions.')) return;
    setBusy(true); setError('');
    const { error: deleteError } = await supabase.from('cbt_questions').delete().eq('id', item.id).eq('exam_id', selectedId);
    setBusy(false);
    if (deleteError) setError(deleteError.message);
    else await loadQuestions(selectedId);
  };

  const editQuestion = (item) => {
    setQuestionId(item.id);
    setQuestion({
      question_text: item.question_text,
      option_a: item.option_a,
      option_b: item.option_b,
      option_c: item.option_c,
      option_d: item.option_d,
      points: String(item.points),
      order_index: String(item.order_index),
      answer: item.answer || 'A',
    });
  };

  const input = (label, key, props = {}) => (
    <label className="block text-sm space-y-1">
      <span>{label}</span>
      <input className="input-field" value={question[key]} onChange={(event) => setQuestion({ ...question, [key]: event.target.value })} {...props} />
    </label>
  );

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <h1 className="font-display text-3xl font-bold">Manage CBT</h1>
      <p className="text-sm text-dark-600 dark:text-dark-300">Create an exam as a draft, add or AI-generate questions from a PDF handout, then publish it.</p>
      <Alert type="error">{error}</Alert><Alert type="success">{notice}</Alert>
      <label className="block text-sm">Exam
        <select className="input-field mt-1" value={selectedId} onChange={(event) => selectExam(event.target.value)}>
          <option value="">Create new exam</option>
          {exams.map((item) => <option key={item.id} value={item.id}>{item.title} ({item.is_active ? 'published' : 'draft'})</option>)}
        </select>
      </label>
      <form className="card space-y-3" onSubmit={saveExam}>
        <label className="block text-sm">Title<input className="input-field mt-1" required maxLength={200} value={exam.title} onChange={(e) => setExam({ ...exam, title: e.target.value })} /></label>
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="text-sm">Department<select className="input-field mt-1" value={exam.department} onChange={(e) => setExam({ ...exam, department: e.target.value })}><option value="">All departments</option><option value="GST">GST</option>{Object.entries(DEPARTMENTS).map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select></label>
          <label className="text-sm">Level<select className="input-field mt-1" value={exam.level} onChange={(e) => setExam({ ...exam, level: e.target.value })}><option value="">All levels</option>{LEVELS.map((level) => <option key={level}>{level}</option>)}</select></label>
          <label className="text-sm">Duration (minutes)<input className="input-field mt-1" required type="number" min="1" max="240" value={exam.duration_minutes} onChange={(e) => setExam({ ...exam, duration_minutes: e.target.value })} /></label>
          <label className="text-sm">Passing score (%)<input className="input-field mt-1" required type="number" min="0" max="100" value={exam.passing_score} onChange={(e) => setExam({ ...exam, passing_score: e.target.value })} /></label>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn-primary" disabled={busy}>Save exam</button>
          {selected && <button type="button" className="btn-secondary" disabled={busy} onClick={setPublished}>{selected.is_active ? 'Unpublish' : 'Publish'}</button>}
        </div>
      </form>

      {selected && (
        <>
          <form onSubmit={generateFromPdf} className="card space-y-3 border-2 border-nacos-emerald/30">
            <div className="flex items-center gap-2 text-nacos-emerald font-semibold text-sm">
              <Sparkles className="w-4 h-4" /> AI Question Generator — Upload Lecture PDF
            </div>
            <div className="grid sm:grid-cols-[1fr_auto_auto] gap-3 items-center">
              <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-dark-300 dark:border-dark-600 cursor-pointer text-sm text-dark-700 dark:text-dark-300 hover:border-nacos-emerald truncate">
                <FileUp className="w-4 h-4 text-nacos-emerald shrink-0" />
                <span className="truncate">{pdfFile ? pdfFile.name : 'Choose lecture PDF...'}</span>
                <input type="file" accept="application/pdf" className="hidden" onChange={(e) => setPdfFile(e.target.files?.[0] || null)} />
              </label>
              <select aria-label="Question count" className="input-field !w-auto !py-2 text-sm" value={aiCount} onChange={(e) => setAiCount(e.target.value)}>
                <option value="5">5 Questions</option>
                <option value="10">10 Questions</option>
                <option value="15">15 Questions</option>
                <option value="20">20 Questions</option>
              </select>
              <button type="submit" disabled={!pdfFile || generating} className="btn-primary !py-2 !px-4 text-sm disabled:opacity-60 whitespace-nowrap">
                {generating ? 'Generating...' : 'Generate & Import'}
              </button>
            </div>
          </form>

          <form className="card space-y-3" onSubmit={saveQuestion}>
            <h2 className="font-bold text-lg">{questionId ? 'Edit question' : 'Add question manually'}</h2>
            {input('Question text', 'question_text', { required: true })}
            <div className="grid sm:grid-cols-2 gap-3">
              {input('Option A', 'option_a', { required: true })}
              {input('Option B', 'option_b', { required: true })}
              {input('Option C', 'option_c', { required: true })}
              {input('Option D', 'option_d', { required: true })}
            </div>
            <div className="grid sm:grid-cols-3 gap-3">
              <label className="text-sm space-y-1"><span>Correct Answer</span>
                <select className="input-field" value={question.answer} onChange={(e) => setQuestion({ ...question, answer: e.target.value })}>
                  {['A', 'B', 'C', 'D'].map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                </select>
              </label>
              {input('Points', 'points', { type: 'number', min: '1', required: true })}
              {input('Order', 'order_index', { type: 'number', min: '1', required: true })}
            </div>
            <div className="flex gap-2">
              <button className="btn-primary" disabled={busy}>{questionId ? 'Update question' : 'Add question'}</button>
              {questionId && <button type="button" className="btn-secondary" onClick={() => { setQuestionId(null); setQuestion(EMPTY_QUESTION); }}>Cancel</button>}
            </div>
          </form>

          <div className="card space-y-3">
            <h2 className="font-bold text-lg">Questions ({questions.length})</h2>
            {questions.length === 0 ? (
              <p className="text-sm text-dark-500">No questions added yet.</p>
            ) : (
              questions.map((item) => (
                <div key={item.id} className="pt-3 border-t border-dark-100 dark:border-dark-700 first:border-0 first:pt-0 flex items-start justify-between gap-3">
                  <div className="space-y-1 text-sm">
                    <p className="font-semibold text-dark-900 dark:text-white">
                      {item.order_index}. {item.question_text}
                    </p>
                    <p className="text-xs text-dark-600 dark:text-dark-300">
                      A: {item.option_a} • B: {item.option_b} • C: {item.option_c} • D: {item.option_d} •{' '}
                      <span className="font-bold text-nacos-emerald">Ans: {item.answer}</span>
                    </p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <button type="button" onClick={() => editQuestion(item)} className="text-xs text-nacos-emerald hover:underline">
                      Edit
                    </button>
                    <button type="button" onClick={() => removeQuestion(item)} className="text-xs text-red-500 hover:underline">
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}
