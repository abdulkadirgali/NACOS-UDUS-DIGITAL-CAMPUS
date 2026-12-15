import { useState, useEffect, useRef, useCallback } from 'react';
import { Clock, CheckCircle, AlertCircle, FileUp, Sparkles } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { extractTextFromPdf } from '../../lib/pdfExtractor';
import Alert from '../../components/common/Alert';

export default function CBT() {
  const [exams, setExams] = useState([]);
  const [currentExam, setCurrentExam] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [timeLeft, setTimeLeft] = useState(0);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // PDF-to-CBT generator state
  const [pdfFile, setPdfFile] = useState(null);
  const [questionCount, setQuestionCount] = useState(10);
  const [generating, setGenerating] = useState(false);

  const examRef = useRef(null);
  const questionsRef = useRef([]);
  const answersRef = useRef({});
  const submittedRef = useRef(false);
  const deadlineRef = useRef(0);

  useEffect(() => {
    supabase
      .from('cbt_exams')
      .select('*')
      .eq('is_active', true)
      .then(({ data, error: fetchError }) => {
        if (fetchError) setError(fetchError.message);
        setExams(data || []);
        setLoading(false);
      });
  }, []);

  const submitAttempt = useCallback(async () => {
    if (submittedRef.current || !examRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    setError('');

    // Local grading for AI-generated PDF practice quizzes
    if (examRef.current.isAiPractice) {
      const qs = questionsRef.current;
      let score = 0;
      qs.forEach((q) => {
        if (answersRef.current[q.id] === q.correct_option) score += 1;
      });
      const percentage = qs.length ? Math.round((score / qs.length) * 100) : 0;
      setSubmitting(false);
      setResult({
        score,
        total_questions: qs.length,
        percentage,
        passing_score: 50,
        passed: percentage >= 50,
        isAiPractice: true,
      });
      return;
    }

    const { data, error: rpcError } = await supabase.rpc('submit_cbt_attempt', {
      p_exam_id: examRef.current.id,
      p_answers: answersRef.current,
    });
    setSubmitting(false);
    if (rpcError) {
      submittedRef.current = false;
      setError(rpcError.message);
      return;
    }
    setResult(data);
  }, []);
  const active = !!currentExam && !result;
  useEffect(() => {
    if (!active) return undefined;
    const id = setInterval(() => {
      const remaining = Math.max(0, Math.round((deadlineRef.current - Date.now()) / 1000));
      setTimeLeft(remaining);
      if (remaining === 0) {
        clearInterval(id);
        submitAttempt();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [active, submitAttempt]);

  const launchSession = (examObj, qs) => {
    examRef.current = examObj;
    questionsRef.current = qs;
    answersRef.current = {};
    submittedRef.current = false;
    deadlineRef.current = Date.now() + examObj.duration_minutes * 60 * 1000;
    setAnswers({});
    setResult(null);
    setQuestions(qs);
    setTimeLeft(examObj.duration_minutes * 60);
    setCurrentExam(examObj);
  };

  const startExam = async (exam) => {
    setStarting(true);
    setError('');
    const { data, error: fetchError } = await supabase
      .from('cbt_questions')
      .select('*')
      .eq('exam_id', exam.id)
      .order('order_index');
    setStarting(false);
    if (fetchError) return setError(fetchError.message);
    if (!data?.length) return setError('This exam has no questions yet.');
    launchSession(exam, data);
  };

  const handleGenerateFromPdf = async (e) => {
    e.preventDefault();
    if (!pdfFile) return;
    setGenerating(true);
    setError('');

    try {
      const extractedText = await extractTextFromPdf(pdfFile);
      const { data, error: fnError } = await supabase.functions.invoke('generate-cbt', {
        body: {
          text: extractedText,
          title: pdfFile.name.replace(/\.pdf$/i, ''),
          count: Number(questionCount) || 10,
        },
      });

      if (fnError) throw new Error(fnError.message);
      if (data?.error) throw new Error(data.error);
      if (!Array.isArray(data?.questions) || data.questions.length === 0) {
        throw new Error('Could not generate questions from this PDF.');
      }

      const formatted = data.questions.map((q, idx) => ({
        ...q,
        id: `ai-${idx + 1}`,
        order_index: idx + 1,
      }));

      launchSession(
        {
          id: 'ai-pdf-session',
          title: `AI Quiz: ${pdfFile.name.replace(/\.pdf$/i, '')}`,
          department: 'PDF Handout',
          duration_minutes: Math.max(5, formatted.length),
          passing_score: 50,
          isAiPractice: true,
        },
        formatted
      );
    } catch (err) {
      setError(err.message || 'Failed to analyze PDF.');
    } finally {
      setGenerating(false);
    }
  };

  const handleAnswer = (questionId, option) => {
    answersRef.current = { ...answersRef.current, [questionId]: option };
    setAnswers(answersRef.current);
  };

  const leaveExam = () => {
    examRef.current = null;
    questionsRef.current = [];
    setCurrentExam(null);
    setResult(null);
    setQuestions([]);
    setAnswers({});
  };

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <div className="w-8 h-8 rounded-full bg-nacos-emerald animate-pulse" />
        <p className="mt-2 text-dark-600 dark:text-dark-300">Loading exams...</p>
      </div>
    );
  }

  if (result) {
    return (
      <div className="max-w-2xl mx-auto py-8 space-y-6">
        <div className="card p-8 text-center">
          <div
            className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ${
              result.passed
                ? 'bg-nacos-emerald/10 text-nacos-emerald'
                : 'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400'
            }`}
          >
            {result.passed ? <CheckCircle className="w-8 h-8" /> : <AlertCircle className="w-8 h-8" />}
          </div>
          <h2 className="text-2xl font-bold text-dark-900 dark:text-white mb-1">
            {result.passed ? 'Passed!' : 'Keep Practicing'}
          </h2>
          <div className="text-4xl font-bold mb-2 text-dark-900 dark:text-white">{result.percentage}%</div>
          <p className="text-dark-600 dark:text-dark-300 mb-6">
            Score: {result.score} / {result.total_questions} points
          </p>
          <button onClick={leaveExam} className="btn-primary">Back to CBT Practice</button>
        </div>

        {result.isAiPractice && (
          <div className="card p-6 space-y-4">
            <h3 className="font-bold text-lg text-dark-900 dark:text-white">Answer Review & Explanations</h3>
            {questions.map((q) => {
              const chosen = answers[q.id];
              const isCorrect = chosen === q.correct_option;
              return (
                <div key={q.id} className="pt-4 border-t border-dark-100 dark:border-dark-700 first:border-0 first:pt-0 space-y-1.5">
                  <p className="font-semibold text-sm text-dark-900 dark:text-white">
                    {q.order_index}. {q.question_text}
                  </p>
                  <p className={`text-xs font-medium ${isCorrect ? 'text-nacos-emerald' : 'text-red-500'}`}>
                    Your answer: {chosen ? `${chosen}. ${q[`option_${chosen.toLowerCase()}`]}` : 'Not answered'}
                  </p>
                  {!isCorrect && (
                    <p className="text-xs font-medium text-nacos-emerald">
                      Correct answer: {q.correct_option}. {q[`option_${q.correct_option.toLowerCase()}`]}
                    </p>
                  )}
                  {q.explanation && (
                    <p className="text-xs text-dark-600 dark:text-dark-300 bg-dark-50 dark:bg-dark-800 p-2.5 rounded">
                      {q.explanation}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  if (!currentExam) {
    return (
      <div className="max-w-3xl mx-auto space-y-8">
        <div>
          <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">
            CBT Practice
          </h1>
          <p className="text-sm text-dark-600 dark:text-dark-300 mt-1">
            Practice with official departmental past questions or upload a PDF handout to generate instant AI questions.
          </p>
        </div>

        <Alert type="error">{error}</Alert>

        <form onSubmit={handleGenerateFromPdf} className="card p-6 space-y-4 border-2 border-nacos-emerald/30">
          <div className="flex items-center gap-2 text-nacos-emerald font-semibold text-sm">
            <Sparkles className="w-4 h-4" /> AI Study Assistant — Generate Quiz from PDF Handout
          </div>
          <div className="grid sm:grid-cols-[1fr_auto_auto] gap-3 items-center">
            <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-dark-300 dark:border-dark-600 cursor-pointer text-sm text-dark-700 dark:text-dark-300 hover:border-nacos-emerald truncate">
              <FileUp className="w-4 h-4 text-nacos-emerald shrink-0" />
              <span className="truncate">{pdfFile ? pdfFile.name : 'Choose lecture PDF...'}</span>
              <input
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
              />
            </label>

            <select
              aria-label="Number of questions"
              value={questionCount}
              onChange={(e) => setQuestionCount(Number(e.target.value))}
              className="input-field !w-auto !py-2 text-sm"
            >
              <option value={5}>5 Questions</option>
              <option value={10}>10 Questions</option>
              <option value={15}>15 Questions</option>
            </select>

            <button
              type="submit"
              disabled={!pdfFile || generating}
              className="btn-primary !py-2 !px-5 text-sm disabled:opacity-60 whitespace-nowrap"
            >
              {generating ? 'Analyzing PDF...' : 'Generate Quiz'}
            </button>
          </div>
        </form>

        <div>
          <h2 className="font-bold text-lg text-dark-900 dark:text-white mb-4">Departmental Practice Exams</h2>
          {exams.length === 0 ? (
            <div className="card p-8 text-center text-dark-500 dark:text-dark-400">
              No active exams right now.
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {exams.map((exam) => (
                <button
                  key={exam.id}
                  type="button"
                  disabled={starting}
                  className="card p-6 text-left hover:border-nacos-emerald transition-colors duration-200 disabled:opacity-60"
                  onClick={() => startExam(exam)}
                >
                  <div className="flex justify-between items-start mb-4">
                    <h3 className="font-bold text-dark-900 dark:text-white text-lg">{exam.title}</h3>
                    <span className="text-xs font-mono bg-dark-100 dark:bg-dark-700 px-2 py-1 rounded text-dark-600 dark:text-dark-300">
                      {exam.department || 'GST'}
                    </span>
                  </div>
                  <p className="text-dark-600 dark:text-dark-300 text-sm mb-4">
                    {exam.duration_minutes} min • Passing: {exam.passing_score}%
                  </p>
                  <div className="flex items-center gap-2 text-dark-500 dark:text-dark-400 text-sm">
                    <Clock className="w-4 h-4" />
                    <span>Timed Exam</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  const unanswered = questions.length - Object.keys(answers).length;

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex justify-between items-start mb-6">
        <div>
          <h2 className="text-xl font-bold text-dark-900 dark:text-white">{currentExam.title}</h2>
          <p className="text-dark-600 dark:text-dark-300">
            Department: {currentExam.department || 'GST'}
            {currentExam.level ? ` • Level: ${currentExam.level}` : ''}
          </p>
        </div>
        <div
          className={`text-xl font-mono font-bold ${timeLeft <= 60 ? 'text-red-600' : 'text-dark-900 dark:text-white'}`}
          aria-live="off"
        >
          {formatTime(timeLeft)}
        </div>
      </div>

      <Alert type="error" className="mb-4">{error}</Alert>

      <div className="card p-6 space-y-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitAttempt();
          }}
        >
          {questions.map((q) => (
            <div key={q.id} className="space-y-3 pt-4 border-t border-dark-100 dark:border-dark-700 first:border-0 first:pt-0">
              <p className="font-semibold text-dark-900 dark:text-white">
                {q.order_index}. {q.question_text}
              </p>
              <div className="space-y-2">
                {['A', 'B', 'C', 'D'].map((opt) => (
                  <label
                    key={opt}
                    className="flex items-center gap-3 p-3 rounded-lg border border-dark-200 dark:border-dark-600 hover:border-nacos-emerald dark:hover:border-nacos-emerald cursor-pointer transition-colors"
                  >
                    <input
                      type="radio"
                      name={`q-${q.id}`}
                      value={opt}
                      checked={answers[q.id] === opt}
                      onChange={() => handleAnswer(q.id, opt)}
                      className="w-4 h-4 text-nacos-emerald"
                    />
                    <span className="text-dark-700 dark:text-dark-300 text-sm">
                      {opt}. {q[`option_${opt.toLowerCase()}`]}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          ))}
          <div className="mt-6 flex justify-end">
            <button type="submit" className="btn-gold disabled:opacity-60" disabled={submitting}>
              {submitting ? 'Submitting...' : 'Submit Exam'}
            </button>
          </div>
        </form>
      </div>
      {unanswered > 0 && (
        <p className="text-sm text-dark-500 dark:text-dark-400 text-center mt-4">
          {unanswered} question{unanswered === 1 ? '' : 's'} unanswered. Unanswered questions score zero.
        </p>
      )}
    </div>
  );
}
