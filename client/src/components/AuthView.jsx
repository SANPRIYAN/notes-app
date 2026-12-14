import { useState } from 'react';
import { Eye, EyeOff, FileText, Loader2, Lock, Mail, User } from 'lucide-react';
import { apiRequest } from '../api/client.js';

export default function AuthView({ onAuthenticated, bannerMessage }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(bannerMessage || '');

  function switchMode(nextMode) {
    setMode(nextMode);
    setError('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    const trimmedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Enter a valid email address.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const payload =
        mode === 'register'
          ? { name: name.trim(), email: trimmedEmail, password }
          : { email: trimmedEmail, password };

      const result = await apiRequest(endpoint, {
        method: 'POST',
        body: payload,
        token: '',
      });

      onAuthenticated(result.token, result.user);
    } catch (err) {
      setError(err.message || 'Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-card" aria-labelledby="auth-heading">
        <div className="auth-brand">
          <span className="brand-mark" aria-hidden="true">
            <FileText size={20} strokeWidth={1.75} />
          </span>
          <div>
            <h1 id="auth-heading" className="auth-title">
              {mode === 'login' ? 'Sign in to Notes' : 'Create your Notes account'}
            </h1>
            <p className="auth-subtitle">
              Save and organize your messages in MongoDB Atlas with your email.
            </p>
          </div>
        </div>

        <div className="segmented-tabs" role="tablist" aria-label="Authentication mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={mode === 'login' ? 'tab-btn active' : 'tab-btn'}
            onClick={() => switchMode('login')}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={mode === 'register' ? 'tab-btn active' : 'tab-btn'}
            onClick={() => switchMode('register')}
          >
            Create account
          </button>
        </div>

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          {mode === 'register' && (
            <div className="field">
              <label htmlFor="auth-name">Name</label>
              <div className="input-wrap">
                <User size={16} strokeWidth={1.75} className="input-icon" aria-hidden="true" />
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  placeholder="Sanjay"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={80}
                />
              </div>
            </div>
          )}

          <div className="field">
            <label htmlFor="auth-email">Email</label>
            <div className="input-wrap">
              <Mail size={16} strokeWidth={1.75} className="input-icon" aria-hidden="true" />
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="auth-password">Password</label>
            <div className="input-wrap">
              <Lock size={16} strokeWidth={1.75} className="input-icon" aria-hidden="true" />
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                placeholder={mode === 'register' ? 'At least 6 characters' : 'Enter your password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                className="icon-toggle"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={16} strokeWidth={1.75} /> : <Eye size={16} strokeWidth={1.75} />}
              </button>
            </div>
          </div>

          {error && (
            <div className="form-error" role="alert">
              {error}
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 size={16} strokeWidth={1.75} className="spin" aria-hidden="true" />
                <span>{mode === 'login' ? 'Signing in...' : 'Creating account...'}</span>
              </>
            ) : (
              <span>{mode === 'login' ? 'Sign in' : 'Create account'}</span>
            )}
          </button>
        </form>

        <p className="auth-footnote">
          Protected with JWT sessions and bcrypt password hashing.
        </p>
      </section>
    </main>
  );
}
