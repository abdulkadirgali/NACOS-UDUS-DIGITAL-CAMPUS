import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import Alert from '../../components/common/Alert';

export default function Notifications() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const { data, error: fetchError } = await supabase.from('notifications')
      .select('id, title, body, path, read_at, created_at')
      .order('created_at', { ascending: false }).limit(100);
    if (fetchError) setError(fetchError.message);
    else setItems(data);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const markRead = async (item) => {
    if (item.read_at) return;
    setError('');
    const readAt = new Date().toISOString();
    const { error: updateError } = await supabase.from('notifications')
      .update({ read_at: readAt }).eq('id', item.id);
    if (updateError) setError(updateError.message);
    else setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, read_at: readAt } : entry));
  };

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <h1 className="font-display text-3xl font-bold">Notifications</h1>
      <Alert type="error">{error}</Alert>
      {loading ? <p>Loading notifications...</p> : items.length === 0 ? <p>No notifications yet.</p> : (
        <ul className="space-y-3">
          {items.map((item) => (
            <li key={item.id} className="card p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{item.title}{!item.read_at && ' · New'}</p>
                  <p className="text-sm text-dark-600 dark:text-dark-300">{item.body}</p>
                  <p className="text-xs text-dark-500 mt-1">{new Date(item.created_at).toLocaleString()}</p>
                </div>
                {!item.read_at && <button className="text-sm underline" onClick={() => markRead(item)}>Mark read</button>}
              </div>
              <Link className="inline-block text-sm text-nacos-emerald underline mt-2" to={item.path}>View</Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
