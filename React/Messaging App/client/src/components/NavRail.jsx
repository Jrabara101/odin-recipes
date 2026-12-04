import {
  Compass,
  LogOut,
  MessageSquare,
  Moon,
  Sun,
  Users,
} from 'lucide-react';
import { useTheme } from '../context/themeContext';
import Avatar from './Avatar';

export default function NavRail({
  user,
  activeTab,
  onSelectTab,
  unreadCount,
  pendingRequestsCount,
  onOpenProfile,
  onLogout,
}) {
  const { theme, toggleTheme } = useTheme();

  return (
    <nav className="nav-rail" aria-label="Primary navigation">
      <div className="rail-top">
        <div className="rail-logo" title="Relay Messaging Studio">
          <MessageSquare size={20} strokeWidth={2.3} />
        </div>

        <button
          type="button"
          className={`rail-btn${activeTab === 'chats' ? ' active' : ''}`}
          onClick={() => onSelectTab('chats')}
          aria-label="Chats"
          title="Chats"
        >
          <MessageSquare size={20} />
          {unreadCount > 0 && (
            <span className="rail-badge" aria-label={`${unreadCount} unread messages`}>
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>

        <button
          type="button"
          className={`rail-btn${activeTab === 'friends' ? ' active' : ''}`}
          onClick={() => onSelectTab('friends')}
          aria-label="Friends"
          title="Friends"
        >
          <Users size={20} />
          {pendingRequestsCount > 0 && (
            <span className="rail-badge alert" aria-label={`${pendingRequestsCount} pending friend requests`}>
              {pendingRequestsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          className={`rail-btn${activeTab === 'people' ? ' active' : ''}`}
          onClick={() => onSelectTab('people')}
          aria-label="People directory"
          title="People directory"
        >
          <Compass size={20} />
        </button>
      </div>

      <div className="rail-bottom">
        <button
          type="button"
          className="rail-btn"
          onClick={toggleTheme}
          aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
          title={theme === 'light' ? 'Dark mode' : 'Light mode'}
        >
          {theme === 'light' ? <Moon size={19} /> : <Sun size={19} />}
        </button>

        <button
          type="button"
          className="rail-avatar-btn"
          onClick={onOpenProfile}
          aria-label="Customize profile"
          title={`Profile (${user?.display_name || ''})`}
        >
          <Avatar user={user} size={38} showPresence railRing />
        </button>

        <button
          type="button"
          className="rail-btn"
          onClick={onLogout}
          aria-label="Sign out"
          title="Sign out"
        >
          <LogOut size={19} />
        </button>
      </div>
    </nav>
  );
}
