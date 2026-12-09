import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';

const AuthContext = createContext(null);

async function fetchAccount(uid) {
  const [profileRes, adminRes, officeRes, modRes, delegateRes, homepageRes] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
    supabase.from('super_admins').select('user_id').eq('user_id', uid).maybeSingle(),
    supabase
      .from('executive_offices')
      .select('office_title')
      .eq('holder_user_id', uid)
      .eq('is_active', true),
    supabase.from('cohort_moderators').select('department, level').eq('user_id', uid).maybeSingle(),
    supabase.from('cohort_delegates').select('department, level').eq('user_id', uid),
    supabase.rpc('can_edit_homepage'),
  ]);
  if (profileRes.error) console.error('Profile fetch error:', profileRes.error);
  if (homepageRes.error) console.error('Homepage editor permission fetch error:', homepageRes.error);
  return {
    profile: profileRes.data || null,
    isSuperAdmin: !!adminRes.data,
    officeTitles: (officeRes.data || []).map((o) => o.office_title),
    moderatorCohort: modRes.data || null,
    delegateCohorts: delegateRes.data || [],
    homepageEditor: homepageRes.data === true,
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [officeTitles, setOfficeTitles] = useState([]);
  const [moderatorCohort, setModeratorCohort] = useState(null);
  const [delegateCohorts, setDelegateCohorts] = useState([]);
  const [homepageEditor, setHomepageEditor] = useState(false);
  const [loading, setLoading] = useState(true);
  const currentUid = useRef(null);

  const applyAccount = useCallback((account) => {
    setProfile(account.profile);
    setIsSuperAdmin(account.isSuperAdmin);
    setOfficeTitles(account.officeTitles);
    setModeratorCohort(account.moderatorCohort);
    setDelegateCohorts(account.delegateCohorts);
    setHomepageEditor(account.homepageEditor);
  }, []);

  const clearAccount = useCallback(() => {
    currentUid.current = null;
    setUser(null);
    setProfile(null);
    setIsSuperAdmin(false);
    setOfficeTitles([]);
    setModeratorCohort(null);
    setDelegateCohorts([]);
    setHomepageEditor(false);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!currentUid.current) return null;
    const account = await fetchAccount(currentUid.current);
    applyAccount(account);
    return account;
  }, [applyAccount]);

  useEffect(() => {
    let cancelled = false;

    supabase.auth
      .getSession()
      .then(async ({ data: { session } }) => {
        const sessionUser = session?.user ?? null;
        if (sessionUser) {
          currentUid.current = sessionUser.id;
          const account = await fetchAccount(sessionUser.id);
          if (cancelled) return;
          setUser(sessionUser);
          applyAccount(account);
        }
      })
      .catch((err) => {
        // Offline / API down: fall through to the signed-out UI instead of hanging on the loader.
        console.error('Failed to restore session:', err);
        currentUid.current = null;
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    // Never await Supabase calls inside this callback (deadlocks supabase-js);
    // defer to the next tick instead.
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'INITIAL_SESSION') return;
      setTimeout(async () => {
        if (cancelled) return;
        const sessionUser = session?.user ?? null;
        if (!sessionUser) {
          clearAccount();
          return;
        }
        // Tab refocus fires SIGNED_IN again for the same user — ignore it.
        if (sessionUser.id === currentUid.current && event !== 'USER_UPDATED') return;
        currentUid.current = sessionUser.id;
        setUser(sessionUser);
        const account = await fetchAccount(sessionUser.id);
        if (!cancelled && currentUid.current === sessionUser.id) applyAccount(account);
      }, 0);
    });

    return () => {
      cancelled = true;
      listener.subscription.unsubscribe();
    };
  }, [applyAccount, clearAccount]);

  // Loads the account before publishing the user so route guards and redirects
  // never see a signed-in user with a missing profile.
  const startSession = async (sessionUser) => {
    currentUid.current = sessionUser.id;
    const account = await fetchAccount(sessionUser.id);
    setUser(sessionUser);
    applyAccount(account);
    return account;
  };

  const signUp = async (email, password, fullName, metadata = {}) => {
    const result = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName, ...metadata } },
    });
    // A session only exists when email confirmation is disabled.
    if (!result.error && result.data?.session?.user) {
      await startSession(result.data.session.user);
    }
    return result;
  };

  const signIn = async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data?.user) {
      return { error: error || new Error('Unable to sign in. Please try again.') };
    }
    const account = await startSession(data.user);
    return { data, error: null, account };
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    clearAccount();
    return { error };
  };

  const updateProfile = async (updates) => {
    if (!user) return { error: new Error('Not authenticated') };
    const { data, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', user.id)
      .select()
      .single();
    if (!error && data) setProfile(data);
    return { data, error };
  };

  const value = {
    user,
    profile,
    loading,
    isSuperAdmin,
    officeTitles,
    moderatorCohort,
    delegateCohorts,
    homepageEditor,
    signUp,
    signIn,
    signOut,
    updateProfile,
    refreshProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}

export default AuthContext;
