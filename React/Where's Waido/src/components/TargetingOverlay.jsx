import { getDropdownPlacement } from '../utils/coordinates.js';

export function TargetingOverlay({ target, remainingCharacters, isChecking, onSelectCharacter }) {
  if (!target || remainingCharacters.length === 0) {
    return null;
  }

  const { horizontal, vertical } = getDropdownPlacement(target.x, target.y);

  return (
    <div
      className="targeting-anchor"
      style={{
        left: `${target.x * 100}%`,
        top: `${target.y * 100}%`,
      }}
      data-testid="targeting-overlay"
      onClick={(event) => event.stopPropagation()}
    >
      <div className="targeting-box" aria-hidden="true">
        <span className="targeting-crosshair-dot" />
      </div>

      <div
        className={`targeting-dropdown h-${horizontal} v-${vertical}`}
        role="menu"
        aria-label="Choose character to tag"
      >
        <div className="dropdown-heading">
          {isChecking ? 'Checking spot...' : 'Who did you spot?'}
        </div>
        {remainingCharacters.map((character) => (
          <button
            key={character.id}
            type="button"
            role="menuitem"
            className="dropdown-option"
            disabled={isChecking}
            onClick={() => onSelectCharacter(character)}
          >
            <img src={character.avatarUrl} alt="" aria-hidden="true" />
            <span>{character.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
