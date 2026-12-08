import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import Alert from '../../components/common/Alert';

export default function ExecutiveManager() {
  const [offices, setOffices] = useState([]);
  const [emails, setEmails] = useState({});
  const [editing, setEditing] = useState(null);
  const [emailInput, setEmailInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const { data, error: rpcError } = await supabase.rpc('get_executive_directory');
    if (rpcError) setError(rpcError.message);
    const list = data || [];
    setOffices(list);

    const holderIds = list.map((o) => o.holder_id).filter(Boolean);
    if (holderIds.length) {
      const { data: profiles } = await supabase.from('profiles').select('id, email').in('id', holderIds);
      setEmails(Object.fromEntries((profiles || []).map((p) => [p.id, p.email])));
    } else {
      setEmails({});
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const assign = async (officeId, email) => {
    setSaving(true);
    setError('');
    const { error: rpcError } = await supabase.rpc('assign_executive_office', {
      p_office_id: officeId,
      p_email: email,
    });
    setSaving(false);
    if (rpcError) {
      setError(rpcError.message);
      return;
    }
    setEditing(null);
    setEmailInput('');
    await load();
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <div className="w-8 h-8 rounded-full bg-nacos-emerald animate-pulse" />
        <p className="mt-2 text-dark-600 dark:text-dark-300">Loading executives...</p>
      </div>
    );
  }

  const th = 'px-4 py-3 text-dark-500 dark:text-dark-400 text-sm font-semibold';

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">
        Executive Office Manager
      </h1>
      <p className="text-dark-600 dark:text-dark-300">
        Assign an office to an active member by email. Holders are promoted to the executive role.
      </p>
      <Alert type="error">{error}</Alert>
      <div className="card">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-dark-100 dark:border-dark-700">
                <th className={th}>Rank</th>
                <th className={th}>Office</th>
                <th className={th}>Holder</th>
                <th className={th}>Action</th>
              </tr>
            </thead>
            <tbody>
              {offices.map((office) => (
                <tr key={office.office_id} className="border-b border-dark-100 dark:border-dark-700 align-top">
                  <td className="px-4 py-3 font-mono text-dark-600 dark:text-dark-300">{office.office_rank}</td>
                  <td className="px-4 py-3 font-semibold text-dark-900 dark:text-white">{office.office_title}</td>
                  <td className="px-4 py-3 text-dark-600 dark:text-dark-300">
                    {office.holder_id ? (
                      <>
                        <span className="font-medium">{office.holder_name}</span>
                        <span className="block text-xs font-mono">{emails[office.holder_id]}</span>
                      </>
                    ) : (
                      'Vacant'
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {editing === office.office_id ? (
                      <form
                        className="flex flex-wrap gap-2"
                        onSubmit={(e) => {
                          e.preventDefault();
                          assign(office.office_id, emailInput);
                        }}
                      >
                        <input
                          type="email"
                          required
                          autoFocus
                          aria-label="Holder email"
                          className="input-field !py-1 !px-2 text-sm w-56"
                          placeholder="member@email.com"
                          value={emailInput}
                          onChange={(e) => setEmailInput(e.target.value)}
                        />
                        <button disabled={saving} className="text-nacos-emerald hover:underline text-sm disabled:opacity-60">
                          Save
                        </button>
                        <button type="button" onClick={() => setEditing(null)} className="text-dark-500 hover:underline text-sm">
                          Cancel
                        </button>
                      </form>
                    ) : (
                      <div className="flex gap-3">
                        <button
                          onClick={() => {
                            setEditing(office.office_id);
                            setEmailInput(emails[office.holder_id] || '');
                          }}
                          className="text-nacos-emerald hover:underline text-sm"
                        >
                          {office.holder_id ? 'Change' : 'Assign'}
                        </button>
                        {office.holder_id && (
                          <button
                            disabled={saving}
                            onClick={() => assign(office.office_id, null)}
                            className="text-red-600 hover:underline text-sm disabled:opacity-60"
                          >
                            Vacate
                          </button>
                        )}
                      </div>
                    )}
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
