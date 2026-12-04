import { useEffect, useRef, useState } from 'react';
import { Camera, Trash2, X } from 'lucide-react';
import { AVATAR_COLORS, PRESENCE_OPTIONS, STATUS_PRESETS } from '../utils/formatters';
import Avatar from './Avatar';

export default function ProfileModal({ isOpen, user, onClose, onSave }) {
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [bio, setBio] = useState('');
  const [avatarColor, setAvatarColor] = useState('#0F766E');
  const [presencePreference, setPresencePreference] = useState('online');
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen || !user) return;
    setDisplayName(user.display_name || '');
    setUsername(user.username || '');
    setStatusMessage(user.status_message || '');
    setBio(user.bio || '');
    setAvatarColor(user.avatar_color || '#0F766E');
    setPresencePreference(user.presence_preference || 'online');
    setAvatarFile(null);
    setRemoveAvatar(false);
    setError('');
    setSuccess('');
  }, [isOpen, user]);

  useEffect(() => {
    if (!avatarFile) {
      setAvatarPreview(null);
      return undefined;
    }
    const url = URL.createObjectURL(avatarFile);
    setAvatarPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [avatarFile]);

  if (!isOpen || !user) return null;

  const previewUser = {
    ...user,
    display_name: displayName || user.display_name,
    avatar_color: avatarColor,
    avatar_url: removeAvatar ? null : avatarPreview || user.avatar_url,
    effective_status: presencePreference === 'invisible' ? 'offline' : presencePreference,
    is_online: presencePreference !== 'invisible',
  };

  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarFile(file);
    setRemoveAvatar(false);
    e.target.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');

    try {
      await onSave({
        displayName: displayName.trim(),
        username: username.trim(),
        bio: bio.trim(),
        statusMessage: statusMessage.trim(),
        avatarColor,
        presencePreference,
        avatarFile,
        removeAvatar,
      });
      setSuccess('Profile saved!');
      window.setTimeout(() => {
        onClose();
      }, 450);
    } catch (err) {
      setError(err.message || 'Could not save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="profile-modal-title" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="profile-modal-title">Customize Profile</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close profile settings">
            <X size={18} />
          </button>
        </div>

        <div className="profile-preview-card">
          <Avatar user={previewUser} size={62} showPresence />
          <div style={{ flex: 1, minWidth: 0 }}>
            <strong style={{ display: 'block', fontSize: '1.05rem' }}>
              {displayName || user.display_name}
            </strong>
            <span className="person-handle">@{username || user.username}</span>
            {statusMessage && (
              <div className="person-sub" style={{ marginTop: 2 }}>
                {statusMessage}
              </div>
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/gif,image/webp"
              className="sr-only"
              onChange={handleAvatarChange}
              aria-label="Upload avatar photo"
            />
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <Camera size={14} />
              Photo
            </button>
            {(avatarPreview || (user.avatar_url && !removeAvatar)) && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setAvatarFile(null);
                  setRemoveAvatar(true);
                }}
              >
                <Trash2 size={14} />
                Remove
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {error && (
            <div className="alert-error" role="alert">
              {error}
            </div>
          )}
          {success && (
            <div className="alert-success" role="status">
              {success}
            </div>
          )}

          <div className="auth-form-row">
            <div className="field">
              <label htmlFor="profile-display-name">Display Name</label>
              <input
                id="profile-display-name"
                className="input"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={50}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="profile-username">Username</label>
              <input
                id="profile-username"
                className="input"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                maxLength={24}
                required
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="profile-presence">Presence Status</label>
            <select
              id="profile-presence"
              className="select"
              value={presencePreference}
              onChange={(e) => setPresencePreference(e.target.value)}
            >
              {PRESENCE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label} — {opt.description}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="profile-status-message">Custom Status</label>
            <input
              id="profile-status-message"
              className="input"
              value={statusMessage}
              onChange={(e) => setStatusMessage(e.target.value)}
              placeholder="What are you working on?"
              maxLength={80}
            />
            <div className="preset-chips">
              {STATUS_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className="preset-chip"
                  onClick={() => setStatusMessage(preset)}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label htmlFor="profile-bio">Bio</label>
            <textarea
              id="profile-bio"
              className="textarea"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell others a little about yourself..."
              maxLength={280}
            />
          </div>

          <div className="field">
            <label>Avatar Accent Color</label>
            <div className="swatch-row">
              {AVATAR_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  className={`swatch-btn${avatarColor === hex ? ' selected' : ''}`}
                  style={{ backgroundColor: hex }}
                  onClick={() => setAvatarColor(hex)}
                  aria-label={`Select color ${hex}`}
                />
              ))}
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
