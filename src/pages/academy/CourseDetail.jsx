import { useParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { Play, FileText, Check, Clock } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

export default function CourseDetail() {
  const { courseId } = useParams();
  const { profile } = useAuth();
  const [course, setCourse] = useState(null);
  const [modules, setModules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentModule, setCurrentModule] = useState(null);
  const [currentLesson, setCurrentLesson] = useState(null);

  useEffect(() => {
    supabase.from('courses').select('*').eq('id', courseId).single().then(({ data }) => {
      setCourse(data);
    });
    supabase.from('modules').select('*').eq('course_id', courseId).order('unlock_order').then(({ data }) => {
      setModules(data || []);
      setLoading(false);
    });
  }, [courseId]);

  const canUnlock = (module) => {
    if (!currentModule) return module.unlock_order === 1;
    return module.unlock_order <= (currentModule.unlock_order || 0) + 1;
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {loading ? (
        <div className="flex flex-col items-center justify-center py-12">
          <div className="w-8 h-8 rounded-full bg-nacos-emerald animate-pulse" />
          <p className="mt-2 text-dark-600 dark:text-dark-300">Loading course...</p>
        </div>
      ) : course && (
        <>
          <div className="card p-6">
            <h1 className="font-bold text-2xl text-dark-900 dark:text-white mb-2">{course.title}</h1>
            <p className="text-dark-600 dark:text-dark-300">{course.description}</p>
            <div className="flex gap-4 mt-4 text-sm text-dark-500 dark:text-dark-400">
              <span>Track: {course.track}</span>
              <span>Duration: {course.duration_weeks} weeks</span>
            </div>
          </div>

          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              {modules.map((mod) => (
                <div key={mod.id} className="card p-4 cursor-pointer" onClick={() => setCurrentModule(mod)}>
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="font-semibold text-dark-900 dark:text-white">
                      Week {mod.week_number}: {mod.title}
                    </h3>
                    <span className="text-xs font-mono bg-dark-100 dark:bg-dark-700 px-2 py-1 rounded text-dark-600 dark:text-dark-300">
                      {mod.unlock_order}
                    </span>
                  </div>
                  <p className="text-dark-600 dark:text-dark-300 text-sm">
                    {mod.content_markdown?.slice(0, 100)}...
                  </p>
                </div>
              ))}
            </div>
            <div className="lg:col-span-1 card p-6 space-y-4">
              <h3 className="font-semibold text-dark-900 dark:text-white mb-4">Course Info</h3>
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
                <div className="pt-4 border-t border-dark-100 dark:border-dark-700">
                  <h4 className="font-semibold text-dark-900 dark:text-white mb-2">
                    {currentModule.title}
                  </h4>
                  <ReactMarkdown className="text-dark-600 dark:text-dark-300 text-sm">
                    {currentModule.content_markdown}
                  </ReactMarkdown>
                  {currentModule.youtube_url && (
                    <a href={currentModule.youtube_url} target="_blank" rel="noopener noreferrer" className="text-nacos-emerald text-sm mt-3 inline-block">
                      Watch on YouTube →
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}