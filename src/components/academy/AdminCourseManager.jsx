import { useEffect, useState, useCallback } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import Alert from '../common/Alert';

const EMPTY_COURSE = { title: '', track: '', description: '', duration_weeks: 4 };
const EMPTY_MODULE = {
  week_number: 1,
  title: '',
  unlock_order: 1,
  content_markdown: '',
  youtube_url: '',
  drive_link: '',
  requires_project: false,
};

export default function AdminCourseManager() {
  const { user } = useAuth();
  const [courses, setCourses] = useState([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [modules, setModules] = useState([]);
  const [courseForm, setCourseForm] = useState(EMPTY_COURSE);
  const [moduleForm, setModuleForm] = useState(EMPTY_MODULE);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadCourses = useCallback(async () => {
    const { data, error: fetchError } = await supabase
      .from('courses')
      .select('*')
      .order('created_at', { ascending: false });

    if (fetchError) return setError(fetchError.message);
    setCourses(data || []);
    if (data?.length && !selectedCourseId) setSelectedCourseId(data[0].id);
  }, [selectedCourseId]);

  const loadModules = useCallback(async (courseId) => {
    if (!courseId) return setModules([]);
    const { data, error: fetchError } = await supabase
      .from('modules')
      .select('*')
      .eq('course_id', courseId)
      .order('unlock_order');

    if (fetchError) return setError(fetchError.message);
    setModules(data || []);
    const nextNum = (data?.length || 0) + 1;
    setModuleForm((prev) => ({ ...prev, unlock_order: nextNum, week_number: nextNum }));
  }, []);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  useEffect(() => {
    loadModules(selectedCourseId);
  }, [selectedCourseId, loadModules]);

  const handleCreateCourse = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');

    const { data, error: insertError } = await supabase
      .from('courses')
      .insert({
        title: courseForm.title.trim(),
        track: courseForm.track.trim(),
        description: courseForm.description.trim() || null,
        duration_weeks: Number(courseForm.duration_weeks) || 4,
        created_by: user?.id,
      })
      .select()
      .single();

    setSaving(false);
    if (insertError) return setError(insertError.message);
    setCourseForm(EMPTY_COURSE);
    setSuccess('Course created.');
    await loadCourses();
    if (data?.id) setSelectedCourseId(data.id);
  };
  const toggleCourseActive = async (course) => {
    const { error: updateError } = await supabase
      .from('courses')
      .update({ is_active: !course.is_active })
      .eq('id', course.id);
    if (updateError) return setError(updateError.message);
    loadCourses();
  };

  const handleCreateModule = async (e) => {
    e.preventDefault();
    if (!selectedCourseId) return;
    setSaving(true);
    setError('');
    setSuccess('');

    const { error: insertError } = await supabase.from('modules').insert({
      course_id: selectedCourseId,
      week_number: Number(moduleForm.week_number) || 1,
      unlock_order: Number(moduleForm.unlock_order) || 1,
      title: moduleForm.title.trim(),
      content_markdown: moduleForm.content_markdown.trim() || null,
      youtube_url: moduleForm.youtube_url.trim() || null,
      drive_link: moduleForm.drive_link.trim() || null,
      requires_project: Boolean(moduleForm.requires_project),
    });

    setSaving(false);
    if (insertError) return setError(insertError.message);
    setModuleForm(EMPTY_MODULE);
    setSuccess('Module added.');
    loadModules(selectedCourseId);
  };

  const deleteModule = async (id) => {
    const { error: delError } = await supabase.from('modules').delete().eq('id', id);
    if (delError) return setError(delError.message);
    loadModules(selectedCourseId);
  };

  return (
    <div className="space-y-4">
      <Alert type="error">{error}</Alert>
      <Alert type="success">{success}</Alert>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="space-y-6">
          <form onSubmit={handleCreateCourse} className="card p-5 space-y-3">
            <h2 className="font-semibold text-dark-900 dark:text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-nacos-emerald" /> New Course
            </h2>
            <input
              type="text"
              required
              placeholder="Course Title (e.g. Frontend React)"
              value={courseForm.title}
              onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })}
              className="input w-full text-sm"
            />
            <input
              type="text"
              required
              placeholder="Track (e.g. Web Development)"
              value={courseForm.track}
              onChange={(e) => setCourseForm({ ...courseForm, track: e.target.value })}
              className="input w-full text-sm"
            />
            <input
              type="number"
              min={1}
              max={52}
              required
              placeholder="Duration (weeks)"
              value={courseForm.duration_weeks}
              onChange={(e) => setCourseForm({ ...courseForm, duration_weeks: e.target.value })}
              className="input w-full text-sm"
            />
            <textarea
              rows={2}
              placeholder="Short description"
              value={courseForm.description}
              onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })}
              className="input w-full text-sm"
            />
            <button type="submit" disabled={saving} className="btn-primary w-full !py-2 text-sm">
              {saving ? 'Creating...' : 'Create Course'}
            </button>
          </form>
          <div className="card p-5 space-y-2">
            <h2 className="font-semibold text-dark-900 dark:text-white mb-2">Existing Courses</h2>
            {courses.map((c) => (
              <div
                key={c.id}
                onClick={() => setSelectedCourseId(c.id)}
                className={`p-3 rounded-lg border cursor-pointer transition flex items-center justify-between gap-2 ${
                  selectedCourseId === c.id
                    ? 'border-nacos-emerald bg-nacos-emerald/5'
                    : 'border-dark-200 dark:border-dark-700'
                }`}
              >
                <div className="min-w-0">
                  <p className="font-medium text-sm text-dark-900 dark:text-white truncate">{c.title}</p>
                  <p className="text-xs text-dark-500">{c.track}</p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleCourseActive(c);
                  }}
                  className={`px-2 py-0.5 rounded text-xs font-medium ${
                    c.is_active
                      ? 'bg-nacos-emerald/15 text-nacos-emerald'
                      : 'bg-dark-200 dark:bg-dark-700 text-dark-500'
                  }`}
                >
                  {c.is_active ? 'Active' : 'Hidden'}
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-2 space-y-6">
          {selectedCourseId ? (
            <>
              <form onSubmit={handleCreateModule} className="card p-5 space-y-3">
                <h2 className="font-semibold text-dark-900 dark:text-white">Add Module to Selected Course</h2>
                <div className="grid sm:grid-cols-3 gap-3">
                  <input
                    type="number"
                    min={1}
                    required
                    placeholder="Week #"
                    value={moduleForm.week_number}
                    onChange={(e) => setModuleForm({ ...moduleForm, week_number: e.target.value })}
                    className="input text-sm"
                  />
                  <input
                    type="number"
                    min={1}
                    required
                    placeholder="Unlock Order"
                    value={moduleForm.unlock_order}
                    onChange={(e) => setModuleForm({ ...moduleForm, unlock_order: e.target.value })}
                    className="input text-sm"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Module Title"
                    value={moduleForm.title}
                    onChange={(e) => setModuleForm({ ...moduleForm, title: e.target.value })}
                    className="input text-sm"
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <input
                    type="url"
                    placeholder="YouTube Video URL (optional)"
                    value={moduleForm.youtube_url}
                    onChange={(e) => setModuleForm({ ...moduleForm, youtube_url: e.target.value })}
                    className="input text-sm"
                  />
                  <input
                    type="url"
                    placeholder="Google Drive Resource Link (optional)"
                    value={moduleForm.drive_link}
                    onChange={(e) => setModuleForm({ ...moduleForm, drive_link: e.target.value })}
                    className="input text-sm"
                  />
                </div>
                <textarea
                  rows={4}
                  placeholder="Lesson content (Markdown supported)"
                  value={moduleForm.content_markdown}
                  onChange={(e) => setModuleForm({ ...moduleForm, content_markdown: e.target.value })}
                  className="input w-full text-sm font-mono"
                />
                <label className="flex items-center gap-2 text-sm text-dark-700 dark:text-dark-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={moduleForm.requires_project}
                    onChange={(e) => setModuleForm({ ...moduleForm, requires_project: e.target.checked })}
                    className="rounded border-dark-300 text-nacos-emerald focus:ring-nacos-emerald"
                  />
                  Require Capstone Project Submission for this module
                </label>
                <button type="submit" disabled={saving} className="btn-primary !py-2 px-5 text-sm">
                  {saving ? 'Adding...' : 'Add Module'}
                </button>
              </form>

              <div className="card p-5 space-y-3">
                <h2 className="font-semibold text-dark-900 dark:text-white">Course Modules ({modules.length})</h2>
                {modules.length === 0 ? (
                  <p className="text-sm text-dark-500">No modules added yet.</p>
                ) : (
                  modules.map((mod) => (
                    <div key={mod.id} className="p-3 rounded-lg border border-dark-200 dark:border-dark-700 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-medium text-sm text-dark-900 dark:text-white">
                          #{mod.unlock_order} • Week {mod.week_number}: {mod.title}
                        </p>
                        {mod.requires_project && (
                          <span className="inline-block mt-1 px-2 py-0.5 rounded text-xs bg-nacos-gold/15 text-nacos-gold font-medium">
                            Capstone Submission Required
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteModule(mod.id)}
                        className="p-1.5 text-red-500 hover:bg-red-500/10 rounded"
                        title="Delete module"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </>
          ) : (
            <div className="card p-8 text-center text-dark-500">
              Create or select a course on the left to manage modules.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
