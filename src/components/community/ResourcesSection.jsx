import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  Plus,
  ShieldCheck,
  AlertTriangle,
  Lock,
  AlertCircle,
  Trash2,
  X,
  FileText,
  ListVideo,
} from 'lucide-react';
import Button from '../common/Button';
import Smiley from '../common/Smiley';
import ResourceCard from './ResourceCard';
import AddResourceModal from './AddResourceModal';
import { useAuth } from '../../context/AuthContext';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { toast } from '../../lib/toast';
import {
  canAddResource,
  canDeleteResource,
  canEditResource,
  canViewResources,
  createResource,
  deleteResource,
  fetchCommunityAccess,
  fetchCommunityResources,
  resolveResourceOpenUrl,
  updateResource,
} from '../../services/resourceService';
import './resources.css';

function ConfirmDeleteDialog({ resource, deleting, onCancel, onConfirm }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !deleting) onCancel();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onCancel, deleting]);

  return createPortal(
    <motion.div
      className="res-modal-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !deleting) onCancel();
      }}
    >
      <motion.div
        className="res-modal res-modal--sm"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="res-delete-title"
        initial={{ opacity: 0, y: 16, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 10, scale: 0.96 }}
        transition={{ type: 'spring', stiffness: 400, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="res-modal__close"
          onClick={onCancel}
          disabled={deleting}
          aria-label="Close confirmation"
        >
          <X size={16} strokeWidth={2.5} />
        </button>

        <span className="mono-label" style={{ color: 'var(--red)' }}>
          Confirm Deletion
        </span>
        <h2 id="res-delete-title" className="res-modal__title">
          Remove &ldquo;{resource.title}&rdquo;?
        </h2>
        <p className="res-modal__sub" style={{ marginBottom: 'var(--space-lg)' }}>
          {resource.filePath
            ? 'This will permanently delete this resource entry and remove its uploaded PDF file from Supabase Storage.'
            : 'This will permanently remove this resource from the community.'}
        </p>

        <div className="res-modal__actions">
          <Button variant="secondary" size="sm" onClick={onCancel} disabled={deleting}>
            Cancel
          </Button>
          <button
            type="button"
            className="res-danger-btn"
            onClick={onConfirm}
            disabled={deleting}
          >
            <Trash2 size={14} />
            <span>{deleting ? 'Deleting…' : 'Delete Resource'}</span>
          </button>
        </div>
      </motion.div>
    </motion.div>,
    document.body
  );
}

