import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

// Flags default to enabled when a row is missing or the fetch fails.
export function useFeatureFlags() {
  const [flags, setFlags] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    supabase
      .from('feature_flags')
      .select('flag_name, is_enabled')
      .then(({ data }) => {
        if (cancelled) return;
        setFlags(Object.fromEntries((data || []).map((f) => [f.flag_name, f.is_enabled])));
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const isEnabled = (name) => flags[name] !== false;
  return { flags, loading, isEnabled };
}
