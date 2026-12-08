import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { GraduationCap, Play, FileText } from 'lucide-react';

export default function AcademyCourses() {
  const { profile } = useAuth();
  const [courses, setCourses] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.from('courses').select('*').eq('is_active', true).then(({ data }) => {
      setCourses(data || []);
    });
    if (profile?.id) {
      supabase.from('enrollments').select('*').eq('user_id', profile.id).then(({ data }) => {
        setEnrollments(data || []);
        setLoading(false);
      });
    } else {
      setLoading(false);
    }
  }, [profile]);

  const isEnrolled = (courseId) => enrollments.some((e) => e.course_id === courseId);

  const enroll = async (courseId) => {
    await supabase.from('enrollments').insert({ user_id: profile.id, course_id: courseId });
    setEnrollments([...enrollments, { user_id: profile.id, course_id: courseId }]);
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">
        NACOS Academy Courses
      </h1>
      {loading ? (
        <div className="flex flex-col items-center justify-center py-12">
          <div className="w-8 h-8 rounded-full bg-nacos-emerald animate-pulse" />
          <p className="mt-2 text-dark-600 dark:text-dark-300">Loading courses...</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {courses.map((course) => {
            const enrolled = isEnrolled(course.id);
            return (
              <div key={course.id} className="card">
                <div className="p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h3 className="font-bold text-dark-900 dark:text-white text-lg">{course.title}</h3>
                      <span className="text-xs font-mono bg-dark-100 dark:bg-dark-700 px-2 py-1 rounded text-dark-600 dark:text-dark-300">
                        {course.track}
                      </span>
                    </div>
                    <span className="text-xs font-semibold bg-nacos-gold/10 text-nacos-goldDark px-2 py-1 rounded">
                      {course.duration_weeks} weeks
                    </span>
                  </div>
                  <p className="text-dark-600 dark:text-dark-300 text-sm mb-4">{course.description}</p>
                  {enrolled ? (
                    <a
                      href={`/academy/courses/${course.id}`}
                      className="w-full py-3 bg-nacos-emerald text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 transition-colors"
                    >
                      Open Course
                    </a>
                  ) : (
                    <button
                      onClick={() => enroll(course.id)}
                      className="w-full py-3 bg-nacos-gold text-white rounded-lg text-sm font-semibold hover:bg-amber-700 transition-colors"
                    >
                      Enroll (Free)
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}