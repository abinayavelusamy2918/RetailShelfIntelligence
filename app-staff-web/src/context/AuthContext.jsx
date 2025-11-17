import { createContext, useContext, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const AuthContext = createContext(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  // Check for stored session on mount
  useEffect(() => {
    const storedUser = localStorage.getItem('retail_shelf_user');
    if (storedUser) {
      try {
        const parsedUser = JSON.parse(storedUser);
        setUser(parsedUser);
      } catch (error) {
        console.error('Failed to parse stored user:', error);
        localStorage.removeItem('retail_shelf_user');
      }
    }
    setLoading(false);
  }, []);

  const login = async (credentials) => {
    try {
      // Call actual authentication API
      const METADATA_URL = import.meta.env.VITE_METADATA_URL || 'http://localhost:8001';
      const response = await fetch(`${METADATA_URL}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: credentials.email,
          password: credentials.password,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || 'Login failed');
      }

      const data = await response.json();

      // Map backend user data to frontend format
      const user = {
        id: data.user.user_id,
        email: data.user.email,
        name: data.user.name,
        role: data.user.role,
        store_id: data.user.store_ids?.[0] || null,
        store_ids: data.user.store_ids,
        store_name: data.user.store_ids?.[0] || 'All Stores',
        permissions: getPermissionsForRole(data.user.role),
      };

      setUser(user);

      // Store user data and tokens
      localStorage.setItem('retail_shelf_user', JSON.stringify(user));
      localStorage.setItem('access_token', data.access_token);
      localStorage.setItem('refresh_token', data.refresh_token);

      return user;
    } catch (error) {
      console.error('Login failed:', error);
      throw error;
    }
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('retail_shelf_user');
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    navigate('/login');
  };

  const value = {
    user,
    loading,
    isAuthenticated: !!user,
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// Helper function to get permissions based on role
function getPermissionsForRole(role) {
  const rolePermissions = {
    'store_staff': ['view_scans', 'complete_actions'],
    'store_manager': ['view_scans', 'complete_actions', 'view_all_stores', 'manage_staff'],
    'regional_manager': ['view_scans', 'complete_actions', 'view_all_stores', 'view_analytics'],
  };
  return rolePermissions[role] || [];
}

// Mock user database for demo
function getMockUser(email, password) {
  const users = {
    // Store Staff - Singapore Orchard
    'staff.sg001@retail.com': {
      id: 'USR001',
      email: 'staff.sg001@retail.com',
      name: 'John Tan',
      role: 'store_staff',
      store_id: 'SG001',
      store_name: 'Singapore - Orchard',
      permissions: ['view_scans', 'complete_actions'],
    },
    // Store Staff - Singapore Marina
    'staff.sg002@retail.com': {
      id: 'USR002',
      email: 'staff.sg002@retail.com',
      name: 'Mary Lim',
      role: 'store_staff',
      store_id: 'SG002',
      store_name: 'Singapore - Marina',
      permissions: ['view_scans', 'complete_actions'],
    },
    // Store Staff - Malaysia KL
    'staff.my001@retail.com': {
      id: 'USR003',
      email: 'staff.my001@retail.com',
      name: 'Ahmad Hassan',
      role: 'store_staff',
      store_id: 'MY001',
      store_name: 'Malaysia - KL Central',
      permissions: ['view_scans', 'complete_actions'],
    },
    // Store Manager - Can view multiple stores
    'manager@retail.com': {
      id: 'USR100',
      email: 'manager@retail.com',
      name: 'Sarah Wong',
      role: 'store_manager',
      store_id: null, // Can view all stores
      store_name: 'All Stores',
      permissions: ['view_scans', 'complete_actions', 'view_all_stores', 'manage_staff'],
    },
    // Regional Manager
    'regional@retail.com': {
      id: 'USR200',
      email: 'regional@retail.com',
      name: 'David Chen',
      role: 'regional_manager',
      store_id: null,
      store_name: 'All Stores',
      permissions: ['view_scans', 'complete_actions', 'view_all_stores', 'view_analytics'],
    },
  };

  const user = users[email];

  // For demo, accept any password
  // In production, verify with backend API
  if (user && password) {
    return user;
  }

  return null;
}
