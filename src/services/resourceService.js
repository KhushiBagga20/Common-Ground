import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { starterResources } from '../data/resources';

export const RESOURCE_BUCKET = 'community-resources';
export const MAX_PDF_BYTES = 15 * 1024 * 1024; // 15 MB — matches SQL bucket file_size_limit

const ALLOWED_YT_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
]);

/* ── Error helpers ────────────────────────────────────────────── */

export function isSetupPendingError(error) {
  if (!error) return false;
  const code = String(error.code || '');
  const msg = String(error.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === '42703' ||
    code === 'PGRST205' ||
    code === 'PGRST204' ||
    msg.includes('could not find the table') ||
    msg.includes('does not exist') ||
    msg.includes('bucket not found') ||
    msg.includes('schema cache')
  );
}

function makeSetupPendingError(detail) {
  const err = new Error(
    detail ||
      'Supabase backend setup for Community Resources is pending manual execution by your Supabase admin.'
  );
  err.isSetupPending = true;
  return err;
}

/* ── Row mapping ──────────────────────────────────────────────── */

export function fromResourceRow(row) {
  return {
    id: row.id,
    communityId: row.community_id,
    userId: row.user_id ?? null,
    contributorName: row.contributor_name || (row.is_curated ? 'Curated Starter' : 'Community Member'),
    title: row.title,
    description: row.description ?? '',
    resourceType: row.resource_type, // 'pdf' | 'youtube_playlist'
    category: row.category,
    filePath: row.file_path ?? null,
    resourceUrl: row.resource_url ?? null,
    thumbnailUrl: row.thumbnail_url ?? null,
    isCurated: Boolean(row.is_curated),
    createdAt: row.created_at,
    updatedAt: row.updated_at ?? row.created_at,
  };
}

export function starterResourcesFor(communityId) {
  return starterResources
    .filter((r) => r.communityId === communityId)
    .map((r) => ({ ...r, filePath: null, userId: null }));
}

/* ── Validation helpers ───────────────────────────────────────── */

export function validatePdfFile(file) {
  if (!file) {
    return { valid: false, error: 'Please select a PDF file to upload.' };
  }
  const hasPdfExt = /\.pdf$/i.test(file.name || '');
  const hasPdfMime = file.type === 'application/pdf';
  if (!hasPdfMime && !(file.type === '' && hasPdfExt)) {
    return { valid: false, error: 'Only PDF files (.pdf) are allowed.' };
  }
  if (!hasPdfExt && !hasPdfMime) {
    return { valid: false, error: 'Selected file must be a valid PDF document.' };
  }
  if (file.size <= 0) {
    return { valid: false, error: 'The selected PDF file appears to be empty.' };
  }
  if (file.size > MAX_PDF_BYTES) {
    const mb = (MAX_PDF_BYTES / (1024 * 1024)).toFixed(0);
    return { valid: false, error: `PDF exceeds the ${mb} MB size limit.` };
  }
  return { valid: true, error: null };
}

export function validateYouTubePlaylistUrl(rawUrl) {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return { valid: false, normalizedUrl: null, playlistId: null, error: 'Please enter a YouTube playlist URL.' };
  }
  let parsed;
  try {
    parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
  } catch {
    return { valid: false, normalizedUrl: null, playlistId: null, error: 'Enter a valid URL starting with https://.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, normalizedUrl: null, playlistId: null, error: 'URL must use http or https.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_YT_HOSTS.has(host)) {
    return {
      valid: false,
      normalizedUrl: null,
      playlistId: null,
      error: 'Please enter a YouTube playlist URL (e.g. https://www.youtube.com/playlist?list=...).',
    };
  }

  const listId = parsed.searchParams.get('list')?.trim() || '';
  if (!listId || !/^[A-Za-z0-9_-]{10,80}$/.test(listId)) {
    return {
      valid: false,
      normalizedUrl: null,
      playlistId: null,
      error: 'URL must include a valid YouTube playlist ID (?list=...). Single videos without a playlist are not allowed.',
    };
  }

  return {
    valid: true,
    playlistId: listId,
    normalizedUrl: `https://www.youtube.com/playlist?list=${encodeURIComponent(listId)}`,
    error: null,
  };
}

/* ── Permissions helpers ──────────────────────────────────────── */

