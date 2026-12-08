import { useState } from 'react';
import { Share2, Check } from 'lucide-react';
import Button from '../common/Button';

// Your vibe comes from the category most of your hobbies fall into
const VIBE_BY_CATEGORY = {
  Creative: { badge: 'Creative Soul', emoji: '🎨', color: 'var(--pink)' },
  Music: { badge: 'Music Maker', emoji: '🎸', color: 'var(--orange)' },
  Fitness: { badge: 'Always Moving', emoji: '🏃', color: 'var(--green)' },
  Tech: { badge: 'Tinkerer', emoji: '🤖', color: 'var(--blue)' },
  Lifestyle: { badge: 'Homebody Hero', emoji: '🍳', color: 'var(--yellow)' },
  Performance: { badge: 'Showstopper', emoji: '💃', color: 'var(--red)' },
  Strategy: { badge: 'Big Thinker', emoji: '♟️', color: 'var(--purple)' },
  Entertainment: { badge: 'Story Seeker', emoji: '🎮', color: 'var(--purple)' },
  Making: { badge: 'Maker', emoji: '🪚', color: 'var(--orange)' },
  Science: { badge: 'Stargazer', emoji: '🔭', color: 'var(--blue)' },
  Sports: { badge: 'Thrill Seeker', emoji: '🛹', color: 'var(--red)' },
};
const DEFAULT_VIBE = { badge: 'Curious Explorer', emoji: '🧭', color: 'var(--purple)' };

function vibeFor(hobbies) {
  const counts = {};
  for (const h of hobbies) counts[h.category] = (counts[h.category] ?? 0) + 1;
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0];
  return VIBE_BY_CATEGORY[top] ?? DEFAULT_VIBE;
}

export default function ShareVibeCard({ hobbies }) {
  const [copied, setCopied] = useState(false);
  const vibe = vibeFor(hobbies);
  const names = hobbies.slice(0, 3).map(h => h.name);

  const handleShare = async () => {
    const text = names.length
      ? `My CommonGround vibe: ${vibe.badge} ${vibe.emoji}, into ${names.join(', ')}. ${window.location.origin}`
      : `Finding my people on CommonGround ${vibe.emoji} ${window.location.origin}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard blocked; nothing to undo
    }
  };

  return (
    <div className="profile-card profile-card--sidebar profile-card--vibe">
      <div className="profile-card__header">
        <h3 className="profile-card__title">Share Your Vibe</h3>
      </div>

      <div className="profile-card__body">
        <div className="profile-vibe-display" style={{ '--vibe-color': vibe.color }}>
          <div className="profile-vibe-display__badge">
            <span className="profile-vibe-display__emoji">{vibe.emoji}</span>
            <span className="profile-vibe-display__title">{vibe.badge}</span>
          </div>

          {names.length > 0 && (
            <div className="profile-vibe-display__tags">
              {names.map(name => (
                <span key={name} className="profile-vibe-display__tag">{name}</span>
              ))}
            </div>
          )}
        </div>

        <p className="profile-card__sidebar-desc">
          Copy a line about your hobbies to share anywhere.
        </p>

        <Button
          size="sm"
          className="profile-card__sidebar-btn"
          icon={copied ? <Check size={14} /> : <Share2 size={14} />}
          onClick={handleShare}
        >
          {copied ? 'Copied!' : 'Copy my vibe'}
        </Button>
      </div>
    </div>
  );
}
