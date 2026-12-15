import { useParams, Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { Play, FileText, Check, Clock, Lock } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import Alert from '../../components/common/Alert';
import ProjectSubmissionBox from '../../components/academy/ProjectSubmissionBox';

const markdownStyles =
  'text-dark-600 dark:text-dark-300 text-sm space-y-2 [&_h1]:text-lg [&_h1]:font-bold [&_h2]:font-semibold [&_h2]:text-base [&_a]:text-nacos-emerald [&_a]:underline [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_code]:font-mono [&_code]:text-xs [&_pre]:overflow-x-auto';

const safeUrl = (url) => (/^https?:\/\//i.test(url || '') ? url : null);

export default function CourseDetail() {
  const { courseId } = useParams();
  const { user } = useAuth();
  const [course, setCourse] = useState(null);
  const [modules, setModules] = useState([]);
  const [enrollment, setEnrollment] = useState(null);
  const [completed, setCompleted] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [currentModule, setCurrentModule] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return undefined;
    let cancelled = false;
    setLoading(true);
    (async () => {
      const [courseRes, enrollRes] = await Promise.all([
        supabase.from('courses').select('*').eq('id', courseId).maybeSingle(),
        supabase.from('enrollments').select('*').eq('course_id', courseId).eq('user_id', user.id).maybeSingle(),
      ]);
      if (cancelled) return;
      setCourse(courseRes.data);
      setEnrollment(enrollRes.data);

      if (enrollRes.data) {
        const [modRes, doneRes] = await Promise.all([
          supabase.from('modules').select('*').eq('course_id', courseId).order('unlock_order'),
          supabase.from('module_completions').select('module_id').eq('enrollment_id', enrollRes.data.id),
        ]);
        if (cancelled) return;
        if (modRes.error) setError(modRes.error.message);
        setModules(modRes.data || []);
        setCompleted(new Set((doneRes.data || []).map((c) => c.module_id)));
      }
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [courseId, user]);

  // A module unlocks once the previous one (by unlock_order) is completed.
  const isUnlocked = (index) => index === 0 || completed.has(modules[index - 1].id);

  const markComplete = async (module) => {
    setSaving(true);
    setError('');
    const { error: insertError } = await supabase
      .from('module_completions')
      .insert({ enrollment_id: enrollment.id, module_id: module.id });
    setSaving(false);
    if (insertError && insertError.code !== '23505') {
      setError(insertError.message);
      return;
    }
    setCompleted((prev) => new Set(prev).add(module.id));
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <div className="w-8 h-8 rounded-full bg-nacos-emerald animate-pulse" />
        <p className="mt-2 text-dark-600 dark:text-dark-300">Loading course...</p>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="card p-8 text-center max-w-md mx-auto">
        <p className="text-dark-600 dark:text-dark-300 mb-4">Course not found.</p>
        <Link to="/academy/courses" className="text-nacos-emerald hover:underline">Back to courses</Link>
      </div>
    );
  }

  if (!enrollment) {
    return (
      <div className="card p-8 text-center max-w-md mx-auto">
        <h2 className="font-bold text-dark-900 dark:text-white mb-2">{course.title}</h2>
        <p className="text-dark-600 dark:text-dark-300 mb-4">Enroll in this course to access its modules.</p>
        <Link to="/academy/courses" className="btn-primary inline-block">Go to courses</Link>
      </div>
    );
  }

  const progress = modules.length ? Math.round((completed.size / modules.length) * 100) : 0;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="card p-6">
        <h1 className="font-bold text-2xl text-dark-900 dark:text-white mb-2">{course.title}</h1>
        <p className="text-dark-600 dark:text-dark-300">{course.description}</p>
        <div className="flex gap-4 mt-4 text-sm text-dark-500 dark:text-dark-400">
          <span>Track: {course.track}</span>
          <span>Duration: {course.duration_weeks} weeks</span>
        </div>
        <div className="mt-4">
          <div className="flex justify-between text-xs text-dark-500 dark:text-dark-400 mb-1">
            <span>Progress</span>
            <span>{completed.size}/{modules.length} modules • {progress}%</span>
          </div>
          <div className="h-2 rounded-full bg-dark-100 dark:bg-dark-700 overflow-hidden">
            <div className="h-full bg-nacos-emerald transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>
      </div>

      <Alert type="error">{error}</Alert>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          {modules.map((mod, index) => {
            const unlocked = isUnlocked(index);
            const done = completed.has(mod.id);
            return (
              <button
                key={mod.id}
                type="button"
                disabled={!unlocked}
                onClick={() => setCurrentModule(mod)}
                className={`card p-4 w-full text-left ${unlocked ? 'cursor-pointer' : 'opacity-60 cursor-not-allowed'} ${currentModule?.id === mod.id ? 'ring-2 ring-nacos-emerald' : ''}`}
              >
                <div className="flex justify-between items-start mb-2 gap-2">
                  <h3 className="font-semibold text-dark-900 dark:text-white">
                    Week {mod.week_number}: {mod.title}
                  </h3>
                  {done ? (
                    <Check className="w-4 h-4 text-nacos-emerald shrink-0" />
                  ) : !unlocked ? (
                    <Lock className="w-4 h-4 text-dark-400 shrink-0" />
                  ) : null}
                </div>
                {unlocked && mod.content_markdown && (
                  <p className="text-dark-600 dark:text-dark-300 text-sm">
                    {mod.content_markdown.replace(/[#*`>_-]/g, '').slice(0, 100)}...
                  </p>
                )}
              </button>
            );
          })}
          {modules.length === 0 && (
            <div className="card p-6 text-center text-dark-500 dark:text-dark-400">No modules yet.</div>
          )}
        </div>

        <div className="lg:col-span-1 card p-6 space-y-4 self-start">
          <h3 className="font-semibold text-dark-900 dark:text-white">Course Info</h3>
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <Clock className="w-4 h-4 text-nacos-gold" />
              <span className="text-sm text-dark-600 dark:text-dark-300">{course.duration_weeks} weeks</span>
            </div>
            <div className="flex items-center gap-3">
              <Play className="w-4 h-4 text-nacos-emerald" />
              <span className="text-sm text-dark-600 dark:text-dark-300">Video lessons available</span>
            </div>
            <div className="flex items-center gap-3">
              <FileText className="w-4 h-4 text-dark-500 dark:text-dark-400" />
              <span className="text-sm text-dark-600 dark:text-dark-300">Markdown lessons</span>
            </div>
          </div>

          {currentModule && (
            <div className="pt-4 border-t border-dark-100 dark:border-dark-700 space-y-3">
              <h4 className="font-semibold text-dark-900 dark:text-white">{currentModule.title}</h4>
              <div className={markdownStyles}>
                <ReactMarkdown>{currentModule.content_markdown || ''}</ReactMarkdown>
              </div>
              {safeUrl(currentModule.youtube_url) && (
                <a href={safeUrl(currentModule.youtube_url)} target="_blank" rel="noopener noreferrer" className="text-nacos-emerald text-sm block">
                  Watch on YouTube →
                </a>
              )}
              {safeUrl(currentModule.drive_link) && (
                <a href={safeUrl(currentModule.drive_link)} target="_blank" rel="noopener noreferrer" className="text-nacos-emerald text-sm block">
                  Open resources →
                </a>
              )}
              {!completed.has(currentModule.id) && (
                currentModule.requires_project ? (
                  <ProjectSubmissionBox
                    enrollmentId={enrollment.id}
                    moduleId={currentModule.id}
                    onApproved={(modId) => setCompleted((prev) => new Set(prev).add(modId))}
                  />
                ) : (
                  <button
                    onClick={() => markComplete(currentModule)}
                    disabled={saving}
                    className="btn-primary w-full !py-2 text-sm disabled:opacity-60"
                  >
                    {saving ? 'Saving...' : 'Mark as complete'}
                  </button>
                )
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
