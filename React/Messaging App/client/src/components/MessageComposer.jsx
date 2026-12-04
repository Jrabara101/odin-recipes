import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Send, X } from 'lucide-react';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];

export default function MessageComposer({ onSend, disabled }) {
  const [body, setBody] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [dragging, setDragging] = useState(false);

  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => {
    if (!imageFile) {
      setPreviewUrl(null);
      return undefined;
    }
    const url = URL.createObjectURL(imageFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  const attachFile = (file) => {
    if (!file) return;
    setError('');
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Please choose a PNG, JPEG, GIF, or WebP image.');
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setError('Images must be 5 MB or smaller.');
      return;
    }
    setImageFile(file);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) attachFile(file);
    e.target.value = '';
  };

  const handlePaste = (e) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          attachFile(file);
          break;
        }
      }
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) attachFile(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = body.trim();
    if ((!trimmed && !imageFile) || sending || disabled) return;

    setSending(true);
    setError('');
    try {
      await onSend({ body: trimmed, image: imageFile });
      setBody('');
      setImageFile(null);
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    } catch (err) {
      setError(err.message || 'Could not send message.');
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const handleInputChange = (e) => {
    setBody(e.target.value);
    e.target.style.height = 'auto';
    e.target.style.height = `${Math.min(e.target.scrollHeight, 140)}px`;
  };

  const canSend = (body.trim().length > 0 || Boolean(imageFile)) && !sending && !disabled;

  return (
    <div
      className={`composer-wrap${dragging ? ' dragging' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
    >
      {error && (
        <div className="alert-error" role="alert" style={{ marginBottom: 10 }}>
          {error}
        </div>
      )}

      {imageFile && previewUrl && (
        <div className="composer-preview-bar">
          <img className="composer-preview-thumb" src={previewUrl} alt="Upload preview" />
          <div className="composer-preview-meta">
            <strong>{imageFile.name}</strong>
            <span>{(imageFile.size / 1024).toFixed(1)} KB · Ready to send</span>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setImageFile(null)}
            aria-label="Remove attached image"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <form className="composer-form" onSubmit={handleSubmit}>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/gif,image/webp"
          onChange={handleFileChange}
          className="sr-only"
          aria-label="Attach image"
        />

        <button
          type="button"
          className="icon-btn"
          onClick={() => fileInputRef.current?.click()}
          disabled={sending || disabled}
          aria-label="Attach an image"
          title="Attach an image (or drag/paste)"
        >
          <ImagePlus size={19} />
        </button>

        <textarea
          ref={textareaRef}
          className="composer-input"
          rows={1}
          value={body}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          placeholder={imageFile ? 'Add a caption...' : 'Write a message... (Enter to send)'}
          aria-label="Message input"
          disabled={sending || disabled}
        />

        <button
          type="submit"
          className="composer-send-btn"
          disabled={!canSend}
          aria-label="Send message"
          title="Send message"
        >
          <Send size={17} />
        </button>
      </form>
    </div>
  );
}
