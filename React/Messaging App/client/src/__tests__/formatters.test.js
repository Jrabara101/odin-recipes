import { describe, expect, it } from 'vitest';
import {
  formatPresenceLabel,
  getConversationPreview,
  getInitials,
} from '../utils/formatters';

describe('formatters', () => {
  it('computes user initials cleanly', () => {
    expect(getInitials('Maya Lin')).toBe('ML');
    expect(getInitials('Liam')).toBe('LI');
    expect(getInitials('')).toBe('?');
  });

  it('formats presence labels for online, away, busy, and offline', () => {
    expect(formatPresenceLabel({ is_online: true, effective_status: 'online' })).toBe('Online');
    expect(formatPresenceLabel({ is_online: true, effective_status: 'away' })).toBe('Away');
    expect(formatPresenceLabel({ is_online: true, effective_status: 'busy' })).toBe('Do not disturb');
    expect(formatPresenceLabel({ is_online: false, effective_status: 'offline' })).toBe('Offline');
  });

  it('formats direct and group message previews including image attachments', () => {
    expect(
      getConversationPreview(
        {
          is_group: false,
          last_message: { sender_id: 1, message_type: 'text', body: 'Hey there' },
        },
        1
      )
    ).toBe('You: Hey there');

    expect(
      getConversationPreview(
        {
          is_group: true,
          last_message: {
            sender_id: 2,
            message_type: 'image',
            body: '',
            sender: { display_name: 'Sofia Chen' },
          },
        },
        1
      )
    ).toBe('Sofia: Sent an image');
  });
});
