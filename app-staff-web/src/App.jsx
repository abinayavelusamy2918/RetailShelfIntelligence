import { BrowserRouter as Router, Routes, Route, Link, useLocation, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import BrandDashboard from './pages/BrandDashboard';
import CaptureLogs from './pages/CaptureLogs';
import ScanDetail from './pages/ScanDetail';
import StoreConfig from './pages/StoreConfig';
import Admin from './pages/Admin';
import { Package, ClipboardList, BarChart3, Menu, X, Settings, Users, TrendingUp } from 'lucide-react';
import { useState } from 'react';
import './App.css';

// Helper function to convert role to display name
function getRoleDisplayName(role) {
  const roleMap = {
    'store_staff': 'Store Staff',
    'store_manager': 'Store Manager',
    'regional_manager': 'Regional Manager',
    'brand_manager': 'Brand Manager',
  };
  return roleMap[role] || role;
}

function Navigation() {
  const location = useLocation();
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isActive = (path) => {
    return location.pathname === path || location.pathname.startsWith(path + '/');
  };

  const toggleSidebar = () => {
    setSidebarOpen(!sidebarOpen);
  };

  const closeSidebar = () => {
    setSidebarOpen(false);
  };

  // Don't show navigation on login page
  if (location.pathname === '/login') {
    return null;
  }

  return (
    <>
      {/* Top Navigation Bar */}
      <nav className="navbar">
        <div className="navbar-content">
          <div className="navbar-left">
            <button
              className="hamburger-btn"
              onClick={toggleSidebar}
              aria-label="Open navigation menu"
              aria-expanded={sidebarOpen}
            >
              <Menu size={24} />
            </button>
            <div className="navbar-brand">
              <Package size={24} className="navbar-icon" aria-hidden="true" />
              <span className="navbar-title">ReSI</span>
            </div>
          </div>
          {user && (
            <div className="navbar-user">
              <div className="user-info">
                <div className="user-name">{user.name}</div>
                <div className="user-role">{getRoleDisplayName(user.role)}</div>
                <div className="user-store">{user.store_name}</div>
              </div>
              <button onClick={logout} className="btn btn-secondary btn-sm">
                Logout
              </button>
            </div>
          )}
        </div>
      </nav>

      {/* Sidebar */}
      <div
        className={`sidebar ${sidebarOpen ? 'open' : ''}`}
        role="navigation"
        aria-label="Main navigation"
      >
        <div className="sidebar-header">
          <h2 className="sidebar-title">Menu</h2>
          <button
            className="sidebar-close-btn"
            onClick={closeSidebar}
            aria-label="Close navigation menu"
          >
            <X size={24} />
          </button>
        </div>
        <nav className="sidebar-nav">
          {/* Brand Manager - Brand Analytics */}
          {user?.role === 'brand_manager' ? (
            <Link
              to="/"
              className={`sidebar-link ${isActive('/') ? 'active' : ''}`}
              onClick={closeSidebar}
            >
              <TrendingUp size={20} />
              <span>Brand Analytics</span>
            </Link>
          ) : (
            <>
              <Link
                to="/"
                className={`sidebar-link ${isActive('/') && !isActive('/capture-logs') ? 'active' : ''}`}
                onClick={closeSidebar}
              >
                <BarChart3 size={20} />
                <span>Dashboard</span>
              </Link>
              <Link
                to="/capture-logs"
                className={`sidebar-link ${isActive('/capture-logs') ? 'active' : ''}`}
                onClick={closeSidebar}
              >
                <ClipboardList size={20} />
                <span>Capture Logs</span>
              </Link>
            </>
          )}

          {/* Store Configuration - Store Managers and Regional Managers */}
          {(user?.role === 'store_manager' || user?.role === 'regional_manager') && (
            <Link
              to="/store-config"
              className={`sidebar-link ${isActive('/store-config') ? 'active' : ''}`}
              onClick={closeSidebar}
            >
              <Settings size={20} />
              <span>Store Configuration</span>
            </Link>
          )}

          {/* Admin - Regional Managers only */}
          {user?.role === 'regional_manager' && (
            <Link
              to="/admin"
              className={`sidebar-link ${isActive('/admin') ? 'active' : ''}`}
              onClick={closeSidebar}
            >
              <Users size={20} />
              <span>Admin</span>
            </Link>
          )}
        </nav>
      </div>

      {/* Sidebar Overlay */}
      {sidebarOpen && <div className="sidebar-overlay" onClick={closeSidebar}></div>}
    </>
  );
}

function AppContent() {
  const { user } = useAuth();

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
                {user?.role === 'brand_manager' ? <BrandDashboard /> : <Dashboard />}
              </ProtectedRoute>
            }
          />
          <Route
            path="/capture-logs"
            element={
              <ProtectedRoute>
                <CaptureLogs />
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
          <Route
            path="/store-config"
            element={
              <ProtectedRoute allowedRoles={['store_manager', 'regional_manager']}>
                <StoreConfig />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['regional_manager']}>
                <Admin />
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
      <ThemeProvider>
        <AuthProvider>
          <AppContent />
        </AuthProvider>
      </ThemeProvider>
    </Router>
  );
}

export default App;
