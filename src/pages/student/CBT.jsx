import { useState, useEffect, useRef, useCallback } from 'react';
import { Clock, CheckCircle, AlertCircle } from 'lucide-react';
import { supabase } from '../../lib/supabase';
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

  // Refs give the timer callback the latest exam/answers instead of stale closures.
  const examRef = useRef(null);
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

  const startExam = async (exam) => {
    setStarting(true);
    setError('');
    const { data, error: fetchError } = await supabase
      .from('cbt_questions')
      .select('*')
      .eq('exam_id', exam.id)
      .order('order_index');
    setStarting(false);
    if (fetchError) {
      setError(fetchError.message);
      return;
    }
    if (!data?.length) {
      setError('This exam has no questions yet.');
      return;
    }
    examRef.current = exam;
    answersRef.current = {};
    submittedRef.current = false;
    deadlineRef.current = Date.now() + exam.duration_minutes * 60 * 1000;
    setAnswers({});
    setResult(null);
    setQuestions(data);
    setTimeLeft(exam.duration_minutes * 60);
    setCurrentExam(exam);
  };

  const handleAnswer = (questionId, option) => {
    answersRef.current = { ...answersRef.current, [questionId]: option };
    setAnswers(answersRef.current);
  };

  const leaveExam = () => {
    examRef.current = null;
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
      <div className="max-w-lg mx-auto py-12">
        <div className="card p-8 text-center">
          <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6 ${
            result.passed ? 'bg-nacos-emerald/10 text-nacos-emerald' : 'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400'
          }`}>
            {result.passed ? <CheckCircle className="w-8 h-8" /> : <AlertCircle className="w-8 h-8" />}
          </div>
          <h2 className="text-2xl font-bold text-dark-900 dark:text-white mb-2">
            {result.passed ? 'Passed!' : 'Try Again'}
          </h2>
          <div className="text-4xl font-bold mb-4 text-dark-900 dark:text-white">{result.percentage}%</div>
          <p className="text-dark-600 dark:text-dark-300 mb-6">
            Score: {result.score} / {result.total_questions} points
          </p>
          {result.passed && (
            <div className="bg-nacos-emerald/10 border border-nacos-emerald/20 rounded-lg p-4 text-nacos-emerald text-sm mb-6">
              You met the {result.passing_score}% passing requirement!
            </div>
          )}
          <button onClick={leaveExam} className="btn-primary">Back to exams</button>
        </div>
      </div>
    );
  }

  if (!currentExam) {
    return (
      <div className="max-w-3xl mx-auto">
        <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white mb-8">
          CBT Practice
        </h1>
        <Alert type="error" className="mb-4">{error}</Alert>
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
