import { useEffect, useState } from 'react';
import { ToggleRight, ToggleLeft } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import Alert from '../../components/common/Alert';

const humanize = (name) =>
  name.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export default function FeatureFlags() {
  const [flags, setFlags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    supabase
      .from('feature_flags')
      .select('*')
      .order('flag_name')
      .then(({ data, error: fetchError }) => {
        if (fetchError) setError(fetchError.message);
        setFlags(data || []);
        setLoading(false);
      });
  }, []);

  const toggleFlag = async (flag) => {
    const next = !flag.is_enabled;
    setBusy(flag.flag_name);
    setError('');
    const { error: updateError } = await supabase
      .from('feature_flags')
      .update({ is_enabled: next })
      .eq('flag_name', flag.flag_name);
    setBusy(null);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setFlags((prev) => prev.map((f) => (f.flag_name === flag.flag_name ? { ...f, is_enabled: next } : f)));
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <div className="w-8 h-8 rounded-full bg-nacos-emerald animate-pulse" />
        <p className="mt-2 text-dark-600 dark:text-dark-300">Loading feature flags...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">
        Global Feature Kill-Switches
      </h1>
      <p className="text-dark-600 dark:text-dark-300">
        Super admins can enable/disable platform features globally.
      </p>
      <Alert type="error">{error}</Alert>
      {flags.length === 0 && (
        <div className="card p-8 text-center text-dark-500 dark:text-dark-400">
          No feature flags found. Run supabase/seed.sql to create them.
        </div>
      )}
      <div className="space-y-3">
        {flags.map((flag) => (
          <div key={flag.flag_name} className="card p-4 flex justify-between items-center gap-4">
            <div>
              <h3 className="font-bold text-dark-900 dark:text-white">{humanize(flag.flag_name)}</h3>
              <p className="text-dark-600 dark:text-dark-300 text-sm">{flag.description}</p>
            </div>
            <button
              onClick={() => toggleFlag(flag)}
              disabled={busy === flag.flag_name}
              role="switch"
              aria-checked={flag.is_enabled}
              aria-label={`Toggle ${humanize(flag.flag_name)}`}
              className={`shrink-0 w-14 h-7 rounded-full transition-colors flex items-center justify-center disabled:opacity-60 ${
                flag.is_enabled ? 'bg-nacos-emerald' : 'bg-dark-300 dark:bg-dark-600'
              }`}
            >
              {flag.is_enabled ? (
                <ToggleRight className="w-5 h-5 text-white" />
              ) : (
                <ToggleLeft className="w-5 h-5 text-white" />
              )}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
