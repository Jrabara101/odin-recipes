export function getInitials(name) {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatRelativeTime(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));

  if (diffSec < 45) return 'now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d`;

  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatMessageTime(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

export function formatDateDivider(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  const now = new Date();
  const sameDay = (a, b) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

  if (sameDay(date, now)) return 'Today';

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(date, yesterday)) return 'Yesterday';

  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatPresenceLabel(user) {
  if (!user) return 'Offline';
  if (user.is_online) {
    if (user.effective_status === 'away') return 'Away';
    if (user.effective_status === 'busy') return 'Do not disturb';
    return 'Online';
  }
  if (!user.last_seen_at) return 'Offline';
  const rel = formatRelativeTime(user.last_seen_at);
  return rel === 'now' ? 'Active just now' : `Active ${rel} ago`;
}

export function getConversationPreview(conversation, currentUserId) {
  const msg = conversation?.last_message;
  if (!msg) return 'No messages yet';

  if (msg.message_type === 'system') return msg.body;

  const isOwn = msg.sender_id === currentUserId;
  const prefix = isOwn ? 'You: ' : conversation.is_group ? `${msg.sender?.display_name?.split(' ')[0] || 'Member'}: ` : '';

  if (msg.message_type === 'image') {
    return `${prefix}${msg.body ? `📷 ${msg.body}` : 'Sent an image'}`;
  }

  return `${prefix}${msg.body}`;
}

export const AVATAR_COLORS = [
  '#0F766E',
  '#1D4ED8',
  '#B45309',
  '#BE123C',
  '#6D28D9',
  '#047857',
  '#334155',
  '#C2410C',
];

export const STATUS_PRESETS = [
  'Available to chat',
  'Deep focus',
  'Grabbing coffee',
  'Shipping code',
  'On a walk',
];

export const PRESENCE_OPTIONS = [
  { value: 'online', label: 'Online', description: 'Show as active when using Relay' },
  { value: 'away', label: 'Away', description: 'Show an amber away indicator' },
  { value: 'busy', label: 'Do not disturb', description: 'Show a red busy indicator' },
  { value: 'invisible', label: 'Appear offline', description: 'Hide your live presence from others' },
];
