import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import ProfileModal from '../components/ProfileModal';

describe('ProfileModal', () => {
  it('lets a user customize display name, status preset, bio, and presence', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue({});
    const onClose = vi.fn();

    render(
      <ProfileModal
        isOpen
        user={{
          id: 1,
          username: 'maya',
          display_name: 'Maya Lin',
          bio: 'Designer',
          status_message: '',
          avatar_color: '#0F766E',
          presence_preference: 'online',
          is_online: true,
          effective_status: 'online',
        }}
        onSave={onSave}
        onClose={onClose}
      />
    );

    const displayNameInput = screen.getByLabelText(/display name/i);
    await user.clear(displayNameInput);
    await user.type(displayNameInput, 'Maya L.');

    await user.click(screen.getByRole('button', { name: /deep focus/i }));
    await user.selectOptions(screen.getByLabelText(/presence status/i), 'away');

    await user.click(screen.getByRole('button', { name: /save changes/i }));

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        displayName: 'Maya L.',
        username: 'maya',
        statusMessage: 'Deep focus',
        presencePreference: 'away',
      })
    );
  });
});
