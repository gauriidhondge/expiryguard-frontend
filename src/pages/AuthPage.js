import React, { useState } from 'react';
import { registerUser, loginUser } from '../api';

// ── inline SVG illustrations ─────────────────────────────
const ShieldIllustration = () => (
  <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" style={{width:'100%',height:'100%'}}>
    <defs>
      <radialGradient id="sg1" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#c9a84c" stopOpacity="0.3"/>
        <stop offset="100%" stopColor="#c9a84c" stopOpacity="0"/>
      </radialGradient>
    </defs>
    <circle cx="100" cy="100" r="90" fill="url(#sg1)"/>
    <path d="M100 20 L155 45 L155 105 C155 140 130 168 100 180 C70 168 45 140 45 105 L45 45 Z"
      fill="none" stroke="#c9a84c" strokeWidth="2" strokeOpacity="0.6"/>
    <path d="M100 38 L142 58 L142 107 C142 133 124 155 100 165 C76 155 58 133 58 107 L58 58 Z"
      fill="rgba(201,168,76,0.08)" stroke="#c9a84c" strokeWidth="1.5" strokeOpacity="0.4"/>
    <text x="100" y="115" textAnchor="middle" fontSize="38" fill="#c9a84c" opacity="0.9">⏳</text>
    <circle cx="155" cy="55" r="6" fill="#4ade80" opacity="0.7"/>
    <circle cx="45" cy="145" r="4" fill="#818cf8" opacity="0.6"/>
    <circle cx="165" cy="140" r="5" fill="#f87171" opacity="0.5"/>
  </svg>
);

// ── Validation helpers ──────────────────────────────────
function validateRegister({ name, email, password, confirm }) {
  const errors = {};
  if (!name.trim()) errors.name = 'Full name is required';
  else if (name.trim().length < 2) errors.name = 'Name must be at least 2 characters';
  else if (name.trim().length > 50) errors.name = 'Name cannot exceed 50 characters';

  if (!email.trim()) errors.email = 'Email is required';
  else if (!/^\S+@\S+\.\S+$/.test(email.trim())) errors.email = 'Enter a valid email address';

  if (!password) errors.password = 'Password is required';
  else if (password.length < 6) errors.password = 'Password must be at least 6 characters';
  else if (!/[A-Z]/.test(password) && !/[0-9]/.test(password))
    errors.password = 'Password should contain a number or uppercase letter';

  if (!confirm) errors.confirm = 'Please confirm your password';
  else if (confirm !== password) errors.confirm = 'Passwords do not match';

  return errors;
}

function validateLogin({ email, password }) {
  const errors = {};
  if (!email.trim()) errors.email = 'Email is required';
  else if (!/^\S+@\S+\.\S+$/.test(email.trim())) errors.email = 'Enter a valid email address';
  if (!password) errors.password = 'Password is required';
  return errors;
}

// ── Password strength indicator ─────────────────────────
function PasswordStrength({ password }) {
  if (!password) return null;
  let score = 0;
  if (password.length >= 6) score++;
  if (password.length >= 10) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  const labels = ['', 'Very Weak', 'Weak', 'Fair', 'Strong', 'Very Strong'];
  const colors = ['', '#f87171', '#f87171', '#f5c842', '#4ade80', '#4ade80'];
  return (
    <div style={{ marginTop: 6 }}>
      <div style={{ display: 'flex', gap: 4, marginBottom: 4 }}>
        {[1,2,3,4,5].map(i => (
          <div key={i} style={{
            flex:1, height:3, borderRadius:2,
            background: i <= score ? colors[score] : 'rgba(255,255,255,0.08)',
            transition: 'background 0.3s'
          }}/>
        ))}
      </div>
      <div style={{ fontSize: '0.68rem', fontFamily: 'var(--mono)', color: colors[score] }}>
        {labels[score]}
      </div>
    </div>
  );
}

// ── Input field with error ──────────────────────────────
function Field({ label, type, value, onChange, onBlur, error, placeholder, hint }) {
  const [show, setShow] = useState(false);
  const isPass = type === 'password';
  return (
    <div className="auth-fg">
      <label className="auth-label">{label}</label>
      <div className="auth-input-wrap">
        <input
          className={`auth-input${error ? ' err' : ''}`}
          type={isPass ? (show ? 'text' : 'password') : type}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          placeholder={placeholder}
          autoComplete={isPass ? 'current-password' : type === 'email' ? 'email' : 'off'}
        />
        {isPass && (
          <button type="button" className="eye-btn" onClick={() => setShow(s => !s)} tabIndex={-1}>
            {show ? '🙈' : '👁️'}
          </button>
        )}
      </div>
      {error && <div className="auth-field-error">{error}</div>}
      {hint && !error && <div className="auth-field-hint">{hint}</div>}
    </div>
  );
}

