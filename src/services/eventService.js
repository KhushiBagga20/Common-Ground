import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { events as baseMockEvents, eventImages } from '../data/events';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

/* ============================================================
   CENTRALIZED EVENT SERVICE
   ------------------------------------------------------------
   Uses Supabase (`public.events` + RLS + `public.is_admin()`)
   when configured, and falls back to the localStorage demo store
   only when Supabase env vars are not set.
   ============================================================ */

const STORAGE_KEY = 'cg-events-store-v1';
const RSVP_STORAGE_KEY = 'cg-hosted-event-rsvps-v1';
export const EVENTS_CHANGED_EVENT = 'cg-events-changed';

const BASE_DESCRIPTIONS = {
  'evt-1': 'Join us for a relaxed pottery workshop where you can learn basic hand-building and wheel-throwing techniques, meet other creative people, and go home with something you made yourself. All materials provided. No experience needed.',
  'evt-2': 'Start from absolute zero and play your first real song by the end of this session. Our instructor will walk you through chords, strumming patterns, and how to read tabs. Just bring yourself.',
  'evt-3': 'An energetic, beginner-friendly K-Pop dance class covering popular choreography. No dance experience required. Great for meeting people and having a genuinely fun evening.',
  'evt-4': 'A casual meetup for anyone who loves watercolor painting or wants to try it for the first time. Bring your paints if you have them, or borrow ours. Good music, good company, great vibes.',
  'evt-5': 'Start your Sunday with a guided yoga session by the lake. Suitable for all levels. Bring a mat, arrive five minutes early, and be ready to feel fantastic for the rest of the day.',
  'evt-6': 'A slow, exploratory walk through the city with film cameras in hand. We will stop at interesting spots, chat about technique, and share rolls afterward. Bring any film camera.',
  'evt-7': 'Learn to cook three simple, delicious meals you will actually want to make again. Online session with live Q&A. All you need is basic kitchen equipment and a willingness to get your hands dirty.',
  'evt-8': 'An evening exploring the overlap between AI-generated visuals and human creativity. Part discussion, part live demo, part collaborative experiment. Open to everyone curious.',
};

const BASE_HOSTS = {
  'evt-1': 'Priya S. · CommonGround Member',
  'evt-2': 'Rohan K. · Music Enthusiast',
  'evt-3': 'Anika L. · Dance Community Lead',
  'evt-4': 'Meera T. · Watercolor Circle',
  'evt-5': 'Yoga with Dev · Sukhna Circle',
  'evt-6': 'Film Collective CHD',
  'evt-7': 'Cook with Nisha · Online Kitchen',
  'evt-8': 'Aarav M. · AI and Art Community',
};

const BASE_COMMUNITIES = {
  'evt-1': { id: null, name: 'General Event' },
  'evt-2': { id: 'acoustic-sessions', name: 'Acoustic Sessions' },
  'evt-3': { id: 'dance-freestyle', name: 'Freestyle Flow' },
  'evt-4': { id: 'urban-sketchers', name: 'Urban Sketchers' },
  'evt-5': { id: null, name: 'General Event' },
  'evt-6': { id: 'film-photography', name: 'Film Photography' },
  'evt-7': { id: 'student-chefs', name: 'Student Chefs' },
  'evt-8': { id: 'ml-study-group', name: 'ML Study Group' },
};

function pickFallbackImageKey(category) {
  const map = {
    Workshop: 'pottery',
    Meetup: 'photography',
    Online: 'aiml',
    Local: 'film',
    Music: 'guitar',
    Art: 'drawing',
    Dance: 'running',
    Craft: 'pottery',
  };
  return map[category] ?? 'pottery';
}

/* ── Helper: format ISO date & time into CommonGround labels ─── */
export function formatEventDateLabel(dateStr) {
  if (!dateStr) return '';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const dateObj = new Date(parts[0], parts[1] - 1, parts[2]);
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${days[dateObj.getDay()]}, ${dateObj.getDate()} ${months[dateObj.getMonth()]} ${dateObj.getFullYear()}`;
}

export function formatTimeRange(startTime, endTime) {
  const formatOne = (t) => {
    if (!t) return '';
    const [hStr, mStr] = t.split(':');
    const h = Number(hStr);
    const m = Number(mStr);
    if (Number.isNaN(h) || Number.isNaN(m)) return t;
    const period = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12}:${String(m).padStart(2, '0')} ${period}`;
  };
  const start = formatOne(startTime);
  const end = formatOne(endTime);
  if (start && end) return `${start} – ${end}`;
  return start || end || '';
}

