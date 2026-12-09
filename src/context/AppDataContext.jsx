import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { toast } from '../lib/toast';
import { useAuth } from './AuthContext';
import { hobbies as mockHobbies } from '../data/hobbies';
import { communities as mockCommunities } from '../data/communities';
import { posts as mockPosts } from '../data/posts';
import { events as mockEvents } from '../data/events';
import { users } from '../data/users';
import { EVENTS_CHANGED_EVENT, fetchPublicEvents, fromEventRow } from '../services/eventService';

/* ============================================================
   APP DATA — the one door into content and user actions.
   With Supabase configured, the catalogue comes from the
   database, actions are saved to your account, and new posts
   and counts arrive live. Without it (demo mode), the bundled
   sample data is used and your joins, likes, saves, RSVPs,
   posts and replies are kept in this browser.
   ============================================================ */

const AppDataContext = createContext(null);

const LOCAL_STATE_KEY = 'cg-user-state';
const LOCAL_POSTS_KEY = 'cg-local-posts';
const LOCAL_REPLIES_KEY = 'cg-local-replies'; // { [postId]: reply[] }
const INTERESTS_KEY = 'cg-interests';
const MAX_LOCAL_MEDIA = 1_500_000; // characters of data URL (~1 MB image)

// In demo mode your posts are written as this author
const DEMO_ME = 'me';

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage full or blocked — demo state just won't survive a reload
  }
}

const demoAuthorName = (id) => users.find(u => u.id === id)?.name;

/* Sample content with honest counts: nobody has joined, liked or RSVP'd yet,
   and each community's post count is the sample posts it actually has */
const postsPerCommunity = mockPosts.reduce((acc, p) => {
  if (p.communityId) acc[p.communityId] = (acc[p.communityId] ?? 0) + 1;
  return acc;
}, {});

const MOCK_CATALOG = {
  hobbies: mockHobbies,
  communities: mockCommunities.map(c => ({ ...c, memberCount: 0, postCount: postsPerCommunity[c.id] ?? 0 })),
  posts: mockPosts.map(p => ({ ...p, authorName: demoAuthorName(p.authorId), likeCount: 0, replyCount: 0 })),
  events: mockEvents.map(e => ({ ...e, interested: 0 })),
};

/* ── Supabase rows → the shapes the pages already use ── */
const fromHobbyRow = r => ({
  id: r.id, name: r.name, emoji: r.emoji, color: r.color, category: r.category,
  description: r.description, longDescription: r.long_description,
});
const fromCommunityRow = r => ({
  id: r.id, hobbyId: r.hobby_id, name: r.name, description: r.description,
  memberCount: r.member_count, postCount: r.post_count, color: r.color, trending: r.trending,
  tags: r.tags, relatedHobbies: r.related_hobbies,
});
const fromPostRow = r => ({
  id: r.id, type: r.type, communityId: r.community_id,
  authorId: r.author_id ?? r.demo_author_id,
  authorName: r.author_name ?? demoAuthorName(r.demo_author_id),
  title: r.title, body: r.body, interests: r.interests, tags: r.tags, attachments: r.attachments,
  createdAt: r.created_at, replyCount: r.reply_count, likeCount: r.like_count,
});
const fromReplyRow = r => ({
  id: r.id, postId: r.post_id, authorId: r.author_id, body: r.body, createdAt: r.created_at,
  authorName: r.author?.name ?? 'Someone', authorAvatar: r.author?.avatar_url ?? null,
});
const REPLY_COLUMNS = 'id, post_id, author_id, body, created_at, author:profiles(name, avatar_url)';

async function fetchCatalog() {
  const [h, c, p, events] = await Promise.all([
    supabase.from('hobbies').select('*').order('sort_order'),
    supabase.from('communities').select('*').order('sort_order'),
    supabase.from('posts').select('*').order('created_at', { ascending: false }),
    fetchPublicEvents(),
  ]);
  const error = h.error || c.error || p.error;
  if (error) throw error;
  return {
    hobbies: h.data.map(fromHobbyRow),
    communities: c.data.map(fromCommunityRow),
    posts: p.data.map(fromPostRow),
    events,
  };
}