export function canViewResources({ isPrivate, isMember }) {
  if (!isPrivate) return true;
  return Boolean(isMember);
}

export function canAddResource({ userId, isMember }) {
  return Boolean(userId && isMember);
}

export function canEditResource({ resource, userId, isMember, isAdmin }) {
  if (!userId || !isMember || !resource) return false;
  if (isAdmin) return true;
  return Boolean(resource.userId && resource.userId === userId);
}

export function canDeleteResource({ resource, userId, isMember, isAdmin }) {
  return canEditResource({ resource, userId, isMember, isAdmin });
}

/* ── Membership & privacy status ──────────────────────────────── */

export async function fetchCommunityAccess(communityId, userId) {
  if (!isSupabaseConfigured || !communityId) {
    return { isMember: false, isAdmin: false, isPrivate: false, roleSetupPending: false };
  }

  let isPrivate = false;
  let roleSetupPending = false;

  // Check community privacy flag if migration has added is_private
  const { data: commRow, error: commErr } = await supabase
    .from('communities')
    .select('id, is_private')
    .eq('id', communityId)
    .maybeSingle();

  if (commErr) {
    if (isSetupPendingError(commErr)) {
      roleSetupPending = true;
    }
  } else if (commRow) {
    isPrivate = Boolean(commRow.is_private);
  }

  if (!userId) {
    return { isMember: false, isAdmin: false, isPrivate, roleSetupPending };
  }

  const { data: memberRow, error: memberErr } = await supabase
    .from('community_members')
    .select('community_id, user_id, role')
    .eq('community_id', communityId)
    .eq('user_id', userId)
    .maybeSingle();

  if (memberErr) {
    if (isSetupPendingError(memberErr)) {
      roleSetupPending = true;
      // Fallback to existing pre-migration schema without `role` column
      const { data: legacyMember } = await supabase
        .from('community_members')
        .select('community_id, user_id')
        .eq('community_id', communityId)
        .eq('user_id', userId)
        .maybeSingle();
      return {
        isMember: Boolean(legacyMember),
        isAdmin: false,
        isPrivate,
        roleSetupPending: true,
      };
    }
    return { isMember: false, isAdmin: false, isPrivate, roleSetupPending };
  }

  return {
    isMember: Boolean(memberRow),
    isAdmin: memberRow?.role === 'admin',
    isPrivate,
    roleSetupPending,
  };
}

/* ── Fetch community resources ────────────────────────────────── */

export async function fetchCommunityResources(communityId) {
  if (!communityId) {
    return { resources: [], setupPending: false, demoMode: false, error: null };
  }

  if (!isSupabaseConfigured) {
    return {
      resources: starterResourcesFor(communityId),
      setupPending: false,
      demoMode: true,
      error: null,
    };
  }

  const { data, error } = await supabase
    .from('community_resources')
    .select('*')
    .eq('community_id', communityId)
    .order('is_curated', { ascending: true })
    .order('created_at', { ascending: false });

  if (error) {
    if (isSetupPendingError(error)) {
      return {
        resources: starterResourcesFor(communityId),
        setupPending: true,
        demoMode: false,
        error: null,
      };
    }
    return {
      resources: [],
      setupPending: false,
      demoMode: false,
      error: error.message || 'Could not load community resources from Supabase.',
    };
  }

  return {
    resources: (data ?? []).map(fromResourceRow),
    setupPending: false,
    demoMode: false,
    error: null,
  };
}

/* ── Storage upload with real progress ────────────────────────── */

function sanitizePdfFilename(filename) {
  const base = (filename || 'resource.pdf')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_{2,}/g, '_');
  return /\.pdf$/i.test(base) ? base : `${base}.pdf`;
}

function uploadViaSignedUrl(signedUrl, file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', signedUrl, true);
    xhr.setRequestHeader('Content-Type', 'application/pdf');

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && typeof onProgress === 'function') {
        const pct = Math.min(99, Math.max(5, Math.round((evt.loaded / evt.total) * 100)));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve();
      } else {
        reject(new Error(`PDF upload failed with status ${xhr.status}.`));
      }
    };

    xhr.onerror = () => reject(new Error('Network error while uploading PDF to Supabase Storage.'));
    xhr.onabort = () => reject(new Error('PDF upload was cancelled.'));
    xhr.send(file);
  });
}

