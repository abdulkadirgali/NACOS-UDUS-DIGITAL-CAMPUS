import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import Alert from '../../components/common/Alert';

const STATUSES = ['open', 'in_progress', 'resolved', 'closed'];
const BADGE = {
  open: 'bg-nacos-gold/10 text-nacos-goldDark',
  in_progress: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300',
  resolved: 'bg-nacos-emerald/10 text-nacos-emerald',
  closed: 'bg-dark-100 dark:bg-dark-700 text-dark-600 dark:text-dark-300',
};
const pretty = (s) => s.replace('_', ' ');

function Ticket({ ticket, onSaved, onError, userId }) {
  const [response, setResponse] = useState(ticket.response || '');
  const [status, setStatus] = useState(ticket.status);
  const [saving, setSaving] = useState(false);
  const dirty = response !== (ticket.response || '') || status !== ticket.status;

  const save = async () => {
    setSaving(true);
    onError('');
    const patch = {
      status,
      response: response.trim() || null,
      ...(response.trim() ? { responded_by: userId, responded_at: new Date().toISOString() } : {}),
    };
    const { error } = await supabase.from('complaints').update(patch).eq('id', ticket.id);
    setSaving(false);
    if (error) {
      onError(error.message);
      return;
    }
    onSaved();
  };

  return (
    <div className="card p-4 space-y-3">
      <div className="flex flex-wrap justify-between gap-2">
        <div>
          <h3 className="font-bold text-dark-900 dark:text-white">{ticket.subject}</h3>
          <p className="text-xs text-dark-500 dark:text-dark-400">
            {ticket.student_name || 'Unknown student'}
            {ticket.admission_number && ` • ${ticket.admission_number}`}
            {ticket.level && ` • ${ticket.level}`} • {new Date(ticket.created_at).toLocaleString()}
          </p>
        </div>
        <span className={`self-start px-2 py-1 rounded text-xs font-semibold capitalize ${BADGE[ticket.status]}`}>
          {pretty(ticket.status)}
        </span>
      </div>
      <p className="text-sm text-dark-700 dark:text-dark-300 whitespace-pre-line">{ticket.message}</p>
      <textarea
        className="input-field min-h-[80px] text-sm"
        placeholder="Write a response to the student..."
        aria-label="Response"
        value={response}
        onChange={(e) => setResponse(e.target.value)}
      />
      <div className="flex flex-wrap items-center gap-3">
        <select className="input-field !w-auto !py-2 text-sm" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{pretty(s)}</option>
          ))}
        </select>
        <button onClick={save} disabled={!dirty || saving} className="btn-primary !py-2 !px-4 text-sm disabled:opacity-50">
          {saving ? 'Saving...' : 'Save'}
        </button>
      </div>
    </div>
  );
}

export default function ComplaintsInbox() {
  const { user } = useAuth();
  const [tickets, setTickets] = useState([]);
  const [filter, setFilter] = useState('open');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const { data, error: rpcError } = await supabase.rpc('get_complaints_inbox');
    if (rpcError) setError(rpcError.message);
    setTickets(data || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(
    () => Object.fromEntries(STATUSES.map((s) => [s, tickets.filter((t) => t.status === s).length])),
    [tickets]
  );
  const visible = tickets.filter((t) => filter === 'all' || t.status === filter);

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">Complaints Inbox</h1>
      <p className="text-dark-600 dark:text-dark-300">
        Private student complaints. Handle them with discretion — do not share details outside the welfare team.
      </p>
      <Alert type="error">{error}</Alert>

      <div className="flex flex-wrap gap-2" role="tablist">
        {['all', ...STATUSES].map((s) => (
          <button
            key={s}
            role="tab"
            aria-selected={filter === s}
            onClick={() => setFilter(s)}
            className={`px-3 py-1.5 rounded-lg text-sm font-semibold capitalize ${
              filter === s ? 'bg-nacos-emerald text-white' : 'bg-dark-100 dark:bg-dark-700 text-dark-600 dark:text-dark-300'
            }`}
          >
            {pretty(s)}{s !== 'all' && ` (${counts[s]})`}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><div className="w-8 h-8 rounded-full bg-nacos-emerald animate-pulse" /></div>
      ) : visible.length === 0 ? (
        <div className="card p-8 text-center text-dark-500 dark:text-dark-400">No complaints in this view.</div>
      ) : (
        <div className="space-y-3">
          {visible.map((t) => (
            <Ticket key={`${t.id}-${t.status}-${t.response}`} ticket={t} userId={user.id} onSaved={load} onError={setError} />
          ))}
        </div>
      )}
    </div>
  );
}
