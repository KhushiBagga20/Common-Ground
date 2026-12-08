import PostCard from '../feed/PostCard';

/* A list of posts, newest first, or what to show when there are none */
export default function PostsCard({ title, posts, limit, empty }) {
  const shown = limit ? posts.slice(0, limit) : posts;
  return (
    <div className="profile-card">
      <div className="profile-card__header">
        <h3 className="profile-card__title">{title}</h3>
        {posts.length > 0 && <span className="font-accent text-muted">{posts.length} post{posts.length === 1 ? '' : 's'}</span>}
      </div>
      <div className="profile-card__body">
        {posts.length === 0 ? (
          empty
        ) : (
          <div className="profile-posts">
            {shown.map((post, i) => <PostCard key={post.id} post={post} showCommunity index={i} />)}
          </div>
        )}
      </div>
    </div>
  );
}
