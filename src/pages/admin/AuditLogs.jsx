import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { ShieldAlert, User, Clock } from 'lucide-react';

export default function AuditLogs() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from('security_events')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100)
      .then(({ data }) => {
        setEvents(data || []);
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <div className="w-8 h-8 rounded-full bg-nacos-emerald animate-pulse" />
        <p className="mt-2 text-dark-600 dark:text-dark-300">Loading audit log...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">
        Immutable Audit Log
      </h1>
      <p className="text-dark-600 dark:text-dark-300">
        All security events and profile changes are permanently logged.
      </p>
      <div className="card overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-dark-100 dark:border-dark-700">
              <th className="px-4 py-3 text-dark-500 dark:text-dark-400 text-sm font-semibold">Time</th>
              <th className="px-4 py-3 text-dark-500 dark:text-dark-400 text-sm font-semibold">Event</th>
              <th className="px-4 py-3 text-dark-500 dark:text-dark-400 text-sm font-semibold">User</th>
              <th className="px-4 py-3 text-dark-500 dark:text-dark-400 text-sm font-semibold">Details</th>
            </tr>
          </thead>
          <tbody>
            {events.map((e) => (
              <tr key={e.id} className="border-b border-dark-100 dark:border-dark-700">
                <td className="px-4 py-3 font-mono text-xs text-dark-600 dark:text-dark-300">
                  {new Date(e.created_at).toLocaleString()}
                </td>
                <td className="px-4 py-3 text-dark-600 dark:text-dark-300 text-sm">{e.event_type}</td>
                <td className="px-4 py-3 text-dark-600 dark:text-dark-300 text-sm">{e.user_id || 'System'}</td>
                <td className="px-4 py-3 text-dark-600 dark:text-dark-300 text-xs">
                  {e.details ? JSON.stringify(e.details) : '-'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}