/* Choices on the sign-up page and in Settings → Your details.
   The ids match the checks on the member_details table. */

export const MIN_AGE = 13;
export const MAX_AGE = 120;
export const MIN_PASSWORD = 8;

export const WORKSHOP_OPTIONS = [
  { id: 'yes', emoji: '🙌', label: 'Yes, count me in', hint: 'Show me workshops first' },
  { id: 'maybe', emoji: '🤔', label: 'Maybe', hint: 'If one catches my eye' },
  { id: 'no', emoji: '🌙', label: 'Not right now', hint: 'Just here for the people' },
];

export const FORMAT_OPTIONS = [
  { id: 'in-person', emoji: '📍', label: 'In person' },
  { id: 'online', emoji: '💻', label: 'Online' },
];

export const AVAILABILITY_OPTIONS = [
  { id: 'weekday-daytime', emoji: '☀️', label: 'Weekday daytime' },
  { id: 'weekday-evenings', emoji: '🌆', label: 'Weekday evenings' },
  { id: 'weekends', emoji: '🎉', label: 'Weekends' },
];

export const EXPERIENCE_OPTIONS = [
  { id: 'new', emoji: '🌱', label: 'Brand new' },
  { id: 'some', emoji: '🌿', label: 'Dabbled a bit' },
  { id: 'lots', emoji: '🌻', label: 'Pretty experienced' },
];

export const LOOKING_FOR_OPTIONS = [
  { id: 'friends', emoji: '👋', label: 'Make friends' },
  { id: 'learn', emoji: '🧠', label: 'Learn something new' },
  { id: 'events', emoji: '🎟️', label: 'Go to events' },
  { id: 'share', emoji: '🖼️', label: 'Share what I make' },
  { id: 'teach', emoji: '🧑‍🏫', label: 'Teach or host' },
];

/** Label for an option id, for read-only summaries */
export function optionLabel(options, id) {
  return options.find(o => o.id === id)?.label ?? id;
}
