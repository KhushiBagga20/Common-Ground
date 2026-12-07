import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';

/* The hobbies you picked on Discover */
export default function HobbiesCard({ hobbies }) {
  const navigate = useNavigate();

  return (
    <div className="profile-card profile-card--hobbies">
      <div className="profile-card__header">
        <h3 className="profile-card__title">My Hobbies</h3>
        <button type="button" className="profile-card__link" onClick={() => navigate('/discover')}>
          <Plus size={14} /> {hobbies.length ? 'Find more' : 'Pick hobbies'}
        </button>
      </div>

      <div className="profile-card__body">
        {hobbies.length === 0 ? (
          <p className="profile-empty text-muted">
            No hobbies yet. Swipe through a few on Discover and the ones you like land here.
          </p>
        ) : (
          <div className="profile-hobbies-grid">
            {hobbies.map((hobby, index) => (
              <motion.div
                key={hobby.id}
                className="profile-hobby-card"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: index * 0.05 }}
                whileHover={{ y: -3 }}
              >
                <div className="profile-hobby-card__emoji">{hobby.emoji}</div>
                <div className="profile-hobby-card__content">
                  <h4 className="profile-hobby-card__name">{hobby.name}</h4>
                  <p className="profile-hobby-card__desc">{hobby.description}</p>
                </div>
                <div className="profile-hobby-card__accent" style={{ backgroundColor: hobby.color }} />
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
