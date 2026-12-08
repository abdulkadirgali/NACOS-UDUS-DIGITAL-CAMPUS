import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { supabase } from '../../lib/supabase';

const sections = [
  { number: '01', title: 'Student portal', description: 'Find your timetable, class links and course materials.', to: '/student/register' },
  { number: '02', title: 'NACOS Academy', description: 'Apply for courses and follow your learning progress.', to: '/academy/apply' },
  { number: '03', title: 'CBT practice', description: 'Practise departmental and GST questions online.', to: '/cbt' },
];

export default function Home() {
  const [announcements, setAnnouncements] = useState(null);
  const [announcementError, setAnnouncementError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    supabase
      .from('announcements')
      .select('id, title, created_at')
      .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(3)
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          setAnnouncementError(true);
          return;
        }
        setAnnouncements(data || []);
      });
    return () => { cancelled = true; };
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-5 md:px-8">
      <section className="grid gap-10 lg:grid-cols-[minmax(0,1.5fr)_minmax(16rem,0.5fr)] lg:gap-16 py-16 md:py-24 lg:py-28">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-nacos-emerald mb-6">
            NACOS UDUS / Digital campus
          </p>
          <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl font-semibold tracking-tight leading-[1.05] text-dark-900 dark:text-white max-w-3xl">
            Your campus, in one place.
          </h1>
          <p className="text-lg md:text-xl text-dark-600 dark:text-dark-300 mt-7 max-w-xl leading-relaxed">
            Timetables, class materials, practice exams and Academy courses for the NACOS UDUS community.
          </p>
          <div className="flex flex-wrap gap-3 mt-9">
            <Link to="/student/register" className="btn-primary inline-flex items-center gap-3">
              Join the student portal <ArrowRight className="w-4 h-4" />
            </Link>
            <Link to="/academy/apply" className="inline-flex items-center gap-3 px-5 py-3 font-semibold text-dark-900 dark:text-white border border-dark-300 dark:border-dark-600 rounded-xl hover:border-nacos-emerald transition-colors duration-200">
              Apply to the Academy <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <p className="mt-6 text-sm text-dark-600 dark:text-dark-300">
            Already registered? <Link to="/login" className="text-nacos-emerald font-semibold underline underline-offset-4">Sign in</Link>
          </p>
        </div>
        <div className="lg:mt-auto border-t-2 border-nacos-emerald pt-5 max-w-sm">
          <p className="text-xs uppercase tracking-[0.16em] font-bold text-dark-500 dark:text-dark-400">For our community</p>
          <p className="font-display text-2xl leading-snug mt-3 text-dark-900 dark:text-white">
            Built for students of computing at UDUS.
          </p>
          <p className="mt-4 text-dark-600 dark:text-dark-300">
            Computer Science, Software Engineering and Cybersecurity.
          </p>
        </div>
      </section>

      <section className="border-t border-dark-200 dark:border-dark-700 py-12 md:py-16">
        <div className="grid md:grid-cols-[1fr_2fr] gap-8 md:gap-16">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] font-bold text-nacos-emerald mb-3">What you can do</p>
            <h2 className="font-display text-3xl md:text-4xl tracking-tight">Made for campus life.</h2>
          </div>
          <div>
            {sections.map((item) => (
              <Link key={item.number} to={item.to} className="group grid grid-cols-[2rem_1fr_auto] gap-4 py-6 border-b border-dark-200 dark:border-dark-700 hover:text-nacos-emerald transition-colors duration-200">
                <span className="text-xs font-semibold text-dark-500 dark:text-dark-400 pt-1">{item.number}</span>
                <span>
                  <span className="block text-xl font-semibold">{item.title}</span>
                  <span className="block text-dark-600 dark:text-dark-300 mt-1">{item.description}</span>
                </span>
                <ArrowRight className="w-5 h-5 mt-1" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-dark-200 dark:border-dark-700 py-12 md:py-16">
        <div className="flex items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] font-bold text-nacos-emerald mb-3">From NACOS UDUS</p>
            <h2 className="font-display text-3xl md:text-4xl tracking-tight">Latest announcements</h2>
          </div>
          <Link to="/announcements" className="text-sm font-semibold text-nacos-emerald underline underline-offset-4">View all</Link>
        </div>
        {announcementError ? (
          <p className="text-dark-600 dark:text-dark-300" role="status">Announcements could not be loaded. Please try again later.</p>
        ) : !announcements ? (
          <p className="text-dark-600 dark:text-dark-300" role="status">Loading announcements...</p>
        ) : announcements.length === 0 ? (
          <p className="text-dark-600 dark:text-dark-300">No announcements yet.</p>
        ) : (
          <div className="grid md:grid-cols-3 gap-x-8">
            {announcements.map((announcement) => (
              <Link to="/announcements" key={announcement.id} className="block py-5 border-t border-dark-200 dark:border-dark-700 hover:text-nacos-emerald transition-colors duration-200">
                <p className="text-xs text-dark-500 dark:text-dark-400 mb-2">{new Date(announcement.created_at).toLocaleDateString()}</p>
                <h3 className="font-semibold text-lg">{announcement.title}</h3>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