/* ── Normalize a Supabase `events` row into the UI shape ─────── */
export function fromEventRow(row) {
  const fallbackKey = pickFallbackImageKey(row.category);
  const resolvedImage =
    row.poster_url ||
    (row.image_key ? eventImages[row.image_key] : null) ||
    eventImages[fallbackKey] ||
    eventImages.pottery;

  const baseDesc = row.description || '';
  const fullDesc = row.full_description ?? (BASE_DESCRIPTIONS[row.id] || baseDesc);
  const comm = BASE_COMMUNITIES[row.id];

  return {
    id: row.id,
    title: row.title,
    category: row.category || 'Meetup',
    date: row.date_label || (row.date_iso ? formatEventDateLabel(row.date_iso) : ''),
    dateISO: row.date_iso || null,
    time: row.time_label || formatTimeRange(row.start_time, row.end_time) || '',
    startTime: row.start_time || null,
    endTime: row.end_time || null,
    locationType: row.location_type || 'in-person',
    location: row.location || null,
    meetingLink: row.meeting_link || (row.location_type === 'online' && BASE_DESCRIPTIONS[row.id] ? 'https://meet.jit.si/CommonGroundSession' : null),
    registrationLink: row.registration_link || null,
    maxParticipants: row.max_participants ?? null,
    description: baseDesc,
    fullDescription: fullDesc,
    interested: row.interested_count ?? 0,
    imageKey: row.image_key || null,
    posterUrl: row.poster_url || null,
    image: resolvedImage,
    communityId: row.community_id ?? comm?.id ?? null,
    communityName: row.community_name || comm?.name || 'General Event',
    hostId: row.host_id || 'system',
    hostName: row.host_name || BASE_HOSTS[row.id] || 'CommonGround Community',
    status: row.status || 'approved',
    rejectionReason: row.rejection_reason || null,
    submittedAt: row.submitted_at || row.created_at || null,
    reviewedAt: row.reviewed_at || null,
    reviewedBy: row.reviewed_by || null,
    source: row.host_id ? 'hosted' : 'catalog',
  };
}

function isMissingSchemaError(err) {
  if (!err) return false;
  const code = String(err.code || '');
  const msg = String(err.message || '');
  return (
    code === '42703' ||
    code === 'PGRST202' ||
    code === 'PGRST204' ||
    /does not exist/i.test(msg) ||
    /could not find the function/i.test(msg) ||
    /schema cache/i.test(msg)
  );
}

function createSchemaError(detail) {
  return Object.assign(
    new Error(
      detail ||
        'Event moderation backend schema is not installed on Supabase yet. Apply supabase/migrations/20261209120000_admin_events_moderation.sql first.'
    ),
    { code: 'ADMIN_SCHEMA_MISSING' }
  );
}

