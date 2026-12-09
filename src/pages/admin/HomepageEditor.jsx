import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import Alert from '../../components/common/Alert';
import { DEFAULT_HOMEPAGE_BLOCKS, HomepagePreview } from '../public/Home';

const TYPES = {
  hero: 'Hero',
  text: 'Text',
  links: 'Section heading',
  link: 'Page link',
  executives: 'Executive directory',
  announcements: 'Announcements',
};

export default function HomepageEditor() {
  const { user, refreshProfile } = useAuth();
  const [blocks, setBlocks] = useState(null);
  const [revision, setRevision] = useState(null);
  const [editors, setEditors] = useState([]);
  const [email, setEmail] = useState('');
  const [newType, setNewType] = useState('text');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadEditors = useCallback(async () => {
    const { data, error: fetchError } = await supabase.rpc('list_homepage_editors');
    if (fetchError) setError(fetchError.message);
    else setEditors(data || []);
  }, []);

  useEffect(() => {
    let cancelled = false;
    supabase.from('homepage_content').select('blocks, updated_at').eq('id', 1).single().then(({ data, error: fetchError }) => {
      if (cancelled) return;
      if (fetchError) setError(fetchError.message);
      else {
        setBlocks(data.blocks ?? DEFAULT_HOMEPAGE_BLOCKS);
        setRevision(data.updated_at);
      }
    });
    loadEditors();
    return () => { cancelled = true; };
  }, [loadEditors]);

  const change = (id, patch) => setBlocks((current) => current.map((block) => block.id === id ? { ...block, ...patch } : block));
  const move = (index, direction) => setBlocks((current) => {
    const next = [...current];
    const target = index + direction;
    if (target < 0 || target >= next.length) return current;
    [next[index], next[target]] = [next[target], next[index]];
    return next;
  });
  const add = () => setBlocks((current) => [...current, {
    id: crypto.randomUUID(), type: newType, visible: true, kicker: '', title: '', text: '',
    ...(newType === 'link' ? { url: '/' } : {}),
    ...(newType === 'hero' ? { primary_label: '', primary_url: '/', secondary_label: '', secondary_url: '/', signin_label: '' } : {}),
    ...(['announcements', 'executives'].includes(newType) ? { link_label: '' } : {}),
  }]);

  const publish = async () => {
    setSaving(true); setError(''); setNotice('');
    const { data, error: saveError } = await supabase.from('homepage_content')
      .update({ blocks }).eq('id', 1).eq('updated_at', revision).select('updated_at').maybeSingle();
    setSaving(false);
    if (saveError) setError(saveError.message);
    else if (!data) setError('The homepage changed or your permission was removed. Reload the page before publishing.');
    else { setRevision(data.updated_at); setNotice('Homepage published.'); }
  };

  const assign = async (event) => {
    event.preventDefault();
    setSaving(true); setError(''); setNotice('');
    const { error: assignError } = await supabase.rpc('assign_homepage_editor', { p_email: email.trim() });
    setSaving(false);
    if (assignError) setError(assignError.message);
    else { setEmail(''); setNotice('Homepage editor assigned.'); await loadEditors(); }
  };

  const removeEditor = async (editor) => {
    if (!window.confirm(`Remove homepage editing access for ${editor.full_name}?`)) return;
    setSaving(true); setError(''); setNotice('');
    const { error: removeError } = await supabase.rpc('remove_homepage_editor', { p_user_id: editor.user_id });
    setSaving(false);
    if (removeError) setError(removeError.message);
    else if (editor.user_id === user.id) await refreshProfile();
    else { setNotice('Homepage editor removed.'); await loadEditors(); }
  };

  return (
    <div className="space-y-5 max-w-6xl mx-auto">
      <h1 className="font-display text-3xl font-bold">Homepage editor</h1>
      <p className="text-sm">Edit and reorder blocks, review the preview, then publish. Page links must use an internal path.</p>
      <Alert type="error">{error}</Alert><Alert type="success">{notice}</Alert>
      {!blocks ? <p>Loading homepage...</p> : <>
        <div className="space-y-3">
          {blocks.map((block, index) => (
            <div className="card space-y-3" key={block.id}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold">{index + 1}. {TYPES[block.type]}</h2>
                <div className="flex gap-3 text-sm">
                  <button type="button" className="underline" disabled={index === 0} onClick={() => move(index, -1)}>Move up</button>
                  <button type="button" className="underline" disabled={index === blocks.length - 1} onClick={() => move(index, 1)}>Move down</button>
                  <button type="button" className="text-red-600 underline" onClick={() => setBlocks((current) => current.filter((item) => item.id !== block.id))}>Remove</button>
                </div>
              </div>
              <label className="flex gap-2 text-sm"><input type="checkbox" checked={block.visible} onChange={(event) => change(block.id, { visible: event.target.checked })} /> Show on homepage</label>
              <label className="block text-sm">Label<input className="input-field mt-1" maxLength={100} value={block.kicker} onChange={(event) => change(block.id, { kicker: event.target.value })} /></label>
              <label className="block text-sm">Title<input className="input-field mt-1" maxLength={200} value={block.title} onChange={(event) => change(block.id, { title: event.target.value })} /></label>
              <label className="block text-sm">Text<textarea className="input-field mt-1" maxLength={3000} value={block.text} onChange={(event) => change(block.id, { text: event.target.value })} /></label>
              {block.type === 'link' && <label className="block text-sm">Internal path<input className="input-field mt-1" required maxLength={200} value={block.url} onChange={(event) => change(block.id, { url: event.target.value })} /></label>}
              {['announcements', 'executives'].includes(block.type) && <label className="block text-sm">Directory link text<input className="input-field mt-1" maxLength={100} value={block.link_label} onChange={(event) => change(block.id, { link_label: event.target.value })} /></label>}
              {block.type === 'hero' && <>
                <label className="block text-sm">Primary button text<input className="input-field mt-1" maxLength={100} value={block.primary_label} onChange={(event) => change(block.id, { primary_label: event.target.value })} /></label>
                <label className="block text-sm">Primary button path<input className="input-field mt-1" maxLength={200} value={block.primary_url} onChange={(event) => change(block.id, { primary_url: event.target.value })} /></label>
                <label className="block text-sm">Secondary button text<input className="input-field mt-1" maxLength={100} value={block.secondary_label} onChange={(event) => change(block.id, { secondary_label: event.target.value })} /></label>
                <label className="block text-sm">Secondary button path<input className="input-field mt-1" maxLength={200} value={block.secondary_url} onChange={(event) => change(block.id, { secondary_url: event.target.value })} /></label>
                <label className="block text-sm">Sign-in link text<input className="input-field mt-1" maxLength={100} value={block.signin_label} onChange={(event) => change(block.id, { signin_label: event.target.value })} /></label>
              </>}
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-3">
          <select aria-label="New block type" className="input-field !w-auto" value={newType} onChange={(event) => setNewType(event.target.value)}>
            {Object.entries(TYPES).map(([key, title]) => <option key={key} value={key}>{title}</option>)}
          </select>
          <button type="button" className="btn-secondary" disabled={blocks.length >= 20} onClick={add}>Add block</button>
          <button type="button" className="btn-primary" disabled={saving} onClick={publish}>{saving ? 'Saving...' : 'Publish homepage'}</button>
        </div>
        <section className="card overflow-hidden">
          <h2 className="font-semibold">Preview</h2>
          <p className="text-sm text-dark-500">Links are disabled in the preview.</p>
          <div className="border border-dark-200 dark:border-dark-700 mt-3" onClickCapture={(event) => {
            if (event.target.closest('a')) event.preventDefault();
          }}>
            <HomepagePreview blocks={blocks} />
          </div>
        </section>
      </>}
      <section className="card space-y-3">
        <h2 className="font-semibold">Homepage editors</h2>
        <p className="text-sm">Assigned editors can publish changes and assign or remove other editors.</p>
        <form className="flex gap-2" onSubmit={assign}>
          <input type="email" required aria-label="Editor email" className="input-field" placeholder="member@example.com" value={email} onChange={(event) => setEmail(event.target.value)} />
          <button className="btn-primary" disabled={saving}>Assign</button>
        </form>
        {editors.map((editor) => <div key={editor.user_id} className="flex justify-between gap-3 border-t border-dark-100 dark:border-dark-700 pt-2">
          <span>{editor.full_name} <span className="text-sm text-dark-500">({editor.email}; {editor.status})</span></span>
          <button type="button" className="text-red-600 underline text-sm" disabled={saving} onClick={() => removeEditor(editor)}>Remove</button>
        </div>)}
      </section>
    </div>
  );
}
