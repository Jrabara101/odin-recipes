import { useMemo, useState } from 'react';
import { Check, Clock, MessageSquare, Search, UserCheck, UserPlus } from 'lucide-react';
import { formatPresenceLabel } from '../utils/formatters';
import Avatar from './Avatar';

export default function PeoplePanel({
  users,
  onStartDirectChat,
  onSendFriendRequest,
  onAcceptRequest,
  onRemoveFriendship,
  busyIds,
}) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');

  const onlineCount = useMemo(() => users.filter((u) => u.is_online).length, [users]);

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return users.filter((person) => {
      if (filter === 'online' && !person.is_online) return false;
      if (filter === 'friends' && person.friendship_status !== 'friends') return false;
      if (!query) return true;

      return (
        person.display_name.toLowerCase().includes(query) ||
        person.username.toLowerCase().includes(query) ||
        person.bio?.toLowerCase().includes(query) ||
        person.status_message?.toLowerCase().includes(query)
      );
    });
  }, [users, search, filter]);

  return (
    <aside className="sidebar-column" aria-label="People directory">
      <div className="sidebar-header">
        <div className="sidebar-title-row">
          <h1>People</h1>
          <span className="filter-pill active">{onlineCount} online</span>
        </div>

        <div className="search-box">
          <Search size={15} />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search people or @handles..."
            aria-label="Search people"
          />
        </div>

        <div className="pill-row">
          {[
            { id: 'all', label: `All (${users.length})` },
            { id: 'online', label: `Online (${onlineCount})` },
            { id: 'friends', label: 'Friends' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              className={`filter-pill${filter === item.id ? ' active' : ''}`}
              onClick={() => setFilter(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="sidebar-scroll">
        {filteredUsers.length === 0 ? (
          <div className="sidebar-empty">
            <p style={{ margin: 0 }}>No users match this filter.</p>
          </div>
        ) : (
          filteredUsers.map((person) => {
            const busy = busyIds.has(person.id) || busyIds.has(person.friendship_id);
            return (
              <div key={person.id} className="person-card">
                <div className="person-card-top">
                  <Avatar user={person} size={42} showPresence />
                  <div className="person-info">
                    <div className="person-name-line">
                      <span className="person-name">{person.display_name}</span>
                    </div>
                    <div className="person-handle">
                      @{person.username} · {formatPresenceLabel(person)}
                    </div>
                    {(person.status_message || person.bio) && (
                      <div className="person-sub">{person.status_message || person.bio}</div>
                    )}
                  </div>
                </div>

                <div className="person-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onStartDirectChat(person.id)}
                  >
                    <MessageSquare size={14} />
                    Message
                  </button>

                  {person.friendship_status === 'none' && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={busy}
                      onClick={() => onSendFriendRequest(person.id)}
                    >
                      <UserPlus size={14} />
                      Add Friend
                    </button>
                  )}

                  {person.friendship_status === 'outgoing_pending' && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={busy}
                      onClick={() => onRemoveFriendship(person.friendship_id)}
                    >
                      <Clock size={14} />
                      Requested
                    </button>
                  )}

                  {person.friendship_status === 'incoming_pending' && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={busy}
                      onClick={() => onAcceptRequest(person.friendship_id)}
                    >
                      <Check size={14} />
                      Accept
                    </button>
                  )}

                  {person.friendship_status === 'friends' && (
                    <span className="btn btn-ghost btn-sm" style={{ cursor: 'default' }}>
                      <UserCheck size={14} />
                      Friends
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