/* ── Demo-mode localStorage store (only when !isSupabaseConfigured) ── */
function createInitialSeed() {
  const approvedBase = baseMockEvents.map((evt, index) => {
    const comm = BASE_COMMUNITIES[evt.id] ?? { id: null, name: 'General Event' };
    return {
      ...evt,
      fullDescription: BASE_DESCRIPTIONS[evt.id] ?? evt.description,
      hostId: 'system',
      hostName: BASE_HOSTS[evt.id] ?? 'CommonGround Community',
      status: 'approved',
      maxParticipants: 24 + (index % 3) * 8,
      meetingLink: evt.locationType === 'online' ? 'https://meet.jit.si/CommonGroundSession' : null,
      registrationLink: null,
      communityId: comm.id,
      communityName: comm.name,
      interested: 0,
      rejectionReason: null,
      submittedAt: new Date(Date.now() - (14 - index) * 86_400_000).toISOString(),
      reviewedAt: new Date(Date.now() - (13 - index) * 86_400_000).toISOString(),
      source: 'catalog',
    };
  });

  const sampleSubmissions = [
    {
      id: 'evt-seed-pending-1',
      title: 'Analog Collage & Zine Night ✂️',
      category: 'Craft',
      date: 'Sat, 21 Jun 2025',
      dateISO: '2025-06-21',
      time: '5:00 PM – 7:30 PM',
      locationType: 'in-person',
      location: 'Student Activity Center, Room 104',
      meetingLink: null,
      description: 'Bring old magazines, scissors, and glue sticks to make your own 8-page mini zine.',
      fullDescription: 'Bring old magazines, scissors, and glue sticks to make your own 8-page mini zine. We will have extra paper, risograph prints, and snacks to share while everyone builds a pocket zine to trade at the end.',
      imageKey: 'drawing',
      image: eventImages.drawing,
      hostId: 'me',
      hostName: 'You · Campus Creator',
      status: 'pending',
      maxParticipants: 20,
      registrationLink: '',
      communityId: 'sketch-daily',
      communityName: 'Sketch Daily',
      interested: 0,
      rejectionReason: null,
      submittedAt: new Date(Date.now() - 3 * 3_600_000).toISOString(),
      reviewedAt: null,
      source: 'hosted',
    },
    {
      id: 'evt-seed-pending-2',
      title: 'Indie Game Playtest & Pizza Night 🎮',
      category: 'Meetup',
      date: 'Thu, 26 Jun 2025',
      dateISO: '2025-06-26',
      time: '6:30 PM – 8:30 PM',
      locationType: 'online',
      location: null,
      meetingLink: 'https://discord.gg/commonground-playtest',
      description: 'Playtest prototypes built by student devs and give friendly, honest feedback.',
      fullDescription: 'Got a weird little prototype or just love trying indie games early? Join our Discord stage for rapid 15-minute playtests, live bug hunts, and constructive design notes.',
      imageKey: 'aiml',
      image: eventImages.aiml,
      hostId: 'u6',
      hostName: 'Alex Rivera',
      status: 'pending',
      maxParticipants: 40,
      registrationLink: 'https://lu.ma/indie-playtest-night',
      communityId: 'indie-game-nights',
      communityName: 'Indie Game Nights',
      interested: 0,
      rejectionReason: null,
      submittedAt: new Date(Date.now() - 9 * 3_600_000).toISOString(),
      reviewedAt: null,
      source: 'hosted',
    },
    {
      id: 'evt-seed-rejected-1',
      title: 'Midnight Acoustic Rooftop Jam 🎸',
      category: 'Music',
      date: 'Fri, 13 Jun 2025',
      dateISO: '2025-06-13',
      time: '11:30 PM – 1:30 AM',
      locationType: 'in-person',
      location: 'North Hostel Terrace',
      meetingLink: null,
      description: 'Late-night acoustic singalong under the stars.',
      fullDescription: 'Late-night acoustic singalong under the stars. Bring guitars, ukuleles, and warm layers.',
      imageKey: 'guitar',
      image: eventImages.guitar,
      hostId: 'me',
      hostName: 'You · Campus Creator',
      status: 'rejected',
      maxParticipants: 30,
      registrationLink: '',
      communityId: 'acoustic-sessions',
      communityName: 'Acoustic Sessions',
      interested: 0,
      rejectionReason: 'Campus quiet hours begin at 10:30 PM and the hostel terrace requires prior safety clearance. Please reschedule to an earlier evening slot (before 9:30 PM) at the Student Lawn.',
      submittedAt: new Date(Date.now() - 2 * 86_400_000).toISOString(),
      reviewedAt: new Date(Date.now() - 1 * 86_400_000).toISOString(),
      source: 'hosted',
    },
  ];

  return [...sampleSubmissions, ...approvedBase];
}

function hydrateEvent(evt) {
  const resolvedImage = evt.image || (evt.imageKey ? eventImages[evt.imageKey] : null) || eventImages.pottery;
  return {
    ...evt,
    image: evt.imageKey && (!evt.image || !evt.image.startsWith('data:'))
      ? (eventImages[evt.imageKey] ?? resolvedImage)
      : resolvedImage,
  };
}

function loadStore() {
  if (isSupabaseConfigured) return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map(hydrateEvent);
      }
    }
  } catch {
    // Fall back to fresh seed
  }
  const seed = createInitialSeed();
  persistStore(seed);
  return seed;
}

function persistStore(list) {
  if (isSupabaseConfigured) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Storage full or unavailable
  }
}

function loadHostedRsvps() {
  if (isSupabaseConfigured) return { interested: [], going: [] };
  try {
    const raw = localStorage.getItem(RSVP_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        interested: Array.isArray(parsed.interested) ? parsed.interested : [],
        going: Array.isArray(parsed.going) ? parsed.going : [],
      };
    }
  } catch {
    // ignore
  }
  return { interested: [], going: [] };
}

function persistHostedRsvps(rsvps) {
  if (isSupabaseConfigured) return;
  try {
    localStorage.setItem(RSVP_STORAGE_KEY, JSON.stringify(rsvps));
  } catch {
    // ignore
  }
}

