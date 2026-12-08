import { useId, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Bookmark, Heart, MessageCircle, Trash2 } from 'lucide-react';
import Ticker from '../common/Ticker';
import Replies from './Replies';
import { useAppData } from '../../context/AppDataContext';
import { celebrate } from '../../lib/celebrate';
import { timeAgo, initial, avatarColor } from '../../lib/format';
import { profilePath } from '../../lib/people';
import './PostCard.css';

const TYPE_TONE = {
  discussion: 'blue',
  question: 'yellow',
  project: 'green',
  idea: 'purple',
};

/* Photo, poll, event or link attached when the post was written */
function Attachments({ attachments }) {
  if (!attachments) return null;
  const { media, poll, event, link } = attachments;
  const mediaSrc = media?.url || media?.dataUrl;
  return (
    <>
      {mediaSrc && (
        <div className="post-card__media">
          {media.type?.startsWith('video/')
            ? <video src={mediaSrc} controls preload="metadata" />
            : <img src={mediaSrc} alt="" loading="lazy" />}
        </div>
      )}
      {poll?.question && (
        <div className="post-card__poll">
          <strong>📊 {poll.question}</strong>
          <ul>{poll.options?.filter(Boolean).map(o => <li key={o}>{o}</li>)}</ul>
        </div>
      )}
      {event?.name && (
        <div className="post-card__event">
          <strong>📅 {event.name}</strong>
          <span className="text-muted">{[event.date, event.time, event.location].filter(Boolean).join(' · ')}</span>
        </div>
      )}
      {link && (
        <a className="post-card__link" href={link} target="_blank" rel="noopener noreferrer">🔗 {link}</a>
      )}
    </>
  );
}

/**
 * One post, used on Community, Ground and Profile.
 * showCommunity: show which community it was posted in (for mixed feeds).
 */
export default function PostCard({ post, showCommunity = false, index = 0 }) {
  const navigate = useNavigate();
  const { getCommunity, isLiked, toggleLike, isSaved, toggleSave, me, deletePost } = useAppData();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showReplies, setShowReplies] = useState(false);
  const repliesId = `replies-${useId()}`;

  const community = showCommunity ? getCommunity(post.communityId) : null;
  const liked = isLiked(post.id);
  const saved = isSaved(post.id);
  const mine = me && post.authorId === me;
  const authorName = mine ? 'You' : post.authorName || 'Anonymous';
  const authorPath = profilePath(post.authorId, me);

  const handleLike = async (e) => {
    const el = e.currentTarget;
    if (await toggleLike(post.id)) celebrate(el, { count: 8, shapes: ['heart'] });
  };

  return (
    <motion.article
      className="post-card sticker"
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -60px 0px' }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1], delay: Math.min(index, 3) * 0.05 }}
    >
      <header className="post-card__head">
        {authorPath ? (
          // The name below is the same link, so this one is skipped by keyboards and screen readers
          <Link to={authorPath} className="post-card__avatar" style={{ background: avatarColor(post.authorId ?? authorName) }} tabIndex={-1} aria-hidden="true">
            {initial(authorName)}
          </Link>
        ) : (
          <span className="post-card__avatar" style={{ background: avatarColor(post.authorId ?? authorName) }} aria-hidden="true">
            {initial(authorName)}
          </span>
        )}
        <div className="post-card__who">
          {authorPath
            ? <Link to={authorPath} className="post-card__author">{authorName}</Link>
            : <span className="post-card__author">{authorName}</span>}
          <span className="post-card__meta text-muted">
            {community && (
              <>
                <button type="button" className="post-card__community" onClick={() => navigate(`/community/${community.id}`)}>
                  {community.name}
                </button>
                {' · '}
              </>
            )}
            {timeAgo(post.createdAt)}
          </span>
        </div>
        <span className={`post-card__type post-card__type--${TYPE_TONE[post.type] ?? 'peach'}`}>{post.type}</span>
      </header>

      <h3 className="post-card__title">{post.title}</h3>
      {post.body && <p className="post-card__body text-muted">{post.body}</p>}

      <Attachments attachments={post.attachments} />

      {post.tags?.length > 0 && (
        <div className="post-card__tags">
          {post.tags.slice(0, 4).map(t => <span key={t} className="post-card__tag">#{t}</span>)}
        </div>
      )}

      <footer className="post-card__actions">
        <motion.button
          type="button"
          className={`post-card__action ${liked ? 'post-card__action--liked' : ''}`}
          onClick={handleLike}
          whileTap={{ scale: 0.85 }}
          aria-label={liked ? 'Unlike post' : 'Like post'}
          aria-pressed={liked}
        >
          <span key={String(liked)} className={liked ? 'pop' : ''} style={{ display: 'inline-flex' }}>
            <Heart size={14} strokeWidth={2} fill={liked ? 'currentColor' : 'none'} />
          </span>
          <Ticker value={post.likeCount ?? 0} />
        </motion.button>

        <button
          type="button"
          className={`post-card__action ${showReplies ? 'post-card__action--open' : ''}`}
          onClick={() => setShowReplies(v => !v)}
          aria-expanded={showReplies}
          aria-controls={repliesId}
          aria-label={showReplies ? 'Hide replies' : 'Show replies'}
        >
          <MessageCircle size={14} strokeWidth={2} />
          <Ticker value={post.replyCount ?? 0} />
        </button>

        <motion.button
          type="button"
          className={`post-card__action ${saved ? 'post-card__action--saved' : ''}`}
          onClick={() => toggleSave(post.id)}
          whileTap={{ scale: 0.85 }}
          aria-label={saved ? 'Remove from saved' : 'Save post'}
          aria-pressed={saved}
        >
          <span key={String(saved)} className={saved ? 'pop' : ''} style={{ display: 'inline-flex' }}>
            <Bookmark size={14} strokeWidth={2} fill={saved ? 'currentColor' : 'none'} />
          </span>
        </motion.button>

        {mine && (
          <span className="post-card__owner">
            {confirmDelete ? (
              <>
                <span className="text-muted">Delete this post?</span>
                <button type="button" className="post-card__action post-card__action--danger" onClick={() => deletePost(post.id)}>Delete</button>
                <button type="button" className="post-card__action" onClick={() => setConfirmDelete(false)}>Keep</button>
              </>
            ) : (
              <button type="button" className="post-card__action" onClick={() => setConfirmDelete(true)} aria-label="Delete post">
                <Trash2 size={14} />
              </button>
            )}
          </span>
        )}
      </footer>

      <AnimatePresence initial={false}>
        {showReplies && (
          <motion.div
            key="replies"
            className="post-card__thread"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          >
            <Replies post={post} id={repliesId} />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
}
