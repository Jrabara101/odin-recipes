import { Check } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { normalizeClickCoordinates } from '../utils/coordinates.js';
import { TargetingOverlay } from './TargetingOverlay.jsx';

export function SceneBoard({
  scene,
  foundMarkers,
  remainingCharacters,
  target,
  isChecking,
  completed,
  zoomed,
  onSetTarget,
  onClearTarget,
  onSelectCharacter,
}) {
  const stageRef = useRef(null);
  const imageRef = useRef(null);

  useEffect(() => {
    if (!target) return undefined;

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onClearTarget();
      }
    }

    function handlePointerDownOutside(event) {
      if (stageRef.current && !stageRef.current.contains(event.target)) {
        onClearTarget();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handlePointerDownOutside);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDownOutside);
    };
  }, [target, onClearTarget]);

  function handleImageClick(event) {
    if (completed || isChecking || !imageRef.current) {
      return;
    }
    const rect = imageRef.current.getBoundingClientRect();
    const coords = normalizeClickCoordinates(event.clientX, event.clientY, rect);
    if (coords) {
      onSetTarget(coords);
    }
  }

  return (
    <div className="scene-frame">
      <div
        ref={stageRef}
        className={`scene-stage${zoomed ? ' zoomed' : ''}`}
      >
        <img
          ref={imageRef}
          src={scene.imageUrl}
          alt={scene.title}
          className="scene-image"
          draggable={false}
          onClick={handleImageClick}
        />

        {foundMarkers.map((marker) => (
          <div
            key={marker.id}
            className="found-marker"
            style={{
              left: `${marker.x * 100}%`,
              top: `${marker.y * 100}%`,
            }}
            data-testid={`found-marker-${marker.slug}`}
            aria-label={`Found ${marker.name}`}
          >
            <span className="found-marker-badge" aria-hidden="true">
              <Check size={18} strokeWidth={3} />
            </span>
            <span className="found-marker-label">{marker.name}</span>
          </div>
        ))}

        <TargetingOverlay
          target={completed ? null : target}
          remainingCharacters={remainingCharacters}
          isChecking={isChecking}
          onSelectCharacter={onSelectCharacter}
        />
      </div>
    </div>
  );
}
