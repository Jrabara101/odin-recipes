import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  LogOut,
  Pencil,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { resolveAssetUrl } from '../api/client';
import { formatPresenceLabel } from '../utils/formatters';
import Avatar from './Avatar';

export default function InfoDrawer({
  conversation,
  messages,
  allUsers,
  currentUser,
  onClose,
  onOpenLightbox,
  onUpdateGroup,
  onAddParticipants,
  onLeaveGroup,
  onSendFriendRequest,
  onAcceptRequest,
  onRemoveFriendship,
  onStartDirectChat,
}) {
  const [editingGroup, setEditingGroup] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupDescription, setGroupDescription] = useState('');
  const [savingGroup, setSavingGroup] = useState(false);

  const [addingMembers, setAddingMembers] = useState(false);
  const [selectedNewIds, setSelectedNewIds] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    setEditingGroup(false);
    setAddingMembers(false);
    setSelectedNewIds([]);
    setError('');
    if (conversation?.is_group) {
      setGroupName(conversation.name || '');
      setGroupDescription(conversation.description || '');
    }
  }, [conversation?.id, conversation?.is_group, conversation?.name, conversation?.description]);

  const sharedImages = useMemo(
    () => messages.filter((m) => m.image_url).slice().reverse(),
    [messages]
  );

  const nonMembers = useMemo(() => {
    if (!conversation?.is_group) return [];
    const memberIds = new Set(conversation.participants.map((p) => p.id));
    return allUsers.filter((u) => !memberIds.has(u.id));
  }, [allUsers, conversation]);

  if (!conversation) return null;

  const dmPartner = conversation.other_user;

  const handleSaveGroup = async (e) => {
    e.preventDefault();
    if (!groupName.trim()) {
      setError('Group name cannot be empty.');
      return;
    }
    setSavingGroup(true);
    setError('');
    try {
      await onUpdateGroup(conversation.id, {
        name: groupName.trim(),
        description: groupDescription.trim(),
      });
      setEditingGroup(false);
    } catch (err) {
      setError(err.message || 'Could not update group.');
    } finally {
      setSavingGroup(false);
    }
  };

  const handleAddSelected = async () => {
    if (selectedNewIds.length === 0) return;
    setSavingGroup(true);
    setError('');
    try {
      await onAddParticipants(conversation.id, selectedNewIds);
      setSelectedNewIds([]);
      setAddingMembers(false);
    } catch (err) {
      setError(err.message || 'Could not add members.');
    } finally {
      setSavingGroup(false);
    }
  };

  const toggleNewMember = (userId) => {
    setSelectedNewIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  return (
    <aside className="info-drawer" aria-label="Conversation details">
      <div className="drawer-header">
        <h2>{conversation.is_group ? 'Group Info' : 'Contact Profile'}</h2>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close details">
          <X size={18} />
        </button>
      </div>

      <div className="drawer-body">
        {error && (
          <div className="alert-error" role="alert">
            {error}
          </div>
        )}

        {conversation.is_group ? (
          <>
            <div className="drawer-profile-hero">
              <Avatar name={conversation.name} color="#334155" size={68} />
              {!editingGroup ? (
                <>
                  <h3>{conversation.name}</h3>
                  <span className="drawer-handle">{conversation.participants.length} members</span>
                  {conversation.description && (
                    <p className="drawer-bio">{conversation.description}</p>
                  )}
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setEditingGroup(true)}
                    style={{ marginTop: 6 }}
                  >
                    <Pencil size={13} />
                    Edit Group
                  </button>
                </>
              ) : (
                <form onSubmit={handleSaveGroup} style={{ width: '100%', textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 10, marginTop: 8 }}>
                  <div className="field">
                    <label htmlFor="edit-group-name">Group name</label>
                    <input
                      id="edit-group-name"
                      className="input"
                      value={groupName}
                      onChange={(e) => setGroupName(e.target.value)}
                      maxLength={60}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="edit-group-desc">Description</label>
                    <textarea
                      id="edit-group-desc"
                      className="textarea"
                      value={groupDescription}
                      onChange={(e) => setGroupDescription(e.target.value)}
                      maxLength={240}
                    />
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="submit" className="btn btn-primary btn-sm" disabled={savingGroup}>
                      Save
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setEditingGroup(false)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>

            <div className="drawer-section">
              <div className="section-label">
                <span>Members</span>
                {nonMembers.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ padding: '2px 6px', fontSize: '0.74rem' }}
                    onClick={() => setAddingMembers((prev) => !prev)}
                  >
                    <UserPlus size={13} />
                    Add
                  </button>
                )}
              </div>

              {addingMembers && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div className="member-picker-list">
                    {nonMembers.map((person) => (
                      <label key={person.id} className="member-picker-option">
                        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <Avatar user={person} size={28} showPresence />
                          <span style={{ fontSize: '0.84rem', fontWeight: 500 }}>{person.display_name}</span>
                        </span>
                        <input
                          type="checkbox"
                          checked={selectedNewIds.includes(person.id)}
                          onChange={() => toggleNewMember(person.id)}
                        />
                      </label>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={selectedNewIds.length === 0 || savingGroup}
                    onClick={handleAddSelected}
                  >
                    Add Selected ({selectedNewIds.length})
                  </button>
                </div>
              )}

              <div>
                {conversation.participants.map((member) => (
                  <div key={member.id} className="member-row">
                    <div className="member-row-left">
                      <Avatar user={member} size={34} showPresence />
                      <div style={{ minWidth: 0 }}>
                        <div className="person-name">
                          {member.display_name}
                          {member.id === currentUser?.id ? ' (You)' : ''}
                        </div>
                        <div className="person-handle">@{member.username}</div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {member.role === 'admin' && <span className="member-role-badge">admin</span>}
                      {member.id !== currentUser?.id && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ padding: '4px 8px', fontSize: '0.75rem' }}
                          onClick={() => onStartDirectChat(member.id)}
                        >
                          DM
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        ) : (
          dmPartner && (
            <div className="drawer-profile-hero">
              <Avatar user={dmPartner} size={76} showPresence />
              <h3>{dmPartner.display_name}</h3>
              <span className="drawer-handle">@{dmPartner.username}</span>
              <span className="drawer-status-chip">
                {dmPartner.status_message || formatPresenceLabel(dmPartner)}
              </span>
              {dmPartner.bio && <p className="drawer-bio">{dmPartner.bio}</p>}

              <div style={{ marginTop: 8, width: '100%' }}>
                {dmPartner.friendship_status === 'none' && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ width: '100%' }}
                    onClick={() => onSendFriendRequest(dmPartner.id)}
                  >
                    <UserPlus size={14} />
                    Add Friend
                  </button>
                )}
                {dmPartner.friendship_status === 'outgoing_pending' && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ width: '100%' }}
                    onClick={() => onRemoveFriendship(dmPartner.friendship_id)}
                  >
                    <Clock size={14} />
                    Cancel Friend Request
                  </button>
                )}
                {dmPartner.friendship_status === 'incoming_pending' && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ width: '100%' }}
                    onClick={() => onAcceptRequest(dmPartner.friendship_id)}
                  >
                    <Check size={14} />
                    Accept Friend Request
                  </button>
                )}
                {dmPartner.friendship_status === 'friends' && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ width: '100%' }}
                    onClick={() => onRemoveFriendship(dmPartner.friendship_id)}
                  >
                    <UserCheck size={14} />
                    Friends · Remove
                  </button>
                )}
              </div>
            </div>
          )
        )}

        <div className="drawer-section">
          <div className="section-label">
            <span>Shared Media</span>
            <span>{sharedImages.length}</span>
          </div>
          {sharedImages.length === 0 ? (
            <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Images shared in this thread will appear here.
            </p>
          ) : (
            <div className="media-grid">
              {sharedImages.map((msg) => (
                <button
                  key={msg.id}
                  type="button"
                  className="media-thumb-btn"
                  onClick={() =>
                    onOpenLightbox({
                      url: msg.image_url,
                      caption: msg.body,
                      filename: msg.image_filename,
                    })
                  }
                >
                  <img src={resolveAssetUrl(msg.image_url)} alt={msg.body || 'Shared media'} />
                </button>
              ))}
            </div>
          )}
        </div>

        {conversation.is_group && (
          <div className="drawer-section" style={{ marginTop: 'auto' }}>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => onLeaveGroup(conversation.id)}
            >
              <LogOut size={14} />
              Leave Group
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
