import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import Alert from '../../components/common/Alert';

export default function Complaints() {
  const { user } = useAuth();
  const [tickets, setTickets] = useState([]);
  const [newTicket, setNewTicket] = useState({ subject: '', message: '' });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    supabase
      .from('complaints')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .then(({ data, error: fetchError }) => {
        if (fetchError) setError(fetchError.message);
        setTickets(data || []);
        setLoading(false);
      });
  }, [user]);

  const submitTicket = async (e) => {
    e.preventDefault();
    if (!newTicket.subject.trim() || !newTicket.message.trim()) return;
    setSubmitting(true);
    setError('');
    const { data, error: insertError } = await supabase
      .from('complaints')
      .insert({
        user_id: user.id,
        subject: newTicket.subject.trim(),
        message: newTicket.message.trim(),
      })
      .select()
      .single();
    setSubmitting(false);
    if (insertError) {
      setError(insertError.message);
      return;
    }
    setNewTicket({ subject: '', message: '' });
    setTickets((prev) => [data, ...prev]);
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">
        Complaints & Support
      </h1>

      <div className="card">
        <div className="p-6">
          <h3 className="font-bold text-dark-900 dark:text-white mb-4">Submit a Ticket</h3>
          <form onSubmit={submitTicket} className="space-y-3">
            <Alert type="error">{error}</Alert>
            <input
              className="input-field w-full"
              placeholder="Subject"
              aria-label="Subject"
              required
              value={newTicket.subject}
              onChange={(e) => setNewTicket({ ...newTicket, subject: e.target.value })}
            />
            <textarea
              className="input-field w-full min-h-[100px]"
              placeholder="Describe your issue..."
              aria-label="Message"
              required
              value={newTicket.message}
              onChange={(e) => setNewTicket({ ...newTicket, message: e.target.value })}
            />
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : 'Submit Ticket'}
            </button>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="p-6">
          <h3 className="font-bold text-dark-900 dark:text-white mb-4">Your Tickets</h3>
          {loading ? (
            <div className="flex flex-col items-center justify-center py-8">
              <div className="w-8 h-8 rounded-full bg-nacos-emerald animate-pulse" />
              <p className="mt-2 text-dark-600 dark:text-dark-300">Loading tickets...</p>
            </div>
          ) : tickets.length === 0 ? (
            <p className="text-dark-500 dark:text-dark-400 text-center py-8">
              No tickets submitted yet.
            </p>
          ) : (
            <div className="space-y-3">
              {tickets.map((t) => (
                <div key={t.id} className="p-4 border border-dark-100 dark:border-dark-700 rounded-lg">
                  <div className="flex justify-between items-start mb-2">
                    <h4 className="font-semibold text-dark-900 dark:text-white">{t.subject}</h4>
                    <span className={`px-2 py-1 rounded text-xs font-semibold ${
                      t.status === 'open' ? 'bg-nacos-gold/10 text-nacos-goldDark' : 'bg-nacos-emerald/10 text-nacos-emerald'
                    }`}>
                      {t.status}
                    </span>
                  </div>
                  <p className="text-sm text-dark-600 dark:text-dark-300 mb-2">{t.message}</p>
                  {t.response && (
                    <div className="pt-2 border-t border-dark-100 dark:border-dark-700">
                      <p className="text-sm text-dark-600 dark:text-dark-300">
                        <span className="font-semibold text-dark-900 dark:text-white">Response:</span>{' '}
                        {t.response}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}