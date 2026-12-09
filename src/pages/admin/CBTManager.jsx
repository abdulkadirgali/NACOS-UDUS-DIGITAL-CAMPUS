import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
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

  const input = (label, key, props = {}) => (
    <label className="block text-sm space-y-1">
      <span>{label}</span>
      <input className="input-field" value={question[key]} onChange={(event) => setQuestion({ ...question, [key]: event.target.value })} {...props} />
    </label>
  );
  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <h1 className="font-display text-3xl font-bold">Manage CBT</h1>
      <p className="text-sm text-dark-600 dark:text-dark-300">Create an exam as a draft, add questions and answers, then publish it.</p>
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
          <div className="card space-y-3">
            <h2 className="font-semibold">Questions ({questions.length})</h2>
            {questions.map((item) => (
              <div key={item.id} className="border-t border-dark-100 dark:border-dark-700 pt-3 flex justify-between gap-3">
                <span>{item.order_index}. {item.question_text}</span>
                <div className="flex gap-2 text-sm"><button type="button" className="underline" onClick={() => { setQuestionId(item.id); setQuestion(item); }}>Edit</button><button type="button" className="text-red-600 underline" onClick={() => removeQuestion(item)}>Delete</button></div>
              </div>
            ))}
          </div>
          <form className="card space-y-3" onSubmit={saveQuestion}>
            <h2 className="font-semibold">{questionId ? 'Edit question' : 'Add question'}</h2>
            {input('Question', 'question_text', { required: true, maxLength: 3000 })}
            <div className="grid sm:grid-cols-2 gap-3">
              {['a', 'b', 'c', 'd'].map((option) => <div key={option}>{input(`Option ${option.toUpperCase()}`, `option_${option}`, { required: true, maxLength: 1000 })}</div>)}
              {input('Points', 'points', { type: 'number', required: true, min: 1, max: 100 })}
              {input('Order', 'order_index', { type: 'number', required: true, min: 1, max: 10000 })}
            </div>
            <label className="block text-sm">Correct answer<select className="input-field mt-1" value={question.answer} required onChange={(e) => setQuestion({ ...question, answer: e.target.value })}>{['A', 'B', 'C', 'D'].map((option) => <option key={option}>{option}</option>)}</select></label>
            <div className="flex gap-2"><button className="btn-primary" disabled={busy}>Save question</button>{questionId && <button type="button" className="btn-secondary" onClick={() => { setQuestionId(null); setQuestion(EMPTY_QUESTION); }}>Cancel</button>}</div>
          </form>
        </>
      )}
    </div>
  );
}
