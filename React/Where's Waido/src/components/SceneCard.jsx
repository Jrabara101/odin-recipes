import { Play, Trophy } from 'lucide-react';
import { Link } from 'react-router';
import { formatDuration } from '../utils/formatters.js';

export function SceneCard({ scene }) {
  const difficultyClass = `difficulty-badge difficulty-${scene.difficulty.toLowerCase()}`;

  return (
    <article className="scene-card">
      <div className="scene-card-media">
        <img
          src={scene.imageUrl}
          alt={`${scene.title} seek-and-find illustration`}
          loading="lazy"
        />
        <div className="scene-card-badges">
          <span className={difficultyClass}>{scene.difficulty}</span>
          <span className="target-count-pill">{scene.targetCount} Targets</span>
        </div>
      </div>

      <div className="scene-card-body">
        <h3>{scene.title}</h3>
        <p className="scene-card-subtitle">{scene.subtitle}</p>

        <div className="scene-card-roster">
          <div className="avatar-stack" aria-label="Targets in this scene">
            {scene.characters.map((character) => (
              <img
                key={character.id}
                src={character.avatarUrl}
                alt={character.name}
                title={character.name}
              />
            ))}
          </div>
          <div className="best-time-chip">
            <span>Fastest Time</span>
            <strong>{scene.bestTimeMs !== null ? formatDuration(scene.bestTimeMs) : 'Unclaimed'}</strong>
          </div>
        </div>

        <div className="scene-card-actions">
          <Link to={`/play/${scene.slug}`} className="btn btn-primary">
            <Play size={16} aria-hidden="true" />
            <span>Play Scene</span>
          </Link>
          <Link
            to={`/leaderboard/${scene.slug}`}
            className="btn btn-secondary"
            aria-label={`View leaderboard for ${scene.title}`}
          >
            <Trophy size={16} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}
