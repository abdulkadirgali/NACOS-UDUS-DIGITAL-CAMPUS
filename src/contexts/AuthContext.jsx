import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

  const fetchProfile = useCallback(async (uid) => {
    if (!uid) {
      setProfile(null);
      setIsSuperAdmin(false);
      return;
    }
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', uid)
      .single();
    if (error && error.code !== 'PGRST116') {
      console.error('Profile fetch error:', error);
    }
    setProfile(data || null);
  }, []);

  const checkSuperAdmin = useCallback(async (uid) => {
    if (!uid) {
      setIsSuperAdmin(false);
      return;
    }
    const { data } = await supabase
      .from('super_admins')
      .select('user_id')
      .eq('user_id', uid)
      .maybeSingle();
    setIsSuperAdmin(!!data);
  }, []);

  useEffect(() => {
    setLoading(true);
    supabase.auth.getUser().then(({ data: { user }, error }) => {
      if (error || !user) {
        setUser(null);
        setProfile(null);
        setIsSuperAdmin(false);
        setLoading(false);
        return;
      }
      setUser(user);
      fetchProfile(user.id);
      checkSuperAdmin(user.id);
      setLoading(false);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
          const u = session?.user;
          setUser(u);
          if (u) {
            fetchProfile(u.id);
            checkSuperAdmin(u.id);
          }
          setLoading(false);
        } else if (event === 'SIGNED_OUT') {
          setUser(null);
          setProfile(null);
          setIsSuperAdmin(false);
          setLoading(false);
        }
      }
    );

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, [fetchProfile, checkSuperAdmin]);

  const signUp = async (email, password, fullName, metadata = {}) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          ...metadata,
        },
      },
    });
    return { data, error };
  };

  const signIn = async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return { data, error };
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (!error) {
      setUser(null);
      setProfile(null);
      setIsSuperAdmin(false);
    }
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
    signUp,
    signIn,
    signOut,
    updateProfile,
    refreshProfile: fetchProfile,
  };

  return (
    <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}

export default AuthContext;