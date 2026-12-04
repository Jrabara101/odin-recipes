import { Award, RotateCcw, Trophy } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { formatDuration } from '../utils/formatters.js';
import { LeaderboardTable } from './LeaderboardTable.jsx';

export function VictoryModal({
  scene,
  completion,
  savedScore,
  updatedLeaderboard,
  isSubmittingScore,
  scoreError,
  onSubmitScore,
  onPlayAgain,
}) {
  const [playerName, setPlayerName] = useState('');
  const [localError, setLocalError] = useState('');

  if (!completion) {
    return null;
  }

  function handleSubmit(event) {
    event.preventDefault();
    const trimmed = playerName.trim();
    if (!trimmed) {
      setLocalError('Please enter a display name for the leaderboard.');
      return;
    }
    setLocalError('');
    onSubmitScore(trimmed);
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="victory-title">
      <div className="modal-card">
        <div className="modal-trophy" aria-hidden="true">
          <Award size={30} />
        </div>
        <h2 id="victory-title">Scene Complete!</h2>
        <p className="modal-subtitle">
          You tracked down every character in <strong>{scene.title}</strong>.
        </p>

        <div className="verified-time-box">
          <span>Server-Verified Time</span>
          <strong data-testid="final-verified-time">{formatDuration(completion.durationMs)}</strong>
        </div>

        {savedScore ? (
          <>
            <div className="qualify-banner yes">
              Recorded! <strong>{savedScore.playerName}</strong> placed #{savedScore.rank} on the
              Top 10 leaderboard.
            </div>
            {updatedLeaderboard && (
              <div className="leaderboard-card">
                <LeaderboardTable
                  scores={updatedLeaderboard.slice(0, 5)}
                  highlightScoreId={savedScore.id}
                />
              </div>
            )}
          </>
        ) : completion.qualifiesForLeaderboard ? (
          <>
            <div className="qualify-banner yes">
              You earned spot #{completion.projectedRank} on the Top 10 leaderboard!
            </div>

            <form className="score-form" onSubmit={handleSubmit}>
              <label htmlFor="player-name-input">Enter your name for the high scores table</label>
              <div className="score-form-row">
                <input
                  id="player-name-input"
                  type="text"
                  className="score-input"
                  placeholder="Your spotter name"
                  value={playerName}
                  maxLength={24}
                  autoFocus
                  disabled={isSubmittingScore}
                  onChange={(event) => {
                    setPlayerName(event.target.value);
                    if (localError) setLocalError('');
                  }}
                />
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={isSubmittingScore}
                >
                  {isSubmittingScore ? 'Saving...' : 'Save Score'}
                </button>
              </div>
              {(localError || scoreError) && (
                <p className="form-error" role="alert">
                  {localError || scoreError}
                </p>
              )}
            </form>
          </>
        ) : (
          <div className="qualify-banner no">
            Just outside the Top 10! The current 10th-place cutoff is{' '}
            <strong>{formatDuration(completion.cutoffDurationMs)}</strong> — run it back to crack
            the board.
          </div>
        )}

        <div className="modal-actions">
          <button type="button" className="btn btn-primary" onClick={onPlayAgain}>
            <RotateCcw size={16} aria-hidden="true" />
            <span>Play Again</span>
          </button>
          <Link to={`/leaderboard/${scene.slug}`} className="btn btn-secondary">
            <Trophy size={16} aria-hidden="true" />
            <span>Full Leaderboard</span>
          </Link>
          <Link to="/" className="btn btn-ghost">
            All Scenes
          </Link>
        </div>
      </div>
    </div>
  );
}
