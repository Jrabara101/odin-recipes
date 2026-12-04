import { AlertCircle, Play, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { fetchLeaderboard, fetchScenes } from '../api/waldoApi.js';
import { LeaderboardTable } from '../components/LeaderboardTable.jsx';

export function LeaderboardPage() {
  const { sceneSlug } = useParams();
  const navigate = useNavigate();

  const [scenes, setScenes] = useState([]);
  const [selectedSlug, setSelectedSlug] = useState(sceneSlug || '');
  const [boardData, setBoardData] = useState(null);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [reloadCount, setReloadCount] = useState(0);

  const activeSlug = sceneSlug || selectedSlug || scenes[0]?.slug || '';

  useEffect(() => {
    const controller = new AbortController();
    fetchScenes({ signal: controller.signal })
      .then((data) => {
        const list = data.scenes || [];
        setScenes(list);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setError(err.message || 'Could not load scenes.');
        setStatus('error');
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!activeSlug) return undefined;
    const controller = new AbortController();

    fetchLeaderboard(activeSlug, { signal: controller.signal })
      .then((data) => {
        setBoardData(data);
        setStatus('ready');
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setError(err.message || 'Could not load leaderboard.');
        setStatus('error');
      });

    return () => controller.abort();
  }, [activeSlug, reloadCount]);

  function handleSelectScene(slug) {
    setSelectedSlug(slug);
    setStatus('loading');
    setError('');
    navigate(`/leaderboard/${slug}`, { replace: true });
  }

  function handleRetry() {
    setStatus('loading');
    setError('');
    setReloadCount((c) => c + 1);
  }

  return (
    <div className="leaderboard-container">
      <div className="leaderboard-header">
        <div>
          <h1>Top 10 Leaderboards</h1>
          <p>Server-verified fastest completion times across each illustrated scene.</p>
        </div>
        {activeSlug && (
          <Link to={`/play/${activeSlug}`} className="btn btn-primary">
            <Play size={16} aria-hidden="true" />
            <span>Play This Scene</span>
          </Link>
        )}
      </div>

      {scenes.length > 0 && (
        <div className="scene-tabs" role="tablist" aria-label="Choose scene leaderboard">
          {scenes.map((scene) => (
            <button
              key={scene.id}
              type="button"
              role="tab"
              aria-selected={activeSlug === scene.slug}
              className={`scene-tab${activeSlug === scene.slug ? ' active' : ''}`}
              onClick={() => handleSelectScene(scene.slug)}
            >
              <span>{scene.title}</span>
              <span className={`difficulty-badge difficulty-${scene.difficulty.toLowerCase()}`}>
                {scene.difficulty}
              </span>
            </button>
          ))}
        </div>
      )}

      {status === 'loading' && (
        <div className="status-panel" role="status">
          <p>Loading high scores...</p>
        </div>
      )}

      {status === 'error' && (
        <div className="status-panel" role="alert">
          <AlertCircle size={32} aria-hidden="true" />
          <h2>Could not load leaderboard</h2>
          <p>{error}</p>
          <button type="button" className="btn btn-primary" onClick={handleRetry}>
            <RefreshCw size={16} aria-hidden="true" />
            <span>Try Again</span>
          </button>
        </div>
      )}

      {status === 'ready' && boardData && (
        <div className="leaderboard-card">
          <LeaderboardTable
            scores={boardData.scores}
            emptyAction={
              <Link to={`/play/${boardData.scene.slug}`} className="btn btn-primary">
                <Play size={16} aria-hidden="true" />
                <span>Start {boardData.scene.title}</span>
              </Link>
            }
          />
        </div>
      )}
    </div>
  );
}
