/**
 * Where someone's profile lives: yours at /profile, everyone else's at /people/:id.
 * `me` is your author id (useAppData().me). null when there's no one to link to.
 */
export function profilePath(id, me) {
  if (!id) return null;
  return id === me ? '/profile' : `/people/${encodeURIComponent(id)}`;
}
