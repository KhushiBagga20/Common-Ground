import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { X, FileText, ListVideo, Upload, CheckCircle2 } from 'lucide-react';
import Button from '../common/Button';
import {
  MAX_PDF_BYTES,
  validatePdfFile,
  validateYouTubePlaylistUrl,
} from '../../services/resourceService';

function formatBytes(bytes) {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function AddResourceModal({
  communityName,
  suggestedCategories = [],
  initialResource = null,
  onClose,
  onSubmit,
}) {
  const isEditing = Boolean(initialResource);
  const titleId = useId();
  const fileInputRef = useRef(null);

  const [title, setTitle] = useState(initialResource?.title ?? '');
  const [description, setDescription] = useState(initialResource?.description ?? '');
  const [resourceType, setResourceType] = useState(initialResource?.resourceType ?? 'pdf');
  const [category, setCategory] = useState(
    initialResource?.category ?? suggestedCategories[0] ?? ''
  );
  const [selectedFile, setSelectedFile] = useState(null);
  const [playlistUrl, setPlaylistUrl] = useState(
    initialResource?.resourceType === 'youtube_playlist' ? initialResource.resourceUrl ?? '' : ''
  );

  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, [onClose, submitting]);

  const handleFilePick = (file) => {
    setError('');
    if (!file) return;
    const check = validatePdfFile(file);
    if (!check.valid) {
      setSelectedFile(null);
      setError(check.error);
      return;
    }
    setSelectedFile(file);
  };

  const handlePlaylistChange = (val) => {
    setPlaylistUrl(val);
    setError('');
  };

  const playlistValidation =
    resourceType === 'youtube_playlist' && playlistUrl.trim()
      ? validateYouTubePlaylistUrl(playlistUrl)
      : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError('');

    const cleanTitle = title.trim();
    const cleanCat = category.trim();
    if (!cleanTitle) {
      setError('Please enter a resource title.');
      return;
    }
    if (!cleanCat) {
      setError('Please select or enter a category.');
      return;
    }

    if (resourceType === 'pdf') {
      const hasExistingPdf = Boolean(
        isEditing &&
          initialResource?.resourceType === 'pdf' &&
          (initialResource?.filePath || initialResource?.resourceUrl)
      );
      if (!selectedFile && !hasExistingPdf) {
        setError('Please select a PDF file to upload (max 15 MB).');
        return;
      }
      if (selectedFile) {
        const pdfCheck = validatePdfFile(selectedFile);
        if (!pdfCheck.valid) {
          setError(pdfCheck.error);
          return;
        }
      }
    } else if (resourceType === 'youtube_playlist') {
      const ytCheck = validateYouTubePlaylistUrl(playlistUrl);
      if (!ytCheck.valid) {
        setError(ytCheck.error);
        return;
      }
    }

    setSubmitting(true);
    setUploadProgress(0);
    try {
      await onSubmit({
        title: cleanTitle,
        description: description.trim(),
        resourceType,
        category: cleanCat,
        file: selectedFile,
        playlistUrl: playlistUrl.trim(),
        onProgress: setUploadProgress,
      });
      onClose();
    } catch (err) {
      setError(err?.message || 'Could not save this resource.');
      setSubmitting(false);
    }
  };

  const maxMb = (MAX_PDF_BYTES / (1024 * 1024)).toFixed(0);
  const existingPdfHint =
    isEditing && initialResource?.resourceType === 'pdf'
      ? initialResource.filePath?.split('/').pop()?.replace(/^\d+-/, '') ||
        initialResource.resourceUrl
      : null;

  return createPortal(
    <motion.div
      className="res-modal-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <motion.div
        className="res-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        initial={{ opacity: 0, y: 20, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.96 }}
        transition={{ type: 'spring', stiffness: 400, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="res-modal__close"
          onClick={onClose}
          disabled={submitting}
          aria-label="Close modal"
        >
          <X size={16} strokeWidth={2.5} />
        </button>

        <span className="mono-label" style={{ color: 'var(--blue)' }}>
          {communityName} · Resources
        </span>
        <h2 id={titleId} className="res-modal__title">
          {isEditing ? 'Edit Resource' : 'Add a Resource'}
        </h2>
        <p className="res-modal__sub">
          {isEditing
            ? 'Update details, replace the PDF, or switch the YouTube playlist link.'
            : 'Share a helpful PDF guide or YouTube playlist with members of this community.'}
        </p>

        <form className="res-form" onSubmit={handleSubmit} noValidate>
          {/* Resource Type */}
          <div className="res-field">
            <span className="res-field__label">Resource Type</span>
            <div className="res-type-toggle" role="radiogroup" aria-label="Resource type">
              <button
                type="button"
                role="radio"
                aria-checked={resourceType === 'pdf'}
                className={`res-type-option ${resourceType === 'pdf' ? 'res-type-option--active' : ''}`}
                onClick={() => {
                  setResourceType('pdf');
                  setError('');
                }}
                disabled={submitting}
              >
                <FileText size={16} />
                <span>PDF Guide</span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={resourceType === 'youtube_playlist'}
                className={`res-type-option ${
                  resourceType === 'youtube_playlist' ? 'res-type-option--active' : ''
                }`}
                onClick={() => {
                  setResourceType('youtube_playlist');
                  setError('');
                }}
                disabled={submitting}
              >
                <ListVideo size={16} />
                <span>YouTube Playlist</span>
              </button>
            </div>
          </div>

          {/* Title */}
          <div className="res-field">
            <label htmlFor="res-title-input" className="res-field__label">
              Resource Title <span style={{ color: 'var(--red)' }}>*</span>
            </label>
            <input
              id="res-title-input"
              type="text"
              className="res-field__input"
              placeholder="e.g., Street Composition Field Guide"
              maxLength={160}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setError('');
              }}
              disabled={submitting}
              autoFocus
            />
          </div>

          {/* Short description */}
          <div className="res-field">
            <label htmlFor="res-desc-input" className="res-field__label">
              Short Description
            </label>
            <textarea
              id="res-desc-input"
              rows={3}
              className="res-field__textarea"
              placeholder="What makes this helpful for beginners or fellow members?"
              maxLength={1000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={submitting}
            />
          </div>

          {/* Category */}
          <div className="res-field">
            <label htmlFor="res-cat-input" className="res-field__label">
              Category <span style={{ color: 'var(--red)' }}>*</span>
            </label>
            <input
              id="res-cat-input"
              type="text"
              className="res-field__input"
              placeholder="e.g., Composition, Beginner Guides, Techniques"
              maxLength={60}
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setError('');
              }}
              disabled={submitting}
            />
            {suggestedCategories.length > 0 && (
              <div className="res-filter-chips" style={{ marginTop: 4 }}>
                {suggestedCategories.slice(0, 6).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`res-chip ${category === cat ? 'res-chip--active' : ''}`}
                    onClick={() => {
                      setCategory(cat);
                      setError('');
                    }}
                    disabled={submitting}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Conditional: PDF upload OR YouTube Playlist URL */}
          {resourceType === 'pdf' ? (
            <div className="res-field">
              <span className="res-field__label">
                PDF File {!existingPdfHint && <span style={{ color: 'var(--red)' }}>*</span>}
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf"
                style={{ display: 'none' }}
                onChange={(e) => {
                  handleFilePick(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                className={`res-dropzone ${selectedFile || existingPdfHint ? 'res-dropzone--has-file' : ''}`}
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (!submitting) handleFilePick(e.dataTransfer.files?.[0]);
                }}
                disabled={submitting}
              >
                <Upload size={20} />
                {selectedFile ? (
                  <>
                    <span className="res-dropzone__name">{selectedFile.name}</span>
                    <span className="res-dropzone__meta">
                      {formatBytes(selectedFile.size)} · Click to replace
                    </span>
                  </>
                ) : existingPdfHint ? (
                  <>
                    <span className="res-dropzone__name">Current: {existingPdfHint}</span>
                    <span className="res-dropzone__meta">
                      Click or drop a PDF here to replace (max {maxMb} MB)
                    </span>
                  </>
                ) : (
                  <>
                    <span className="res-dropzone__name">Choose a PDF file or drag it here</span>
                    <span className="res-dropzone__meta">PDF only · Maximum {maxMb} MB</span>
                  </>
                )}
              </button>
            </div>
          ) : (
            <div className="res-field">
              <label htmlFor="res-yt-input" className="res-field__label">
                YouTube Playlist URL <span style={{ color: 'var(--red)' }}>*</span>
              </label>
              <input
                id="res-yt-input"
                type="url"
                className="res-field__input"
                placeholder="https://www.youtube.com/playlist?list=PL..."
                value={playlistUrl}
                onChange={(e) => handlePlaylistChange(e.target.value)}
                disabled={submitting}
              />
              {playlistValidation?.valid ? (
                <span
                  className="res-field__hint"
                  style={{ color: 'var(--green)', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                >
                  <CheckCircle2 size={13} />
                  Valid playlist ID detected: {playlistValidation.playlistId}
                </span>
              ) : (
                <span className="res-field__hint">
                  Paste a full YouTube playlist link containing <code>?list=...</code>.
                </span>
              )}
            </div>
          )}

          {/* Upload progress bar */}
          {submitting && resourceType === 'pdf' && selectedFile && (
            <div className="res-progress" aria-live="polite">
              <div className="res-progress__head">
                <span>Uploading PDF…</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="res-progress__track">
                <div className="res-progress__fill" style={{ width: `${uploadProgress}%` }} />
              </div>
            </div>
          )}

          {error && (
            <p className="res-field__error" role="alert">
              {error}
            </p>
          )}

          <div className="res-modal__actions">
            <Button variant="secondary" size="sm" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={submitting}>
              {submitting
                ? resourceType === 'pdf' && selectedFile
                  ? 'Uploading…'
                  : 'Saving…'
                : isEditing
                  ? 'Save Changes'
                  : 'Add Resource'}
            </Button>
          </div>
        </form>
      </motion.div>
    </motion.div>,
    document.body
  );
}