function adjustCount(list, id, field, delta) {
  return list.map(item => (item.id === id ? { ...item, [field]: Math.max(0, (item[field] ?? 0) + delta) } : item));
}

const toSets = (s = {}) => ({
  joined: new Set(s.joined),
  liked: new Set(s.liked),
  interested: new Set(s.interested),
  going: new Set(s.going),
  saved: new Set(s.saved),
});

const EMPTY_SETS = toSets();

/* Demo mode: fold this browser's saved actions, posts and replies into the sample counts */
function initialDemoCatalog(sets, localPosts, localReplies) {
  let { communities, posts, events } = MOCK_CATALOG;
  sets.joined.forEach(id => { communities = adjustCount(communities, id, 'memberCount', 1); });
  localPosts.forEach(p => { if (p.communityId) communities = adjustCount(communities, p.communityId, 'postCount', 1); });
  posts = [...localPosts, ...posts];
  sets.liked.forEach(id => { posts = adjustCount(posts, id, 'likeCount', 1); });
  Object.entries(localReplies).forEach(([postId, list]) => { posts = adjustCount(posts, postId, 'replyCount', list.length); });
  sets.interested.forEach(id => { events = adjustCount(events, id, 'interested', 1); });
  return { ...MOCK_CATALOG, communities, posts, events };
}

/* Upload a data-URL image to Storage so posts don't carry base64 blobs */
async function uploadMedia(userId, media) {
  const blob = await (await fetch(media.dataUrl)).blob();
  const safeName = media.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const path = `${userId}/${Date.now()}-${safeName}`;
  const { error } = await supabase.storage.from('post-media').upload(path, blob, { contentType: blob.type });
  if (error) throw error;
  const { data } = supabase.storage.from('post-media').getPublicUrl(path);
  return { url: data.publicUrl, name: media.name, type: media.type };
}

