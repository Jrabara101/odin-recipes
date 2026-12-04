import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App.jsx';

const MOCK_SCENE = {
  id: 1,
  slug: 'sunlit-boardwalk',
  title: 'Sunlit Boardwalk Pier',
  subtitle: 'Spot three quirky characters along the crowded seaside carnival pier.',
  difficulty: 'Easy',
  imageUrl: '/scenes/sunlit-boardwalk.jpg',
  width: 1376,
  height: 768,
  targetCount: 2,
  bestTimeMs: 22_400,
  characters: [
    {
      id: 101,
      slug: 'captain-coral',
      name: 'Captain Coral',
      description: 'Striped sailor with binoculars',
      avatarUrl: '/portraits/sunlit-boardwalk-captain-coral.jpg',
    },
    {
      id: 102,
      slug: 'barnaby-pelican',
      name: 'Barnaby Pelican',
      description: 'White pelican in blue captain cap',
      avatarUrl: '/portraits/sunlit-boardwalk-barnaby-pelican.jpg',
    },
  ],
};

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Spotter’s Atlas Frontend Game Flow', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders scene gallery with best times and targets', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse({ scenes: [MOCK_SCENE] })),
    );

    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Sunlit Boardwalk Pier')).toBeInTheDocument();
    expect(screen.getByText('00:22.40')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /play scene/i })).toHaveAttribute(
      'href',
      '/play/sunlit-boardwalk',
    );
  });

  it('supports targeting box open/dismiss, miss feedback, hit markers, victory modal, and score save', async () => {
    const user = userEvent.setup();
    const guessBodies = [];

    const fetchMock = vi.fn(async (url, options = {}) => {
      if (url === '/api/games' && options.method === 'POST') {
        return jsonResponse(
          {
            sessionId: 'sess-123',
            scene: MOCK_SCENE,
            startedAt: Date.now(),
            foundCharacters: [],
          },
          201,
        );
      }

      if (url === '/api/games/sess-123/guess' && options.method === 'POST') {
        const body = JSON.parse(options.body);
        guessBodies.push(body);

        if (body.x < 0.2) {
          return jsonResponse({
            correct: false,
            message: 'Not quite — keep scanning for Captain Coral!',
          });
        }
        if (body.characterId === 101) {
          return jsonResponse({
            correct: true,
            message: 'Nice eye! You spotted Captain Coral.',
            foundCharacter: { id: 101, slug: 'captain-coral', name: 'Captain Coral', x: 0.338, y: 0.62 },
            foundCount: 1,
            totalCount: 2,
            completed: false,
            durationMs: null,
            qualifiesForLeaderboard: false,
            projectedRank: null,
            cutoffDurationMs: null,
          });
        }
        return jsonResponse({
          correct: true,
          message: 'Found Barnaby Pelican — scene complete!',
          foundCharacter: {
            id: 102,
            slug: 'barnaby-pelican',
            name: 'Barnaby Pelican',
            x: 0.625,
            y: 0.375,
          },
          foundCount: 2,
          totalCount: 2,
          completed: true,
          durationMs: 12_340,
          qualifiesForLeaderboard: true,
          projectedRank: 1,
          cutoffDurationMs: null,
        });
      }

      if (url === '/api/games/sess-123/score' && options.method === 'POST') {
        const body = JSON.parse(options.body);
        return jsonResponse(
          {
            score: {
              id: 77,
              rank: 1,
              playerName: body.playerName,
              durationMs: 12_340,
              createdAt: Date.now(),
            },
            leaderboard: [
              {
                id: 77,
                rank: 1,
                playerName: body.playerName,
                durationMs: 12_340,
                createdAt: Date.now(),
              },
            ],
          },
          201,
        );
      }

      return jsonResponse({ error: 'Unexpected fetch' }, 404);
    });

    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/play/sunlit-boardwalk']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    const sceneImage = await screen.findByRole('img', { name: 'Sunlit Boardwalk Pier' });
    vi.spyOn(sceneImage, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 1000,
      height: 500,
      right: 1000,
      bottom: 500,
      x: 0,
      y: 0,
      toJSON: () => {},
    });

    // 1. Click image to pop targeting overlay, then Escape dismisses it
    fireEvent.click(sceneImage, { clientX: 100, clientY: 100 });
    expect(screen.getByTestId('targeting-overlay')).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByTestId('targeting-overlay')).not.toBeInTheDocument();

    // 2. Click a miss coordinate (0.1, 0.2) and select Captain Coral
    fireEvent.click(sceneImage, { clientX: 100, clientY: 100 });
    await user.click(screen.getByRole('menuitem', { name: 'Captain Coral' }));

    expect(await screen.findByText(/keep scanning for Captain Coral/i)).toBeInTheDocument();
    expect(screen.queryByTestId('targeting-overlay')).not.toBeInTheDocument();
    expect(guessBodies[0]).toEqual({ characterId: 101, x: 0.1, y: 0.2 });

    // 3. Click Captain Coral's spot (0.338, 0.62) -> hit marker drops, removed from next menu
    fireEvent.click(sceneImage, { clientX: 338, clientY: 310 });
    await user.click(screen.getByRole('menuitem', { name: 'Captain Coral' }));

    expect(await screen.findByTestId('found-marker-captain-coral')).toBeInTheDocument();
    expect(screen.getByTestId('hud-target-captain-coral')).toHaveClass('found');

    // 4. Next click only shows Barnaby Pelican -> hit completes round and opens Victory Modal
    fireEvent.click(sceneImage, { clientX: 625, clientY: 187.5 });
    expect(screen.queryByRole('menuitem', { name: 'Captain Coral' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('menuitem', { name: 'Barnaby Pelican' }));

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByTestId('final-verified-time')).toHaveTextContent('00:12.34');

    // 5. Submit name for Top 10 leaderboard
    await user.type(screen.getByLabelText(/enter your name/i), 'Grace Hopper');
    await user.click(screen.getByRole('button', { name: /save score/i }));

    await waitFor(() => {
      expect(screen.getByText(/placed #1 on the Top 10 leaderboard/i)).toBeInTheDocument();
    });
    expect(screen.getAllByText('Grace Hopper').length).toBeGreaterThanOrEqual(1);
  });

  it('shows cutoff message instead of score form when time does not make Top 10 and renders leaderboard page', async () => {
    const user = userEvent.setup();

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url, options = {}) => {
        if (url === '/api/scenes') {
          return jsonResponse({ scenes: [MOCK_SCENE] });
        }
        if (url === '/api/scenes/sunlit-boardwalk/leaderboard') {
          return jsonResponse({
            scene: { id: 1, slug: 'sunlit-boardwalk', title: 'Sunlit Boardwalk Pier', difficulty: 'Easy' },
            scores: [
              { id: 1, rank: 1, playerName: 'Fast Ace', durationMs: 9_800, createdAt: 1_700_000_000_000 },
            ],
          });
        }
        if (url === '/api/games' && options.method === 'POST') {
          return jsonResponse(
            {
              sessionId: 'sess-slow',
              scene: { ...MOCK_SCENE, targetCount: 1, characters: [MOCK_SCENE.characters[0]] },
              startedAt: Date.now(),
              foundCharacters: [],
            },
            201,
          );
        }
        if (url === '/api/games/sess-slow/guess' && options.method === 'POST') {
          return jsonResponse({
            correct: true,
            message: 'Found Captain Coral — scene complete!',
            foundCharacter: { id: 101, slug: 'captain-coral', name: 'Captain Coral', x: 0.338, y: 0.62 },
            foundCount: 1,
            totalCount: 1,
            completed: true,
            durationMs: 95_000,
            qualifiesForLeaderboard: false,
            projectedRank: null,
            cutoffDurationMs: 42_100,
          });
        }
        return jsonResponse({ error: 'Not found' }, 404);
      }),
    );

    render(
      <MemoryRouter initialEntries={['/play/sunlit-boardwalk']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    const sceneImage = await screen.findByRole('img', { name: 'Sunlit Boardwalk Pier' });
    vi.spyOn(sceneImage, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 1000,
      height: 500,
      right: 1000,
      bottom: 500,
      x: 0,
      y: 0,
      toJSON: () => {},
    });

    fireEvent.click(sceneImage, { clientX: 338, clientY: 310 });
    await user.click(screen.getByRole('menuitem', { name: 'Captain Coral' }));

    expect(await screen.findByText(/just outside the Top 10/i)).toBeInTheDocument();
    expect(screen.getByText('00:42.10')).toBeInTheDocument();
    expect(screen.queryByLabelText(/enter your name/i)).not.toBeInTheDocument();

    // Navigate to Full Leaderboard
    await user.click(screen.getByRole('link', { name: /full leaderboard/i }));
    expect(await screen.findByText('Fast Ace')).toBeInTheDocument();
    expect(screen.getByText('00:09.80')).toBeInTheDocument();
  });
});
