'use client';

import { useEffect, useState, useTransition } from 'react';
import { loginAction, registerAction } from './actions';

type AuthMode = 'login' | 'register';

export default function LoginPage() {
  const [mode, setMode] = useState<AuthMode>('login');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('error') === 'service_unavailable') {
      setError(
        'La base de datos tardó demasiado en responder. Intentá nuevamente en unos segundos.'
      );
    }
  }, []);

  function handleSubmit(formData: FormData) {
    setError(null);
    setSuccess(null);

    startTransition(async () => {
      const action = mode === 'login' ? loginAction : registerAction;
      const result = await action(formData);

      if ((result as any)?.error) {
        setError((result as any).error);
      }
      if ((result as any)?.success) {
        setSuccess((result as any).success);
      }
    });
  }

  function switchMode(newMode: AuthMode) {
    setMode(newMode);
    setError(null);
    setSuccess(null);
  }

  return (
    <>
      <style>{`
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(16px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .login-page {
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          background-color: var(--bg-deepest);
          padding: 24px;
        }

        .login-card {
          width: 100%;
          max-width: 420px;
          background-color: var(--bg-surface);
          border: 1px solid var(--border-default);
          border-radius: var(--radius-lg);
          padding: 40px 32px;
          animation: fadeInUp 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        .login-header {
          text-align: center;
          margin-bottom: 32px;
        }

        .login-logo {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          margin-bottom: 8px;
        }

        .login-logo-icon {
          font-size: 24px;
          color: var(--accent-gold);
          line-height: 1;
        }

        .login-logo-text {
          font-size: 20px;
          font-weight: 600;
          color: var(--accent-gold);
          letter-spacing: -0.02em;
        }

        .login-subtitle {
          font-size: 13px;
          color: var(--text-muted);
          letter-spacing: 0.04em;
        }

        .login-tabs {
          display: flex;
          gap: 4px;
          padding: 4px;
          background-color: var(--bg-elevated);
          border-radius: var(--radius-md);
          margin-bottom: 28px;
        }

        .login-tab {
          flex: 1;
          padding: 10px 0;
          font-size: 13px;
          font-weight: 500;
          font-family: inherit;
          text-align: center;
          border: none;
          border-radius: var(--radius-sm);
          cursor: pointer;
          transition: all 0.2s ease;
          color: var(--text-muted);
          background: transparent;
        }

        .login-tab:hover {
          color: var(--text-secondary);
        }

        .login-tab[data-active='true'] {
          background-color: var(--bg-surface);
          color: var(--text-primary);
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
        }

        .login-form {
          display: flex;
          flex-direction: column;
          gap: 20px;
        }

        .login-submit {
          margin-top: 4px;
        }

        .login-submit:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .login-message {
          animation: fadeInUp 0.3s ease forwards;
        }
      `}</style>

      <div className="login-page">
        <div className="login-card">
          {/* Header */}
          <div className="login-header">
            <div className="login-logo">
              <span className="login-logo-icon">◇</span>
              <span className="login-logo-text">Analizador de Cartera</span>
            </div>
            <p className="login-subtitle">Trasfondo Integral de Mercado</p>
          </div>

          {/* Tabs */}
          <div className="login-tabs">
            <button
              type="button"
              className="login-tab"
              data-active={mode === 'login'}
              onClick={() => switchMode('login')}
            >
              Iniciar Sesión
            </button>
            <button
              type="button"
              className="login-tab"
              data-active={mode === 'register'}
              onClick={() => switchMode('register')}
            >
              Registrarse
            </button>
          </div>

          {/* Form */}
          <form action={handleSubmit} className="login-form">
            <div className="form-group">
              <label htmlFor="email" className="form-label">
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="tu@email.com"
                className="form-input"
              />
            </div>

            <div className="form-group">
              <label htmlFor="password" className="form-label">
                Contraseña
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                minLength={6}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                placeholder="••••••••"
                className="form-input"
              />
            </div>

            {/* Error message */}
            {error && (
              <div className="form-message form-message-error login-message">
                <span className="form-message-icon">✕</span>
                {error}
              </div>
            )}

            {/* Success message */}
            {success && (
              <div className="form-message form-message-success login-message">
                <span className="form-message-icon">✓</span>
                {success}
              </div>
            )}

            <button
              type="submit"
              disabled={isPending}
              className="btn-primary login-submit"
            >
              {isPending
                ? 'Procesando...'
                : mode === 'login'
                  ? 'Iniciar Sesión'
                  : 'Crear Cuenta'}
            </button>
          </form>
        </div>
      </div>
    </>
  );
}
