import { useMemo, useState } from 'react';
import { Plus, Search, Users } from 'lucide-react';
import { formatRelativeTime, getConversationPreview } from '../utils/formatters';
import Avatar from './Avatar';

export default function ChatSidebar({
  currentUser,
  conversations,
  friends,
  activeConversationId,
  onSelectConversation,
  onStartDirectChat,
  onOpenNewGroup,
  loading,
}) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');

  const onlineFriends = useMemo(
    () => friends.filter((f) => f.user?.is_online).map((f) => f.user),
    [friends]
  );

  const filteredConversations = useMemo(() => {
    const query = search.trim().toLowerCase();
    return conversations.filter((convo) => {
      if (filter === 'direct' && convo.is_group) return false;
      if (filter === 'groups' && !convo.is_group) return false;
      if (!query) return true;

      const nameMatch = convo.name?.toLowerCase().includes(query);
      const handleMatch = convo.other_user?.username?.toLowerCase().includes(query);
      const previewMatch = convo.last_message?.body?.toLowerCase().includes(query);
      return Boolean(nameMatch || handleMatch || previewMatch);
    });
  }, [conversations, filter, search]);

  return (
    <aside className="sidebar-column" aria-label="Conversations">
      <div className="sidebar-header">
        <div className="sidebar-title-row">
          <h1>Messages</h1>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={onOpenNewGroup}
          >
            <Plus size={15} />
            New Group
          </button>
        </div>

        <div className="search-box">
          <Search size={15} />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search chats..."
            aria-label="Search conversations"
          />
        </div>

        <div className="pill-row" role="tablist" aria-label="Filter conversations">
          {[
            { id: 'all', label: 'All' },
            { id: 'direct', label: 'Direct' },
            { id: 'groups', label: 'Groups' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              className={`filter-pill${filter === tab.id ? ' active' : ''}`}
              onClick={() => setFilter(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {onlineFriends.length > 0 && (
        <div className="online-strip">
          <div className="section-label">
            <span>Online Friends</span>
            <span>{onlineFriends.length}</span>
          </div>
          <div className="online-strip-list">
            {onlineFriends.map((friend) => (
              <button
                key={friend.id}
                type="button"
                className="online-strip-item"
                onClick={() => onStartDirectChat(friend.id)}
                title={`Message ${friend.display_name}`}
              >
                <Avatar user={friend} size={40} showPresence />
                <span>{friend.display_name.split(' ')[0]}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="sidebar-scroll">
        {loading && conversations.length === 0 ? (
          <div className="sidebar-empty">Loading conversations...</div>
        ) : filteredConversations.length === 0 ? (
          <div className="sidebar-empty">
            <p style={{ margin: 0 }}>
              {search ? 'No conversations match your search.' : 'No conversations yet. Find someone in People or start a group!'}
            </p>
          </div>
        ) : (
          filteredConversations.map((convo) => {
            const isActive = convo.id === activeConversationId;
            return (
              <button
                key={convo.id}
                type="button"
                className={`convo-item${isActive ? ' active' : ''}`}
                onClick={() => onSelectConversation(convo.id)}
              >
                {convo.is_group ? (
                  <Avatar name={convo.name} color="#334155" size={44} />
                ) : (
                  <Avatar user={convo.other_user} size={44} showPresence />
                )}

                <div className="convo-meta">
                  <div className="convo-top-row">
                    <span className="convo-name">
                      {convo.is_group && <Users size={13} style={{ flexShrink: 0, color: 'var(--text-muted)' }} />}
                      {convo.name}
                    </span>
                    <span className="convo-time">{formatRelativeTime(convo.last_message_at)}</span>
                  </div>

                  <div className="convo-bottom-row">
                    <span className="convo-preview">
                      {getConversationPreview(convo, currentUser?.id)}
                    </span>
                    {convo.unread_count > 0 && (
                      <span className="convo-unread" aria-label={`${convo.unread_count} unread`}>
                        {convo.unread_count}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
