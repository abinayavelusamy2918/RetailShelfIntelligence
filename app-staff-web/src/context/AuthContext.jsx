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
      // TODO: Replace with actual API call
      // const response = await authAPI.login(credentials);

      // Mock login for now
      const mockUser = getMockUser(credentials.email, credentials.password);

      if (!mockUser) {
        throw new Error('Invalid credentials');
      }

      setUser(mockUser);
      localStorage.setItem('retail_shelf_user', JSON.stringify(mockUser));

      return mockUser;
    } catch (error) {
      console.error('Login failed:', error);
      throw error;
    }
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('retail_shelf_user');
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
