import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { toast } from '../lib/toast';
import { useAuth } from '../context/AuthContext';
import { newProfile, PROFILE_FIELDS } from '../data/profileData';
import { shrinkImage, blobToDataUrl } from '../lib/images';

const LOCAL_KEY = 'cg-profile';
// Columns on the profiles table; everything else lives in its `details` jsonb
const COLUMNS = ['name', 'role', 'bio', 'location', 'website'];
// Pictures: longest side in pixels when signed in (Storage) and in demo mode (this browser)
const IMAGE_SIZES = { avatar: { stored: 512, local: 192 }, cover: { stored: 1600, local: 900 } };
const AVATAR_BUCKET = 'avatars';

/* Only the editable fields — older saves also held sample stats and badges */
function pickFields(source) {
  const out = {};
  for (const key of PROFILE_FIELDS) {
    if (source?.[key] != null) out[key] = source[key];
  }
  return out;
}

function readLocalProfile() {
  try {
    const saved = localStorage.getItem(LOCAL_KEY);
    if (saved) return { ...newProfile(), ...pickFields(JSON.parse(saved)) };
  } catch {
    // fall through to a fresh profile
  }
  const fresh = newProfile();
  writeLocalProfile(fresh);
  return fresh;
}

function writeLocalProfile(profile) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(profile));
  } catch {
    // storage full or blocked
  }
}

function fromRow(row) {
  const profile = { ...newProfile(row.name ?? 'Explorer', row.created_at), ...row.details, id: row.id };
  for (const col of COLUMNS) {
    if (row[col] != null) profile[col] = row[col];
  }
  profile.avatarUrl = row.avatar_url ?? null;
  return profile;
}

function toRow(profile) {
  const details = { ...profile };
  delete details.id;
  delete details.avatarUrl;
  const row = { details, avatar_url: profile.avatarUrl ?? null };
  for (const col of COLUMNS) {
    row[col] = profile[col] ?? null;
    delete details[col];
  }
  return row;
}

/* The Storage path inside the avatars bucket, from one of its public URLs */
function avatarPath(url) {
  const marker = `/object/public/${AVATAR_BUCKET}/`;
  const at = typeof url === 'string' ? url.indexOf(marker) : -1;
  return at === -1 ? null : decodeURIComponent(url.slice(at + marker.length));
}

/**
 * Your editable profile. Signed in: your row in Supabase.
 * Otherwise (demo mode): kept in this browser.
 * Returns { profile, updateProfile, uploadImage, loading, loadError, retry }.
 */
export function useProfile() {
  const { configured, user } = useAuth();
  const userId = user?.id ?? null;
  const signedIn = configured && userId;
  const [remote, setRemote] = useState(null);
  const [local, setLocal] = useState(readLocalProfile);
  // Set when your profile couldn't be fetched; retry() asks again
  const [loadError, setLoadError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  // Saves merge onto the latest loaded profile, not a stale render's copy
  const remoteRef = useRef(null);

  useEffect(() => {
    if (!signedIn) {
      remoteRef.current = null;
      setRemote(null);
      return;
    }
    let cancelled = false;
    supabase.from('profiles').select('*').eq('id', userId).single().then(({ data, error }) => {
      if (cancelled) return;
      if (error) {
        setLoadError(error);
        return;
      }
      remoteRef.current = fromRow(data);
      setRemote(remoteRef.current);
    });
    return () => { cancelled = true; };
  }, [signedIn, userId, attempt]);

  const retry = useCallback(() => {
    setLoadError(null);
    setAttempt(a => a + 1);
  }, []);

  const updateProfile = useCallback(async (fields) => {
    if (!signedIn) {
      setLocal(prev => {
        const next = { ...prev, ...fields };
        writeLocalProfile(next);
        return next;
      });
      return;
    }
    const next = { ...remoteRef.current, ...fields };
    remoteRef.current = next;
    setRemote(next);
    const { error } = await supabase.from('profiles').update(toRow(next)).eq('id', userId);
    if (error) toast({ title: "Couldn't save your profile", body: error.message, tone: 'red' });
  }, [signedIn, userId]);

  /**
   * Set your profile picture ('avatar') or banner ('cover') from a picked file.
   * Signed in: shrunk and uploaded to Storage under avatars/<your id>/, and the old one removed.
   * Demo mode: shrunk further and kept in this browser.
   */
  const uploadImage = useCallback(async (kind, file) => {
    const size = IMAGE_SIZES[kind];
    const fieldsFor = url => (kind === 'avatar' ? { avatarUrl: url } : { cover: { type: 'image', value: url } });
    try {
      if (!signedIn) {
        const url = await blobToDataUrl(await shrinkImage(file, size.local, 0.8));
        await updateProfile(fieldsFor(url));
        return url;
      }
      const previous = kind === 'avatar' ? remoteRef.current?.avatarUrl : remoteRef.current?.cover?.value;
      const blob = await shrinkImage(file, size.stored);
      const path = `${userId}/${kind}-${Date.now()}.jpg`;
      const { error } = await supabase.storage.from(AVATAR_BUCKET).upload(path, blob, { contentType: 'image/jpeg' });
      if (error) throw error;
      const { data } = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(path);
      await updateProfile(fieldsFor(data.publicUrl));
      const oldPath = avatarPath(previous);
      if (oldPath) supabase.storage.from(AVATAR_BUCKET).remove([oldPath]);
      return data.publicUrl;
    } catch (err) {
      toast({ title: "Couldn't use that picture", body: err.message, tone: 'red' });
      return null;
    }
  }, [signedIn, userId, updateProfile]);

  return {
    profile: signedIn ? remote : local,
    updateProfile,
    uploadImage,
    loading: Boolean(signedIn && !remote && !loadError),
    loadError: signedIn && !remote ? loadError : null,
    retry,
  };
}
