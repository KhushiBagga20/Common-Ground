import { useRef } from 'react';
import { animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { Check, X } from 'lucide-react';

// A drag counts as a swipe if it goes far enough, fast enough, or is a short quick flick
const SWIPE_DISTANCE = 110; // px
const SWIPE_SPEED = 650; // px/s
const FLICK_DISTANCE = 40; // px, within FLICK_TIME
const FLICK_TIME = 250; // ms
const FLY = 640;

// Where each card sits in the pile: the top one flat, the ones behind tucked down and tilted
const pilePose = (i) => ({
  x: 0,
  y: i * 16,
  scale: 1 - i * 0.05,
  rotate: i === 0 ? 0 : i % 2 ? -3 : 3,
  opacity: 1,
});

/**
 * One card in the Discover pile.
 * The outer layer moves the card around the pile and flies it out;
 * the inner layer follows your finger, so the two never fight.
 */
export default function HobbyCard({ hobby, number, total, index, communityCount, category, alreadyYours, returningFrom, onSwipe }) {
  const isTop = index === 0;
  const dragX = useMotionValue(0);
  const tilt = useTransform(dragX, [-300, 300], [-16, 16]);
  const intoIt = useTransform(dragX, [20, SWIPE_DISTANCE], [0, 1]);
  const skip = useTransform(dragX, [-20, -SWIPE_DISTANCE], [0, 1]);
  const dragStartedAt = useRef(0);

  const handleDragEnd = (_, info) => {
    const x = info.offset.x;
    const far = Math.abs(x) > SWIPE_DISTANCE;
    const fast = Math.abs(info.velocity.x) > SWIPE_SPEED && Math.sign(info.velocity.x) === Math.sign(x);
    // framer-motion samples velocity once per frame, so a very quick flick can read as slow; time it ourselves too
    const flicked = Math.abs(x) > FLICK_DISTANCE && performance.now() - dragStartedAt.current < FLICK_TIME;
    const dir = far || fast || flicked ? Math.sign(x) : 0;
    // Swiped: stay where the finger let go, the exit flies on from there. Otherwise settle back.
    if (dir) onSwipe(dir);
    else animate(dragX, 0, { type: 'spring', stiffness: 520, damping: 32 });
  };

  return (
    <motion.div
      className="hcard-slot"
      style={{ zIndex: 10 - index }}
      initial={returningFrom
        ? { x: returningFrom * FLY, y: 0, rotate: returningFrom * 22, scale: 1, opacity: 0 }
        : { ...pilePose(index + 1), opacity: 0 }}
      animate={pilePose(index)}
      exit="exit"
      variants={{
        // AnimatePresence passes a Map of swiped card id → direction (1 right, -1 left).
        // Swiped cards fly off that way; anything else (start over) just fades.
        exit: (flights) => {
          const dir = flights?.get?.(hobby.id);
          return dir
            ? { x: dir * FLY, rotate: dir * 22, opacity: 0, transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] } }
            : { opacity: 0, scale: 0.85, transition: { duration: 0.2 } };
        },
      }}
      transition={{ type: 'spring', stiffness: 300, damping: 30, mass: 0.9 }}
    >
      <motion.article
        className={`hcard ${isTop ? 'hcard--top' : ''}`}
        style={{ '--hobby': hobby.color, x: dragX, rotate: tilt }}
        drag={isTop ? 'x' : false}
        dragMomentum={false}
        dragElastic={0.85}
        onDragStart={() => { dragStartedAt.current = performance.now(); }}
        onDragEnd={isTop ? handleDragEnd : undefined}
        whileDrag={{ scale: 1.02, cursor: 'grabbing' }}
        aria-hidden={!isTop}
        aria-label={isTop ? `${hobby.name}: ${hobby.description}` : undefined}
      >
        <div className="hcard__band">
          <span className="hcard__no mono-label">No. {String(number).padStart(2, '0')}/{String(total).padStart(2, '0')}</span>
          <span className="hcard__tag mono-label">{hobby.annotation}</span>
          <span className="hcard__sticker" aria-hidden="true">{hobby.emoji}</span>
        </div>

        <div className="hcard__body">
          {alreadyYours && <span className="hcard__yours mono-label"><Check size={12} strokeWidth={3} /> Already yours</span>}
          <h2 className="hcard__name display" style={{ '--chars': hobby.name.length }}>{hobby.name}</h2>
          <p className="hcard__desc">{hobby.description}</p>
        </div>

        <footer className="hcard__foot mono-label">
          <span className="hcard__count">
            <span className="hcard__dot" aria-hidden="true" />
            {communityCount ? `${communityCount} ${communityCount === 1 ? 'community' : 'communities'}` : 'New here'}
          </span>
          {category && <span className="text-muted">{category}</span>}
        </footer>

        {isTop && (
          <>
            <motion.span className="hcard__stamp hcard__stamp--yes display" style={{ opacity: intoIt }} aria-hidden="true">
              Into it!
            </motion.span>
            <motion.span className="hcard__stamp hcard__stamp--no display" style={{ opacity: skip }} aria-hidden="true">
              <X size={20} strokeWidth={3.5} /> Skip
            </motion.span>
          </>
        )}
      </motion.article>
    </motion.div>
  );
}