export default function AuthPage({ onAuth }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');
  const [touched, setTouched] = useState({});

  // Login state
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  // Register state
  const [regForm, setRegForm] = useState({ name: '', email: '', password: '', confirm: '' });

  const loginErrors = validateLogin(loginForm);
  const regErrors = validateRegister(regForm);

  const touch = (field) => setTouched(t => ({ ...t, [field]: true }));
  const touchAll = (fields) => {
    const all = {};
    fields.forEach(f => all[f] = true);
    setTouched(all);
  };

  const switchMode = (m) => {
    setMode(m);
    setServerError('');
    setTouched({});
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    touchAll(['email', 'password']);
    if (Object.keys(loginErrors).length) return;
    setSubmitting(true);
    setServerError('');
    try {
      const user = await loginUser({ email: loginForm.email.trim(), password: loginForm.password });
      localStorage.setItem('eg_user', JSON.stringify(user));
      onAuth(user);
    } catch (err) {
      setServerError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    touchAll(['name', 'email', 'password', 'confirm']);
    if (Object.keys(regErrors).length) return;
    setSubmitting(true);
    setServerError('');
    try {
      const user = await registerUser({ name: regForm.name.trim(), email: regForm.email.trim(), password: regForm.password });
      localStorage.setItem('eg_user', JSON.stringify(user));
      onAuth(user);
    } catch (err) {
      setServerError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      {/* Left panel — branding */}
      <div className="auth-brand">
        <div className="auth-brand-inner">
          <div className="auth-brand-logo">
            <div className="logo-mark" style={{width:52,height:52,fontSize:24}}>⏳</div>
            <div>
              <div className="logo-name" style={{fontSize:'1.6rem'}}>ExpiryGuard</div>
              <div className="logo-tagline">Smart Expiry Tracker</div>
            </div>
          </div>
          <div className="auth-illustration">
            <ShieldIllustration />
          </div>
          <div className="auth-brand-features">
            {[
              ['📦', 'Track all your products'],
              ['🔔', 'Get expiry alerts'],
              ['📷', 'OCR camera scanning'],
              ['📊', 'Visual dashboard'],
            ].map(([ico, txt]) => (
              <div key={txt} className="auth-feature-pill">
                <span>{ico}</span>
                <span>{txt}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right panel — form */}
      <div className="auth-form-panel">
        <div className="auth-form-inner">
          {/* Tab switcher */}
          <div className="auth-tabs">
            <button className={`auth-tab${mode === 'login' ? ' on' : ''}`} onClick={() => switchMode('login')}>Sign In</button>
            <button className={`auth-tab${mode === 'register' ? ' on' : ''}`} onClick={() => switchMode('register')}>Create Account</button>
          </div>

          {mode === 'login' ? (
            <>
              <h2 className="auth-heading">Welcome back</h2>
              <p className="auth-subheading">Sign in to your ExpiryGuard account</p>

              {serverError && <div className="auth-server-error">⚠️ {serverError}</div>}

              <form onSubmit={handleLogin} noValidate>
                <Field
                  label="Email Address"
                  type="email"
                  value={loginForm.email}
                  onChange={e => setLoginForm(f => ({ ...f, email: e.target.value }))}
                  onBlur={() => touch('email')}
                  error={touched.email && loginErrors.email}
                  placeholder="you@example.com"
                />
                <Field
                  label="Password"
                  type="password"
                  value={loginForm.password}
                  onChange={e => setLoginForm(f => ({ ...f, password: e.target.value }))}
                  onBlur={() => touch('password')}
                  error={touched.password && loginErrors.password}
                  placeholder="Your password"
                />
                <button className="auth-submit-btn" type="submit" disabled={submitting}>
                  {submitting ? <><span className="auth-spinner"/>Signing in…</> : 'Sign In →'}
                </button>
              </form>

              <p className="auth-switch-text">
                Don't have an account?{' '}
                <button className="auth-switch-link" onClick={() => switchMode('register')}>Create one free</button>
              </p>
            </>
          ) : (
            <>
              <h2 className="auth-heading">Create your account</h2>
              <p className="auth-subheading">Start tracking expiry dates for free</p>

              {serverError && <div className="auth-server-error">⚠️ {serverError}</div>}

              <form onSubmit={handleRegister} noValidate>
                <Field
                  label="Full Name"
                  type="text"
                  value={regForm.name}
                  onChange={e => setRegForm(f => ({ ...f, name: e.target.value }))}
                  onBlur={() => touch('name')}
                  error={touched.name && regErrors.name}
                  placeholder="Your full name"
                />
                <Field
                  label="Email Address"
                  type="email"
                  value={regForm.email}
                  onChange={e => setRegForm(f => ({ ...f, email: e.target.value }))}
                  onBlur={() => touch('email')}
                  error={touched.email && regErrors.email}
                  placeholder="you@example.com"
                />
                <Field
                  label="Password"
                  type="password"
                  value={regForm.password}
                  onChange={e => setRegForm(f => ({ ...f, password: e.target.value }))}
                  onBlur={() => touch('password')}
                  error={touched.password && regErrors.password}
                  placeholder="Min. 6 characters"
                />
                {regForm.password && <PasswordStrength password={regForm.password} />}
                <Field
                  label="Confirm Password"
                  type="password"
                  value={regForm.confirm}
                  onChange={e => setRegForm(f => ({ ...f, confirm: e.target.value }))}
                  onBlur={() => touch('confirm')}
                  error={touched.confirm && regErrors.confirm}
                  placeholder="Re-enter password"
                />
                <button className="auth-submit-btn" type="submit" disabled={submitting}>
                  {submitting ? <><span className="auth-spinner"/>Creating account…</> : 'Create Account →'}
                </button>
              </form>

              <p className="auth-switch-text">
                Already have an account?{' '}
                <button className="auth-switch-link" onClick={() => switchMode('login')}>Sign in</button>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
