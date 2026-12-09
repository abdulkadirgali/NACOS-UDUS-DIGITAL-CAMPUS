import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import Alert from '../../components/common/Alert';

export default function ExecutiveManager() {
  const [offices, setOffices] = useState([]);
  const [emails, setEmails] = useState({});
  const [photoPaths, setPhotoPaths] = useState({});
  const [editing, setEditing] = useState(null);
  const [emailInput, setEmailInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const [{ data, error: rpcError }, { data: paths, error: pathsError }] = await Promise.all([
      supabase.rpc('get_executive_directory'),
      supabase.from('executive_offices').select('id, photo_path'),
    ]);
    if (rpcError || pathsError) {
      setError((rpcError || pathsError).message);
      setLoading(false);
      return;
    }
    const list = data || [];
    setOffices(list);
    setPhotoPaths(Object.fromEntries((paths || []).map((office) => [office.id, office.photo_path])));

    const holderIds = list.map((o) => o.holder_id).filter(Boolean);
    if (holderIds.length) {
      const { data: profiles, error: profileError } = await supabase.from('profiles').select('id, email').in('id', holderIds);
      if (profileError) setError(profileError.message);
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
    setNotice('');
    const oldPath = photoPaths[officeId];
    const { error: rpcError } = await supabase.rpc('assign_executive_office', {
      p_office_id: officeId,
      p_email: email,
    });
    if (rpcError) {
      setSaving(false);
      setError(rpcError.message);
      return;
    }
    if (oldPath) {
      const { data: current, error: fetchError } = await supabase.from('executive_offices')
        .select('photo_path').eq('id', officeId).single();
      if (fetchError) setError(`Office updated, but the old photo could not be checked: ${fetchError.message}`);
      else if (current.photo_path !== oldPath) {
        const { error: removeError } = await supabase.storage.from('executive-photos').remove([oldPath]);
        if (removeError) setError(`Office updated, but the old photo could not be removed: ${removeError.message}`);
      }
    }
    setSaving(false);
    setEditing(null);
    setEmailInput('');
    await load();
  };

  const uploadPhoto = async (office, event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const extensions = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
    if (!extensions[file.type] || file.size > 2 * 1024 * 1024) {
      setError('Choose a JPEG, PNG or WebP image no larger than 2 MB.');
      return;
    }
    setSaving(true); setError(''); setNotice('');
    const path = `${office.office_id}/${crypto.randomUUID()}.${extensions[file.type]}`;
    const bucket = supabase.storage.from('executive-photos');
    const { error: uploadError } = await bucket.upload(path, file, { contentType: file.type, upsert: false });
    if (uploadError) { setSaving(false); setError(uploadError.message); return; }
    const { data: publicUrl } = bucket.getPublicUrl(path);
    const oldPath = photoPaths[office.office_id] || null;
    let update = supabase.from('executive_offices')
      .update({ photo_path: path, photo_url: publicUrl.publicUrl })
      .eq('id', office.office_id).eq('holder_user_id', office.holder_id);
    update = oldPath ? update.eq('photo_path', oldPath) : update.is('photo_path', null);
    const { data, error: updateError } = await update.select('id').maybeSingle();
    if (updateError || !data) {
      const { error: cleanupError } = await bucket.remove([path]);
      setSaving(false);
      setError(`${updateError?.message || 'The office or photo changed. Reload and try again.'}${cleanupError ? ` Uploaded file cleanup failed: ${cleanupError.message}` : ''}`);
      return;
    }
    if (oldPath) {
      const { error: removeError } = await bucket.remove([oldPath]);
      if (removeError) setError(`Photo saved, but the old file could not be removed: ${removeError.message}`);
    }
    setSaving(false);
    setNotice('Executive photo saved.');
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
      <Alert type="success">{notice}</Alert>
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
                        {office.photo_url && <img src={office.photo_url} alt="" className="w-16 h-16 object-cover rounded-lg mt-2" />}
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
                        {office.holder_id && (
                          <label className="text-nacos-emerald hover:underline text-sm cursor-pointer">
                            Upload photo
                            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={saving} onChange={(event) => uploadPhoto(office, event)} />
                          </label>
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
