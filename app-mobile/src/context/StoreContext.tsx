import React, { createContext, useState, useContext, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_CONFIG } from '../config/api';

const AUTH_KEYS = {
  ACCESS_TOKEN: '@access_token',
  REFRESH_TOKEN: '@refresh_token',
  USER_DATA: '@user_data',
};

export interface User {
  id: string;
  email: string;
  name: string;
  role: 'store_staff' | 'store_manager' | 'regional_manager';
  store_ids: string[];
}

interface AuthContextType {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  storeId: string | null;  // Kept for backward compatibility
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setStoreId: (id: string) => Promise<void>;  // Kept for backward compatibility
  isAuthenticated: boolean;
}

const StoreContext = createContext<AuthContextType | undefined>(undefined);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadAuthData();
  }, []);

  const loadAuthData = async () => {
    try {
      const [storedAccessToken, storedRefreshToken, storedUserData] = await Promise.all([
        AsyncStorage.getItem(AUTH_KEYS.ACCESS_TOKEN),
        AsyncStorage.getItem(AUTH_KEYS.REFRESH_TOKEN),
        AsyncStorage.getItem(AUTH_KEYS.USER_DATA),
      ]);

      if (storedAccessToken && storedRefreshToken && storedUserData) {
        setAccessToken(storedAccessToken);
        setRefreshToken(storedRefreshToken);
        setUser(JSON.parse(storedUserData));
      }
    } catch (error) {
      console.error('Failed to load auth data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (email: string, password: string) => {
    try {
      const response = await fetch(`${API_CONFIG.METADATA_URL}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || 'Login failed');
      }

      const data = await response.json();

      // Clear upload queue to remove any failed uploads with stale tokens
      await AsyncStorage.removeItem('@upload_queue');
      console.log('[LOGIN] Cleared upload queue');

      // Store tokens and user data
      await Promise.all([
        AsyncStorage.setItem(AUTH_KEYS.ACCESS_TOKEN, data.access_token),
        AsyncStorage.setItem(AUTH_KEYS.REFRESH_TOKEN, data.refresh_token),
        AsyncStorage.setItem(AUTH_KEYS.USER_DATA, JSON.stringify(data.user)),
      ]);

      setAccessToken(data.access_token);
      setRefreshToken(data.refresh_token);
      setUser(data.user);
    } catch (error) {
      console.error('Login error:', error);
      throw error;
    }
  };

  const logout = async () => {
    try {
      await Promise.all([
        AsyncStorage.removeItem(AUTH_KEYS.ACCESS_TOKEN),
        AsyncStorage.removeItem(AUTH_KEYS.REFRESH_TOKEN),
        AsyncStorage.removeItem(AUTH_KEYS.USER_DATA),
      ]);

      setAccessToken(null);
      setRefreshToken(null);
      setUser(null);
    } catch (error) {
      console.error('Failed to logout:', error);
    }
  };

  // Kept for backward compatibility - for staff with single store
  const setStoreId = async (id: string) => {
    // This is now handled through the user's store_ids from login
    console.warn('setStoreId is deprecated - store access is managed through authentication');
  };

  const isAuthenticated = !!accessToken && !!user;
  const storeId = user?.store_ids?.[0] || null;  // First store for backward compatibility

  return (
    <StoreContext.Provider
      value={{
        user,
        accessToken,
        refreshToken,
        storeId,
        isLoading,
        login,
        logout,
        setStoreId,
        isAuthenticated
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export const useStore = () => {
  const context = useContext(StoreContext);
  if (context === undefined) {
    throw new Error('useStore must be used within a StoreProvider');
  }
  return context;
};

// New hook name for clarity
export const useAuth = useStore;
