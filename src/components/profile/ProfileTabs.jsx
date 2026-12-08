const YOUR_TABS = [
  { id: 'about', label: 'About' },
  { id: 'communities', label: 'My Communities' },
  { id: 'hobbies', label: 'My Hobbies' },
  { id: 'activity', label: 'My Activity' },
  { id: 'saved', label: 'Saved' },
  { id: 'settings', label: 'Settings' }
];

export default function ProfileTabs({ activeTab, onTabChange, tabs = YOUR_TABS }) {

  return (
    <div className="profile-tabs-wrapper">
      <div className="profile-tabs">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-pressed={isActive}
              className={`profile-tabs__btn ${isActive ? 'profile-tabs__btn--active' : ''}`}
              onClick={() => onTabChange(tab.id)}
            >
              {tab.label}
              {isActive && <div className="profile-tabs__active-indicator" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
