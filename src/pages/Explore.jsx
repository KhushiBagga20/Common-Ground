import { useState, useMemo, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Shuffle, Sparkles, ArrowRight } from 'lucide-react';
import PageCanvas from '../components/layout/PageCanvas';
import PageHeader from '../components/common/PageHeader';
import KineticCheckerboard from '../components/common/KineticCheckerboard';
import StickerStack from '../components/common/StickerStack';
import Burst from '../components/common/Burst';
import Ticker from '../components/common/Ticker';
import InterestTag from '../components/common/InterestTag';
import Smiley from '../components/common/Smiley';
import { hobbyCategories } from '../data/hobbies';
import { hobbyArt, communityArt } from '../data/art';
import { vibes } from '../data/vibes';
import { useAppData } from '../context/AppDataContext';
import { staggerContainer, staggerItem } from '../animations/variants';
import { revealAt, isDarkColor } from '../lib/motion';
import { celebrate } from '../lib/celebrate';
import './Explore.css';

/* Hobby sticker art, falling back to the emoji */
function HobbyArt({ hobby, className }) {
  const art = hobbyArt[hobby.id];
  return art
    ? <img src={art} alt="" className={className} loading="lazy" />
    : <span className={`${className} ${className}--emoji`}>{hobby.emoji}</span>;
}

