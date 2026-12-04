import { Check, MessageSquare, UserMinus, X } from 'lucide-react';
import { formatPresenceLabel } from '../utils/formatters';
import Avatar from './Avatar';

export default function FriendsPanel({
  friends,
  incomingRequests,
  outgoingRequests,
  onAcceptRequest,
  onRemoveFriendship,
  onStartDirectChat,
  onSwitchToPeople,
  busyIds,
}) {
  const onlineFriends = friends.filter((f) => f.user?.is_online);

  return (
    <aside className="sidebar-column" aria-label="Friends">
      <div className="sidebar-header">
        <div className="sidebar-title-row">
          <h1>Friends</h1>
          <span className="filter-pill active">
            {onlineFriends.length} online
          </span>
        </div>
      </div>

      <div className="sidebar-scroll">
        {incomingRequests.length > 0 && (
          <div className="panel-section">
            <div className="section-label">
              <span>Incoming Requests</span>
              <span>{incomingRequests.length}</span>
            </div>
            {incomingRequests.map((req) => (
              <div key={req.id} className="person-card">
                <div className="person-card-top">
                  <Avatar user={req.user} size={40} showPresence />
                  <div className="person-info">
                    <div className="person-name-line">
                      <span className="person-name">{req.user.display_name}</span>
                    </div>
                    <div className="person-handle">@{req.user.username}</div>
                  </div>
                </div>
                <div className="person-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={busyIds.has(req.id)}
                    onClick={() => onAcceptRequest(req.id)}
                  >
                    <Check size={14} />
                    Accept
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={busyIds.has(req.id)}
                    onClick={() => onRemoveFriendship(req.id)}
                  >
                    <X size={14} />
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="panel-section">
          <div className="section-label">
            <span>All Friends</span>
            <span>{friends.length}</span>
          </div>

          {friends.length === 0 ? (
            <div className="sidebar-empty">
              <p style={{ margin: 0 }}>You have not added any friends yet.</p>
              <button type="button" className="btn btn-primary btn-sm" onClick={onSwitchToPeople}>
                Browse People
              </button>
            </div>
          ) : (
            friends.map((item) => (
              <div key={item.id} className="person-card">
                <div className="person-card-top">
                  <Avatar user={item.user} size={42} showPresence />
                  <div className="person-info">
                    <div className="person-name-line">
                      <span className="person-name">{item.user.display_name}</span>
                    </div>
                    <div className="person-sub">
                      {item.user.status_message || formatPresenceLabel(item.user)}
                    </div>
                  </div>
                </div>
                <div className="person-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onStartDirectChat(item.user.id)}
                  >
                    <MessageSquare size={14} />
                    Message
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={busyIds.has(item.id)}
                    onClick={() => onRemoveFriendship(item.id)}
                    title="Remove friend"
                  >
                    <UserMinus size={14} />
                    Remove
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {outgoingRequests.length > 0 && (
          <div className="panel-section">
            <div className="section-label">
              <span>Sent Requests</span>
              <span>{outgoingRequests.length}</span>
            </div>
            {outgoingRequests.map((req) => (
              <div key={req.id} className="person-card">
                <div className="person-card-top">
                  <Avatar user={req.user} size={38} showPresence />
                  <div className="person-info">
                    <span className="person-name">{req.user.display_name}</span>
                    <div className="person-handle">@{req.user.username}</div>
                  </div>
                </div>
                <div className="person-actions">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={busyIds.has(req.id)}
                    onClick={() => onRemoveFriendship(req.id)}
                  >
                    Cancel Request
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
