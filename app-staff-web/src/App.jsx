import { BrowserRouter as Router, Routes, Route, Link, useLocation, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import CaptureLogs from './pages/CaptureLogs';
import MyActions from './pages/MyActions';
import ScanDetail from './pages/ScanDetail';
import './App.css';

function Navigation() {
  const location = useLocation();
  const { user, logout } = useAuth();

  const isActive = (path) => {
    return location.pathname === path || location.pathname.startsWith(path + '/');
  };

  // Don't show navigation on login page
  if (location.pathname === '/login') {
    return null;
  }

  return (
    <nav className="navbar">
      <div className="container navbar-content">
        <div className="navbar-brand">
          <span className="navbar-icon">📦</span>
          <span className="navbar-title">Retail Shelf</span>
        </div>
        <div className="navbar-center">
          <div className="navbar-links">
            <Link
              to="/"
              className={`nav-link ${isActive('/') && !isActive('/actions') ? 'active' : ''}`}
            >
              📋 Capture Logs
            </Link>
            <Link
              to="/actions"
              className={`nav-link ${isActive('/actions') ? 'active' : ''}`}
            >
              ✅ My Actions
            </Link>
          </div>
        </div>
        {user && (
          <div className="navbar-user">
            <div className="user-info">
              <div className="user-name">{user.name}</div>
              <div className="user-store">{user.store_name}</div>
            </div>
            <button onClick={logout} className="btn btn-secondary btn-sm">
              Logout
            </button>
          </div>
        )}
      </div>
    </nav>
  );
}

function AppContent() {
  return (
    <div className="app">
      <Navigation />
      <main className="main-content">
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <CaptureLogs />
              </ProtectedRoute>
            }
          />
          <Route
            path="/actions"
            element={
              <ProtectedRoute>
                <MyActions />
              </ProtectedRoute>
            }
          />
          <Route
            path="/scans/:scanId"
            element={
              <ProtectedRoute>
                <ScanDetail />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}

function App() {
  return (
    <Router>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </Router>
  );
}

export default App;
