import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/**
 * ProtectedRoute component with optional role-based access control
 *
 * @param {Object} props
 * @param {React.ReactNode} props.children - The component to render if authorized
 * @param {string[]} [props.allowedRoles] - Array of roles that can access this route
 *                                           If not provided, any authenticated user can access
 * @example
 * // Any authenticated user can access
 * <ProtectedRoute><Dashboard /></ProtectedRoute>
 *
 * // Only store managers and regional managers
 * <ProtectedRoute allowedRoles={['store_manager', 'regional_manager']}>
 *   <StoreConfig />
 * </ProtectedRoute>
 *
 * // Only regional managers
 * <ProtectedRoute allowedRoles={['regional_manager']}>
 *   <Admin />
 * </ProtectedRoute>
 */
export default function ProtectedRoute({ children, allowedRoles = null }) {
  const { isAuthenticated, user, loading } = useAuth();

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner"></div>
        <p>Loading...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // Check role-based access if allowedRoles is specified
  if (allowedRoles && !allowedRoles.includes(user?.role)) {
    // User doesn't have required role - redirect to dashboard with error message
    return <Navigate to="/" replace />;
  }

  return children;
}
