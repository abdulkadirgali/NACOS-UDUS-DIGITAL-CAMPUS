import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import Alert from './Alert';

export default function ComplaintThread({ complaintId, status, staff = false }) {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    const { data, error: fetchError } = await supabase.from('complaint_messages')
      .select('id, author_id, message, created_at').eq('complaint_id', complaintId)
      .order('created_at');
    if (fetchError) setError(fetchError.message);
    else setMessages(data);
    setLoading(false);
  }, [complaintId]);

  useEffect(() => { load(); }, [load]);

  const send = async (event) => {
    event.preventDefault();
    const message = text.trim();
    if (!message) return;
    setError('');
    setSending(true);
    const { error: sendError } = await supabase.from('complaint_messages')
      .insert({ complaint_id: complaintId, author_id: user.id, message });
    setSending(false);
    if (sendError) {
      setError(sendError.message);
      return;
    }
    setText('');
    await load();
  };

  const blocked = !staff && ['resolved', 'closed'].includes(status);
  return (
    <div className="space-y-3">
      <Alert type="error">{error}</Alert>
      {loading ? <p className="text-sm text-dark-500">Loading conversation...</p> : (
        <ol className="space-y-3">
          {messages.map((item) => (
            <li key={item.id} className="border-l-2 border-dark-200 dark:border-dark-700 pl-3">
              <p className="text-xs text-dark-500">
                {item.author_id === user.id ? 'You' : staff ? 'Participant' : 'Welfare team'}
                {' · '}{new Date(item.created_at).toLocaleString()}
              </p>
              <p className="text-sm whitespace-pre-wrap break-words">{item.message}</p>
            </li>
          ))}
        </ol>
      )}
      {blocked ? (
        <p className="text-sm text-dark-500">A staff member must reopen this complaint before you can reply.</p>
      ) : (
        <form onSubmit={send} className="space-y-2">
          <textarea className="input-field text-sm" aria-label="Reply" placeholder="Write a reply"
            maxLength={4000} value={text} onChange={(event) => setText(event.target.value)} />
          <button type="submit" className="btn-secondary !py-2 !px-4 text-sm" disabled={sending || !text.trim()}>
            {sending ? 'Sending...' : 'Send reply'}
          </button>
        </form>
      )}
    </div>
  );
}