let eventsStore = loadStore();
let hostedRsvps = loadHostedRsvps();
const listeners = new Set();

function emit() {
  listeners.forEach((listener) => listener());
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(EVENTS_CHANGED_EVENT));
  }
}

export function subscribeEvents(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/* ── Pure List Filters & Counts ──────────────────────────────── */
export function getEvents(sourceList = eventsStore) {
  return sourceList.filter((e) => e.status === 'approved');
}

export function getApprovedEvents(sourceList = eventsStore) {
  return getEvents(sourceList);
}

export function getPendingEvents(sourceList = eventsStore) {
  return sourceList.filter((e) => e.status === 'pending');
}

export function getRejectedEvents(sourceList = eventsStore) {
  return sourceList.filter((e) => e.status === 'rejected');
}

export function getMyEvents(hostId = 'me', sourceList = eventsStore) {
  const targetIds = new Set(isSupabaseConfigured ? [] : ['me']);
  if (hostId) targetIds.add(hostId);
  return sourceList
    .filter((e) => targetIds.has(e.hostId))
    .sort((a, b) => new Date(b.submittedAt || 0) - new Date(a.submittedAt || 0));
}

export function getEventCounts(sourceList = eventsStore) {
  let pending = 0;
  let approved = 0;
  let rejected = 0;
  for (const evt of sourceList) {
    if (evt.status === 'pending') pending++;
    else if (evt.status === 'approved') approved++;
    else if (evt.status === 'rejected') rejected++;
  }
  return {
    total: sourceList.length,
    pending,
    approved,
    rejected,
  };
}

/* ── Backend Admin & Event Queries (Supabase + RLS) ──────────── */

/**
 * Verify admin privileges on the backend via `public.is_admin()`.
 * Never trusts client-side state alone.
 */
export async function checkIsAdmin() {
  if (!isSupabaseConfigured || !supabase) {
    return false;
  }
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!userData?.user) return false;

  const { data, error } = await supabase.rpc('is_admin');
  if (error) {
    if (isMissingSchemaError(error)) {
      throw createSchemaError(
        'The `is_admin()` RPC is missing in Supabase. Apply the migration `supabase/migrations/20261209120000_admin_events_moderation.sql` to your Supabase project.'
      );
    }
    throw error;
  }
  return Boolean(data);
}

/**
 * Fetch all events for the admin dashboard (RLS restricts pending/rejected
 * rows on the backend to verified admins only).
 */
export async function fetchAdminEvents() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase is not configured.');
  }
  const { data, error } = await supabase
    .from('events')
    .select('*')
    .order('submitted_at', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    if (isMissingSchemaError(error)) {
      throw createSchemaError(
        'The `events` table is missing moderation columns (`status`, `submitted_at`, `rejection_reason`). Apply `supabase/migrations/20261209120000_admin_events_moderation.sql`.'
      );
    }
    throw error;
  }
  return (data ?? []).map(fromEventRow);
}

/**
 * Fetch approved public events from Supabase (with safe fallback if the
 * moderation migration hasn't been applied to the remote DB yet).
 */
export async function fetchPublicEvents() {
  if (!isSupabaseConfigured || !supabase) {
    return getEvents(eventsStore);
  }
  const { data, error } = await supabase
    .from('events')
    .select('*')
    .eq('status', 'approved')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false });

  if (error) {
    if (isMissingSchemaError(error)) {
      const fallback = await supabase.from('events').select('*').order('sort_order', { ascending: true });
      if (fallback.error) throw fallback.error;
      return (fallback.data ?? []).map(fromEventRow);
    }
    throw error;
  }
  return (data ?? []).map(fromEventRow);
}

/**
 * Fetch events hosted by the signed-in user (pending, approved, rejected).
 */
export async function fetchMyHostedEvents(userId, { strict = false } = {}) {
  if (!isSupabaseConfigured || !supabase) {
    return getMyEvents(userId || 'me', eventsStore);
  }
  if (!userId) return [];

  const { data, error } = await supabase
    .from('events')
    .select('*')
    .eq('host_id', userId)
    .order('submitted_at', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    if (isMissingSchemaError(error)) {
      if (strict) {
        throw createSchemaError(
          'Hosted events columns (`host_id`, `status`, `rejection_reason`) are missing on Supabase. Apply `supabase/migrations/20261209120000_admin_events_moderation.sql`.'
        );
      }
      return [];
    }
    throw error;
  }
  return (data ?? []).map(fromEventRow);
}

