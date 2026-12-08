import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { authMessage, readAuthErrorFromUrl } from '../lib/authErrors';
import { toast } from '../lib/toast';

const AuthContext = createContext(null);

// Where email links bring you back to
const linkBack = (path = window.location.pathname) => window.location.origin + path;

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  // Log-in dialog: opened when something needs an account
  const [prompt, setPrompt] = useState({ open: false, reason: '' });

  useEffect(() => {
    if (!supabase) return;

    // An email link that didn't work (expired, already used) says why in the URL
    const linkError = readAuthErrorFromUrl();
    if (linkError) {
      toast({ title: 'That link didn’t work', body: authMessage(linkError), tone: 'red' });
      window.history.replaceState(null, '', window.location.pathname);
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession) setPrompt({ open: false, reason: '' });
    });
    return () => subscription.unsubscribe();
  }, []);

  /**
   * Create an account. details: name, age, interests, workshop and event preferences…
   * The database copies them into the profile (public) and member_details (private).
   * Returns 'signed-in', or 'confirm-email' when Supabase wants the address confirmed first.
   */
  const signUp = useCallback(async ({ email, password, details }) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: details, emailRedirectTo: linkBack('/ground') },
    });
    if (error) throw error;
    // With confirmation on, an address that's already registered comes back with no identities
    if (data.user && data.user.identities?.length === 0) {
      throw Object.assign(new Error('User already registered'), { code: 'user_already_exists' });
    }
    return data.session ? 'signed-in' : 'confirm-email';
  }, []);

  const logIn = useCallback(async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }, []);

  /** Email a one-tap sign-in link. Only for existing accounts: new people use the sign-up page. */
  const sendMagicLink = useCallback(async (email) => {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false, emailRedirectTo: linkBack() },
    });
    if (error) throw error;
  }, []);

  const resendConfirmation = useCallback(async (email) => {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: linkBack('/ground') },
    });
    if (error) throw error;
  }, []);

  const updatePassword = useCallback(async (password) => {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
  }, []);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }, []);

  /* Delete your account for good. Pictures go first: the database can't remove Storage
     files, and their links are public. Then the database deletes the login, which takes
     the profile, posts, replies, likes, follows and everything else with it. */
  const deleteAccount = useCallback(async () => {
    const { data, error: userError } = await supabase.auth.getUser();
    // No connection says so; an expired or broken session needs a fresh log-in
    if (userError && !userError.status) throw userError;
    const user = data?.user;
    if (!user) throw new Error('Log in again to delete your account.');
    for (const bucket of ['avatars', 'post-media']) {
      const { data: files, error } = await supabase.storage.from(bucket).list(user.id, { limit: 1000 });
      if (error) throw error;
      const paths = (files ?? []).filter(f => f.id).map(f => `${user.id}/${f.name}`);
      if (paths.length) {
        const { error: removeError } = await supabase.storage.from(bucket).remove(paths);
        if (removeError) throw removeError;
      }
    }
    const { error } = await supabase.rpc('delete_my_account');
    if (error) throw error;
    // The login no longer exists, so just forget the session in this browser
    await supabase.auth.signOut({ scope: 'local' });
  }, []);

  const openSignIn = useCallback((reason = '') => setPrompt({ open: true, reason }), []);
  const closeSignIn = useCallback(() => setPrompt({ open: false, reason: '' }), []);

  const value = useMemo(() => ({
    configured: isSupabaseConfigured,
    user: session?.user ?? null,
    loading,
    signUp,
    logIn,
    sendMagicLink,
    resendConfirmation,
    updatePassword,
    signOut,
    deleteAccount,
    signInPrompt: prompt,
    openSignIn,
    closeSignIn,
  }), [session, loading, signUp, logIn, sendMagicLink, resendConfirmation, updatePassword, signOut,
    deleteAccount, prompt, openSignIn, closeSignIn]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