export async function uploadResourcePdf({ communityId, userId, file, onProgress }) {
  if (!isSupabaseConfigured) {
    throw makeSetupPendingError('Supabase is not configured in this environment.');
  }
  const check = validatePdfFile(file);
  if (!check.valid) throw new Error(check.error);

  const safeName = sanitizePdfFilename(file.name);
  const path = `${communityId}/${userId}/${Date.now()}-${safeName}`;

  onProgress?.(5);
  const { data: signedData, error: signedErr } = await supabase.storage
    .from(RESOURCE_BUCKET)
    .createSignedUploadUrl(path);

  if (signedErr) {
    if (isSetupPendingError(signedErr)) {
      throw makeSetupPendingError(
        `Storage bucket "${RESOURCE_BUCKET}" is not set up yet. Apply the pending Storage SQL before uploading PDFs.`
      );
    }
    throw new Error(signedErr.message || 'Could not initialize PDF upload.');
  }

  if (signedData?.signedUrl) {
    await uploadViaSignedUrl(signedData.signedUrl, file, onProgress);
    return path;
  }

  // Standard SDK upload fallback if signedUrl was omitted
  const { error: uploadErr } = await supabase.storage
    .from(RESOURCE_BUCKET)
    .upload(path, file, { contentType: 'application/pdf', upsert: false });

  if (uploadErr) {
    if (isSetupPendingError(uploadErr)) {
      throw makeSetupPendingError(
        `Storage bucket "${RESOURCE_BUCKET}" is not set up yet. Apply the pending Storage SQL before uploading PDFs.`
      );
    }
    throw new Error(uploadErr.message || 'Failed to upload PDF.');
  }
  onProgress?.(100);
  return path;
}

/* ── Create, Edit, Delete, Open ───────────────────────────────── */

export async function createResource({
  communityId,
  userId,
  title,
  description,
  resourceType,
  category,
  file,
  playlistUrl,
  onProgress,
}) {
  if (!isSupabaseConfigured) {
    throw makeSetupPendingError('Supabase is not configured. Connect Supabase to save new resources.');
  }
  if (!userId) {
    throw new Error('Sign in and join this community to add a resource.');
  }

  const cleanTitle = (title || '').trim();
  const cleanDesc = (description || '').trim();
  const cleanCat = (category || '').trim();
  if (!cleanTitle) throw new Error('Resource title is required.');
  if (!cleanCat) throw new Error('Resource category is required.');

  let filePath = null;
  let resourceUrl = null;

  if (resourceType === 'pdf') {
    filePath = await uploadResourcePdf({ communityId, userId, file, onProgress });
  } else if (resourceType === 'youtube_playlist') {
    const ytCheck = validateYouTubePlaylistUrl(playlistUrl);
    if (!ytCheck.valid) throw new Error(ytCheck.error);
    resourceUrl = ytCheck.normalizedUrl;
  } else {
    throw new Error('Unsupported resource type.');
  }

  const { data, error } = await supabase
    .from('community_resources')
    .insert({
      community_id: communityId,
      user_id: userId,
      title: cleanTitle,
      description: cleanDesc,
      resource_type: resourceType,
      category: cleanCat,
      file_path: filePath,
      resource_url: resourceUrl,
    })
    .select('*')
    .single();

  if (error) {
    // Clean up uploaded PDF if metadata insert failed so Storage stays clean
    if (filePath) {
      await supabase.storage.from(RESOURCE_BUCKET).remove([filePath]).catch(() => {});
    }
    if (isSetupPendingError(error)) {
      throw makeSetupPendingError();
    }
    throw new Error(error.message || 'Could not save resource metadata.');
  }

  return fromResourceRow(data);
}