async function uploadEventPoster(userId, dataUrl) {
  if (!dataUrl || !supabase || !userId) return null;
  const blob = await (await fetch(dataUrl)).blob();
  const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
  const path = `${userId}/event-${Date.now()}.${ext}`;

  for (const bucket of ['event-posters', 'post-media']) {
    const { error } = await supabase.storage
      .from(bucket)
      .upload(path, blob, { contentType: blob.type || 'image/jpeg' });
    if (!error) {
      const { data } = supabase.storage.from(bucket).getPublicUrl(path);
      return data.publicUrl;
    }
  }
  throw new Error('Could not upload the event poster image. Check storage bucket configuration.');
}

/**
 * Submit a new event (always starts as 'pending').
 */
export async function createEvent(eventData) {
  const formattedDate = eventData.dateLabel || formatEventDateLabel(eventData.date);
  const formattedTime = eventData.timeLabel || formatTimeRange(eventData.startTime, eventData.endTime) || eventData.time || '';
  const fallbackKey = pickFallbackImageKey(eventData.category);

  if (isSupabaseConfigured && supabase) {
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError) throw userError;
    const authUser = userData?.user;
    if (!authUser) {
      throw new Error('Log in to submit an event for admin approval.');
    }

    const posterUrl = eventData.posterDataUrl
      ? await uploadEventPoster(authUser.id, eventData.posterDataUrl)
      : null;

    const payload = {
      title: eventData.title.trim(),
      category: eventData.category,
      date_label: formattedDate,
      date_iso: eventData.date || null,
      time_label: formattedTime,
      start_time: eventData.startTime || null,
      end_time: eventData.endTime || null,
      location_type: eventData.locationType,
      location: eventData.locationType === 'in-person' ? eventData.location.trim() : null,
      meeting_link: eventData.locationType === 'online' ? eventData.meetingLink.trim() : null,
      registration_link: eventData.registrationLink?.trim() || null,
      max_participants: Number(eventData.maxParticipants) || null,
      description: eventData.description.trim(),
      full_description: eventData.description.trim(),
      image_key: fallbackKey,
      poster_url: posterUrl,
      community_id: eventData.communityId || null,
      community_name: eventData.communityName || 'General Event',
      host_id: authUser.id,
      host_name: eventData.hostName || null,
      status: 'pending',
    };

    const { data, error } = await supabase
      .from('events')
      .insert(payload)
      .select()
      .single();

    if (error) {
      if (isMissingSchemaError(error)) {
        throw createSchemaError(
          'Cannot save hosted events until `supabase/migrations/20261209120000_admin_events_moderation.sql` is applied to Supabase.'
        );
      }
      throw error;
    }
    emit();
    return fromEventRow(data);
  }

  // Demo mode fallback
  const now = new Date().toISOString();
  const newEvent = hydrateEvent({
    id: `evt-host-${Date.now()}`,
    title: eventData.title.trim(),
    description: eventData.description.trim(),
    fullDescription: eventData.description.trim(),
    category: eventData.category,
    date: formattedDate,
    dateISO: eventData.date || null,
    time: formattedTime,
    startTime: eventData.startTime || null,
    endTime: eventData.endTime || null,
    locationType: eventData.locationType,
    location: eventData.locationType === 'in-person' ? eventData.location.trim() : null,
    meetingLink: eventData.locationType === 'online' ? eventData.meetingLink.trim() : null,
    maxParticipants: Number(eventData.maxParticipants),
    image: eventData.posterDataUrl || eventImages[fallbackKey],
    imageKey: eventData.posterDataUrl ? null : fallbackKey,
    registrationLink: eventData.registrationLink?.trim() || null,
    communityId: eventData.communityId || null,
    communityName: eventData.communityName || 'General Event',
    hostId: eventData.hostId || 'me',
    hostName: eventData.hostName || 'You · CommonGround Member',
    status: 'pending',
    interested: 0,
    rejectionReason: null,
    submittedAt: now,
    reviewedAt: null,
    source: 'hosted',
  });

  eventsStore = [newEvent, ...eventsStore];
  persistStore(eventsStore);
  emit();
  return newEvent;
}

/**
 * Approve an event and publish it to the public Events list.
 * Enforced in Supabase by RLS (`public.is_admin()`).
 */
