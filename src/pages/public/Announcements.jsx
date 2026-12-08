import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';

export default function Announcements() {
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from('announcements')
      .select('*')
      .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        setAnnouncements(data || []);
        setLoading(false);
      });
  }, []);

  return (
    <div className="px-4 py-12 md:px-6 lg:px-8">
      <h1 className="font-display text-3xl md:text-5xl font-bold text-dark-900 dark:text-white mb-8">
        Announcements
      </h1>
      <div className="max-w-3xl mx-auto space-y-4">
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-8 h-8 rounded-full bg-nacos-emerald animate-pulse" />
          </div>
        ) : announcements.length === 0 ? (
          <div className="card p-8 text-center text-dark-500 dark:text-dark-400">
            No announcements yet. Check back soon.
          </div>
        ) : (
          announcements.map((a) => (
            <div key={a.id} className="card">
              {a.is_pinned && (
                <span className="inline-block px-2 py-1 bg-nacos-emerald/10 text-nacos-emerald text-xs font-bold rounded mb-2">
                  Pinned
                </span>
              )}
              <h3 className="font-bold text-dark-900 dark:text-white">{a.title}</h3>
              <p className="text-dark-600 dark:text-dark-300 mt-2 whitespace-pre-line">{a.content}</p>
              <p className="text-xs text-dark-400 dark:text-dark-500 mt-3">
                {new Date(a.created_at).toLocaleDateString()}
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
