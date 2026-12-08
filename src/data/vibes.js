/* Moods for the "Pick your vibe" picker on Explore, each pointing at a few hobbies */

import vibeChillImg from '../assets/vibes/vibe_chill.svg';
import vibeCreativeImg from '../assets/vibes/vibe_creative.svg';
import vibeSocialImg from '../assets/vibes/vibe_social.svg';
import vibeActiveImg from '../assets/vibes/vibe_active.svg';
import vibeLearnImg from '../assets/vibes/vibe_learn.svg';
import vibeOutdoorsImg from '../assets/vibes/vibe_outdoors.svg';

export const vibes = [
  {
    id: 'chill',
    label: 'Chill',
    emoji: '☀️',
    color: '#FFD43B',
    image: vibeChillImg,
    description: 'Slow-paced, cozy, relaxing vibes',
    hobbies: ['photography', 'writing', 'gardening', 'cooking'],
  },
  {
    id: 'creative',
    label: 'Creative',
    emoji: '🎨',
    color: '#FF72B6',
    image: vibeCreativeImg,
    description: 'Express yourself through art & music',
    hobbies: ['photography', 'guitar', 'drawing', 'film'],
  },
  {
    id: 'social',
    label: 'Social',
    emoji: '🎵',
    color: '#9B72FF',
    image: vibeSocialImg,
    description: 'Meet fellow enthusiasts and connect',
    hobbies: ['guitar', 'film', 'photography', 'dance'],
  },
  {
    id: 'active',
    label: 'Active',
    emoji: '🏃',
    color: '#FF914D',
    image: vibeActiveImg,
    description: 'Get moving, sweat, and energize',
    hobbies: ['running', 'cycling', 'dance', 'bouldering'],
  },
  {
    id: 'learn',
    label: 'Learn',
    emoji: '🧠',
    color: '#4D7CFE',
    image: vibeLearnImg,
    description: 'Expand your mind, skills & ideas',
    hobbies: ['ai-ml', 'writing', 'chess', 'astronomy'],
  },
  {
    id: 'outdoors',
    label: 'Outdoors',
    emoji: '🌿',
    color: '#5BCB77',
    image: vibeOutdoorsImg,
    description: 'Fresh air, nature, and adventure',
    hobbies: ['running', 'cycling', 'gardening', 'photography'],
  },
];
