import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  FileText,
  ListVideo,
  ExternalLink,
  Pencil,
  Trash2,
  User,
  Calendar,
  Sparkles,
} from 'lucide-react';

const PASTEL_KEYS = ['pink', 'yellow', 'green', 'blue', 'purple', 'peach', 'mint'];

function categoryPastel(category = '') {
  let hash = 0;
  for (const ch of category) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return PASTEL_KEYS[hash % PASTEL_KEYS.length];
}

function formatDate(iso) {
  if (!iso) return 'Recently';
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return 'Recently';
  }
}

function pdfDisplayHint(resource) {
  if (resource.filePath) {
    const filename = resource.filePath.split('/').pop() || 'document.pdf';
    return filename.replace(/^\d+-/, '');
  }
  if (resource.resourceUrl) {
    try {
      const host = new URL(resource.resourceUrl).hostname.replace(/^www\./, '');
      return `PDF Guide · ${host}`;
    } catch {
      return 'PDF Guide';
    }
  }
  return 'PDF Document';
}

export default function ResourceCard({
  resource,
  index = 0,
  currentUserId,
  canEdit = false,
  canDelete = false,
  onOpen,
  onEdit,
  onDelete,
}) {
  const [opening, setOpening] = useState(false);
  const isPdf = resource.resourceType === 'pdf';
  const isMine = Boolean(currentUserId && resource.userId === currentUserId);
  const contributor = isMine ? 'You' : resource.contributorName || 'Community Member';

  const handleOpen = async () => {
    if (opening) return;
    setOpening(true);
    try {
      await onOpen?.(resource);
    } finally {
      setOpening(false);
    }
  };

  return (
    <motion.article
      className="res-card sticker"
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -40px 0px' }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1], delay: Math.min(index, 4) * 0.04 }}
    >
      {/* Top badges: Type + Category + Curated indicator */}
      <div className="res-card__top">
        <div className="res-card__badges">
          <span className={`res-type-badge ${isPdf ? 'res-type-badge--pdf' : 'res-type-badge--yt'}`}>
            {isPdf ? <FileText size={12} strokeWidth={2.2} /> : <ListVideo size={12} strokeWidth={2.2} />}
            {isPdf ? 'PDF' : 'Playlist'}
          </span>
          <span className={`comm__tag comm__tag--sm comm__tag--${categoryPastel(resource.category)}`}>
            {resource.category}
          </span>
        </div>

        {resource.isCurated && (
          <span className="res-curated-badge" title="Curated starter resource">
            <Sparkles size={10} /> Starter
          </span>
        )}
      </div>

      {/* Visual header: YouTube thumbnail or compact PDF indicator */}
      {!isPdf && resource.thumbnailUrl ? (
        <div className="res-card__thumb-wrap">
          <img
            src={resource.thumbnailUrl}
            alt={`${resource.title} playlist thumbnail`}
            className="res-card__thumb"
            loading="lazy"
          />
          <span className="res-card__thumb-tag">
            <ListVideo size={11} /> YouTube Playlist
          </span>
        </div>
      ) : (
        <div className="res-card__pdf-strip">
          <div className="res-card__pdf-icon" aria-hidden="true">
            {isPdf ? <FileText size={18} strokeWidth={2} /> : <ListVideo size={18} strokeWidth={2} />}
          </div>
          <span className="res-card__pdf-label">
            {isPdf ? pdfDisplayHint(resource) : 'YouTube Playlist'}
          </span>
        </div>
      )}

      {/* Title & description */}
      <h3 className="res-card__title">{resource.title}</h3>
      {resource.description && (
        <p className="res-card__desc">{resource.description}</p>
      )}

      {/* Contributor & date */}
      <div className="res-card__meta">
        <span className="res-card__meta-item" title={contributor}>
          <User size={12} />
          <span>{contributor}</span>
        </span>
        <span className="res-card__meta-item" title={resource.createdAt}>
          <Calendar size={12} />
          <span>{formatDate(resource.createdAt)}</span>
        </span>
      </div>

      {/* Actions */}
      <div className="res-card__footer">
        <button
          type="button"
          className="res-card__open-btn"
          onClick={handleOpen}
          disabled={opening}
        >
          <span>{opening ? 'Opening…' : isPdf ? 'Open PDF' : 'Open Playlist'}</span>
          <ExternalLink size={13} strokeWidth={2.2} />
        </button>

        {(canEdit || canDelete) && (
          <div className="res-card__manage">
            {canEdit && (
              <button
                type="button"
                className="res-icon-btn"
                onClick={() => onEdit?.(resource)}
                aria-label={`Edit ${resource.title}`}
                title="Edit resource"
              >
                <Pencil size={14} />
              </button>
            )}
            {canDelete && (
              <button
                type="button"
                className="res-icon-btn res-icon-btn--danger"
                onClick={() => onDelete?.(resource)}
                aria-label={`Delete ${resource.title}`}
                title="Delete resource"
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>
        )}
      </div>
    </motion.article>
  );
}
