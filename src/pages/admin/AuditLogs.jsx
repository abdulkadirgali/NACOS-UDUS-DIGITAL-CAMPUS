import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import Alert from '../../components/common/Alert';

export default function AuditLogs() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    supabase
      .from('security_events')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100)
      .then(({ data, error: fetchError }) => {
        if (fetchError) setError(fetchError.message);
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

  const th = 'px-4 py-3 text-dark-500 dark:text-dark-400 text-sm font-semibold';
  const td = 'px-4 py-3 text-dark-600 dark:text-dark-300';

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">
        Immutable Audit Log
      </h1>
      <p className="text-dark-600 dark:text-dark-300">
        All security events and profile changes are permanently logged.
      </p>
      <Alert type="error">{error}</Alert>
      <div className="card overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-dark-100 dark:border-dark-700">
              <th className={th}>Time</th>
              <th className={th}>Event</th>
              <th className={th}>User</th>
              <th className={th}>Details</th>
            </tr>
          </thead>
          <tbody>
            {events.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-dark-500 dark:text-dark-400">No events yet.</td>
              </tr>
            )}
            {events.map((e) => (
              <tr key={e.id} className="border-b border-dark-100 dark:border-dark-700">
                <td className={`${td} font-mono text-xs whitespace-nowrap`}>{new Date(e.created_at).toLocaleString()}</td>
                <td className={`${td} text-sm`}>{e.event_type}</td>
                <td className={`${td} text-xs font-mono`}>{e.user_id || 'System'}</td>
                <td className={`${td} text-xs break-all`}>{e.details ? JSON.stringify(e.details) : '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
