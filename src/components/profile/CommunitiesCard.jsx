import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';

/* Communities as a grid of cards that open the community, or `empty` when there are none */
export default function CommunitiesCard({ title, communities, empty }) {
  const navigate = useNavigate();
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="profile-card"
    >
      <div className="profile-card__header">
        <h3 className="profile-card__title">{title}</h3>
        <span className="font-accent text-muted">{communities.length} joined</span>
      </div>
      <div className="profile-card__body">
        {communities.length === 0 ? (
          empty
        ) : (
          <div className="profile-communities-grid-wrapper">
            {communities.map((community) => (
              <motion.button
                type="button"
                key={community.id}
                className="profile-community sticker sticker--hover"
                style={{ '--card-accent': community.color }}
                onClick={() => navigate(`/community/${community.id}`)}
              >
                <span className="profile-community__bar" style={{ backgroundColor: community.color }} />
                <span className="profile-community__name">{community.name}</span>
                <span className="profile-community__desc text-muted">{community.description}</span>
                <span className="profile-community__meta text-muted">
                  {community.memberCount} members · {community.postCount} posts
                </span>
              </motion.button>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}
