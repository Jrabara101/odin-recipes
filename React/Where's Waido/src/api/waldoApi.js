export class ApiError extends Error {
  constructor(message, { status = 500, code = 'API_ERROR' } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function requestJson(url, options = {}) {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    throw new ApiError(data?.error || `Request failed (${res.status})`, {
      status: res.status,
      code: data?.code || 'HTTP_ERROR',
    });
  }

  return data;
}

export function fetchScenes({ signal } = {}) {
  return requestJson('/api/scenes', { method: 'GET', signal });
}

export function fetchLeaderboard(sceneSlug, { signal } = {}) {
  return requestJson(`/api/scenes/${encodeURIComponent(sceneSlug)}/leaderboard`, {
    method: 'GET',
    signal,
  });
}

export function startGame(sceneSlug, { signal } = {}) {
  return requestJson('/api/games', {
    method: 'POST',
    body: JSON.stringify({ sceneSlug }),
    signal,
  });
}

export function submitGuess(sessionId, { characterId, x, y }) {
  return requestJson(`/api/games/${encodeURIComponent(sessionId)}/guess`, {
    method: 'POST',
    body: JSON.stringify({ characterId, x, y }),
  });
}

export function submitScore(sessionId, { playerName }) {
  return requestJson(`/api/games/${encodeURIComponent(sessionId)}/score`, {
    method: 'POST',
    body: JSON.stringify({ playerName }),
  });
}
