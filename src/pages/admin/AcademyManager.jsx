import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import Alert from '../../components/common/Alert';

const EMPTY_COURSE = { title: '', track: '', description: '', duration_weeks: '4' };
const EMPTY_MODULE = { title: '', week_number: '1', unlock_order: '1', content_markdown: '', youtube_url: '', drive_link: '' };

export default function AcademyManager() {
  const { user } = useAuth();
  const [courses, setCourses] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [course, setCourse] = useState(EMPTY_COURSE);
  const [modules, setModules] = useState([]);
  const [module, setModule] = useState(EMPTY_MODULE);
  const [moduleId, setModuleId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const moduleRequest = useRef(0);

  const loadCourses = useCallback(async () => {
    const { data, error: fetchError } = await supabase.from('courses').select('*').order('title');
    if (fetchError) setError(fetchError.message); else setCourses(data);
  }, []);
  const loadModules = useCallback(async (id) => {
    const request = ++moduleRequest.current;
    if (!id) { setModules([]); return; }
    const { data, error: fetchError } = await supabase.from('modules').select('*').eq('course_id', id).order('unlock_order');
    if (request !== moduleRequest.current) return;
    if (fetchError) setError(fetchError.message); else setModules(data);
  }, []);
  useEffect(() => { loadCourses(); }, [loadCourses]);
  useEffect(() => { loadModules(selectedId); }, [loadModules, selectedId]);
  const selected = courses.find((item) => item.id === selectedId);

  const selectCourse = (id) => {
    moduleRequest.current += 1;
    setSelectedId(id);
    const item = courses.find((value) => value.id === id);
    setCourse(item ? { ...item, description: item.description || '' } : EMPTY_COURSE);
    setModule(EMPTY_MODULE); setModuleId(null); setError(''); setNotice('');
  };
  const saveCourse = async (event) => {
    event.preventDefault();
    setBusy(true); setError(''); setNotice('');
    const patch = { title: course.title.trim(), track: course.track.trim(), description: course.description.trim() || null, duration_weeks: Number(course.duration_weeks) };
    const request = selectedId ? supabase.from('courses').update(patch).eq('id', selectedId)
      : supabase.from('courses').insert({ ...patch, is_active: false, created_by: user.id });
    const { data, error: saveError } = await request.select().single();
    setBusy(false);
    if (saveError) { setError(saveError.message); return; }
    setSelectedId(data.id); setCourse({ ...data, description: data.description || '' }); setNotice('Course saved.');
    await loadCourses();
  };
  const toggleCourse = async () => {
    setBusy(true); setError('');
    const { error: saveError } = await supabase.from('courses').update({ is_active: !selected.is_active }).eq('id', selected.id);
    setBusy(false);
    if (saveError) setError(saveError.message);
    else { setNotice(selected.is_active ? 'Course unpublished.' : 'Course published.'); await loadCourses(); }
  };
  const saveModule = async (event) => {
    event.preventDefault();
    setBusy(true); setError(''); setNotice('');
    const patch = {
      course_id: selectedId, title: module.title.trim(), week_number: Number(module.week_number),
      unlock_order: Number(module.unlock_order), content_markdown: module.content_markdown.trim() || null,
      youtube_url: module.youtube_url.trim() || null, drive_link: module.drive_link.trim() || null,
    };
    const request = moduleId ? supabase.from('modules').update(patch).eq('id', moduleId).eq('course_id', selectedId)
      : supabase.from('modules').insert(patch);
    const { error: saveError } = await request.select('id').single();
    setBusy(false);
    if (saveError) { setError(saveError.message); return; }
    setModuleId(null); setModule({ ...EMPTY_MODULE, unlock_order: String(modules.length + 1) }); setNotice('Module saved.');
    await loadModules(selectedId);
  };
  const removeModule = async (item) => {
    if (!window.confirm('Delete this module? Its associated lessons and completions may also be removed.')) return;
    setBusy(true); setError('');
    const { error: deleteError } = await supabase.from('modules').delete().eq('id', item.id).eq('course_id', selectedId);
    setBusy(false);
    if (deleteError) setError(deleteError.message); else await loadModules(selectedId);
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <h1 className="font-display text-3xl font-bold">Manage Academy</h1>
      <p className="text-sm text-dark-600 dark:text-dark-300">Create courses and their modules, then publish when ready.</p>
      <Alert type="error">{error}</Alert><Alert type="success">{notice}</Alert>
      <label className="block text-sm">Course<select className="input-field mt-1" value={selectedId} onChange={(e) => selectCourse(e.target.value)}>
        <option value="">Create new course</option>{courses.map((item) => <option key={item.id} value={item.id}>{item.title} ({item.is_active ? 'published' : 'draft'})</option>)}
      </select></label>
      <form className="card space-y-3" onSubmit={saveCourse}>
        <label className="block text-sm">Title<input className="input-field mt-1" required maxLength={200} value={course.title} onChange={(e) => setCourse({ ...course, title: e.target.value })} /></label>
        <label className="block text-sm">Track<input className="input-field mt-1" required maxLength={100} value={course.track} onChange={(e) => setCourse({ ...course, track: e.target.value })} /></label>
        <label className="block text-sm">Description<textarea className="input-field mt-1" maxLength={4000} value={course.description} onChange={(e) => setCourse({ ...course, description: e.target.value })} /></label>
        <label className="block text-sm">Duration (weeks)<input className="input-field mt-1" type="number" min="1" max="104" required value={course.duration_weeks} onChange={(e) => setCourse({ ...course, duration_weeks: e.target.value })} /></label>
        <div className="flex gap-2"><button className="btn-primary" disabled={busy}>Save course</button>{selected && <button type="button" className="btn-secondary" disabled={busy} onClick={toggleCourse}>{selected.is_active ? 'Unpublish' : 'Publish'}</button>}</div>
      </form>
      {selected && <>
        <div className="card space-y-3">
          <h2 className="font-semibold">Modules ({modules.length})</h2>
          {modules.map((item) => <div key={item.id} className="border-t border-dark-100 dark:border-dark-700 pt-3 flex justify-between gap-3">
            <span>{item.unlock_order}. {item.title}</span><div className="flex gap-2 text-sm"><button type="button" className="underline" onClick={() => { setModuleId(item.id); setModule({ ...item, content_markdown: item.content_markdown || '', youtube_url: item.youtube_url || '', drive_link: item.drive_link || '' }); }}>Edit</button><button type="button" className="text-red-600 underline" onClick={() => removeModule(item)}>Delete</button></div>
          </div>)}
        </div>
        <form className="card space-y-3" onSubmit={saveModule}>
          <h2 className="font-semibold">{moduleId ? 'Edit module' : 'Add module'}</h2>
          <label className="block text-sm">Title<input className="input-field mt-1" required maxLength={200} value={module.title} onChange={(e) => setModule({ ...module, title: e.target.value })} /></label>
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="text-sm">Week<input className="input-field mt-1" type="number" min="1" max="104" required value={module.week_number} onChange={(e) => setModule({ ...module, week_number: e.target.value })} /></label>
            <label className="text-sm">Unlock order<input className="input-field mt-1" type="number" min="1" max="10000" required value={module.unlock_order} onChange={(e) => setModule({ ...module, unlock_order: e.target.value })} /></label>
          </div>
          <label className="block text-sm">Content (Markdown)<textarea className="input-field mt-1 min-h-32" maxLength={50000} value={module.content_markdown} onChange={(e) => setModule({ ...module, content_markdown: e.target.value })} /></label>
          <label className="block text-sm">Video URL<input className="input-field mt-1" type="url" maxLength={2048} value={module.youtube_url} onChange={(e) => setModule({ ...module, youtube_url: e.target.value })} /></label>
          <label className="block text-sm">Drive URL<input className="input-field mt-1" type="url" maxLength={2048} value={module.drive_link} onChange={(e) => setModule({ ...module, drive_link: e.target.value })} /></label>
          <div className="flex gap-2"><button className="btn-primary" disabled={busy}>Save module</button>{moduleId && <button type="button" className="btn-secondary" onClick={() => { setModuleId(null); setModule(EMPTY_MODULE); }}>Cancel</button>}</div>
        </form>
      </>}
    </div>
  );
}
