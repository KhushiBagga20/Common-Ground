/* The fields you can edit on your profile, and what a brand-new profile starts with.
   Counts, hobbies, communities and activity aren't stored here: the profile page
   works them out from what you actually do. */

// avatarUrl: picture URL (or a small data URL in demo mode)
// cover: { type: 'gradient' | 'image', value } for the banner, or null for the default
export const PROFILE_FIELDS = ['name', 'role', 'bio', 'location', 'website', 'joined', 'avatarUrl', 'cover'];

export function newProfile(name = 'Explorer', createdAt = new Date()) {
  return {
    name,
    role: '',
    bio: '',
    location: '',
    website: '',
    joined: `Joined ${new Date(createdAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`,
    avatarUrl: null,
    cover: null,
  };
}
