import React, { createContext, useState, useContext, useEffect, ReactNode } from 'react';
import { getStoreId, setStoreId as saveStoreId } from '../services/storage';

interface StoreContextType {
  storeId: string | null;
  setStoreId: (id: string) => Promise<void>;
  logout: () => Promise<void>;
  isLoading: boolean;
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [storeId, setStoreIdState] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadStoreId();
  }, []);

  const loadStoreId = async () => {
    try {
      const id = await getStoreId();
      setStoreIdState(id);
    } catch (error) {
      console.error('Failed to load store ID:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const setStoreId = async (id: string) => {
    try {
      await saveStoreId(id);
      setStoreIdState(id);
    } catch (error) {
      console.error('Failed to save store ID:', error);
    }
  };

  const logout = async () => {
    try {
      await saveStoreId('');
      setStoreIdState(null);
    } catch (error) {
      console.error('Failed to logout:', error);
    }
  };

  return (
    <StoreContext.Provider value={{ storeId, setStoreId, logout, isLoading }}>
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
