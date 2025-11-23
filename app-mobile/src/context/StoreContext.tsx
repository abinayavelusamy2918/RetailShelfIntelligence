import React, { createContext, useState, useContext, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_CONFIG } from '../config/api';

const AUTH_KEYS = {
  ACCESS_TOKEN: '@access_token',
  REFRESH_TOKEN: '@refresh_token',
  USER_DATA: '@user_data',
};

export interface Store {
  id: string;
  name: string;
  location?: string;
}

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
  selectedStore: Store | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setStoreId: (id: string) => Promise<void>;  // Kept for backward compatibility
  setSelectedStore: (store: Store | null) => void;
  isAuthenticated: boolean;
  hasRole: (role: string | string[]) => boolean;
  canAccessStore: (storeId: string) => boolean;
}

const StoreContext = createContext<AuthContextType | undefined>(undefined);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState<string | null>(null);
  const [selectedStore, setSelectedStore] = useState<Store | null>(null);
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
        const userData = JSON.parse(storedUserData);
        setUser(userData);

        // Auto-load stores and set default selected store
        await loadUserStores(userData, storedAccessToken);
      }
    } catch (error) {
      console.error('Failed to load auth data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadUserStores = async (userData: User, token: string) => {
    try {
      console.log('[STORE CONTEXT] Loading stores for user:', userData.email, 'store_ids:', userData.store_ids);

      // Fetch stores from API
      const response = await fetch(`${API_CONFIG.BASE_URL}/api/stores`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      console.log('[STORE CONTEXT] Stores API response status:', response.status);

      if (response.ok) {
        const data = await response.json();
        const stores = data.stores || [];
        console.log('[STORE CONTEXT] Received stores:', stores);

        // Auto-select the first store the user has access to
        if (stores.length > 0) {
          const userStoreId = userData.store_ids?.[0];
          console.log('[STORE CONTEXT] Looking for store ID:', userStoreId);

          const defaultStore = stores.find((s: Store) => s.id === userStoreId) || stores[0];
          console.log('[STORE CONTEXT] Auto-selected store:', defaultStore);

          setSelectedStore(defaultStore);
        } else {
          console.warn('[STORE CONTEXT] No stores available');
        }
      } else {
        const errorText = await response.text();
        console.error('[STORE CONTEXT] Failed to fetch stores:', response.status, errorText);

        // If token expired, clear auth data to force re-login
        if (response.status === 401) {
          console.log('[STORE CONTEXT] Token expired, clearing auth data');
          await Promise.all([
            AsyncStorage.removeItem(AUTH_KEYS.ACCESS_TOKEN),
            AsyncStorage.removeItem(AUTH_KEYS.REFRESH_TOKEN),
            AsyncStorage.removeItem(AUTH_KEYS.USER_DATA),
          ]);
          setAccessToken(null);
          setRefreshToken(null);
          setUser(null);
          setSelectedStore(null);
        }
      }
    } catch (error) {
      console.error('[STORE CONTEXT] Error loading user stores:', error);
    }
  };

  const login = async (email: string, password: string) => {
    try {
      const response = await fetch(`${API_CONFIG.BASE_URL}/auth/login`, {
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

      // Store tokens and user data
      await Promise.all([
        AsyncStorage.setItem(AUTH_KEYS.ACCESS_TOKEN, data.access_token),
        AsyncStorage.setItem(AUTH_KEYS.REFRESH_TOKEN, data.refresh_token),
        AsyncStorage.setItem(AUTH_KEYS.USER_DATA, JSON.stringify(data.user)),
      ]);

      setAccessToken(data.access_token);
      setRefreshToken(data.refresh_token);
      setUser(data.user);

      // Auto-load stores and set default selected store after login
      await loadUserStores(data.user, data.access_token);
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
      setSelectedStore(null);
    } catch (error) {
      console.error('Failed to logout:', error);
    }
  };

  // Kept for backward compatibility - for staff with single store
  const setStoreId = async (id: string) => {
    // This is now handled through the user's store_ids from login
    console.warn('setStoreId is deprecated - store access is managed through authentication');
  };

  // Role-based permission checks
  const hasRole = (role: string | string[]): boolean => {
    if (!user) return false;
    const roles = Array.isArray(role) ? role : [role];
    return roles.includes(user.role);
  };

  const canAccessStore = (storeId: string): boolean => {
    if (!user) return false;
    // Regional managers can access all stores
    if (user.role === 'regional_manager') return true;
    // Others can only access their assigned stores
    return user.store_ids.includes(storeId);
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
        selectedStore,
        isLoading,
        login,
        logout,
        setStoreId,
        setSelectedStore,
        isAuthenticated,
        hasRole,
        canAccessStore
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
