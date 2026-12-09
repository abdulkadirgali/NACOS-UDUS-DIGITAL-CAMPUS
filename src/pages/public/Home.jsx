import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { supabase } from '../../lib/supabase';

export const DEFAULT_HOMEPAGE_BLOCKS = [
  { id: 'hero', type: 'hero', visible: true, kicker: 'NACOS UDUS / Digital campus', title: 'Your campus, in one place.', text: 'Timetables, class materials, practice exams and Academy courses for the NACOS UDUS community.', primary_label: 'Join the student portal', primary_url: '/student/register', secondary_label: 'Apply to the Academy', secondary_url: '/academy/apply', signin_label: 'Already registered? Sign in' },
  { id: 'community', type: 'text', visible: true, kicker: 'For our community', title: 'Built for students of computing at UDUS.', text: 'Computer Science, Software Engineering and Cybersecurity.' },
  { id: 'links', type: 'links', visible: true, kicker: 'What you can do', title: 'Made for campus life.', text: '' },
  { id: 'student', type: 'link', visible: true, kicker: '01', title: 'Student portal', text: 'Find your timetable, class links and course materials.', url: '/student/register' },
  { id: 'academy', type: 'link', visible: true, kicker: '02', title: 'NACOS Academy', text: 'Apply for courses and follow your learning progress.', url: '/academy/apply' },
  { id: 'cbt', type: 'link', visible: true, kicker: '03', title: 'CBT practice', text: 'Practise departmental and GST questions online.', url: '/cbt' },
  { id: 'executives', type: 'executives', visible: true, kicker: 'NACOS UDUS', title: 'Meet the executives', text: '', link_label: 'Executive directory' },
  { id: 'announcements', type: 'announcements', visible: true, kicker: 'From NACOS UDUS', title: 'Latest announcements', text: '', link_label: 'View all' },
];

