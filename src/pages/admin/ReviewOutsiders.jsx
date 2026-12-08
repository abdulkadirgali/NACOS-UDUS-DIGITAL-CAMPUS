import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { User, Clock, Check, X } from 'lucide-react';

export default function ReviewOutsiders() {
  const [apps, setApps] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from('academy_applications')
      .select('*')
      .eq('status', 'pending')
      .order('created_at', { ascending: true })
      .then(({ data }) => {
        setApps(data || []);
        setLoading(false);
      });
  }, []);

  const review = async (id, approve) => {
    const { error } = await supabase
      .from('academy_applications')
      .update({ status: approve ? 'approved' : 'rejected', reviewed_at: new Date().toISOString() })
      .eq('id', id);
    if (!error) {
      setApps(apps.filter((a) => a.id !== id));
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <div className="w-8 h-8 rounded-full bg-nacos-gold animate-pulse" />
        <p className="mt-2 text-dark-600 dark:text-dark-300">Loading applications...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">
        Outsider Application Review
      </h1>
      <p className="text-dark-600 dark:text-dark-300">
        Review NACOS Academy applications from external learners.
      </p>
      {apps.length === 0 ? (
        <div className="card p-8 text-center">
          <p className="text-dark-500 dark:text-dark-400">No pending applications.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {apps.map((app) => (
            <div key={app.id} className="card p-4 flex justify-between items-start">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-8 h-8 rounded-full bg-nacos-gold/10 flex items-center justify-center text-nacos-gold">
                    <User className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-dark-900 dark:text-white">{app.full_name}</h3>
                    <span className="text-xs font-mono text-dark-600 dark:text-dark-300 block">{app.email}</span>
                    <span className="text-xs font-mono text-dark-600 dark:text-dark-300 block">{app.phone}</span>
                  </div>
                </div>
                <p className="text-dark-600 dark:text-dark-300 text-sm mb-2">
                  Track: {app.track_slug}
                </p>
                <p className="text-dark-600 dark:text-dark-300 text-sm line-clamp-2">
                  {app.learning_goal}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => review(app.id, true)}
                  className="px-4 py-2 bg-nacos-emerald text-white rounded-lg text-sm font-semibold hover:bg-emerald-700"
                >
                  Approve
                </button>
                <button
                  onClick={() => review(app.id, false)}
                  className="px-4 py-2 bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded-lg text-sm font-semibold hover:bg-red-200 dark:hover:bg-red-800"
                >
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}