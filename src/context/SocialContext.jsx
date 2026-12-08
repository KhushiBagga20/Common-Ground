import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { toast } from '../lib/toast';
import { useAuth } from './AuthContext';
import { useAppData } from './AppDataContext';
import { notificationText } from '../lib/format';
import { publicProfileFromRow } from '../data/profileData';

/* ============================================================
   SOCIAL — people, follows and notifications.
   These need real accounts, so they only work with Supabase
   configured; in demo mode `available` is false and the
   lists stay empty.
   ============================================================ */

const SocialContext = createContext(null);

const PERSON_COLUMNS = 'id, name, role, bio, location, avatar_url, interests';
const PROFILE_PAGE_COLUMNS = 'id, name, role, bio, location, website, avatar_url, interests, details, created_at';
// Account ids are uuids; sample authors (u1, u2…) aren't accounts, so don't ask the database about them
const ACCOUNT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NOTIFICATION_COLUMNS =
  'id, type, post_id, read_at, created_at, actor:profiles!notifications_actor_id_fkey(id, name, avatar_url), post:posts(id, title, community_id)';

const fromPersonRow = r => ({
  id: r.id, name: r.name || 'Someone', role: r.role, bio: r.bio, location: r.location,
  avatarUrl: r.avatar_url, interests: r.interests ?? [],
});

const fromNotificationRow = r => ({
  id: r.id, type: r.type, postId: r.post_id, read: Boolean(r.read_at), createdAt: r.created_at,
  actor: r.actor ? fromPersonRow(r.actor) : null,
  post: r.post ? { id: r.post.id, title: r.post.title, communityId: r.post.community_id } : null,
});

