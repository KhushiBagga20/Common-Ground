import { useEffect, useRef, useState } from 'react';
import { Send, Trash2 } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useAuth } from '../../context/AuthContext';
import { useProfile } from '../../hooks/useProfile';
import { Link } from 'react-router-dom';
import { timeAgo, initial, avatarColor } from '../../lib/format';
import { profilePath } from '../../lib/people';

const MAX_REPLY = 2000;

function Reply({ reply, mine, me, onDelete }) {
  const [confirming, setConfirming] = useState(false);
  const name = mine ? 'You' : reply.authorName || 'Someone';
  const path = profilePath(reply.authorId, me);
  const avatar = reply.authorAvatar ? <img src={reply.authorAvatar} alt="" /> : initial(name);
  const avatarStyle = { background: avatarColor(reply.authorId ?? name) };
  return (
    <li className="post-reply">
      {path ? (
        // The name is the same link, so keyboards and screen readers skip this one
        <Link to={path} className="post-reply__avatar" style={avatarStyle} tabIndex={-1} aria-hidden="true">{avatar}</Link>
      ) : (
        <span className="post-reply__avatar" style={avatarStyle} aria-hidden="true">{avatar}</span>
      )}
      <div className="post-reply__main">
        <div className="post-reply__head">
          {path
            ? <Link to={path} className="post-reply__author">{name}</Link>
            : <span className="post-reply__author">{name}</span>}
          <span className="text-muted">{timeAgo(reply.createdAt)}</span>
          {mine && (
            <span className="post-reply__owner">
              {confirming ? (
                <>
                  <button type="button" className="post-reply__btn post-reply__btn--danger" onClick={() => onDelete(reply)}>Delete</button>
                  <button type="button" className="post-reply__btn" onClick={() => setConfirming(false)}>Keep</button>
                </>
              ) : (
                <button type="button" className="post-reply__btn" onClick={() => setConfirming(true)} aria-label="Delete reply">
                  <Trash2 size={12} />
                </button>
              )}
            </span>
          )}
        </div>
        <p className="post-reply__body">{reply.body}</p>
      </div>
    </li>
  );
}

/**
 * The replies under a post, with a box to add yours.
 * Mounted only while the thread is open; reloads when someone else replies.
 */
export default function Replies({ post, id }) {
  const { me, fetchReplies, addReply, deleteReply } = useAppData();
  const { configured, user } = useAuth();
  const { profile } = useProfile();
  const [replies, setReplies] = useState(null); // null while loading
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const inputRef = useRef(null);
  const signedOut = configured && !user;

  useEffect(() => {
    let cancelled = false;
    const load = () => fetchReplies(post.id).then(list => { if (!cancelled) setReplies(list); });
    load();
    const onLiveReply = (e) => { if (e.detail?.postId === post.id) load(); };
    window.addEventListener('cg-reply', onLiveReply);
    return () => {
      cancelled = true;
      window.removeEventListener('cg-reply', onLiveReply);
    };
  }, [post.id, fetchReplies]);

  const send = async (e) => {
    e?.preventDefault();
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    const reply = await addReply(post.id, body, profile?.name);
    setSending(false);
    if (!reply) return;
    setDraft('');
    setReplies(list => (list?.some(r => r.id === reply.id) ? list : [...(list ?? []), reply]));
    inputRef.current?.focus();
  };

  const remove = async (reply) => {
    if (await deleteReply(reply)) setReplies(list => list.filter(r => r.id !== reply.id));
  };

  const left = MAX_REPLY - draft.length;

  return (
    <section id={id} className="post-replies" aria-label={`Replies to ${post.title}`}>
      {replies === null ? (
        <p className="post-replies__note text-muted">Loading replies…</p>
      ) : replies.length === 0 ? (
        <p className="post-replies__note text-muted">No replies yet. Say something nice 🌻</p>
      ) : (
        <ul className="post-replies__list">
          {replies.map(r => <Reply key={r.id} reply={r} mine={Boolean(me) && r.authorId === me} me={me} onDelete={remove} />)}
        </ul>
      )}

      <form className="post-replies__form" onSubmit={send}>
        <label htmlFor={`${id}-input`} className="visually-hidden">Your reply</label>
        <textarea
          id={`${id}-input`}
          ref={inputRef}
          className="post-replies__input"
          rows={1}
          maxLength={MAX_REPLY}
          placeholder={signedOut ? 'Sign in to reply…' : 'Write a reply…'}
          value={draft}
          onChange={e => setDraft(e.target.value)}
          onKeyDown={e => {
            // Enter sends; Shift+Enter starts a new line
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) send(e);
          }}
        />
        {left < 200 && <span className="post-replies__count text-muted" aria-live="polite">{left}</span>}
        <button type="submit" className="post-replies__send" disabled={!draft.trim() || sending} aria-label="Send reply">
          <Send size={14} />
        </button>
      </form>
    </section>
  );
}
