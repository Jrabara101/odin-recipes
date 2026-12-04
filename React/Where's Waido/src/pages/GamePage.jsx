import {
  AlertCircle,
  ArrowLeft,
  Check,
  Clock,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { startGame, submitGuess, submitScore } from '../api/waldoApi.js';
import { FeedbackToast } from '../components/FeedbackToast.jsx';
import { SceneBoard } from '../components/SceneBoard.jsx';
import { VictoryModal } from '../components/VictoryModal.jsx';
import { formatDuration } from '../utils/formatters.js';

function GameRound({ sceneSlug, onRestart }) {
  const [status, setStatus] = useState('loading');
  const [loadError, setLoadError] = useState('');

  const [sessionId, setSessionId] = useState(null);
  const [scene, setScene] = useState(null);
  const [foundMarkers, setFoundMarkers] = useState([]);
  const [target, setTarget] = useState(null);
  const [isChecking, setIsChecking] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [zoomed, setZoomed] = useState(false);

  const [elapsedMs, setElapsedMs] = useState(0);
  const [completion, setCompletion] = useState(null);
  const [savedScore, setSavedScore] = useState(null);
  const [updatedLeaderboard, setUpdatedLeaderboard] = useState(null);
  const [isSubmittingScore, setIsSubmittingScore] = useState(false);
  const [scoreError, setScoreError] = useState('');

  const clientStartRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();

    startGame(sceneSlug, { signal: controller.signal })
      .then((data) => {
        setSessionId(data.sessionId);
        setScene(data.scene);
        clientStartRef.current = Date.now();
        setElapsedMs(0);
        setStatus('ready');
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setLoadError(err.message || 'Unable to start this scene.');
        setStatus('error');
      });

    return () => controller.abort();
  }, [sceneSlug]);

  useEffect(() => {
    if (status !== 'ready' || completion) {
      return undefined;
    }

    const intervalId = window.setInterval(() => {
      if (clientStartRef.current !== null) {
        setElapsedMs(Date.now() - clientStartRef.current);
      }
    }, 100);

    return () => window.clearInterval(intervalId);
  }, [status, completion]);

  useEffect(() => {
    if (!feedback) return undefined;
    const timerId = window.setTimeout(() => setFeedback(null), 3200);
    return () => window.clearTimeout(timerId);
  }, [feedback]);

  const foundIdSet = useMemo(() => new Set(foundMarkers.map((m) => m.id)), [foundMarkers]);

  const remainingCharacters = useMemo(() => {
    if (!scene) return [];
    return scene.characters.filter((ch) => !foundIdSet.has(ch.id));
  }, [scene, foundIdSet]);

  const handleClearTarget = useCallback(() => {
    setTarget(null);
  }, []);

  const handleSelectCharacter = useCallback(
    async (character) => {
      if (!sessionId || !target || isChecking) return;

      const guessCoords = { x: target.x, y: target.y };
      setIsChecking(true);

      try {
        const result = await submitGuess(sessionId, {
          characterId: character.id,
          x: guessCoords.x,
          y: guessCoords.y,
        });

        setTarget(null);

        if (result.correct) {
          setFoundMarkers((prev) => {
            if (prev.some((m) => m.id === result.foundCharacter.id)) {
              return prev;
            }
            return [...prev, result.foundCharacter];
          });

          setFeedback({ type: 'success', message: result.message });

          if (result.completed) {
            setElapsedMs(result.durationMs);
            setCompletion({
              durationMs: result.durationMs,
              qualifiesForLeaderboard: result.qualifiesForLeaderboard,
              projectedRank: result.projectedRank,
              cutoffDurationMs: result.cutoffDurationMs,
            });
          }
        } else {
          setFeedback({ type: 'error', message: result.message });
        }
      } catch (err) {
        setTarget(null);
        setFeedback({
          type: 'error',
          message: err.message || 'Could not validate that guess. Please try again.',
        });
      } finally {
        setIsChecking(false);
      }
    },
    [sessionId, target, isChecking],
  );

  const handleSubmitScore = useCallback(
    async (playerName) => {
      if (!sessionId || isSubmittingScore) return;
      setIsSubmittingScore(true);
      setScoreError('');
      try {
        const data = await submitScore(sessionId, { playerName });
        setSavedScore(data.score);
        setUpdatedLeaderboard(data.leaderboard);
      } catch (err) {
        setScoreError(err.message || 'Could not save your score.');
      } finally {
        setIsSubmittingScore(false);
      }
    },
    [sessionId, isSubmittingScore],
  );

  if (status === 'loading') {
    return (
      <div className="status-panel" role="status">
        <p>Preparing scene and starting server clock...</p>
      </div>
    );
  }

  if (status === 'error' || !scene) {
    return (
      <div className="status-panel" role="alert">
        <AlertCircle size={32} aria-hidden="true" />
        <h2>Could not start round</h2>
        <p>{loadError || 'Scene not found.'}</p>
        <div className="modal-actions" style={{ justifyContent: 'center' }}>
          <button type="button" className="btn btn-primary" onClick={onRestart}>
            <RotateCcw size={16} aria-hidden="true" />
            <span>Retry</span>
          </button>
          <Link to="/" className="btn btn-secondary">
            Back to Scenes
          </Link>
        </div>
      </div>
    );
  }

  const difficultyClass = `difficulty-badge difficulty-${scene.difficulty.toLowerCase()}`;

  return (
    <div className="game-page">
      <section className="game-hud" aria-label="Game controls and targets">
        <div className="hud-left">
          <Link to="/" className="btn btn-ghost" aria-label="Back to scene gallery">
            <ArrowLeft size={18} aria-hidden="true" />
          </Link>
          <div className="hud-title-block">
            <h1>{scene.title}</h1>
            <div className="hud-title-meta">
              <span className={difficultyClass}>{scene.difficulty}</span>
              <span>
                {foundMarkers.length} / {scene.characters.length} found
              </span>
            </div>
          </div>
        </div>

        <div className="hud-targets" aria-label="Characters to find">
          {scene.characters.map((character) => {
            const isFound = foundIdSet.has(character.id);
            return (
              <div
                key={character.id}
                className={`target-chip${isFound ? ' found' : ''}`}
                title={character.description}
                data-testid={`hud-target-${character.slug}`}
              >
                <span className="target-chip-avatar-wrap">
                  <img
                    src={character.avatarUrl}
                    alt={character.name}
                    className="target-chip-avatar"
                  />
                  {isFound && (
                    <span className="target-chip-check" aria-hidden="true">
                      <Check size={10} strokeWidth={3} />
                    </span>
                  )}
                </span>
                <span className="target-chip-name">{character.name}</span>
              </div>
            );
          })}
        </div>

        <div className="hud-controls">
          <div
            className={`timer-pill${completion ? ' completed' : ''}`}
            aria-label="Elapsed time"
            data-testid="game-timer"
          >
            <Clock size={15} aria-hidden="true" />
            <span>{formatDuration(completion ? completion.durationMs : elapsedMs)}</span>
          </div>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setZoomed((z) => !z)}
            aria-pressed={zoomed}
            title={zoomed ? 'Fit scene to window' : 'Zoom in for a closer look'}
          >
            {zoomed ? (
              <ZoomOut size={16} aria-hidden="true" />
            ) : (
              <ZoomIn size={16} aria-hidden="true" />
            )}
            <span>{zoomed ? 'Fit' : 'Zoom'}</span>
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={onRestart}
            title="Start a fresh timed round"
          >
            <RotateCcw size={16} aria-hidden="true" />
            <span>Restart</span>
          </button>
        </div>
      </section>

      <SceneBoard
        scene={scene}
        foundMarkers={foundMarkers}
        remainingCharacters={remainingCharacters}
        target={target}
        isChecking={isChecking}
        completed={Boolean(completion)}
        zoomed={zoomed}
        onSetTarget={setTarget}
        onClearTarget={handleClearTarget}
        onSelectCharacter={handleSelectCharacter}
      />

      <FeedbackToast feedback={feedback} />

      <VictoryModal
        scene={scene}
        completion={completion}
        savedScore={savedScore}
        updatedLeaderboard={updatedLeaderboard}
        isSubmittingScore={isSubmittingScore}
        scoreError={scoreError}
        onSubmitScore={handleSubmitScore}
        onPlayAgain={onRestart}
      />
    </div>
  );
}

export function GamePage() {
  const { sceneSlug } = useParams();
  const [roundKey, setRoundKey] = useState(0);

  return (
    <GameRound
      key={`${sceneSlug}-${roundKey}`}
      sceneSlug={sceneSlug}
      onRestart={() => setRoundKey((k) => k + 1)}
    />
  );
}
