import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Package, Mail, Lock, ChevronRight, Users, Building2, AlertCircle } from 'lucide-react';
import './Login.css';

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);

  // Check if user was redirected due to session expiry
  useEffect(() => {
    const expired = sessionStorage.getItem('session_expired');
    if (expired === 'true') {
      setSessionExpired(true);
      sessionStorage.removeItem('session_expired');

      // Auto-clear the notification after 10 seconds
      const timer = setTimeout(() => {
        setSessionExpired(false);
      }, 10000);

      return () => clearTimeout(timer);
    }
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login({ email, password });
      navigate('/');
    } catch (err) {
      setError('Invalid email or password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const quickLogin = async (userEmail) => {
    setEmail(userEmail);
    setPassword('password123');
    setError('');
    setLoading(true);

    try {
      await login({ email: userEmail, password: 'password123' });
      navigate('/');
    } catch (err) {
      setError('Login failed. Please try again.');
      setLoading(false);
    }
  };

  const demoAccounts = [
    {
      category: 'Store Staff',
      icon: Users,
      theme: 'staff',
      accounts: [
        { name: 'Singapore - Orchard', email: 'staff.sg001@retail.com', location: 'SG', theme: 'staff' },
        { name: 'Singapore - Marina', email: 'staff.sg002@retail.com', location: 'SG', theme: 'staff' },
        { name: 'Malaysia - KL Central', email: 'staff.my001@retail.com', location: 'MY', theme: 'staff' },
      ]
    },
    {
      category: 'Management',
      icon: Building2,
      theme: 'management',
      accounts: [
        { name: 'Store Manager', email: 'manager@retail.com', role: 'Manager', theme: 'manager' },
        { name: 'Brand Manager', email: 'brand@retail.com', role: 'Brand', theme: 'brand' },
      ]
    }
  ];

  return (
    <div className="login-container">
      <div className="login-content">
        {/* Left Side - Branding */}
        <div className="login-branding">
          <div className="branding-content">
            <div className="brand-logo">
              <Package size={48} strokeWidth={1.5} />
            </div>
            <h1 className="brand-title">ReSI</h1>
            <p className="brand-subtitle-text">Retail Shelf Intelligence</p>
            <p className="brand-tagline">
              Optimize your shelf management with AI-powered insights and real-time analytics
            </p>
            <div className="brand-features">
              <div className="feature-item">
                <div className="feature-icon">✓</div>
                <span>Automated shelf scanning</span>
              </div>
              <div className="feature-item">
                <div className="feature-icon">✓</div>
                <span>Real-time compliance tracking</span>
              </div>
              <div className="feature-item">
                <div className="feature-icon">✓</div>
                <span>Actionable recommendations</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Side - Login Form */}
        <div className="login-form-container">
          <div className="login-card">
            <div className="login-header">
              <h2 className="login-title">Welcome back</h2>
              <p className="login-subtitle">Sign in to your staff portal</p>
            </div>

            <form onSubmit={handleSubmit} className="login-form">
              {sessionExpired && (
                <div className="login-session-expired">
                  <AlertCircle size={16} />
                  <div>
                    <strong>Session Expired</strong>
                    <p>Your session has expired for security reasons. Please log in again to continue.</p>
                  </div>
                </div>
              )}

              {error && (
                <div className="login-error">
                  <AlertCircle size={16} />
                  <span>{error}</span>
                </div>
              )}

              <div className="form-group">
                <label htmlFor="email">Email address</label>
                <div className="input-with-icon">
                  <Mail size={18} className="input-icon" />
                  <input
                    type="email"
                    id="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="your.email@retail.com"
                    required
                    autoComplete="email"
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="password">Password</label>
                <div className="input-with-icon">
                  <Lock size={18} className="input-icon" />
                  <input
                    type="password"
                    id="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    required
                    autoComplete="current-password"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="btn-login"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <span className="loading-spinner"></span>
                    Signing in...
                  </>
                ) : (
                  <>
                    Sign In
                    <ChevronRight size={18} />
                  </>
                )}
              </button>
            </form>

            {/* Demo Accounts Section */}
            <div className="demo-section">
              <div className="demo-header">
                <span className="demo-badge">DEMO</span>
                <span className="demo-label">Quick Login</span>
              </div>

              <div className="demo-accounts">
                {demoAccounts.map((category, idx) => (
                  <div key={idx} className="demo-category">
                    <div className="demo-category-header">
                      <category.icon size={16} />
                      <span>{category.category}</span>
                    </div>
                    <div className="demo-buttons">
                      {category.accounts.map((account, accIdx) => (
                        <button
                          key={accIdx}
                          onClick={() => quickLogin(account.email)}
                          className={`demo-btn demo-btn-${account.theme}`}
                          disabled={loading}
                        >
                          <div className="demo-btn-content">
                            <div className="demo-btn-info">
                              <span className="demo-btn-name">{account.name}</span>
                              <span className="demo-btn-email">{account.email}</span>
                            </div>
                            {(account.location || account.role) && (
                              <span className={`demo-btn-badge badge-${account.theme}`}>
                                {account.location || account.role}
                              </span>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="demo-info">
                <AlertCircle size={14} />
                <span>All demo accounts use password: <code>password123</code></span>
              </div>
            </div>
          </div>

          <div className="login-footer">
            <p>&copy; 2025 Retail Shelf. All rights reserved.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
