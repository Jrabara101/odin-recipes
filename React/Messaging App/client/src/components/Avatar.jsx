import { resolveAssetUrl } from '../api/client';
import { getInitials } from '../utils/formatters';

export default function Avatar({
  user,
  name,
  color = '#0F766E',
  imageUrl,
  size = 40,
  showPresence = false,
  railRing = false,
}) {
  const displayName = name || user?.display_name || user?.username || '?';
  const bgColor = user?.avatar_color || color;
  const resolvedImg = resolveAssetUrl(imageUrl || user?.avatar_url);
  const status = user?.effective_status || (user?.is_online ? 'online' : 'offline');
  const dotSize = Math.max(10, Math.round(size * 0.28));

  return (
    <span
      className="avatar"
      style={{
        width: size,
        height: size,
        backgroundColor: resolvedImg ? 'transparent' : bgColor,
        fontSize: Math.max(11, Math.round(size * 0.36)),
      }}
      aria-hidden="true"
    >
      {resolvedImg ? (
        <img className="avatar-img" src={resolvedImg} alt="" />
      ) : (
        getInitials(displayName)
      )}

      {showPresence && (
        <span
          className={`avatar-dot status-${status}${railRing ? ' rail-ring' : ''}`}
          style={{ width: dotSize, height: dotSize }}
          title={status}
        />
      )}
    </span>
  );
}