export async function approveEvent(eventId, adminUserId = null) {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('events')
      .update({
        status: 'approved',
        rejection_reason: null,
        reviewed_at: new Date().toISOString(),
        reviewed_by: adminUserId || null,
      })
      .eq('id', eventId)
      .select()
      .single();

    if (error) {
      if (isMissingSchemaError(error)) throw createSchemaError();
      throw error;
    }
    emit();
    return fromEventRow(data);
  }

  let updated = null;
  const now = new Date().toISOString();
  eventsStore = eventsStore.map((evt) => {
    if (evt.id !== eventId) return evt;
    updated = { ...evt, status: 'approved', rejectionReason: null, reviewedAt: now };
    return updated;
  });
  if (updated) {
    persistStore(eventsStore);
    emit();
  }
  return updated;
}

/**
 * Reject an event with a mandatory reason visible to the host.
 * Enforced both in the UI and via DB constraint + RLS (`public.is_admin()`).
 */
export async function rejectEvent(eventId, reason, adminUserId = null) {
  const trimmed = (reason ?? '').trim();
  if (!trimmed) {
    throw new Error('A rejection reason is required.');
  }

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('events')
      .update({
        status: 'rejected',
        rejection_reason: trimmed,
        reviewed_at: new Date().toISOString(),
        reviewed_by: adminUserId || null,
      })
      .eq('id', eventId)
      .select()
      .single();

    if (error) {
      if (isMissingSchemaError(error)) throw createSchemaError();
      throw error;
    }
    emit();
    return fromEventRow(data);
  }

  let updated = null;
  const now = new Date().toISOString();
  eventsStore = eventsStore.map((evt) => {
    if (evt.id !== eventId) return evt;
    updated = { ...evt, status: 'rejected', rejectionReason: trimmed, reviewedAt: now };
    return updated;
  });
  if (updated) {
    persistStore(eventsStore);
    emit();
  }
  return updated;
}

/* ── Demo-mode Helpers & React Hooks ─────────────────────────── */
export function getAllEvents() {
  return eventsStore;
}

export function getHostedRsvps() {
  return hostedRsvps;
}

export function toggleHostedInterest(eventId) {
  if (isSupabaseConfigured) return false;
  const exists = hostedRsvps.interested.includes(eventId);
  const nextInterested = exists
    ? hostedRsvps.interested.filter((id) => id !== eventId)
    : [...hostedRsvps.interested, eventId];
  hostedRsvps = { ...hostedRsvps, interested: nextInterested };
  persistHostedRsvps(hostedRsvps);

  eventsStore = eventsStore.map((evt) =>
    evt.id === eventId
      ? { ...evt, interested: Math.max(0, (evt.interested ?? 0) + (exists ? -1 : 1)) }
      : evt
  );
  persistStore(eventsStore);
  emit();
  return !exists;
}

export function markHostedGoing(eventId) {
  if (isSupabaseConfigured) return false;
  if (hostedRsvps.going.includes(eventId)) return true;
  hostedRsvps = { ...hostedRsvps, going: [...hostedRsvps.going, eventId] };
  persistHostedRsvps(hostedRsvps);
  emit();
  return true;
}

export function useAllEvents() {
  return useSyncExternalStore(subscribeEvents, () => eventsStore);
}

export function useHostedRsvps() {
  return useSyncExternalStore(subscribeEvents, () => hostedRsvps);
}

/**
 * Reactive hook for the signed-in host's submitted events (used by
 * MyHostedEvents and Profile). Works with Supabase or demo mode.
 */
export function useMyHostedEvents(userId, { strict = false } = {}) {
  const demoEvents = useAllEvents();
  const [remoteEvents, setRemoteEvents] = useState([]);
  const [loading, setLoading] = useState(Boolean(isSupabaseConfigured && userId));
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    if (!userId) {
      setRemoteEvents([]);
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const rows = await fetchMyHostedEvents(userId, { strict });
      setRemoteEvents(rows);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [userId, strict]);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      setError(null);
      return;
    }
    load();
    const onChanged = () => load();
    window.addEventListener(EVENTS_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(EVENTS_CHANGED_EVENT, onChanged);
  }, [load]);

  if (!isSupabaseConfigured) {
    return {
      events: getMyEvents(userId || 'me', demoEvents),
      loading: false,
      error: null,
      refresh: () => {},
    };
  }

  return {
    events: remoteEvents,
    loading,
    error,
    refresh: load,
  };
}

export const eventService = {
  checkIsAdmin,
  fetchAdminEvents,
  fetchPublicEvents,
  fetchMyHostedEvents,
  getEvents,
  getPendingEvents,
  getMyEvents,
  createEvent,
  approveEvent,
  rejectEvent,
  getAllEvents,
  getRejectedEvents,
  getEventCounts,
};

export default eventService;
