import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useFeatureFlags } from '../../hooks/useFeatureFlags';
import Alert from '../../components/common/Alert';

export default function AcademyCourses() {
  const { user } = useAuth();
  const { isEnabled } = useFeatureFlags();
  const [courses, setCourses] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return undefined;
    let cancelled = false;
    Promise.all([
      supabase.from('courses').select('*').eq('is_active', true).order('title'),
      supabase.from('enrollments').select('*').eq('user_id', user.id),
    ]).then(([coursesRes, enrollRes]) => {
      if (cancelled) return;
      const failure = coursesRes.error || enrollRes.error;
      if (failure) setError(failure.message);
      setCourses(coursesRes.data || []);
      setEnrollments(enrollRes.data || []);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const isEnrolled = (courseId) => enrollments.some((e) => e.course_id === courseId);
  const enrollmentOpen = isEnabled('academy_enrollment');

  const enroll = async (courseId) => {
    setBusyId(courseId);
    setError('');
    const { data, error: insertError } = await supabase
      .from('enrollments')
      .insert({ user_id: user.id, course_id: courseId })
      .select()
      .single();
    setBusyId(null);
    if (insertError) {
      setError(insertError.message);
      return;
    }
    setEnrollments((prev) => [...prev, data]);
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">
        NACOS Academy Courses
      </h1>
      <Alert type="error">{error}</Alert>
      {!enrollmentOpen && <Alert type="info">New enrollments are temporarily closed.</Alert>}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-12">
          <div className="w-8 h-8 rounded-full bg-nacos-emerald animate-pulse" />
          <p className="mt-2 text-dark-600 dark:text-dark-300">Loading courses...</p>
        </div>
      ) : courses.length === 0 ? (
        <div className="card p-8 text-center text-dark-500 dark:text-dark-400">
          No courses available yet.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {courses.map((course) => {
            const enrolled = isEnrolled(course.id);
            return (
              <div key={course.id} className="card flex flex-col">
                <div className="flex items-start justify-between mb-4 gap-2">
                  <div>
                    <h3 className="font-bold text-dark-900 dark:text-white text-lg">{course.title}</h3>
                    <span className="text-xs font-mono bg-dark-100 dark:bg-dark-700 px-2 py-1 rounded text-dark-600 dark:text-dark-300">
                      {course.track}
                    </span>
                  </div>
                  <span className="text-xs font-semibold bg-nacos-gold/10 text-nacos-goldDark px-2 py-1 rounded whitespace-nowrap">
                    {course.duration_weeks} weeks
                  </span>
                </div>
                <p className="text-dark-600 dark:text-dark-300 text-sm mb-4 flex-1">{course.description}</p>
                {enrolled ? (
                  <Link
                    to={`/academy/courses/${course.id}`}
                    className="block w-full py-3 bg-nacos-emerald text-white text-center rounded-lg text-sm font-semibold hover:bg-nacos-emeraldDark transition-colors"
                  >
                    Open Course
                  </Link>
                ) : (
                  <button
                    onClick={() => enroll(course.id)}
                    disabled={busyId === course.id || !enrollmentOpen}
                    className="w-full py-3 bg-nacos-gold text-white rounded-lg text-sm font-semibold hover:bg-nacos-goldDark transition-colors disabled:opacity-60"
                  >
                    {busyId === course.id ? 'Enrolling...' : 'Enroll (Free)'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
