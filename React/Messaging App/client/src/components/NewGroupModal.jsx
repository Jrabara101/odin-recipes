import { useState } from 'react';
import { Users, X } from 'lucide-react';
import Avatar from './Avatar';

export default function NewGroupModal({ isOpen, users, onClose, onCreateGroup }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const toggleUser = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!name.trim()) {
      setError('Give your group a name.');
      return;
    }
    if (selectedIds.length === 0) {
      setError('Select at least one member.');
      return;
    }

    setSubmitting(true);
    try {
      await onCreateGroup({
        name: name.trim(),
        description: description.trim(),
        participantIds: selectedIds,
      });
      setName('');
      setDescription('');
      setSelectedIds([]);
      onClose();
    } catch (err) {
      setError(err.message || 'Could not create group.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="new-group-title" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="new-group-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Users size={19} />
            Create Group Chat
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
          {error && (
            <div className="alert-error" role="alert">
              {error}
            </div>
          )}

          <div className="field">
            <label htmlFor="group-name">Group Name</label>
            <input
              id="group-name"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Weekend Hikes or Design Crit"
              maxLength={60}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="group-desc">Description (optional)</label>
            <textarea
              id="group-desc"
              className="textarea"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What is this group about?"
              maxLength={240}
            />
          </div>

          <div className="field">
            <label>Choose Members ({selectedIds.length} selected)</label>
            <div className="member-picker-list">
              {users.length === 0 ? (
                <div className="sidebar-empty" style={{ padding: 16 }}>
                  No other users available yet.
                </div>
              ) : (
                users.map((person) => (
                  <label key={person.id} className="member-picker-option">
                    <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <Avatar user={person} size={32} showPresence />
                      <span>
                        <strong style={{ display: 'block', fontSize: '0.875rem' }}>{person.display_name}</strong>
                        <span className="person-handle">@{person.username}</span>
                      </span>
                    </span>
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(person.id)}
                      onChange={() => toggleUser(person.id)}
                    />
                  </label>
                ))
              )}
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Creating...' : 'Create Group'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
