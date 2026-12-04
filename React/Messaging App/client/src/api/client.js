const TOKEN_KEY = 'relay_auth_token';
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export function resolveAssetUrl(url) {
  if (!url) return null;
  if (/^(https?:|blob:|data:)/i.test(url)) return url;
  return `${API_BASE_URL}${url}`;
}

export class ApiError extends Error {
  constructor(message, status, errors = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }
}

async function request(path, { method = 'GET', body, token, signal } = {}) {
  const authToken = token !== undefined ? token : getStoredToken();
  const headers = { Accept: 'application/json' };

  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  let fetchBody;
  if (body instanceof FormData) {
    fetchBody = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    fetchBody = JSON.stringify(body);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: fetchBody,
    signal,
  });

  if (response.status === 204) {
    return null;
  }

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json();
  }

  if (!response.ok) {
    const message = data?.error || `Request failed (${response.status})`;
    throw new ApiError(message, response.status, data?.errors || []);
  }

  return data;
}

export const authApi = {
  register(payload) {
    return request('/api/v1/auth/register', { method: 'POST', body: payload, token: null });
  },
  login(payload) {
    return request('/api/v1/auth/login', { method: 'POST', body: payload, token: null });
  },
  me(signal) {
    return request('/api/v1/auth/me', { signal });
  },
  logout() {
    return request('/api/v1/auth/logout', { method: 'DELETE' });
  },
};

export const profileApi = {
  get(signal) {
    return request('/api/v1/profile', { signal });
  },
  update({ displayName, username, bio, statusMessage, avatarColor, presencePreference, avatarFile, removeAvatar }) {
    const formData = new FormData();
    if (displayName !== undefined) formData.append('display_name', displayName);
    if (username !== undefined) formData.append('username', username);
    if (bio !== undefined) formData.append('bio', bio);
    if (statusMessage !== undefined) formData.append('status_message', statusMessage);
    if (avatarColor !== undefined) formData.append('avatar_color', avatarColor);
    if (presencePreference !== undefined) formData.append('presence_preference', presencePreference);
    if (avatarFile) formData.append('avatar', avatarFile);
    if (removeAvatar) formData.append('remove_avatar', 'true');

    return request('/api/v1/profile', { method: 'PATCH', body: formData });
  },
};

export const presenceApi = {
  heartbeat() {
    return request('/api/v1/presence/heartbeat', { method: 'POST' });
  },
};

export const usersApi = {
  list({ q = '', filter = 'all' } = {}, signal) {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (filter && filter !== 'all') params.set('filter', filter);
    const query = params.toString();
    return request(`/api/v1/users${query ? `?${query}` : ''}`, { signal });
  },
  get(id, signal) {
    return request(`/api/v1/users/${id}`, { signal });
  },
};

export const friendshipsApi = {
  list(signal) {
    return request('/api/v1/friendships', { signal });
  },
  request(addresseeId) {
    return request('/api/v1/friendships', {
      method: 'POST',
      body: { addressee_id: addresseeId },
    });
  },
  accept(id) {
    return request(`/api/v1/friendships/${id}`, {
      method: 'PATCH',
      body: { status: 'accepted' },
    });
  },
  remove(id) {
    return request(`/api/v1/friendships/${id}`, { method: 'DELETE' });
  },
};

export const conversationsApi = {
  list(signal) {
    return request('/api/v1/conversations', { signal });
  },
  get(id, signal) {
    return request(`/api/v1/conversations/${id}`, { signal });
  },
  createDirect(recipientId) {
    return request('/api/v1/conversations', {
      method: 'POST',
      body: { is_group: false, recipient_id: recipientId },
    });
  },
  createGroup({ name, description, participantIds }) {
    return request('/api/v1/conversations', {
      method: 'POST',
      body: {
        is_group: true,
        name,
        description,
        participant_ids: participantIds,
      },
    });
  },
  updateGroup(id, { name, description }) {
    return request(`/api/v1/conversations/${id}`, {
      method: 'PATCH',
      body: { name, description },
    });
  },
  markRead(id) {
    return request(`/api/v1/conversations/${id}/read`, { method: 'POST' });
  },
  addParticipants(id, userIds) {
    return request(`/api/v1/conversations/${id}/participants`, {
      method: 'POST',
      body: { user_ids: userIds },
    });
  },
  leave(id) {
    return request(`/api/v1/conversations/${id}/participants/me`, { method: 'DELETE' });
  },
};

export const messagesApi = {
  list(conversationId, { afterId, markRead = false } = {}, signal) {
    const params = new URLSearchParams();
    if (afterId) params.set('after_id', String(afterId));
    if (markRead) params.set('mark_read', 'true');
    const query = params.toString();
    return request(`/api/v1/conversations/${conversationId}/messages${query ? `?${query}` : ''}`, { signal });
  },
  send(conversationId, { body = '', image = null }) {
    if (image) {
      const formData = new FormData();
      formData.append('body', body);
      formData.append('image', image);
      return request(`/api/v1/conversations/${conversationId}/messages`, {
        method: 'POST',
        body: formData,
      });
    }

    return request(`/api/v1/conversations/${conversationId}/messages`, {
      method: 'POST',
      body: { body },
    });
  },
  remove(conversationId, messageId) {
    return request(`/api/v1/conversations/${conversationId}/messages/${messageId}`, {
      method: 'DELETE',
    });
  },
};
