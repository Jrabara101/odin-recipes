import { AlertCircle, Compass, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { fetchScenes } from '../api/waldoApi.js';
import { SceneCard } from '../components/SceneCard.jsx';

export function HomePage() {
  const [scenes, setScenes] = useState([]);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetchScenes({ signal: controller.signal })
      .then((data) => {
        setScenes(data.scenes || []);
        setStatus('ready');
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setError(err.message || 'Could not load scenes.');
        setStatus('error');
      });
    return () => controller.abort();
  }, [reloadCount]);

  function handleRetry() {
    setStatus('loading');
    setError('');
    setReloadCount((c) => c + 1);
  }

  return (
    <div className="home-container">
      <section className="hero-banner">
        <span className="hero-eyebrow">
          <Compass size={14} aria-hidden="true" />
          <span>3 Illustrated Worlds &middot; 11 Hidden Targets</span>
        </span>
        <h1>Scan the crowd. Tag every character. Beat the clock.</h1>
        <p className="hero-lead">
          Choose one of three original crowded illustrations. Every click is normalized across
          screen sizes and verified on the server, where your official round clock runs from start
          to final tag.
        </p>

        <div className="how-to-strip">
          <div className="how-step">
            <span className="how-step-num">1</span>
            <div>
              <strong>Click to target</strong>
              <span>Tap anywhere on the scene to drop the targeting box and character picker.</span>
            </div>
          </div>
          <div className="how-step">
            <span className="how-step-num">2</span>
            <div>
              <strong>Tag the right figure</strong>
              <span>Correct tags lock a green pin on the map; misses let you keep scanning.</span>
            </div>
          </div>
          <div className="how-step">
            <span className="how-step-num">3</span>
            <div>
              <strong>Claim the Top 10</strong>
              <span>Find all targets fast to enter your name on each scene&apos;s leaderboard.</span>
            </div>
          </div>
        </div>
      </section>

      <div className="section-heading">
        <h2>Choose a Scene</h2>
        <p>Start with Easy on the boardwalk or test your eyes in the grand station.</p>
      </div>

      {status === 'loading' && (
        <div className="status-panel" role="status">
          <p>Loading illustrated scenes...</p>
        </div>
      )}

      {status === 'error' && (
        <div className="status-panel" role="alert">
          <AlertCircle size={32} aria-hidden="true" />
          <h2>Unable to load scenes</h2>
          <p>{error}</p>
          <button type="button" className="btn btn-primary" onClick={handleRetry}>
            <RefreshCw size={16} aria-hidden="true" />
            <span>Try Again</span>
          </button>
        </div>
      )}

      {status === 'ready' && (
        <div className="scene-grid">
          {scenes.map((scene) => (
            <SceneCard key={scene.id} scene={scene} />
          ))}
        </div>
      )}
    </div>
  );
}