export function HomepagePreview({ blocks }) {
  const [announcements, setAnnouncements] = useState(null);
  const [announcementError, setAnnouncementError] = useState(false);
  const [executives, setExecutives] = useState(null);
  const [executiveError, setExecutiveError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    supabase.from('announcements')
      .select('id, title, created_at, posted_by_name, posted_by_title, on_behalf_of_name, on_behalf_of_title')
      .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
      .order('is_pinned', { ascending: false }).order('created_at', { ascending: false }).limit(3)
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) setAnnouncementError(true);
        else setAnnouncements(data || []);
      });
    supabase.rpc('get_executive_directory').then(({ data, error }) => {
      if (cancelled) return;
      if (error) setExecutiveError(true);
      else setExecutives((data || []).filter((office) => office.holder_id));
    });
    return () => { cancelled = true; };
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-5 md:px-8">
      {blocks.filter((block) => block.visible).map((block) => {
        const heading = (
          <div>
            {block.kicker && <p className="text-xs uppercase tracking-[0.16em] font-bold text-nacos-emerald mb-3">{block.kicker}</p>}
            {block.title && <h2 className="font-display text-3xl md:text-4xl tracking-tight">{block.title}</h2>}
            {block.text && <p className="text-dark-600 dark:text-dark-300 mt-4 whitespace-pre-line">{block.text}</p>}
          </div>
        );
        if (block.type === 'hero') return (
          <section key={block.id} className="py-16 md:py-24">
            {block.kicker && <p className="text-xs font-bold uppercase tracking-[0.18em] text-nacos-emerald mb-6">{block.kicker}</p>}
            <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl font-semibold tracking-tight leading-[1.05] max-w-3xl">{block.title}</h1>
            <p className="text-lg md:text-xl text-dark-600 dark:text-dark-300 mt-7 max-w-xl whitespace-pre-line">{block.text}</p>
            <div className="flex flex-wrap gap-3 mt-9">
              {block.primary_label && <Link to={block.primary_url} className="btn-primary inline-flex items-center gap-3">{block.primary_label} <ArrowRight className="w-4 h-4" /></Link>}
              {block.secondary_label && <Link to={block.secondary_url} className="btn-secondary inline-flex items-center gap-3">{block.secondary_label} <ArrowRight className="w-4 h-4" /></Link>}
            </div>
            {block.signin_label && <p className="mt-6 text-sm"><Link to="/login" className="text-nacos-emerald underline">{block.signin_label}</Link></p>}
          </section>
        );
        if (block.type === 'link') return (
          <Link key={block.id} to={block.url} className="group grid grid-cols-[2rem_1fr_auto] gap-4 py-6 border-b border-dark-200 dark:border-dark-700 hover:text-nacos-emerald">
            <span className="text-xs font-semibold pt-1">{block.kicker}</span>
            <span><span className="block text-xl font-semibold">{block.title}</span><span className="block text-dark-600 dark:text-dark-300 mt-1">{block.text}</span></span>
            <ArrowRight className="w-5 h-5 mt-1" aria-hidden="true" />
          </Link>
        );
        if (block.type === 'text' || block.type === 'links') return (
          <section key={block.id} className="border-t border-dark-200 dark:border-dark-700 py-12 md:py-16">{heading}</section>
        );
        if (block.type === 'executives') return (
          <section key={block.id} className="border-t border-dark-200 dark:border-dark-700 py-12 md:py-16">
            <div className="flex items-end justify-between gap-4 mb-8">{heading}{block.link_label && <Link to="/executives" className="text-sm font-semibold text-nacos-emerald underline">{block.link_label}</Link>}</div>
            {executiveError ? <p role="status">The executive directory could not be loaded. Please try again later.</p>
              : !executives ? <p role="status">Loading executives...</p>
                : executives.length === 0 ? <p>No executives have been assigned yet.</p>
                  : <ul className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">{executives.map((office) => {
                    const photo = office.photo_url || office.avatar_url;
                    return <li key={office.office_id} className="border-t border-dark-200 dark:border-dark-700 pt-4">
                      {photo && <img src={photo} alt="" className="w-20 h-20 object-cover rounded-lg mb-3" />}
                      <p className="font-semibold">{office.holder_name}</p>
                      <p className="text-sm text-dark-600 dark:text-dark-300">{office.office_title}</p>
                    </li>;
                  })}</ul>}
          </section>
        );
        if (block.type === 'announcements') return (
          <section key={block.id} className="border-t border-dark-200 dark:border-dark-700 py-12 md:py-16">
            <div className="flex items-end justify-between gap-4 mb-8">{heading}{block.link_label && <Link to="/announcements" className="text-sm font-semibold text-nacos-emerald underline">{block.link_label}</Link>}</div>
            {announcementError ? <p role="status">Announcements could not be loaded. Please try again later.</p>
              : !announcements ? <p role="status">Loading announcements...</p>
                : announcements.length === 0 ? <p>No announcements yet.</p>
                  : <div className="grid md:grid-cols-3 gap-x-8">{announcements.map((announcement) => (
                    <Link to="/announcements" key={announcement.id} className="block py-5 border-t border-dark-200 dark:border-dark-700 hover:text-nacos-emerald">
                      <p className="text-xs text-dark-500 mb-2">{new Date(announcement.created_at).toLocaleDateString()}</p>
                      <h3 className="font-semibold text-lg">{announcement.title}</h3>
                      {announcement.posted_by_name && <p className="text-sm text-dark-600 dark:text-dark-300 mt-2">
                        Posted by {announcement.posted_by_name}{announcement.posted_by_title && `, ${announcement.posted_by_title}`}
                        {announcement.on_behalf_of_name && ` on behalf of ${announcement.on_behalf_of_name}, ${announcement.on_behalf_of_title}`}
                      </p>}
                    </Link>
                  ))}</div>}
          </section>
        );
        return null;
      })}
    </div>
  );
}

export default function Home() {
  const [blocks, setBlocks] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let cancelled = false;
    supabase.from('homepage_content').select('blocks').eq('id', 1).single().then(({ data, error: fetchError }) => {
      if (cancelled) return;
      if (fetchError) setError(fetchError.message);
      else setBlocks(data.blocks ?? DEFAULT_HOMEPAGE_BLOCKS);
    });
    return () => { cancelled = true; };
  }, []);
  if (error) return <p role="alert" className="max-w-7xl mx-auto p-8">The homepage could not be loaded. Please try again later.</p>;
  if (!blocks) return <p role="status" className="max-w-7xl mx-auto p-8">Loading homepage...</p>;
  return <HomepagePreview blocks={blocks} />;
}
