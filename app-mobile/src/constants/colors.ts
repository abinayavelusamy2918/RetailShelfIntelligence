/**
 * Design System - Colors
 * Aligned with web app color palette while maintaining mobile-friendly contrast
 */

export const Colors = {
  // Primary Colors (Red/Rose Gradient - matching web app)
  primary: '#e11d48',
  primaryHover: '#be123c',
  primaryLight: '#f43f5e',
  primaryDark: '#9f1239',
  primaryLighter: '#fb7185',

  // Secondary Colors (Red variants for gradient)
  secondary: '#f43f5e',
  secondaryHover: '#e11d48',
  secondaryLight: '#fb7185',
  secondaryDark: '#be123c',

  // Semantic Colors - Success (Green)
  success: '#10b981',
  successHover: '#059669',
  successLight: '#34d399',
  successDark: '#065f46',
  successBg: '#d1fae5',

  // Semantic Colors - Warning (Orange)
  warning: '#f59e0b',
  warningHover: '#d97706',
  warningLight: '#fbbf24',
  warningDark: '#92400e',
  warningBg: '#fed7aa',

  // Semantic Colors - Danger (Red)
  danger: '#ef4444',
  dangerHover: '#dc2626',
  dangerLight: '#f87171',
  dangerDark: '#991b1b',
  dangerBg: '#fee2e2',

  // Info (Blue)
  info: '#3b82f6',
  infoLight: '#60a5fa',
  infoBg: '#dbeafe',

  // Gray Scale
  gray50: '#f9fafb',
  gray100: '#f3f4f6',
  gray200: '#e5e7eb',
  gray300: '#d1d5db',
  gray400: '#9ca3af',
  gray500: '#6b7280',
  gray600: '#4b5563',
  gray700: '#374151',
  gray800: '#1f2937',
  gray900: '#111827',

  // Text Colors
  textPrimary: '#111827',
  textSecondary: '#6b7280',
  textTertiary: '#9ca3af',
  textInverse: '#ffffff',
  textOnPrimary: '#ffffff',
  textOnSuccess: '#065f46',
  textOnWarning: '#92400e',
  textOnDanger: '#991b1b',

  // Background Colors
  bgPrimary: '#ffffff',
  bgSecondary: '#f9fafb',
  bgTertiary: '#f3f4f6',
  bgOverlay: 'rgba(0, 0, 0, 0.5)',

  // Border Colors
  border: '#e5e7eb',
  borderLight: '#f3f4f6',
  borderDark: '#d1d5db',

  // Status Colors
  statusOpen: '#fbbf24',
  statusInProgress: '#3b82f6',
  statusCompleted: '#10b981',
  statusCancelled: '#6b7280',

  // Chart Colors (for data visualization)
  chart: {
    blue: '#3b82f6',
    purple: '#8b5cf6',
    green: '#10b981',
    orange: '#f59e0b',
    red: '#ef4444',
    yellow: '#fbbf24',
    pink: '#ec4899',
    indigo: '#6366f1',
  },

  // Gradient Colors (for backgrounds - Red gradient matching web app)
  gradient: {
    primary: ['#e11d48', '#f43f5e'],
    secondary: ['#f43f5e', '#fb7185'],
    success: ['#10b981', '#34d399'],
    danger: ['#ef4444', '#f87171'],
    banner: ['#e11d48', '#f43f5e', '#e11d48'], // Red gradient for banners
  },

  // Shadow Colors
  shadow: {
    light: 'rgba(0, 0, 0, 0.05)',
    medium: 'rgba(0, 0, 0, 0.1)',
    heavy: 'rgba(0, 0, 0, 0.15)',
  },
};

export default Colors;