export function AppDataProvider({ children }) {
  const { configured, user, openSignIn } = useAuth();
  const userId = user?.id ?? null;

  const [userState, setUserState] = useState(() =>
    configured ? EMPTY_SETS : toSets(readJSON(LOCAL_STATE_KEY, {})));
  const [catalog, setCatalog] = useState(() =>
    configured ? MOCK_CATALOG : initialDemoCatalog(userState, readJSON(LOCAL_POSTS_KEY, []), readJSON(LOCAL_REPLIES_KEY, {})));
  const [interests, setInterests] = useState(() => readJSON(INTERESTS_KEY, []));
  const [profileName, setProfileName] = useState(null);

  // Refs let the async actions read the latest state without re-creating callbacks
  const stateRef = useRef(userState);
  const catalogRef = useRef(catalog);
  useLayoutEffect(() => {
    stateRef.current = userState;
    catalogRef.current = catalog;
  });

  /* ── Load the catalogue from Supabase ── */
  useEffect(() => {
    if (!configured) return;
    let cancelled = false;
    fetchCatalog()
      .then(next => {
        if (cancelled) return;
        if (next.hobbies.length === 0) {
          console.warn('[CommonGround] Supabase tables are empty — run supabase/seed.sql. Showing mock data.');
          return;
        }
        setCatalog(next);
      })
      .catch(err => {
        console.error('[CommonGround] Could not load data from Supabase', err);
        toast({ title: "Couldn't reach the database", body: 'Showing sample data for now.', tone: 'red' });
      });
    return () => { cancelled = true; };
  }, [configured]);

  /* ── Live updates: new posts appear and counts stay current for everyone ── */
  useEffect(() => {
    if (!configured) return;
    const channel = supabase
      .channel('catalog')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'posts' }, ({ new: row }) => {
        setCatalog(c => (c.posts.some(p => p.id === row.id) ? c : { ...c, posts: [fromPostRow(row), ...c.posts] }));
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'posts' }, ({ new: row }) => {
        setCatalog(c => ({ ...c, posts: c.posts.map(p => (p.id === row.id ? { ...p, likeCount: row.like_count, replyCount: row.reply_count } : p)) }));
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'posts' }, ({ old }) => {
        setCatalog(c => ({ ...c, posts: c.posts.filter(p => p.id !== old.id) }));
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'communities' }, ({ new: row }) => {
        setCatalog(c => ({
          ...c,
          communities: c.communities.map(x => (x.id === row.id ? { ...x, memberCount: row.member_count, postCount: row.post_count } : x)),
        }));
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'post_replies' }, ({ new: row }) => {
        // Open threads listen for this and reload their replies
        window.dispatchEvent(new CustomEvent('cg-reply', { detail: { postId: row.post_id } }));
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'events' }, ({ eventType, new: row, old }) => {
        if (eventType === 'DELETE' && old?.id) {
          setCatalog(c => ({ ...c, events: c.events.filter(e => e.id !== old.id) }));
          return;
        }
        if (!row) return;
        if (row.status && row.status !== 'approved') {
          setCatalog(c => ({ ...c, events: c.events.filter(e => e.id !== row.id) }));
          return;
        }
        const mapped = fromEventRow(row);
        setCatalog(c => {
          const exists = c.events.some(e => e.id === mapped.id);
          return {
            ...c,
            events: exists
              ? c.events.map(e => (e.id === mapped.id ? mapped : e))
              : [mapped, ...c.events],
          };
        });
      })
      .subscribe();

    const refreshPublicEvents = () => {
      fetchPublicEvents()
        .then(events => setCatalog(c => ({ ...c, events })))
        .catch(() => {});
    };
    window.addEventListener(EVENTS_CHANGED_EVENT, refreshPublicEvents);

    return () => {
      supabase.removeChannel(channel);
      window.removeEventListener(EVENTS_CHANGED_EVENT, refreshPublicEvents);
    };
  }, [configured]);

  /* ── Load the signed-in user's memberships, likes, saves, RSVPs and interests ── */
  useEffect(() => {
    if (!configured) return;
    if (!userId) {
      setUserState(EMPTY_SETS);
      setProfileName(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const [m, l, r, p, sv] = await Promise.all([
        supabase.from('community_members').select('community_id').eq('user_id', userId),
        supabase.from('post_likes').select('post_id').eq('user_id', userId),
        supabase.from('event_rsvps').select('event_id, status').eq('user_id', userId),
        supabase.from('profiles').select('name, interests').eq('id', userId).maybeSingle(),
        supabase.from('saved_posts').select('post_id').eq('user_id', userId),
      ]);
      if (cancelled) return;
      const error = m.error || l.error || r.error || p.error || sv.error;
      if (error) {
        toast({ title: "Couldn't load your activity", body: error.message, tone: 'red' });
        return;
      }
      setUserState(toSets({
        joined: m.data.map(row => row.community_id),
        liked: l.data.map(row => row.post_id),
        interested: r.data.filter(row => row.status === 'interested').map(row => row.event_id),
        going: r.data.filter(row => row.status === 'going').map(row => row.event_id),
        saved: sv.data.map(row => row.post_id),
      }));
      setProfileName(p.data?.name ?? null);

      // Carry over hobbies picked before signing in
      const saved = p.data?.interests ?? [];
      const local = readJSON(INTERESTS_KEY, []);
      if (saved.length === 0 && local.length > 0) {
        await supabase.from('profiles').update({ interests: local }).eq('id', userId);
      } else if (saved.length > 0) {
        setInterests(saved);
      }
    })();
    return () => { cancelled = true; };
  }, [configured, userId]);

  /* Demo mode: remember actions in this browser */
  useEffect(() => {
    if (configured) return;
    writeJSON(LOCAL_STATE_KEY, {
      joined: [...userState.joined],
      liked: [...userState.liked],
      interested: [...userState.interested],
      going: [...userState.going],
      saved: [...userState.saved],
    });
  }, [configured, userState]);

  /** Writes need an account when Supabase is on; demo mode never asks. */
  const requireAccount = useCallback((reason) => {
    if (!configured || userId) return true;
    openSignIn(reason);
    return false;
  }, [configured, userId, openSignIn]);

  /**
   * Flip `id` in one of the user's sets, keep the matching catalogue count in step,
   * and persist. Optimistic: reverts with a toast if the save fails.
   * Returns the new on/off state, or null if the save failed.
   */
  const flip = useCallback(async (kind, id, persist, count) => {
    const wasOn = stateRef.current[kind].has(id);
    const apply = (on) => {
      setUserState(s => {
        const next = new Set(s[kind]);
        if (on) next.add(id); else next.delete(id);
        return { ...s, [kind]: next };
      });
      if (count) {
        setCatalog(c => ({ ...c, [count.list]: adjustCount(c[count.list], id, count.field, on ? 1 : -1) }));
      }
    };
    apply(!wasOn);
    if (!configured) return !wasOn;
    try {
      const { error } = await persist(!wasOn);
      if (error) throw error;
      return !wasOn;
    } catch (err) {
      apply(wasOn);
      toast({ title: "Couldn't save that", body: err.message, tone: 'red' });
      return null;
    }
  }, [configured]);

  /* Insert or delete one of the user's rows in a join table */
  const rowWriter = useCallback((table, match) => (on) => (on
    ? supabase.from(table).insert({ ...match, user_id: userId })
    : supabase.from(table).delete().match({ ...match, user_id: userId })
  ), [userId]);

  const toggleJoin = useCallback(async (communityId) => {
    if (!requireAccount('Sign in to join communities.')) return null;
    const joined = await flip('joined', communityId,
      rowWriter('community_members', { community_id: communityId }),
      { list: 'communities', field: 'memberCount' });
    if (joined === null) return null;
    const name = catalogRef.current.communities.find(c => c.id === communityId)?.name ?? 'the community';
    toast(joined
      ? { title: `Joined ${name} 🌻`, body: 'Say hi in the feed.', tone: 'yellow' }
      : { title: `Left ${name}`, tone: 'ink' });
    return joined;
  }, [requireAccount, flip, rowWriter]);

  const toggleLike = useCallback(async (postId) => {
    if (!requireAccount('Sign in to like posts.')) return null;
    return flip('liked', postId, rowWriter('post_likes', { post_id: postId }), { list: 'posts', field: 'likeCount' });
  }, [requireAccount, flip, rowWriter]);

  const toggleInterested = useCallback(async (eventId) => {
    if (!requireAccount('Sign in to save events.')) return null;
    const on = await flip('interested', eventId,
      rowWriter('event_rsvps', { event_id: eventId, status: 'interested' }),
      { list: 'events', field: 'interested' });
    if (on) toast({ title: 'Saved to Interested ♡', tone: 'pink' });
    return on;
  }, [requireAccount, flip, rowWriter]);

  const markGoing = useCallback(async (eventId) => {
    if (stateRef.current.going.has(eventId)) return true;
    if (!requireAccount('Sign in to RSVP.')) return null;
    const on = await flip('going', eventId, rowWriter('event_rsvps', { event_id: eventId, status: 'going' }));
    if (on) toast({ title: "You're going! 🎉", body: "We'll keep your spot.", tone: 'green' });
    return on;
  }, [requireAccount, flip, rowWriter]);

  const toggleSave = useCallback(async (postId) => {
    if (!requireAccount('Sign in to save posts.')) return null;
    const on = await flip('saved', postId, rowWriter('saved_posts', { post_id: postId }));
    if (on) toast({ title: 'Saved for later 🔖', body: 'Find it under Profile → Saved.', tone: 'blue' });
    return on;
  }, [requireAccount, flip, rowWriter]);

  /* Set a post's reply count to what the database says, so live updates can't double it */
  const syncReplyCount = useCallback(async (postId) => {
    const { data } = await supabase.from('posts').select('reply_count').eq('id', postId).maybeSingle();
    if (data) setCatalog(c => ({ ...c, posts: c.posts.map(p => (p.id === postId ? { ...p, replyCount: data.reply_count } : p)) }));
  }, []);

  /** Replies on a post, oldest first */
  const fetchReplies = useCallback(async (postId) => {
    if (!configured) return readJSON(LOCAL_REPLIES_KEY, {})[postId] ?? [];
    const { data, error } = await supabase.from('post_replies').select(REPLY_COLUMNS).eq('post_id', postId).order('created_at');
    if (error) {
      toast({ title: "Couldn't load replies", body: error.message, tone: 'red' });
      return [];
    }
    return data.map(fromReplyRow);
  }, [configured]);

  /** Reply to a post. Returns the reply, or null if it wasn't posted. */
  const addReply = useCallback(async (postId, body, authorName) => {
    if (!requireAccount('Sign in to reply.')) return null;
    if (!configured) {
      const reply = { id: `local-${Date.now()}`, postId, authorId: DEMO_ME, authorName, body, createdAt: new Date().toISOString() };
      const all = readJSON(LOCAL_REPLIES_KEY, {});
      writeJSON(LOCAL_REPLIES_KEY, { ...all, [postId]: [...(all[postId] ?? []), reply] });
      setCatalog(c => ({ ...c, posts: adjustCount(c.posts, postId, 'replyCount', 1) }));
      return reply;
    }
    const { data, error } = await supabase.from('post_replies')
      .insert({ post_id: postId, author_id: userId, body }).select(REPLY_COLUMNS).single();
    if (error) {
      toast({ title: "Couldn't post your reply", body: error.message, tone: 'red' });
      return null;
    }
    syncReplyCount(postId);
    return fromReplyRow(data);
  }, [requireAccount, configured, userId, syncReplyCount]);

  /** Delete one of your replies. Returns true when it's gone. */
  const deleteReply = useCallback(async (reply) => {
    if (!configured) {
      const all = readJSON(LOCAL_REPLIES_KEY, {});
      writeJSON(LOCAL_REPLIES_KEY, { ...all, [reply.postId]: (all[reply.postId] ?? []).filter(r => r.id !== reply.id) });
      setCatalog(c => ({ ...c, posts: adjustCount(c.posts, reply.postId, 'replyCount', -1) }));
      return true;
    }
    const { error } = await supabase.from('post_replies').delete().eq('id', reply.id);
    if (error) {
      toast({ title: "Couldn't delete your reply", body: error.message, tone: 'red' });
      return false;
    }
    syncReplyCount(reply.postId);
    return true;
  }, [configured, syncReplyCount]);

  /** Hobbies picked on Discover. Never prompts — signed-out picks sync on sign-in. */
  const saveInterests = useCallback(async (ids) => {
    setInterests(ids);
    writeJSON(INTERESTS_KEY, ids);
    if (configured && userId) {
      const { error } = await supabase.from('profiles').update({ interests: ids }).eq('id', userId);
      if (error) toast({ title: "Couldn't save your hobbies", body: error.message, tone: 'red' });
    }
  }, [configured, userId]);

  /**
   * Publish a post. input: { type, title, body, communityId, interests, tags, attachments, authorName }
   * Returns the new post, or null if it wasn't published.
   */
  const createPost = useCallback(async (input) => {
    if (!requireAccount('Sign in to post.')) return null;
    const { media, ...rest } = input.attachments ?? {};

    let post;
    if (!configured) {
      post = {
        id: `local-${Date.now()}`,
        type: input.type,
        communityId: input.communityId,
        authorId: DEMO_ME,
        authorName: input.authorName,
        title: input.title,
        body: input.body,
        interests: input.interests,
        tags: input.tags,
        // Keep a photo only if it's small enough not to fill this browser's storage
        attachments: media?.dataUrl?.length > MAX_LOCAL_MEDIA ? rest : input.attachments ?? {},
        createdAt: new Date().toISOString(),
        replyCount: 0,
        likeCount: 0,
      };
      writeJSON(LOCAL_POSTS_KEY, [post, ...readJSON(LOCAL_POSTS_KEY, [])]);
    } else {
      try {
        const attachments = media?.dataUrl ? { ...rest, media: await uploadMedia(userId, media) } : input.attachments ?? {};
        const { data, error } = await supabase.from('posts').insert({
          community_id: input.communityId,
          author_id: userId,
          author_name: profileName ?? input.authorName,
          type: input.type,
          title: input.title,
          body: input.body,
          interests: input.interests,
          tags: input.tags,
          attachments,
        }).select().single();
        if (error) throw error;
        post = fromPostRow(data);
      } catch (err) {
        toast({ title: "Couldn't publish your post", body: err.message, tone: 'red' });
        return null;
      }
    }

    setCatalog(c => ({
      ...c,
      // The live update may already have added it
      posts: [post, ...c.posts.filter(p => p.id !== post.id)],
      communities: post.communityId ? adjustCount(c.communities, post.communityId, 'postCount', 1) : c.communities,
    }));
    return post;
  }, [requireAccount, configured, userId, profileName]);

  /** Remove one of your posts. Returns true when it's gone. */
  const deletePost = useCallback(async (postId) => {
    const post = catalogRef.current.posts.find(p => p.id === postId);
    if (configured) {
      const { error } = await supabase.from('posts').delete().eq('id', postId);
      if (error) {
        toast({ title: "Couldn't delete your post", body: error.message, tone: 'red' });
        return false;
      }
    } else {
      writeJSON(LOCAL_POSTS_KEY, readJSON(LOCAL_POSTS_KEY, []).filter(p => p.id !== postId));
    }
    setCatalog(c => ({
      ...c,
      posts: c.posts.filter(p => p.id !== postId),
      communities: post?.communityId ? adjustCount(c.communities, post.communityId, 'postCount', -1) : c.communities,
    }));
    return true;
  }, [configured]);

  const value = useMemo(() => {
    const { hobbies, communities, posts, events } = catalog;
    const me = configured ? userId : DEMO_ME;
    return {
      mode: configured ? 'supabase' : 'demo',
      /** Your author id: the signed-in user's id, 'me' in demo mode, null when signed out */
      me,
      myPosts: me ? posts.filter(p => p.authorId === me) : [],
      joinedCommunities: communities.filter(c => userState.joined.has(c.id)),
      goingEvents: events.filter(e => userState.going.has(e.id)),
      interestedEvents: events.filter(e => userState.interested.has(e.id)),
      hobbies,
      communities,
      posts,
      events,
      interests,
      getHobby: id => hobbies.find(h => h.id === id),
      getCommunity: id => communities.find(c => c.id === id),
      communitiesForHobby: hobbyId => communities.filter(c => c.hobbyId === hobbyId),
      trendingCommunities: communities.filter(c => c.trending),
      postsForCommunity: id => posts.filter(p => p.communityId === id),
      postsForInterest: id => posts.filter(p => p.interests?.includes(id)),
      isJoined: id => userState.joined.has(id),
      isLiked: id => userState.liked.has(id),
      isInterested: id => userState.interested.has(id),
      isGoing: id => userState.going.has(id),
      isSaved: id => userState.saved.has(id),
      savedPosts: posts.filter(p => userState.saved.has(p.id)),
      interestedEventIds: userState.interested,
      toggleJoin,
      toggleLike,
      toggleInterested,
      markGoing,
      saveInterests,
      createPost,
      deletePost,
      toggleSave,
      fetchReplies,
      addReply,
      deleteReply,
      requireAccount,
    };
  }, [catalog, configured, userId, interests, userState, toggleJoin, toggleLike, toggleInterested, markGoing,
    saveInterests, createPost, deletePost, toggleSave, fetchReplies, addReply, deleteReply, requireAccount]);

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData() {
  return useContext(AppDataContext);
}
