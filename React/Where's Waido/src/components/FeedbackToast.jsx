import { CheckCircle2, XCircle } from 'lucide-react';

export function FeedbackToast({ feedback }) {
  if (!feedback) {
    return null;
  }

  return (
    <div
      className={`feedback-toast ${feedback.type}`}
      role="status"
      aria-live="polite"
      data-testid="feedback-toast"
    >
      {feedback.type === 'success' ? (
        <CheckCircle2 size={18} aria-hidden="true" />
      ) : (
        <XCircle size={18} aria-hidden="true" />
      )}
      <span>{feedback.message}</span>
    </div>
  );
}
