import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Heart, Moon, RotateCcw, Sun, X } from 'lucide-react';
import KineticCheckerboard from '../components/common/KineticCheckerboard';
import Burst from '../components/common/Burst';
import HobbyCard from '../components/discover/HobbyCard';
import { useTheme } from '../hooks/useTheme';
import { useAppData } from '../context/AppDataContext';
import { useAuth } from '../context/AuthContext';
import { DISCOVER_DECK, LIKE_NOTES, SKIP_NOTES } from '../data/discoverDeck';
import { pageVariants } from '../animations/variants';
import { celebrate } from '../lib/celebrate';
import '../components/common/PageHeader.css'; // hero-btn
import './Discover.css';

const VISIBLE = 3;
const pickOne = (list) => list[Math.floor(Math.random() * list.length)];

function isTyping(target) {
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

/* ================================================================
   DISCOVER — swipe through hobbies; right adds one to your hobbies
   ================================================================ */
export default function Discover() {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const { interests, saveInterests, getHobby, communitiesForHobby } = useAppData();
  const { configured, user } = useAuth();
  const deck = DISCOVER_DECK;

  const [index, setIndex] = useState(0);
  const [history, setHistory] = useState([]); // { id, dir } in the order you swiped
  const [returning, setReturning] = useState(null); // the card brought back by undo
  const [note, setNote] = useState(null);
  const [status, setStatus] = useState('');
  // Which way each swiped card flew. One stable object, so cards already on their way out keep their direction.
  const [flights] = useState(() => new Map());
  // Hobbies this visit added, so undo only takes back what Discover put there
  const [addedIds, setAddedIds] = useState([]);
  const likeRef = useRef(null);

  const done = index >= deck.length;
  const visible = deck.slice(index, index + VISIBLE);
  const picks = history.filter(h => h.dir > 0).map(h => deck.find(d => d.id === h.id));
  const lastSwipe = history[history.length - 1];

  const swipe = (dir) => {
    if (done) return;
    const hobby = deck[index];
    flights.set(hobby.id, dir);
    setReturning(null);
    setHistory(h => [...h, { id: hobby.id, dir }]);
    setIndex(i => i + 1);
    setNote({ text: pickOne(dir > 0 ? LIKE_NOTES : SKIP_NOTES), key: Date.now(), dir });

    if (dir > 0) {
      setStatus(`${hobby.name} added to your hobbies.`);
      if (!interests.includes(hobby.id)) {
        setAddedIds(a => [...a, hobby.id]);
        saveInterests([...interests, hobby.id]);
      }
      celebrate(likeRef.current, { count: 8, shapes: ['heart'] });
    } else {
      setStatus(`Skipped ${hobby.name}.`);
    }
  };

  const undo = () => {
    if (!lastSwipe) return;
    const hobby = deck.find(d => d.id === lastSwipe.id);
    flights.delete(hobby.id);
    if (lastSwipe.dir > 0 && addedIds.includes(hobby.id)) {
      setAddedIds(a => a.filter(id => id !== hobby.id));
      saveInterests(interests.filter(id => id !== hobby.id));
    }
    setHistory(h => h.slice(0, -1));
    setReturning(lastSwipe);
    setIndex(i => i - 1);
    setNote(null);
    setStatus(`${hobby.name} is back.`);
  };

  const startOver = () => {
    flights.clear();
    setHistory([]);
    setReturning(null);
    setIndex(0);
    setNote(null);
    setStatus('Back to the first card.');
  };

  // ← skip, → into it, U undo
  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      if (e.key === 'ArrowRight') swipe(1);
      else if (e.key === 'ArrowLeft') swipe(-1);
      else if (e.key === 'u' || e.key === 'U') undo();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Reactions fade out on their own
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), 1400);
    return () => clearTimeout(t);
  }, [note]);

  const goBack = () => {
    // React Router counts entries in this tab; with none to go back to, go home
    if (window.history.state?.idx > 0) navigate(-1);
    else navigate('/');
  };

  const communityIds = new Set(picks.flatMap(h => communitiesForHobby(h.id).map(c => c.id)));

  return (
    <motion.main className="discover" variants={pageVariants} initial="initial" animate="animate" exit="exit">
      <KineticCheckerboard tint="var(--purple)" />

      <header className="discover__bar">
        <button type="button" className="discover__chip" onClick={goBack}>
          <ArrowLeft size={16} /> Back
        </button>
        <Link to="/" className="discover__brand font-rounded">CommonGround</Link>
        <div className="discover__bar-end">
          <Link to="/ground" className="discover__skip">Skip for now</Link>
          <button
            type="button"
            className="discover__chip discover__chip--icon"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          >
            {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
          </button>
        </div>
      </header>

      <div className="discover__layout">
        {/* ── Left: what this is, progress and your picks ── */}
        <section className="discover__intro">
          <span className="discover__kicker mono-label">
            <span className="discover__led" aria-hidden="true" />
            Hobby quiz · 30 sec
          </span>
          <h1 className="discover__title display">
            What are you <span className="outline-word">into?</span>
          </h1>
          <p className="discover__lede">
            Swipe right on anything that sparks something, left to skip.
            Every right swipe lands in your hobbies.
          </p>

          <div className="discover__progress">
            <div
              className="discover__meter"
              role="progressbar"
              aria-label="Cards seen"
              aria-valuemin={0}
              aria-valuemax={deck.length}
              aria-valuenow={index}
            >
              {deck.map((h, i) => {
                const swiped = history.find(s => s.id === h.id);
                const state = swiped ? (swiped.dir > 0 ? 'liked' : 'skipped') : i === index ? 'current' : '';
                return <span key={h.id} className={`discover__tick ${state && `discover__tick--${state}`}`} style={{ '--tick': h.color }} />;
              })}
            </div>
            <span className="discover__count mono-label">
              {done ? 'All done' : `Card ${index + 1} of ${deck.length}`} · {picks.length} picked
            </span>
          </div>

          <div className="discover__picks">
            <span className="mono-label text-muted">Your picks</span>
            {picks.length === 0 ? (
              <p className="discover__picks-empty text-muted">Nothing yet. Your right swipes show up here.</p>
            ) : (
              <ul className="discover__pick-list">
                <AnimatePresence initial={false}>
                  {picks.map(h => (
                    <motion.li
                      key={h.id}
                      layout
                      className="discover__pick"
                      style={{ '--pick': h.color }}
                      initial={{ opacity: 0, scale: 0.6, y: 8 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.6 }}
                      transition={{ type: 'spring', stiffness: 500, damping: 28 }}
                    >
                      <span aria-hidden="true">{h.emoji}</span> {h.name}
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            )}
          </div>

          <p className="discover__keys mono-label text-muted" aria-hidden="true">
            <kbd>←</kbd> skip <kbd>→</kbd> into it <kbd>U</kbd> undo
          </p>
        </section>

        {/* ── Right: the pile ── */}
        <section className="discover__play" aria-label="Hobby cards">
          <div className="discover__note-slot" aria-hidden="true">
            <AnimatePresence mode="popLayout">
              {note && (
                <motion.span
                  key={note.key}
                  className={`discover__note ${note.dir > 0 ? 'discover__note--yes' : ''}`}
                  initial={{ opacity: 0, y: 10, scale: 0.9, rotate: note.dir * -3 }}
                  animate={{ opacity: 1, y: 0, scale: 1, rotate: note.dir * -3 }}
                  exit={{ opacity: 0, y: -8, scale: 0.95 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 30 }}
                >
                  {note.text}
                </motion.span>
              )}
            </AnimatePresence>
          </div>

          <div className={`discover__stage ${done ? 'discover__stage--done' : ''}`}>
            <AnimatePresence custom={flights}>
              {!done && visible
                .map((hobby, i) => (
                  <HobbyCard
                    key={hobby.id}
                    hobby={hobby}
                    number={index + i + 1}
                    total={deck.length}
                    index={i}
                    category={getHobby(hobby.id)?.category}
                    communityCount={communitiesForHobby(hobby.id).length}
                    alreadyYours={interests.includes(hobby.id) && !addedIds.includes(hobby.id)}
                    returningFrom={returning?.id === hobby.id ? returning.dir : 0}
                    onSwipe={swipe}
                  />
                ))
                .reverse()}

              {done && (
                <motion.div
                  key="done"
                  className="deck-done"
                  initial={{ opacity: 0, y: 24, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1, transition: { type: 'spring', stiffness: 260, damping: 24, delay: 0.15 } }}
                  exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.18 } }}
                >
                  <Burst text={picks.length ? 'NICE!' : 'DONE'} color="var(--green)" size={78} className="deck-done__burst" />
                  <span className="mono-label text-muted">{deck.length} cards · {picks.length} picked</span>
                  <h2 className="deck-done__title display">
                    {picks.length ? <>Your kind of <span className="outline-word">things.</span></> : <>Nothing <span className="outline-word">clicked?</span></>}
                  </h2>
                  <p className="deck-done__text">
                    {picks.length
                      ? `They're in your hobbies now${communityIds.size ? `, with ${communityIds.size} ${communityIds.size === 1 ? 'community' : 'communities'} to look at` : ''}.`
                      : 'No worries. Explore has every hobby, plus a quiz by vibe.'}
                  </p>
                  {picks.length > 0 && (
                    <ul className="deck-done__picks">
                      {picks.map(h => <li key={h.id} style={{ '--pick': h.color }}>{h.emoji} {h.name}</li>)}
                    </ul>
                  )}
                  <div className="deck-done__actions">
                    <button type="button" className="hero-btn" onClick={() => navigate(picks.length ? '/ground' : '/explore')}>
                      {picks.length ? 'See your Ground' : 'Go to Explore'} <ArrowRight size={16} />
                    </button>
                    {configured && !user && picks.length > 0 && (
                      <button type="button" className="hero-btn hero-btn--light" onClick={() => navigate('/signup')}>
                        Keep them: join free
                      </button>
                    )}
                  </div>
                  <button type="button" className="deck-done__again" onClick={startOver}>
                    <RotateCcw size={14} /> Start over
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="discover__controls">
            <button
              type="button"
              className="deck-btn deck-btn--skip"
              onClick={() => swipe(-1)}
              disabled={done}
              aria-label={done ? 'Skip' : `Skip ${deck[index].name}`}
            >
              <X size={24} strokeWidth={3} />
              <span className="deck-btn__label mono-label">Skip</span>
            </button>
            <button
              type="button"
              className="deck-btn deck-btn--undo"
              onClick={undo}
              disabled={!lastSwipe}
              aria-label={lastSwipe ? `Undo ${deck.find(d => d.id === lastSwipe.id).name}` : 'Undo'}
            >
              <RotateCcw size={18} strokeWidth={2.5} />
              <span className="deck-btn__label mono-label">Undo</span>
            </button>
            <button
              ref={likeRef}
              type="button"
              className="deck-btn deck-btn--like"
              onClick={() => swipe(1)}
              disabled={done}
              aria-label={done ? 'Into it' : `Add ${deck[index].name} to my hobbies`}
            >
              <Heart size={24} strokeWidth={2.5} fill="currentColor" />
              <span className="deck-btn__label mono-label">Into it</span>
            </button>
          </div>

          <p className="visually-hidden" aria-live="polite">{status}</p>
        </section>
      </div>
    </motion.main>
  );
}
