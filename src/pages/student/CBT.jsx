import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { Clock, CheckCircle, AlertCircle } from 'lucide-react';

export default function CBT() {
  const { user } = useAuth();
  const [exams, setExams] = useState([]);
  const [currentExam, setCurrentExam] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [timeLeft, setTimeLeft] = useState(0);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [timer, setTimer] = useState(null);

  useEffect(() => {
    supabase.from('cbt_exams').select('*').eq('is_active', true).then(({ data }) => {
      setExams(data || []);
      setLoading(false);
    });
  }, []);

  const startExam = async (exam) => {
    setCurrentExam(exam);
    setTimeLeft(exam.duration_minutes * 60);
    setAnswers({});
    setResult(null);

    const { data } = await supabase
      .from('cbt_questions')
      .select('*')
      .eq('exam_id', exam.id)
      .order('order_index');
    setQuestions(data || []);

    if (timer) clearInterval(timer);
    const newTimer = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(newTimer);
          submitAttempt();
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    setTimer(newTimer);
  };

  const handleAnswer = (questionId, option) => {
    setAnswers({ ...answers, [questionId]: option });
  };

  const submitAttempt = async () => {
    if (timer) clearInterval(timer);
    const { data, error } = await supabase.rpc('submit_cbt_attempt', {
      p_exam_id: currentExam.id,
      p_answers: answers,
    });
    if (!error) {
      setResult(data);
    }
  };

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-140px)]">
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
            {result.passed ? (
              <CheckCircle className="w-8 h-8" />
            ) : (
              <AlertCircle className="w-8 h-8" />
            )}
          </div>
          <h2 className="text-2xl font-bold text-dark-900 dark:text-white mb-2">
            {result.passed ? 'Passed!' : 'Try Again'}
          </h2>
          <div className="text-4xl font-bold mb-4">{result.percentage}%</div>
          <p className="text-dark-600 dark:text-dark-300 mb-6">
            Score: {result.score} / {result.total_questions} points
          </p>
          {result.passed && (
            <div className="bg-nacos-emerald/10 border border-nacos-emerald/20 rounded-lg p-4 text-nacos-emerald text-sm">
              You met the 70% mastery requirement!
            </div>
          )}
        </div>
      </div>
    );
  }

  if (!currentExam) {
    return (
      <div className="max-w-xl mx-auto">
        <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white mb-8">
          CBT Practice
        </h1>
        <div className="grid md:grid-cols-2 gap-4">
          {exams.map((exam) => (
            <div
              key={exam.id}
              className="card p-6 cursor-pointer hover:shadow-md transition-shadow"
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
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex justify-between items-start mb-6">
        <div>
          <h2 className="text-xl font-bold text-dark-900 dark:text-white">{currentExam.title}</h2>
          <p className="text-dark-600 dark:text-dark-300">
            Department: {currentExam.department || 'GST'} • Level: {currentExam.level}
          </p>
        </div>
        <div className="text-right">
          <div className="text-xl font-mono font-bold text-dark-900 dark:text-white">
            {formatTime(timeLeft)}
          </div>
        </div>
      </div>

      <div className="card p-6 space-y-4">
        <form onSubmit={(e) => { e.preventDefault(); submitAttempt(); }}>
          {questions.map((q) => (
            <div key={q.id} className="space-y-3 pt-4 border-t border-dark-100 dark:border-dark-700 first:border-0">
              <p className="font-semibold text-dark-900 dark:text-white">
                {q.order_index}. {q.question_text}
              </p>
              <div className="space-y-2">
                {['A', 'B', 'C', 'D'].map((opt) => (
                  <label key={opt} className="flex items-center gap-3 p-3 rounded-lg border border-dark-200 dark:border-dark-600 hover:border-nacos-emerald dark:hover:border-nacos-emerald cursor-pointer transition-colors">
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
            <button
              type="submit"
              className="btn-gold"
              disabled={Object.keys(answers).length !== questions.length}
            >
              Submit Exam
            </button>
          </div>
        </form>
      </div>
      {Object.keys(answers).length !== questions.length && (
        <p className="text-sm text-red-600 dark:text-red-400 text-center mt-4">
          Please answer all questions before submitting.
        </p>
      )}
    </div>
  );
}