import { useEffect, useState, useCallback } from 'react';
import { Trophy, User } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import Alert from '../../components/common/Alert';

// Public name is "First L." to avoid exposing full names.
function toDisplayName(fullName = '') {
  const [first = 'Learner', ...rest] = fullName.trim().split(/\s+/);
  const last = rest[rest.length - 1];
  return last ? `${first} ${last.charAt(0).toUpperCase()}.` : first;
}

export default function AcademyLeaderboard() {
  const { user, profile } = useAuth();
  const [leaderboard, setLeaderboard] = useState([]);
  const [optedIn, setOptedIn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const [boardRes, mineRes] = await Promise.all([
      supabase.rpc('get_leaderboard'),
      supabase.from('leaderboard_optins').select('opted_in').eq('user_id', user.id).maybeSingle(),
    ]);
    if (boardRes.error) setError(boardRes.error.message);
    setLeaderboard(boardRes.data || []);
    setOptedIn(!!mineRes.data?.opted_in);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  const toggleOptIn = async () => {
    setSaving(true);
    setError('');
    const { error: upsertError } = await supabase.from('leaderboard_optins').upsert(
      {
        user_id: user.id,
        display_name: toDisplayName(profile?.full_name),
        opted_in: !optedIn,
      },
      { onConflict: 'user_id' }
    );
    if (upsertError) {
      setError(upsertError.message);
    } else {
      await load();
    }
    setSaving(false);
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">
          Leaderboard
        </h1>
        <div className="flex items-center gap-2 text-nacos-gold">
          <Trophy className="w-5 h-5" />
          <span className="text-sm font-semibold">Learners who opted in</span>
        </div>
      </div>

      <div className="card p-4 flex items-center justify-between gap-4">
        <p className="text-sm text-dark-600 dark:text-dark-300">
          {optedIn
            ? `You appear as "${toDisplayName(profile?.full_name)}".`
            : 'Join the leaderboard to show your progress. Only your first name and last initial are shown.'}
        </p>
        <button onClick={toggleOptIn} disabled={saving} className="btn-primary !px-4 !py-2 text-sm shrink-0 disabled:opacity-60">
          {optedIn ? 'Leave' : 'Join'}
        </button>
      </div>
      <Alert type="error">{error}</Alert>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-12">
          <div className="w-8 h-8 rounded-full bg-nacos-emerald animate-pulse" />
          <p className="mt-2 text-dark-600 dark:text-dark-300">Loading leaderboard...</p>
        </div>
      ) : (
        <div className="card">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-dark-100 dark:border-dark-700">
                  <th className="px-4 py-3 text-dark-500 dark:text-dark-400 text-sm font-semibold">#</th>
                  <th className="px-4 py-3 text-dark-500 dark:text-dark-400 text-sm font-semibold">Learner</th>
                  <th className="px-4 py-3 text-dark-500 dark:text-dark-400 text-sm font-semibold">Modules</th>
                  <th className="px-4 py-3 text-dark-500 dark:text-dark-400 text-sm font-semibold">Certificates</th>
                </tr>
              </thead>
              <tbody>
                {leaderboard.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-dark-500 dark:text-dark-400">
                      Nobody has joined yet.
                    </td>
                  </tr>
                )}
                {leaderboard.map((learner, i) => (
                  <tr key={`${learner.display_name}-${i}`} className="border-b border-dark-100 dark:border-dark-700">
                    <td className="px-4 py-3 text-dark-600 dark:text-dark-300 font-mono">#{i + 1}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-nacos-gold/10 flex items-center justify-center text-nacos-gold">
                          <User className="w-4 h-4" />
                        </div>
                        <span className="font-semibold text-dark-900 dark:text-white">{learner.display_name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-dark-600 dark:text-dark-300">{learner.modules_completed}</td>
                    <td className="px-4 py-3 text-dark-600 dark:text-dark-300">{learner.certificates}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
