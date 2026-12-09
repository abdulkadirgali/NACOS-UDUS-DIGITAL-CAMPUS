import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import Alert from '../../components/common/Alert';

const FIELD_LABELS = {
  name: 'Name',
  role: 'Role',
  status: 'Status',
  department: 'Department',
  level: 'Level',
};

function describeEvent(event) {
  if (event.event_type === 'profile_deleted') return 'Profile deleted';
  if (event.event_type === 'profile_created') return 'Profile created';
  if (event.event_type === 'executive_assignment_changed') {
    return `Office holder: ${event.details?.old_holder || 'Vacant'} → ${event.details?.new_holder || 'Vacant'}`;
  }
  if (event.event_type !== 'profile_updated') return event.event_type.replace(/_/g, ' ');

  const details = event.details || {};
  const changes = Object.entries(FIELD_LABELS)
    .filter(([key]) => Object.hasOwn(details, `old_${key}`) && Object.hasOwn(details, `new_${key}`)
      && details[`old_${key}`] !== details[`new_${key}`])
    .map(([key, label]) => `${label}: ${details[`old_${key}`] ?? 'not set'} → ${details[`new_${key}`] ?? 'not set'}`);
  return changes.length ? changes.join('; ') : 'Profile updated (other fields)';
}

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
        Audit Log
      </h1>
      <p className="text-dark-600 dark:text-dark-300">
        Profile, homepage, announcement and executive changes are recorded here. Older entries may not include who made the change.
      </p>
      <Alert type="error">{error}</Alert>
      <div className="card overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-dark-100 dark:border-dark-700">
              <th className={th}>Time</th>
              <th className={th}>Action</th>
              <th className={th}>Target</th>
              <th className={th}>Changed by</th>
            </tr>
          </thead>
          <tbody>
            {!error && events.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-dark-500 dark:text-dark-400">No events yet.</td>
              </tr>
            )}
            {events.map((e) => (
              <tr key={e.id} className="border-b border-dark-100 dark:border-dark-700">
                <td className={`${td} font-mono text-xs whitespace-nowrap`}>{new Date(e.created_at).toLocaleString()}</td>
                <td className={`${td} text-sm`}>{describeEvent(e)}</td>
                <td className={`${td} text-sm`}>{e.subject_name || (e.event_type === 'homepage_published' ? 'Homepage' : e.user_id || 'Unknown')}</td>
                <td className={`${td} text-sm`}>{e.actor_name || (e.actor_id ? 'Unknown user' : 'Not recorded / system')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
