import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, GraduationCap, ShieldCheck, Users } from 'lucide-react';
import { supabase } from '../../lib/supabase';

export default function Home() {
  const [announcements, setAnnouncements] = useState([]);

  useEffect(() => {
    supabase
      .from('announcements')
      .select('id, title, created_at')
      .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(3)
      .then(({ data }) => setAnnouncements(data || []));
  }, []);

  return (
    <div className="space-y-12">
      <section className="px-4 py-12 md:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="font-display text-4xl md:text-6xl font-bold text-dark-900 dark:text-white mb-6 text-balance">
            NACOS UDUS Digital Campus
          </h1>
          <p className="text-lg text-dark-600 dark:text-dark-300 mb-8 max-w-2xl mx-auto leading-relaxed">
            The official digital hub for the National Association of Computer Science Students,
            University of UDUS. Student portal, NACOS Academy, CBT practice, and campus tools —
            built for verified NACOS UDUS students.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              to="/student/register"
              className="px-8 py-4 bg-nacos-emerald text-white rounded-xl font-bold text-lg hover:bg-emerald-700 transition-all shadow-lg shadow-emerald/20"
            >
              Student Portal <ArrowRight className="w-5 h-5 ml-2 inline" />
            </Link>
            <Link
              to="/academy/apply"
              className="px-8 py-4 bg-nacos-gold text-white rounded-xl font-bold text-lg hover:bg-amber-700 transition-all shadow-lg shadow-gold/20"
            >
              Apply to Academy <ArrowRight className="w-5 h-5 ml-2 inline" />
            </Link>
          </div>
          <p className="mt-6 text-sm text-dark-500 dark:text-dark-400 text-center">
            Already have an account?{' '}
            <Link to="/login" className="text-nacos-emerald hover:underline font-medium">Sign in</Link>
          </p>
        </div>
      </section>

      <section className="px-4 py-12 bg-dark-50 dark:bg-dark-800">
        <div className="max-w-7xl mx-auto">
          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                title: 'Student Portal',
                desc: 'Verified UDUS student dashboard with timetable, CGPA calculator, class links, and complaints.',
                icon: <Users className="w-6 h-6 text-nacos-emerald" />,
              },
              {
                title: 'NACOS Academy',
                desc: 'Hybrid self-paced courses with 70% mastery gate and verifiable certificates.',
                icon: <GraduationCap className="w-6 h-6 text-nacos-gold" />,
              },
              {
                title: 'CBT Practice',
                desc: 'Timed departmental and GST practice exams with secure anti-cheating scoring.',
                icon: <ShieldCheck className="w-6 h-6 text-dark-600 dark:text-dark-400" />,
              },
            ].map((item, idx) => (
              <div key={idx} className="card">
                <div className="w-12 h-12 bg-nacos-emerald/10 rounded-xl flex items-center justify-center mb-4">
                  {item.icon}
                </div>
                <h3 className="text-xl font-semibold text-dark-900 dark:text-white mb-2">{item.title}</h3>
                <p className="text-dark-600 dark:text-dark-300 text-sm">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 py-12">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-2xl font-bold text-dark-900 dark:text-white mb-8">Recent Announcements</h2>
          {announcements.length === 0 ? (
            <p className="text-dark-500 dark:text-dark-400">No announcements yet.</p>
          ) : (
            <div className="grid md:grid-cols-3 gap-4">
              {announcements.map((a) => (
                <Link to="/announcements" key={a.id} className="card">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 shrink-0 rounded-full bg-nacos-gold/10 flex items-center justify-center text-nacos-gold">
                      <span className="text-xs font-bold">A</span>
                    </div>
                    <div>
                      <h4 className="font-semibold text-dark-900 dark:text-white">{a.title}</h4>
                      <p className="text-xs text-dark-500 dark:text-dark-400 mt-1">
                        {new Date(a.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}