export function SocialProvider({ children }) {
  const { configured, user } = useAuth();
  const { requireAccount } = useAppData();
  const userId = user?.id ?? null;
  const available = configured;

  const [following, setFollowing] = useState(() => new Set());
  const [followerCount, setFollowerCount] = useState(0);
  const [notifications, setNotifications] = useState([]);

  const followingRef = useRef(following);
  useLayoutEffect(() => { followingRef.current = following; });

  /* ── Who you follow, who follows you, your notifications ── */
  useEffect(() => {
    if (!configured || !userId) {
      setFollowing(new Set());
      setFollowerCount(0);
      setNotifications([]);
      return;
    }
    let cancelled = false;
    (async () => {
      const [f, fc, n] = await Promise.all([
        supabase.from('follows').select('followee_id').eq('follower_id', userId),
        supabase.from('follows').select('*', { count: 'exact', head: true }).eq('followee_id', userId),
        supabase.from('notifications').select(NOTIFICATION_COLUMNS).order('created_at', { ascending: false }).limit(40),
      ]);
      if (cancelled) return;
      if (f.error || fc.error || n.error) {
        toast({ title: "Couldn't load your people", body: (f.error || fc.error || n.error).message, tone: 'red' });
        return;
      }
      setFollowing(new Set(f.data.map(row => row.followee_id)));
      setFollowerCount(fc.count ?? 0);
      setNotifications(n.data.map(fromNotificationRow));
    })();
    return () => { cancelled = true; };
  }, [configured, userId]);

  /* ── New notifications arrive live, with a toast ── */
  useEffect(() => {
    if (!configured || !userId) return;
    const channel = supabase
      .channel(`notifications:${userId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
        async ({ new: row }) => {
          // The live row has ids only; fetch it again with the person and post attached
          const { data } = await supabase.from('notifications').select(NOTIFICATION_COLUMNS).eq('id', row.id).maybeSingle();
          if (!data) return;
          const n = fromNotificationRow(data);
          setNotifications(list => (list.some(x => x.id === n.id) ? list : [n, ...list]));
          if (n.type === 'follow') setFollowerCount(c => c + 1);
          toast({ title: `${n.actor?.name ?? 'Someone'} ${notificationText(n)}`, body: n.post?.title, tone: 'ink' });
        },
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [configured, userId]);

  const toggleFollow = useCallback(async (person) => {
    if (!available) return null;
    if (!requireAccount('Sign in to follow people.')) return null;
    if (person.id === userId) return null;
    const wasOn = followingRef.current.has(person.id);
    const apply = (on) => setFollowing(s => {
      const next = new Set(s);
      if (on) next.add(person.id); else next.delete(person.id);
      return next;
    });
    apply(!wasOn);
    const { error } = wasOn
      ? await supabase.from('follows').delete().match({ follower_id: userId, followee_id: person.id })
      : await supabase.from('follows').insert({ follower_id: userId, followee_id: person.id });
    if (error) {
      apply(wasOn);
      toast({ title: "Couldn't save that", body: error.message, tone: 'red' });
      return null;
    }
    if (!wasOn) toast({ title: `Following ${person.name} 🌻`, tone: 'yellow' });
    return !wasOn;
  }, [available, requireAccount, userId]);

  /** People who share your hobbies first, then the newest members. Excludes you. */
  const fetchPeople = useCallback(async (interests = [], limit = 12) => {
    if (!available) return [];
    let query = supabase.from('profiles').select(PERSON_COLUMNS).limit(limit);
    if (userId) query = query.neq('id', userId);
    query = interests.length ? query.overlaps('interests', interests) : query.order('created_at', { ascending: false });
    const { data, error } = await query;
    if (error) return [];
    if (interests.length && data.length < limit) {
      // Top up with anyone else so the list isn't empty early on
      const seen = new Set(data.map(r => r.id));
      let more = supabase.from('profiles').select(PERSON_COLUMNS).order('created_at', { ascending: false }).limit(limit);
      if (userId) more = more.neq('id', userId);
      const { data: extra } = await more;
      data.push(...(extra ?? []).filter(r => !seen.has(r.id)).slice(0, limit - data.length));
    }
    return data.map(fromPersonRow);
  }, [available, userId]);

  /** Members of a community, most recent first */
  const fetchCommunityMembers = useCallback(async (communityId, limit = 8) => {
    if (!available) return [];
    const { data, error } = await supabase
      .from('community_members')
      .select(`joined_at, person:profiles(${PERSON_COLUMNS})`)
      .eq('community_id', communityId)
      .order('joined_at', { ascending: false })
      .limit(limit);
    if (error) return [];
    return data.filter(r => r.person).map(r => fromPersonRow(r.person));
  }, [available]);

  /**
   * Someone's public profile for their profile page: the profile itself, follower and
   * following counts, and the communities they've joined. null when there's no such
   * account; throws if the database can't be reached.
   */
  const fetchPerson = useCallback(async (id) => {
    if (!available || !ACCOUNT_ID.test(id)) return null;
    const [p, followers, followingCount, memberships] = await Promise.all([
      supabase.from('profiles').select(PROFILE_PAGE_COLUMNS).eq('id', id).maybeSingle(),
      supabase.from('follows').select('*', { count: 'exact', head: true }).eq('followee_id', id),
      supabase.from('follows').select('*', { count: 'exact', head: true }).eq('follower_id', id),
      supabase.from('community_members').select('community_id').eq('user_id', id),
    ]);
    const failed = p.error || followers.error || followingCount.error || memberships.error;
    if (failed) throw new Error(failed.message);
    if (!p.data) return null;
    return {
      ...publicProfileFromRow(p.data),
      followers: followers.count ?? 0,
      following: followingCount.count ?? 0,
      communityIds: memberships.data.map(r => r.community_id),
    };
  }, [available]);

  /** The people you follow */
  const fetchFollowing = useCallback(async () => {
    if (!available || !userId) return [];
    const { data, error } = await supabase
      .from('follows')
      .select(`created_at, person:profiles!follows_followee_id_fkey(${PERSON_COLUMNS})`)
      .eq('follower_id', userId)
      .order('created_at', { ascending: false });
    if (error) return [];
    return data.filter(r => r.person).map(r => fromPersonRow(r.person));
  }, [available, userId]);

  const markAllRead = useCallback(async () => {
    if (!userId) return;
    const unread = notifications.filter(n => !n.read).map(n => n.id);
    if (!unread.length) return;
    setNotifications(list => list.map(n => ({ ...n, read: true })));
    const { error } = await supabase.from('notifications').update({ read_at: new Date().toISOString() }).in('id', unread);
    if (error) toast({ title: "Couldn't update notifications", body: error.message, tone: 'red' });
  }, [userId, notifications]);

  const value = useMemo(() => ({
    available,
    following,
    followingCount: following.size,
    followerCount,
    isFollowing: id => following.has(id),
    toggleFollow,
    fetchPeople,
    fetchCommunityMembers,
    fetchPerson,
    fetchFollowing,
    notifications,
    unreadCount: notifications.filter(n => !n.read).length,
    markAllRead,
  }), [available, following, followerCount, toggleFollow, fetchPeople, fetchCommunityMembers, fetchPerson, fetchFollowing, notifications, markAllRead]);

  return <SocialContext.Provider value={value}>{children}</SocialContext.Provider>;
}

export function useSocial() {
  return useContext(SocialContext);
}
