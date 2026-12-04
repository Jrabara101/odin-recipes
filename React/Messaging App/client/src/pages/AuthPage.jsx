import { useState } from 'react';
import { Image, MessageSquare, ShieldCheck, Users } from 'lucide-react';
import { useAuth } from '../context/authContext';

const DEMO_ACCOUNTS = [
  { name: 'Maya Lin', username: 'maya', password: 'password123' },
  { name: 'Liam Patel', username: 'liam', password: 'password123' },
  { name: 'Sofia Chen', username: 'sofia', password: 'password123' },
];

export default function AuthPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      if (mode === 'login') {
        await login({ identifier, password });
      } else {
        if (password !== passwordConfirmation) {
          setError('Passwords do not match.');
          setSubmitting(false);
          return;
        }
        await register({
          username,
          display_name: displayName,
          email,
          password,
          password_confirmation: passwordConfirmation,
        });
      }
    } catch (err) {
      setError(err.message || 'Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (account) => {
    setError('');
    setSubmitting(true);
    try {
      await login({ identifier: account.username, password: account.password });
    } catch (err) {
      setError(err.message || 'Demo sign-in failed. Ensure the Rails server is running and seeded.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-shell">
      <section className="auth-hero">
        <div className="auth-brand">
          <span className="auth-brand-mark">
            <MessageSquare size={21} strokeWidth={2.2} />
          </span>
          <span className="auth-brand-name">Relay</span>
        </div>

        <div className="auth-hero-copy">
          <div className="auth-eyebrow">Full-Stack Rails API · React 19</div>
          <h1>Conversations crafted with calm precision.</h1>
          <p>
            Direct messages, group spaces, high-res image sharing, live friend presence, and custom profiles—built on a clean REST architecture.
          </p>
        </div>

        <div className="auth-feature-grid">
          <div className="auth-feature-card">
            <strong>
              <ShieldCheck size={15} color="#5eead4" />
              JWT Authorization
            </strong>
            <span>Protected accounts, hashed passwords, and instant profile editing.</span>
          </div>
          <div className="auth-feature-card">
            <strong>
              <Image size={15} color="#5eead4" />
              Image Sharing
            </strong>
            <span>Upload, drag-and-drop, or paste images with a full-screen lightbox.</span>
          </div>
          <div className="auth-feature-card">
            <strong>
              <Users size={15} color="#5eead4" />
              Friends & Presence
            </strong>
            <span>Friend requests, online indicators, and a searchable people directory.</span>
          </div>
          <div className="auth-feature-card">
            <strong>
              <MessageSquare size={15} color="#5eead4" />
              Group Chats
            </strong>
            <span>Create multi-member rooms, edit details, and invite teammates anytime.</span>
          </div>
        </div>
      </section>

      <main className="auth-panel-wrap">
        <div className="auth-panel">
          <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={`auth-tab${mode === 'login' ? ' active' : ''}`}
              onClick={() => {
                setMode('login');
                setError('');
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              className={`auth-tab${mode === 'register' ? ' active' : ''}`}
              onClick={() => {
                setMode('register');
                setError('');
              }}
            >
              Create Account
            </button>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            {error && (
              <div className="alert-error" role="alert">
                {error}
              </div>
            )}

            {mode === 'login' ? (
              <>
                <div className="field">
                  <label htmlFor="auth-identifier">Email or Username</label>
                  <input
                    id="auth-identifier"
                    className="input"
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="maya or maya@relay.app"
                    autoComplete="username"
                    required
                  />
                </div>

                <div className="field">
                  <label htmlFor="auth-password">Password</label>
                  <input
                    id="auth-password"
                    className="input"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    required
                  />
                </div>
              </>
            ) : (
              <>
                <div className="auth-form-row">
                  <div className="field">
                    <label htmlFor="reg-display-name">Display Name</label>
                    <input
                      id="reg-display-name"
                      className="input"
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Jordan Kim"
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="reg-username">Username</label>
                    <input
                      id="reg-username"
                      className="input"
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="jordan_k"
                      required
                    />
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="reg-email">Email</label>
                  <input
                    id="reg-email"
                    className="input"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="jordan@example.com"
                    autoComplete="email"
                    required
                  />
                </div>

                <div className="auth-form-row">
                  <div className="field">
                    <label htmlFor="reg-password">Password</label>
                    <input
                      id="reg-password"
                      className="input"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min 6 chars"
                      minLength={6}
                      autoComplete="new-password"
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="reg-password-confirm">Confirm</label>
                    <input
                      id="reg-password-confirm"
                      className="input"
                      type="password"
                      value={passwordConfirmation}
                      onChange={(e) => setPasswordConfirmation(e.target.value)}
                      placeholder="Repeat password"
                      minLength={6}
                      autoComplete="new-password"
                      required
                    />
                  </div>
                </div>
              </>
            )}

            <button type="submit" className="btn btn-primary auth-submit" disabled={submitting}>
              {submitting
                ? mode === 'login'
                  ? 'Signing in...'
                  : 'Creating account...'
                : mode === 'login'
                  ? 'Sign In'
                  : 'Create Account'}
            </button>
          </form>

          <div className="auth-divider">Quick Demo Sign-In</div>
          <div className="demo-accounts">
            {DEMO_ACCOUNTS.map((account) => (
              <button
                key={account.username}
                type="button"
                className="demo-chip"
                disabled={submitting}
                onClick={() => handleDemoLogin(account)}
              >
                <strong>{account.name.split(' ')[0]}</strong>
                <span>@{account.username}</span>
              </button>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
