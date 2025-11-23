import React, { createContext, useContext, useMemo, useEffect } from 'react';
import { useAuth } from './AuthContext';
import PERSONA_THEMES from '../constants/personaThemes';

const ThemeContext = createContext(null);

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

/**
 * Maps backend role strings to theme keys
 */
function getRoleThemeKey(role) {
  const roleThemeMap = {
    'store_staff': 'storeStaff',
    'store_manager': 'storeManager',
    'regional_manager': 'storeManager', // Regional managers use store manager theme (orange)
    'brand_manager': 'brandManager',
  };

  return roleThemeMap[role] || 'storeStaff'; // Default to red theme
}

export const ThemeProvider = ({ children }) => {
  const { user } = useAuth();

  // Determine persona theme based on user role
  const personaTheme = useMemo(() => {
    if (!user || !user.role) {
      // Default theme when not logged in
      console.log('[ThemeContext] No user logged in - using default storeStaff theme');
      return PERSONA_THEMES.storeStaff;
    }

    const themeKey = getRoleThemeKey(user.role);
    console.log('[ThemeContext] User role:', user.role, '→ Theme key:', themeKey);
    console.log('[ThemeContext] Primary gradient:', PERSONA_THEMES[themeKey].gradientPrimary);
    return PERSONA_THEMES[themeKey];
  }, [user]);

  // Always use dark mode (preserving original behavior)
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', 'dark');
    localStorage.removeItem('theme');
  }, []);

  const value = {
    theme: 'dark', // Preserve original dark theme attribute for compatibility
    personaTheme,  // New: role-based color theme
    role: user?.role,
    themeKey: user ? getRoleThemeKey(user.role) : 'storeStaff',
  };

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};