export async function updateResource({
  resource,
  userId,
  title,
  description,
  resourceType,
  category,
  file,
  playlistUrl,
  onProgress,
}) {
  if (!isSupabaseConfigured) {
    throw makeSetupPendingError('Supabase is not configured.');
  }
  if (!resource?.id) throw new Error('Missing resource identifier.');

  const cleanTitle = (title || '').trim();
  const cleanDesc = (description || '').trim();
  const cleanCat = (category || '').trim();
  if (!cleanTitle) throw new Error('Resource title is required.');
  if (!cleanCat) throw new Error('Resource category is required.');

  let nextFilePath = resource.filePath ?? null;
  let nextResourceUrl = resource.resourceUrl ?? null;
  let newlyUploadedPath = null;
  let pathToRemoveAfterUpdate = null;

  if (resourceType === 'pdf') {
    if (file) {
      newlyUploadedPath = await uploadResourcePdf({
        communityId: resource.communityId,
        userId,
        file,
        onProgress,
      });
      if (resource.filePath) pathToRemoveAfterUpdate = resource.filePath;
      nextFilePath = newlyUploadedPath;
      nextResourceUrl = null;
    } else if (!nextFilePath && !nextResourceUrl) {
      throw new Error('Please upload a PDF file.');
    }
  } else if (resourceType === 'youtube_playlist') {
    const ytCheck = validateYouTubePlaylistUrl(playlistUrl);
    if (!ytCheck.valid) throw new Error(ytCheck.error);
    if (resource.filePath) pathToRemoveAfterUpdate = resource.filePath;
    nextFilePath = null;
    nextResourceUrl = ytCheck.normalizedUrl;
  } else {
    throw new Error('Unsupported resource type.');
  }

  const { data, error } = await supabase
    .from('community_resources')
    .update({
      title: cleanTitle,
      description: cleanDesc,
      resource_type: resourceType,
      category: cleanCat,
      file_path: nextFilePath,
      resource_url: nextResourceUrl,
    })
    .eq('id', resource.id)
    .select('*')
    .single();

  if (error) {
    if (newlyUploadedPath) {
      await supabase.storage.from(RESOURCE_BUCKET).remove([newlyUploadedPath]).catch(() => {});
    }
    if (isSetupPendingError(error)) {
      throw makeSetupPendingError();
    }
    throw new Error(error.message || 'Could not update resource.');
  }

  // Safely remove superseded Storage PDF only after DB update succeeded
  if (
    pathToRemoveAfterUpdate &&
    pathToRemoveAfterUpdate.startsWith(`${resource.communityId}/`)
  ) {
    await supabase.storage.from(RESOURCE_BUCKET).remove([pathToRemoveAfterUpdate]).catch(() => {});
  }

  return fromResourceRow(data);
}

export async function deleteResource(resource) {
  if (!isSupabaseConfigured) {
    throw makeSetupPendingError('Supabase is not configured.');
  }
  if (!resource?.id) throw new Error('Missing resource identifier.');

  const { error } = await supabase
    .from('community_resources')
    .delete()
    .eq('id', resource.id);

  if (error) {
    if (isSetupPendingError(error)) {
      throw makeSetupPendingError();
    }
    throw new Error(error.message || 'Could not delete resource.');
  }

  // Safely remove only the exact PDF belonging to this resource in this community folder
  let storageWarning = null;
  if (
    resource.filePath &&
    typeof resource.filePath === 'string' &&
    resource.filePath.startsWith(`${resource.communityId}/`)
  ) {
    const { error: storageErr } = await supabase.storage
      .from(RESOURCE_BUCKET)
      .remove([resource.filePath]);
    if (storageErr) {
      storageWarning = storageErr.message;
    }
  }

  return { deletedId: resource.id, storageWarning };
}

export async function resolveResourceOpenUrl(resource) {
  if (!resource) throw new Error('Missing resource.');
  if (resource.resourceType === 'youtube_playlist') {
    if (!resource.resourceUrl) throw new Error('Playlist URL is missing.');
    return resource.resourceUrl;
  }

  if (resource.filePath) {
    if (!isSupabaseConfigured) {
      throw makeSetupPendingError('Supabase is required to open uploaded PDF files.');
    }
    const { data, error } = await supabase.storage
      .from(RESOURCE_BUCKET)
      .createSignedUrl(resource.filePath, 3600);
    if (error) {
      if (isSetupPendingError(error)) {
        throw makeSetupPendingError(
          `Storage bucket "${RESOURCE_BUCKET}" is not configured yet.`
        );
      }
      throw new Error(error.message || 'Could not generate PDF access link.');
    }
    if (!data?.signedUrl) {
      throw new Error('Could not generate a signed link for this PDF.');
    }
    return data.signedUrl;
  }

  if (resource.resourceUrl) {
    return resource.resourceUrl;
  }

  throw new Error('This resource does not have an accessible file or URL.');
}
