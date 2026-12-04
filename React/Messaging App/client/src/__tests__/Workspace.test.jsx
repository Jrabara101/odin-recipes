import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../api/client';
import { AuthProvider } from '../context/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';
import WorkspacePage from '../pages/WorkspacePage';

const mockMaya = {
  id: 1,
  username: 'maya',
  display_name: 'Maya Lin',
  email: 'maya@relay.app',
  bio: 'Designer',
  status_message: 'Online now',
  avatar_color: '#0F766E',
  avatar_url: null,
  presence_preference: 'online',
  effective_status: 'online',
  is_online: true,
};

const mockLiam = {
  id: 2,
  username: 'liam',
  display_name: 'Liam Patel',
  bio: 'Rails dev',
  status_message: 'Reviewing REST endpoints',
  avatar_color: '#1D4ED8',
  avatar_url: null,
  effective_status: 'online',
  is_online: true,
  friendship_status: 'friends',
  friendship_id: 10,
};

const mockNoah = {
  id: 3,
  username: 'noah',
  display_name: 'Noah Brooks',
  bio: 'Systems',
  status_message: 'Deep work',
  avatar_color: '#6D28D9',
  avatar_url: null,
  effective_status: 'busy',
  is_online: true,
  friendship_status: 'incoming_pending',
  friendship_id: 11,
};

const mockDirectConvo = {
  id: 100,
  is_group: false,
  name: 'Liam Patel',
  description: '',
  last_message_at: new Date().toISOString(),
  unread_count: 1,
  other_user: mockLiam,
  participants: [mockMaya, mockLiam],
  last_message: {
    id: 1,
    sender_id: 2,
    body: 'Hey Maya!',
    message_type: 'text',
    created_at: new Date().toISOString(),
    sender: mockLiam,
  },
};

function renderWorkspace() {
  api.setStoredToken('test-jwt');
  return render(
    <ThemeProvider>
      <AuthProvider>
        <WorkspacePage />
      </AuthProvider>
    </ThemeProvider>
  );
}

describe('WorkspacePage', () => {
  beforeEach(() => {
    vi.spyOn(api.authApi, 'me').mockResolvedValue({ user: mockMaya });
    vi.spyOn(api.conversationsApi, 'list').mockResolvedValue({ conversations: [mockDirectConvo] });
    vi.spyOn(api.friendshipsApi, 'list').mockResolvedValue({
      friends: [{ id: 10, status: 'accepted', user: mockLiam }],
      incoming_requests: [{ id: 11, status: 'pending', user: mockNoah }],
      outgoing_requests: [],
    });
    vi.spyOn(api.usersApi, 'list').mockResolvedValue({ users: [mockLiam, mockNoah] });
    vi.spyOn(api.messagesApi, 'list').mockResolvedValue({
      messages: [
        {
          id: 1,
          conversation_id: 100,
          sender_id: 2,
          body: 'Hey Maya!',
          message_type: 'text',
          image_url: null,
          created_at: new Date().toISOString(),
          sender: mockLiam,
        },
      ],
    });
  });

  it('loads conversations, sends a text message, accepts a friend request, and creates a group chat', async () => {
    const user = userEvent.setup();
    const sendSpy = vi.spyOn(api.messagesApi, 'send').mockResolvedValue({
      message: {
        id: 2,
        conversation_id: 100,
        sender_id: 1,
        body: 'Looks great!',
        message_type: 'text',
        image_url: null,
        created_at: new Date().toISOString(),
        sender: mockMaya,
      },
    });
    const acceptSpy = vi.spyOn(api.friendshipsApi, 'accept').mockResolvedValue({
      friendship: { id: 11, status: 'accepted', user: mockNoah },
    });
    const createGroupSpy = vi.spyOn(api.conversationsApi, 'createGroup').mockResolvedValue({
      conversation: {
        id: 200,
        is_group: true,
        name: 'Launch Crew',
        description: 'Ship week',
        last_message_at: new Date().toISOString(),
        unread_count: 0,
        participants: [mockMaya, mockLiam],
        last_message: null,
      },
    });

    renderWorkspace();

    // Thread loads with Liam's message
    expect(await screen.findByText('Hey Maya!')).toBeInTheDocument();

    // Send message in thread
    const composer = screen.getByLabelText(/message input/i);
    await user.type(composer, 'Looks great!{enter}');
    expect(sendSpy).toHaveBeenCalledWith(100, { body: 'Looks great!', image: null });
    expect(await screen.findByText('Looks great!')).toBeInTheDocument();

    // Switch to Friends tab and accept Noah's incoming request
    await user.click(screen.getByRole('button', { name: /^friends$/i }));
    expect(await screen.findByText('Noah Brooks')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /accept/i }));
    await waitFor(() => expect(acceptSpy).toHaveBeenCalledWith(11));

    // Switch back to Chats and create a new group
    await user.click(screen.getByRole('button', { name: /^chats$/i }));
    await user.click(screen.getByRole('button', { name: /new group/i }));

    await user.type(screen.getByLabelText(/group name/i), 'Launch Crew');
    await user.type(screen.getByLabelText(/description/i), 'Ship week');
    await user.click(screen.getByText('Liam Patel', { selector: 'strong' }));
    await user.click(screen.getByRole('button', { name: /create group/i }));

    await waitFor(() =>
      expect(createGroupSpy).toHaveBeenCalledWith({
        name: 'Launch Crew',
        description: 'Ship week',
        participantIds: [2],
      })
    );
  });
});
