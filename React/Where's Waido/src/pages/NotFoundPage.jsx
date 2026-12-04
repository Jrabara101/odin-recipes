import { Compass } from 'lucide-react';
import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <div className="status-panel">
      <Compass size={36} aria-hidden="true" />
      <h2>Off the map!</h2>
      <p>That page isn&apos;t in the Spotter&apos;s Atlas. Head back to pick a scene.</p>
      <Link to="/" className="btn btn-primary">
        Return to Scenes
      </Link>
    </div>
  );
}
