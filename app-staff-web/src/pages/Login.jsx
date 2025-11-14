import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './Login.css';

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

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

  const quickLogin = (userEmail) => {
    setEmail(userEmail);
    setPassword('demo123'); // Any password works in demo mode
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <div className="login-header">
          <div className="login-logo">📦</div>
          <h1 className="login-title">Retail Shelf</h1>
          <p className="login-subtitle">Staff Portal</p>
        </div>

        <form onSubmit={handleSubmit} className="login-form">
          {error && (
            <div className="login-error">
              <span>⚠️</span>
              <span>{error}</span>
            </div>
          )}

          <div className="form-group">
            <label htmlFor="email">Email</label>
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

          <div className="form-group">
            <label htmlFor="password">Password</label>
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

          <button
            type="submit"
            className="btn btn-primary btn-login"
            disabled={loading}
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        {/* Demo Users - Remove in production */}
        <div className="demo-section">
          <div className="demo-divider">
            <span>Demo Accounts</span>
          </div>

          <div className="demo-users">
            <div className="demo-user-category">
              <h4>Store Staff</h4>
              <div className="demo-buttons">
                <button
                  onClick={() => quickLogin('staff.sg001@retail.com')}
                  className="demo-btn"
                >
                  <div className="demo-btn-title">Singapore - Orchard</div>
                  <div className="demo-btn-email">staff.sg001@retail.com</div>
                </button>
                <button
                  onClick={() => quickLogin('staff.sg002@retail.com')}
                  className="demo-btn"
                >
                  <div className="demo-btn-title">Singapore - Marina</div>
                  <div className="demo-btn-email">staff.sg002@retail.com</div>
                </button>
                <button
                  onClick={() => quickLogin('staff.my001@retail.com')}
                  className="demo-btn"
                >
                  <div className="demo-btn-title">Malaysia - KL Central</div>
                  <div className="demo-btn-email">staff.my001@retail.com</div>
                </button>
              </div>
            </div>

            <div className="demo-user-category">
              <h4>Management</h4>
              <div className="demo-buttons">
                <button
                  onClick={() => quickLogin('manager@retail.com')}
                  className="demo-btn"
                >
                  <div className="demo-btn-title">Store Manager</div>
                  <div className="demo-btn-email">manager@retail.com</div>
                </button>
                <button
                  onClick={() => quickLogin('regional@retail.com')}
                  className="demo-btn"
                >
                  <div className="demo-btn-title">Regional Manager</div>
                  <div className="demo-btn-email">regional@retail.com</div>
                </button>
              </div>
            </div>
          </div>

          <div className="demo-note">
            <strong>Note:</strong> Any password works for demo accounts
          </div>
        </div>
      </div>

      <div className="login-footer">
        <p>&copy; 2025 Retail Shelf. All rights reserved.</p>
      </div>
    </div>
  );
}
