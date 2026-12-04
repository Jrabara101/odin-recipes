import { useEffect } from 'react';
import { Download, X } from 'lucide-react';
import { resolveAssetUrl } from '../api/client';

export default function ImageLightbox({ image, onClose }) {
  useEffect(() => {
    if (!image) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [image, onClose]);

  if (!image) return null;

  const url = resolveAssetUrl(image.url);

  return (
    <div
      className="lightbox-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Image preview"
      onClick={onClose}
    >
      <div className="lightbox-toolbar" onClick={(e) => e.stopPropagation()}>
        <span>{image.filename || 'Shared image'}</span>
        <div style={{ display: 'flex', gap: 8 }}>
          <a
            href={url}
            download={image.filename || 'image'}
            className="btn btn-secondary btn-sm"
            style={{ textDecoration: 'none' }}
          >
            <Download size={15} />
            Download
          </a>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} aria-label="Close image preview">
            <X size={16} />
            Close
          </button>
        </div>
      </div>

      <img
        className="lightbox-image"
        src={url}
        alt={image.caption || image.filename || 'Shared message image'}
        onClick={(e) => e.stopPropagation()}
      />

      {image.caption && (
        <p className="lightbox-caption" onClick={(e) => e.stopPropagation()}>
          {image.caption}
        </p>
      )}
    </div>
  );
}
