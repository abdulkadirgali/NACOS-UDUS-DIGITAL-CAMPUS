import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Trophy, User } from 'lucide-react';

export default function AcademyLeaderboard() {
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.from('leaderboard_optins').select('*').eq('opted_in', true).order('created_at').then(({ data }) => {
      setLeaderboard(data || []);
      setLoading(false);
    });
  }, []);

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div className="flex justify-between items-center">
        <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">
          Opt-In Leaderboard
        </h1>
        <div className="flex items-center gap-2 text-nacos-gold">
          <Trophy className="w-5 h-5" />
          <span className="text-sm font-semibold">Learners who opted in</span>
        </div>
      </div>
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
                  <th className="px-4 py-3 text-dark-500 dark:text-dark-400 text-sm font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {leaderboard.map((learner, i) => (
                  <tr key={learner.id} className="border-b border-dark-100 dark:border-dark-700">
                    <td className="px-4 py-3 text-dark-600 dark:text-dark-300 font-mono">#{i + 1}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-nacos-gold/10 flex items-center justify-center text-nacos-gold">
                          <User className="w-4 h-4" />
                        </div>
                        <span className="font-semibold text-dark-900 dark:text-white">{learner.display_name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-dark-600 dark:text-dark-300">Opted In</td>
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