export default function ResourcesSection({
  community,
  isJoined = false,
  onJoinCommunity,
  onCountChange,
}) {
  const { user, openSignIn } = useAuth();
  const userId = user?.id ?? null;

  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [setupPending, setSetupPending] = useState(false);
  const [demoMode, setDemoMode] = useState(false);

  const [access, setAccess] = useState({
    isMember: false,
    isAdmin: false,
    isPrivate: false,
    roleSetupPending: false,
  });

  const [activeCategory, setActiveCategory] = useState('All');
  const [activeType, setActiveType] = useState('all'); // 'all' | 'pdf' | 'youtube_playlist'

  const [modalOpen, setModalOpen] = useState(false);
  const [editingResource, setEditingResource] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const effectiveIsMember = Boolean(userId && (isJoined || access.isMember));
  const isAdmin = Boolean(userId && effectiveIsMember && access.isAdmin);
  const viewable = canViewResources({ isPrivate: access.isPrivate, isMember: effectiveIsMember });
  const addAllowed = canAddResource({ userId, isMember: effectiveIsMember });

  const loadAll = useCallback(async () => {
    if (!community?.id) return;
    setLoading(true);
    setLoadError('');
    try {
      const [accessRes, resResult] = await Promise.all([
        fetchCommunityAccess(community.id, userId),
        fetchCommunityResources(community.id),
      ]);
      setAccess(accessRes);
      if (resResult.error) {
        setLoadError(resResult.error);
        setResources([]);
      } else {
        setResources(resResult.resources);
      }
      setSetupPending(resResult.setupPending);
      setDemoMode(resResult.demoMode);
      onCountChange?.(resResult.resources.length);
    } catch (err) {
      setLoadError(err?.message || 'Unable to load community resources.');
      setResources([]);
    } finally {
      setLoading(false);
    }
  }, [community?.id, userId, onCountChange]);

  useEffect(() => {
    setActiveCategory('All');
    setActiveType('all');
    loadAll();
  }, [loadAll, isJoined]);

  // Realtime sync once backend table exists
  useEffect(() => {
    if (!isSupabaseConfigured || !community?.id || setupPending) return undefined;
    const channel = supabase
      .channel(`community-resources:${community.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'community_resources',
          filter: `community_id=eq.${community.id}`,
        },
        () => {
          loadAll();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [community?.id, setupPending, loadAll]);

  const categories = useMemo(() => {
    const unique = new Set();
    for (const r of resources) {
      if (r.category) unique.add(r.category);
    }
    return ['All', ...unique];
  }, [resources]);

  const suggestedCategories = useMemo(
    () => categories.filter((c) => c !== 'All'),
    [categories]
  );

  const filteredResources = useMemo(() => {
    return resources.filter((r) => {
      if (activeCategory !== 'All' && r.category !== activeCategory) return false;
      if (activeType !== 'all' && r.resourceType !== activeType) return false;
      return true;
    });
  }, [resources, activeCategory, activeType]);

  const handleOpenAddModal = () => {
    if (!userId && isSupabaseConfigured) {
      openSignIn(`Sign in and join ${community.name} to share a resource.`);
      return;
    }
    if (!effectiveIsMember) {
      toast({
        title: `Join ${community.name} first`,
        body: 'Only joined community members can add resources.',
        tone: 'yellow',
      });
      return;
    }
    setEditingResource(null);
    setModalOpen(true);
  };

  const handleModalSubmit = async (payload) => {
    if (editingResource) {
      const updated = await updateResource({
        resource: editingResource,
        userId,
        ...payload,
      });
      setResources((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      toast({
        title: 'Resource updated',
        body: `"${updated.title}" has been saved.`,
        tone: 'green',
      });
    } else {
      const created = await createResource({
        communityId: community.id,
        userId,
        ...payload,
      });
      setResources((prev) => {
        const next = [created, ...prev.filter((r) => r.id !== created.id)];
        onCountChange?.(next.length);
        return next;
      });
      toast({
        title: 'Resource added 🌻',
        body: `"${created.title}" is now available to ${community.name}.`,
        tone: 'green',
      });
    }
  };

  const handleOpenResource = async (resource) => {
    try {
      const url = await resolveResourceOpenUrl(resource);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      toast({
        title: "Couldn't open resource",
        body: err?.message || 'Unable to access this resource right now.',
        tone: 'red',
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      const { deletedId, storageWarning } = await deleteResource(deleteTarget);
      setResources((prev) => {
        const next = prev.filter((r) => r.id !== deletedId);
        onCountChange?.(next.length);
        return next;
      });
      toast({
        title: 'Resource deleted',
        body: storageWarning
          ? `Removed entry, though Storage cleanup reported: ${storageWarning}`
          : `"${deleteTarget.title}" was removed.`,
        tone: storageWarning ? 'yellow' : 'ink',
      });
      setDeleteTarget(null);
    } catch (err) {
      toast({
        title: "Couldn't delete resource",
        body: err?.message || 'Permission denied or backend setup pending.',
        tone: 'red',
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section className="res-section" aria-label={`${community.name} Resources`}>
      {/* Header */}
      <div className="res-header">
        <div className="res-header__copy">
          <h2 className="res-header__title section-title">
            <BookOpen size={19} strokeWidth={2.2} />
            Resources
          </h2>
          <p className="res-header__sub">
            Beginner-friendly PDF guides and curated YouTube playlists shared by{' '}
            <strong>{community.name}</strong>.
          </p>
        </div>

        <div className="res-header__actions">
          {isAdmin && (
            <span className="res-admin-pill" title="You can edit or delete any resource in this community">
              <ShieldCheck size={13} />
              Community Admin
            </span>
          )}

          {addAllowed ? (
            <Button
              size="sm"
              variant="primary"
              icon={<Plus size={15} strokeWidth={2.5} />}
              onClick={handleOpenAddModal}
            >
              Add Resource
            </Button>
          ) : userId ? (
            <Button
              size="sm"
              variant="secondary"
              icon={<Plus size={15} strokeWidth={2.5} />}
              onClick={onJoinCommunity || handleOpenAddModal}
            >
              Join to Add Resource
            </Button>
          ) : (
            <Button
              size="sm"
              variant="secondary"
              icon={<Plus size={15} strokeWidth={2.5} />}
              onClick={handleOpenAddModal}
            >
              Add Resource
            </Button>
          )}
        </div>
      </div>

      {/* Pending Supabase setup banner */}
      {setupPending && (
        <div className="res-banner" role="status">
          <AlertTriangle size={16} />
          <div>
            <strong>Pending Supabase setup:</strong> The <code>community_resources</code> table
            and <code>community-resources</code> Storage bucket haven&apos;t been applied by the
            Supabase admin yet. Showing curated starter previews for{' '}
            <strong>{community.name}</strong> below — uploading PDFs, saving, editing, and
            deleting will work once the migration is executed.
          </div>
        </div>
      )}

      {demoMode && !setupPending && (
        <div className="res-banner" role="status">
          <AlertTriangle size={16} />
          <div>
            <strong>Demo preview:</strong> Supabase environment variables are not active, so
            curated starter resources are shown in read-only mode.
          </div>
        </div>
      )}

      {/* Private community restriction for non-members */}
      {!loading && !viewable ? (
        <div className="res-state-box">
          <Lock size={34} />
          <Smiley size={40} mood="neutral" />
          <h3>Members-only resources</h3>
          <p>
            This community&apos;s resources are private. Join <strong>{community.name}</strong> to
            view guides, playlists, and upload your own resources.
          </p>
          <Button
            size="sm"
            variant="primary"
            onClick={(e) => {
              if (!userId && isSupabaseConfigured) {
                openSignIn(`Sign in to join ${community.name}.`);
              } else {
                onJoinCommunity?.(e);
              }
            }}
          >
            {userId ? 'Join Community' : 'Sign in to Join'}
          </Button>
        </div>
      ) : (
        <>
          {/* Category & Type filters */}
          {!loading && !loadError && resources.length > 0 && (
            <div className="res-filters">
              <div className="res-filters__row">
                <div className="res-filter-chips" role="group" aria-label="Filter by category">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={`res-chip ${activeCategory === cat ? 'res-chip--active' : ''}`}
                      onClick={() => setActiveCategory(cat)}
                      aria-pressed={activeCategory === cat}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="res-type-pills" role="group" aria-label="Filter by resource type">
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'pdf', label: 'PDFs', icon: FileText },
                    { id: 'youtube_playlist', label: 'Playlists', icon: ListVideo },
                  ].map((opt) => {
                    const Icon = opt.icon;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        className={`res-chip ${activeType === opt.id ? 'res-chip--active' : ''}`}
                        onClick={() => setActiveType(opt.id)}
                        aria-pressed={activeType === opt.id}
                      >
                        {Icon && <Icon size={12} />}
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Loading state */}
          {loading && (
            <div className="res-grid" aria-busy="true" aria-label="Loading resources">
              {[0, 1, 2, 3].map((idx) => (
                <div key={idx} className="res-skeleton">
                  <div className="res-skeleton__line res-skeleton__line--short" />
                  <div className="res-skeleton__line res-skeleton__line--title" />
                  <div className="res-skeleton__line res-skeleton__line--block" />
                </div>
              ))}
            </div>
          )}

          {/* Error state */}
          {!loading && loadError && (
            <div className="res-state-box" role="alert">
              <AlertCircle size={32} style={{ color: 'var(--red)' }} />
              <h3>Couldn&apos;t load resources</h3>
              <p>{loadError}</p>
              <Button size="sm" variant="secondary" onClick={loadAll}>
                Try Again
              </Button>
            </div>
          )}

          {/* Empty state */}
          {!loading && !loadError && filteredResources.length === 0 && (
            <div className="res-state-box">
              <Smiley size={42} mood="wink" />
              <h3>
                {resources.length === 0
                  ? `No resources in ${community.name} yet`
                  : 'No resources match these filters'}
              </h3>
              <p>
                {resources.length === 0
                  ? 'Be the first member to share a helpful PDF guide or YouTube playlist.'
                  : 'Try switching back to All categories or resource types.'}
              </p>
              {resources.length > 0 ? (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setActiveCategory('All');
                    setActiveType('all');
                  }}
                >
                  Reset Filters
                </Button>
              ) : (
                addAllowed && (
                  <Button size="sm" variant="primary" onClick={handleOpenAddModal}>
                    Add First Resource
                  </Button>
                )
              )}
            </div>
          )}

          {/* Resources Grid */}
          {!loading && !loadError && filteredResources.length > 0 && (
            <div className="res-grid">
              {filteredResources.map((resource, idx) => (
                <ResourceCard
                  key={resource.id}
                  resource={resource}
                  index={idx}
                  currentUserId={userId}
                  canEdit={
                    !setupPending &&
                    !demoMode &&
                    canEditResource({
                      resource,
                      userId,
                      isMember: effectiveIsMember,
                      isAdmin,
                    })
                  }
                  canDelete={
                    !setupPending &&
                    !demoMode &&
                    canDeleteResource({
                      resource,
                      userId,
                      isMember: effectiveIsMember,
                      isAdmin,
                    })
                  }
                  onOpen={handleOpenResource}
                  onEdit={(res) => {
                    setEditingResource(res);
                    setModalOpen(true);
                  }}
                  onDelete={(res) => setDeleteTarget(res)}
                />
              ))}
            </div>
          )}
        </>
      )}

      {/* Add / Edit Modal */}
      <AnimatePresence>
        {modalOpen && (
          <AddResourceModal
            communityName={community.name}
            suggestedCategories={suggestedCategories}
            initialResource={editingResource}
            onClose={() => {
              setModalOpen(false);
              setEditingResource(null);
            }}
            onSubmit={handleModalSubmit}
          />
        )}
      </AnimatePresence>

      {/* Delete Confirmation Dialog */}
      <AnimatePresence>
        {deleteTarget && (
          <ConfirmDeleteDialog
            resource={deleteTarget}
            deleting={deleting}
            onCancel={() => setDeleteTarget(null)}
            onConfirm={handleConfirmDelete}
          />
        )}
      </AnimatePresence>
    </section>
  );
}
