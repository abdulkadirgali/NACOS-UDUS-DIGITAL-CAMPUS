import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { User, ShieldCheck, Edit } from 'lucide-react';

export default function ExecutiveManager() {
  const [executives, setExecutives] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from('executive_offices')
      .select('*')
      .order('office_rank')
      .then(({ data }) => {
        setExecutives(data || []);
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <div className="w-8 h-8 rounded-full bg-nacos-emerald animate-pulse" />
        <p className="mt-2 text-dark-600 dark:text-dark-300">Loading executives...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">
        Executive Office Manager
      </h1>
      <div className="card">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-dark-100 dark:border-dark-700">
                <th className="px-4 py-3 text-dark-500 dark:text-dark-400 text-sm font-semibold">Rank</th>
                <th className="px-4 py-3 text-dark-500 dark:text-dark-400 text-sm font-semibold">Office</th>
                <th className="px-4 py-3 text-dark-500 dark:text-dark-400 text-sm font-semibold">Holder</th>
                <th className="px-4 py-3 text-dark-500 dark:text-dark-400 text-sm font-semibold">Status</th>
                <th className="px-4 py-3 text-dark-500 dark:text-dark-400 text-sm font-semibold">Action</th>
              </tr>
            </thead>
            <tbody>
              {executives.map((office) => (
                <tr key={office.id} className="border-b border-dark-100 dark:border-dark-700">
                  <td className="px-4 py-3 font-mono text-dark-600 dark:text-dark-300">{office.office_rank}</td>
                  <td className="px-4 py-3 font-semibold text-dark-900 dark:text-white">{office.office_title}</td>
                  <td className="px-4 py-3 text-dark-600 dark:text-dark-300">
                    {office.holder_user_id ? 'Assigned' : 'Vacant'}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 rounded text-xs font-semibold ${
                      office.is_active ? 'bg-nacos-emerald/10 text-nacos-emerald' : 'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400'
                    }`}>
                      {office.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <button className="text-nacos-emerald hover:underline text-sm">
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}