export default function Explore() {
  const navigate = useNavigate();
  const location = useLocation();
  const { hobbies, communities, getHobby, isJoined, toggleJoin } = useAppData();
  const params = new URLSearchParams(location.search);
  const [searchQuery, setSearchQuery] = useState(params.get('q') ?? '');
  const [activeCategory, setActiveCategory] = useState('All');
  const [selectedVibe, setSelectedVibe] = useState(null);
  const [spinning, setSpinning] = useState(false);
  const searchRef = useRef(null);

  // On arrival: Ground's search button sends ?focus=search, its "Explore communities" sends #communities
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get('focus') === 'search') searchRef.current?.focus();
    if (url.hash) document.getElementById(url.hash.slice(1))?.scrollIntoView({ block: 'start' });
  }, []);

  const query = searchQuery.trim().toLowerCase();

  const filteredHobbies = useMemo(() => {
    let result = hobbies;
    if (activeCategory !== 'All') {
      result = result.filter(h => h.category === activeCategory);
    }
    if (query) {
      result = result.filter(h =>
        h.name.toLowerCase().includes(query) ||
        h.category.toLowerCase().includes(query) ||
        h.description.toLowerCase().includes(query)
      );
    }
    return result;
  }, [hobbies, query, activeCategory]);

  // The search box covers communities too
  const filteredCommunities = useMemo(() => {
    if (!query) return communities;
    return communities.filter(c =>
      c.name.toLowerCase().includes(query) ||
      c.description.toLowerCase().includes(query) ||
      c.tags.some(t => t.toLowerCase().includes(query))
    );
  }, [communities, query]);

  const vibe = vibes.find(v => v.id === selectedVibe);
  const vibeHobbies = vibe ? vibe.hobbies.map(id => getHobby(id)).filter(Boolean) : [];

  // Hobbies without a community land on Community's "might not exist yet" state
  const openHobby = (hobby) => {
    const community = communities.find(c => c.hobbyId === hobby.id);
    navigate(`/community/${community ? community.id : hobby.id}`);
  };

  const surpriseMe = () => {
    setSpinning(true);
    const pick = hobbies[Math.floor(Math.random() * hobbies.length)];
    setTimeout(() => openHobby(pick), 450);
  };

  const handleJoin = async (e, communityId) => {
    e.stopPropagation();
    const el = e.currentTarget;
    if (await toggleJoin(communityId)) celebrate(el);
  };

  return (
    <PageCanvas>
      <KineticCheckerboard tint="var(--yellow)" />
      <motion.div
        className="explore"
        variants={staggerContainer}
        initial="initial"
        animate="animate"
      >
        {/* Header */}
        <PageHeader
          channel={1}
          name="Explore"
          title="Find your"
          highlight="thing."
          subtitle="Browse every hobby, peek into the communities around them, and follow whatever makes you curious."
          color="var(--yellow)"
          highlightColor="var(--pink)"
          pattern="dots"
          art={<StickerStack items={['📸', '🎸', '🧗', '🎨']} colors={['var(--paper)', 'var(--blue)', 'var(--green)', 'var(--pink)']} />}
        >
          <button type="button" className="hero-btn" onClick={() => navigate('/discover')}>
            Take the 30-sec quiz <ArrowRight size={16} />
          </button>
          <button type="button" className="hero-btn hero-btn--light" onClick={surpriseMe}>
            <Shuffle size={16} className={spinning ? 'explore__spin' : ''} /> Surprise me
          </button>
        </PageHeader>

        {/* Pick your vibe */}
        <motion.section className="explore__section" variants={staggerItem}>
          <div className="explore__section-head">
            <h2 className="explore__section-title section-title">Pick your vibe ✨</h2>
            <p className="text-muted">What are you in the mood for today?</p>
          </div>
          <div className="explore__vibes" role="radiogroup" aria-label="Vibes">
            {vibes.map(v => {
              const on = selectedVibe === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  className={`explore__vibe sticker sticker--hover ${on ? 'explore__vibe--on' : ''}`}
                  style={{ '--vibe-color': v.color, '--card-accent': 'var(--border)' }}
                  onClick={() => setSelectedVibe(on ? null : v.id)}
                >
                  <img src={v.image} alt="" className="explore__vibe-img wiggle-on-hover" />
                  <span className="explore__vibe-label">{v.label}</span>
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            {vibe ? (
              <motion.div
                key={vibe.id}
                className="explore__vibe-results"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              >
                <p className="explore__vibe-caption mono-label">
                  {vibe.emoji} {vibe.label} · {vibe.description}
                </p>
                <div className="explore__vibe-grid">
                  {vibeHobbies.map(h => (
                    <button
                      key={h.id}
                      type="button"
                      className="explore__vibe-pick sticker sticker--hover"
                      style={{ '--card-accent': h.color }}
                      onClick={() => openHobby(h)}
                    >
                      <HobbyArt hobby={h} className="explore__vibe-pick-art" />
                      <span className="explore__vibe-pick-body">
                        <strong>{h.name}</strong>
                        <span className="text-muted">{h.description}</span>
                      </span>
                      <ArrowRight size={16} />
                    </button>
                  ))}
                </div>
              </motion.div>
            ) : (
              <motion.p
                key="idle"
                className="explore__vibe-idle"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              >
                <Sparkles size={15} /> Pick a vibe to see hobbies that match it.
              </motion.p>
            )}
          </AnimatePresence>
        </motion.section>

        {/* Search */}
        <motion.div className="explore__search" variants={staggerItem}>
          <Search size={18} className="explore__search-icon" />
          <input
            ref={searchRef}
            type="text"
            className="explore__search-input"
            placeholder="Find a hobby or community"
            aria-label="Search hobbies and communities"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </motion.div>

        {/* Categories */}
        <motion.div className="explore__categories" variants={staggerItem}>
          <button
            className={`explore__category-btn ${activeCategory === 'All' ? 'explore__category-btn--active' : ''}`}
            onClick={() => setActiveCategory('All')}
          >
            All
          </button>
          {hobbyCategories.map(cat => (
            <button
              key={cat}
              className={`explore__category-btn ${activeCategory === cat ? 'explore__category-btn--active' : ''}`}
              onClick={() => setActiveCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </motion.div>

        {/* Hobbies grid */}
        <motion.section className="explore__section" variants={staggerItem}>
          <h2 className="explore__section-title section-title">
            {activeCategory === 'All' ? 'All Hobbies' : activeCategory}
            <span className="explore__count mono-label">{String(filteredHobbies.length).padStart(2, '0')}</span>
          </h2>
          <div className="explore__hobby-grid">
            {filteredHobbies.map((hobby, i) => (
              <motion.div
                key={hobby.id}
                className={`explore__poster sticker sticker--hover ${isDarkColor(hobby.color) ? 'explore__poster--dark' : ''}`}
                style={{ '--poster-color': hobby.color, '--card-accent': 'var(--border)' }}
                {...revealAt(i, 4)}
                onClick={() => openHobby(hobby)}
              >
                <div className="explore__poster-top mono-label">
                  <span>No.{String(hobbies.indexOf(hobby) + 1).padStart(2, '0')}</span>
                  <span className="explore__poster-cat">{hobby.category}</span>
                </div>
                <div className="explore__poster-art">
                  <HobbyArt hobby={hobby} className="explore__poster-img wiggle-on-hover" />
                </div>
                <h3
                  className="explore__poster-title display"
                  style={{ '--len': Math.max(7, ...hobby.name.split(/\s+/).map(word => word.length)) }}
                >
                  {hobby.name}
                </h3>
                <p className="explore__poster-label">{hobby.description}</p>
              </motion.div>
            ))}
          </div>

          {filteredHobbies.length === 0 && (
            <div className="explore__empty">
              <Smiley size={40} mood="neutral" />
              <p className="text-muted">No hobbies found. Try a different search?</p>
            </div>
          )}
        </motion.section>

        {/* Communities */}
        <motion.section id="communities" className="explore__section" variants={staggerItem}>
          <h2 className="explore__section-title section-title">
            Communities
            <span className="explore__count mono-label">{String(filteredCommunities.length).padStart(2, '0')}</span>
          </h2>
          <div className="explore__trending">
            {filteredCommunities.map((community, i) => {
              const art = communityArt[community.id];
              const joined = isJoined(community.id);
              return (
                <motion.div
                  key={community.id}
                  className="explore__trending-card sticker sticker--hover"
                  style={{ '--card-accent': community.color, '--comm-color': community.color }}
                  {...revealAt(i, 4)}
                  onClick={() => navigate(`/community/${community.id}`)}
                >
                  <div className={`explore__trending-band ${art ? 'explore__trending-band--art' : ''}`}>
                    {art
                      ? <img src={art} alt="" className="explore__trending-art" loading="lazy" />
                      : <span className="explore__trending-emoji">{getHobby(community.hobbyId)?.emoji ?? '✨'}</span>}
                    {community.trending && <Burst text="HOT" color="var(--yellow)" size={58} className="explore__trending-burst" />}
                  </div>
                  <h3 className="explore__trending-name">{community.name}</h3>
                  <p className="explore__trending-desc text-muted">{community.description}</p>
                  <div className="explore__trending-foot">
                    <span className="explore__trending-meta text-muted">
                      <Ticker value={community.memberCount} /> people · <Ticker value={community.postCount} /> posts
                    </span>
                    <button
                      type="button"
                      className={`explore__join ${joined ? 'explore__join--on' : ''}`}
                      onClick={(e) => handleJoin(e, community.id)}
                    >
                      {joined ? 'Joined ✓' : 'Join'}
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>

          {filteredCommunities.length === 0 && (
            <div className="explore__empty">
              <Smiley size={40} mood="neutral" />
              <p className="text-muted">No communities match that search.</p>
            </div>
          )}
        </motion.section>

        {/* Interest tags cloud */}
        <motion.section className="explore__section" variants={staggerItem}>
          <h2 className="explore__section-title section-title">Quick explore</h2>
          <div className="explore__tags-cloud">
            {hobbies.map(hobby => (
              <InterestTag
                key={hobby.id}
                label={hobby.name}
                emoji={hobby.emoji}
                color={hobby.color}
                onClick={() => openHobby(hobby)}
              />
            ))}
          </div>
        </motion.section>
      </motion.div>
    </PageCanvas>
  );
}
