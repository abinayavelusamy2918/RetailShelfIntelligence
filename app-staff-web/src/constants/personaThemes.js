/**
 * Persona Theme Configuration
 *
 * Defines color tokens for each user role to enable role-based theming.
 * Each theme contains all color values needed to replace hardcoded red styling.
 */

const PERSONA_THEMES = {
  // Store Staff - Current red theme (baseline)
  storeStaff: {
    // Primary gradients for buttons and active states
    gradientPrimary: {
      start: '#e11d48',  // Rose-600
      end: '#f43f5e',    // Rose-500
    },

    // Darker gradient for chatbot, login, and secondary elements
    gradientDark: {
      start: '#dc2626',  // Red-600
      end: '#991b1b',    // Red-800
    },

    // Solid colors for borders, text, and backgrounds
    primary: '#ef4444',       // Red-500 (main danger/action color)
    primaryHover: '#dc2626',  // Red-600
    primaryLight: '#f87171',  // Red-400
    primaryDark: '#991b1b',   // Red-800

    // Background colors for badges and highlights
    primaryBg: '#fee2e2',     // Red-100
    primaryBgLight: '#fecaca', // Red-200

    // RGBA values for shadows and glows
    shadowPrimary: 'rgba(225, 29, 72, 0.4)',      // Rose-600 with 40% opacity
    shadowPrimaryLight: 'rgba(225, 29, 72, 0.2)', // Rose-600 with 20% opacity
    shadowPrimaryInset: 'rgba(225, 29, 72, 0.1)', // Rose-600 with 10% opacity

    shadowDark: 'rgba(220, 38, 38, 0.35)',        // Red-600 with 35% opacity
    shadowDarkMedium: 'rgba(220, 38, 38, 0.25)',  // Red-600 with 25% opacity
    shadowDarkLight: 'rgba(220, 38, 38, 0.2)',    // Red-600 with 20% opacity
    shadowDarkInset: 'rgba(220, 38, 38, 0.3)',    // Red-600 with 30% opacity

    // Background pattern colors (for AI insights container)
    patternLight: 'rgba(220, 38, 38, 0.04)',      // Very subtle red tint
    patternMedium: 'rgba(220, 38, 38, 0.1)',      // Light red pattern
    patternDark: 'rgba(153, 27, 27, 0.02)',       // Very dark red subtle
    patternDarkMedium: 'rgba(153, 27, 27, 0.08)', // Dark red pattern

    // Focus/ring colors for inputs
    focusRing: 'rgba(220, 38, 38, 0.1)',          // Red focus ring

    // CSS variable overrides (for use in CSS)
    cssVars: {
      '--danger': '#ef4444',
      '--danger-hover': '#dc2626',
      '--danger-light': '#f87171',
      '--danger-dark': '#991b1b',
    }
  },

  // Store Manager - Dark Green theme
  storeManager: {
    // Primary gradients - darker emerald/green family
    gradientPrimary: {
      start: '#047857',  // Emerald-700 (darker)
      end: '#059669',    // Emerald-600 (dark)
    },

    // Darker gradient for KPI backgrounds
    gradientDark: {
      start: '#065f46',  // Emerald-800 (very dark)
      end: '#047857',    // Emerald-700 (darker)
    },

    // Solid colors - darker greens replacing reds
    primary: '#047857',       // Emerald-700 (dark green)
    primaryHover: '#065f46',  // Emerald-800 (darker green)
    primaryLight: '#059669',  // Emerald-600
    primaryDark: '#064e3b',   // Emerald-900

    // Background colors
    primaryBg: '#d1fae5',     // Emerald-100
    primaryBgLight: '#a7f3d0', // Emerald-200

    // RGBA shadows - darker green tinted
    shadowPrimary: 'rgba(4, 120, 87, 0.5)',        // Emerald-700 based, stronger
    shadowPrimaryLight: 'rgba(4, 120, 87, 0.3)',   // Lighter shadow
    shadowPrimaryInset: 'rgba(4, 120, 87, 0.15)',  // Inset glow

    shadowDark: 'rgba(6, 95, 70, 0.45)',           // Emerald-800 based, stronger
    shadowDarkMedium: 'rgba(6, 95, 70, 0.35)',     // Medium shadow
    shadowDarkLight: 'rgba(6, 95, 70, 0.25)',      // Light shadow
    shadowDarkInset: 'rgba(6, 95, 70, 0.4)',       // Strong inset

    // Background patterns - darker greens
    patternLight: 'rgba(6, 95, 70, 0.06)',
    patternMedium: 'rgba(6, 95, 70, 0.12)',
    patternDark: 'rgba(6, 78, 59, 0.04)',
    patternDarkMedium: 'rgba(6, 78, 59, 0.1)',

    // Focus ring
    focusRing: 'rgba(6, 95, 70, 0.15)',

    // CSS variable overrides - darker greens instead of reds
    cssVars: {
      '--danger': '#047857',    // Emerald-700 instead of red
      '--danger-hover': '#065f46',  // Emerald-800 instead of red
      '--danger-light': '#059669',  // Emerald-600 instead of red
      '--danger-dark': '#064e3b',   // Emerald-900 instead of red
    }
  },

  // Brand Manager - Blue theme
  brandManager: {
    // Primary gradients - vibrant blue family
    gradientPrimary: {
      start: '#2563eb',  // Blue-600
      end: '#3b82f6',    // Blue-500
    },

    // Darker gradient - deep blue
    gradientDark: {
      start: '#1e40af',  // Blue-700
      end: '#1e3a8a',    // Blue-900
    },

    // Solid colors
    primary: '#3b82f6',       // Blue-500
    primaryHover: '#2563eb',  // Blue-600
    primaryLight: '#60a5fa',  // Blue-400
    primaryDark: '#1e3a8a',   // Blue-900

    // Background colors
    primaryBg: '#dbeafe',     // Blue-100
    primaryBgLight: '#bfdbfe', // Blue-200

    // RGBA shadows - blue tinted
    shadowPrimary: 'rgba(37, 99, 235, 0.4)',
    shadowPrimaryLight: 'rgba(37, 99, 235, 0.2)',
    shadowPrimaryInset: 'rgba(37, 99, 235, 0.1)',

    shadowDark: 'rgba(30, 64, 175, 0.35)',
    shadowDarkMedium: 'rgba(30, 64, 175, 0.25)',
    shadowDarkLight: 'rgba(30, 64, 175, 0.2)',
    shadowDarkInset: 'rgba(30, 64, 175, 0.3)',

    // Background patterns
    patternLight: 'rgba(30, 64, 175, 0.04)',
    patternMedium: 'rgba(30, 64, 175, 0.1)',
    patternDark: 'rgba(30, 58, 138, 0.02)',
    patternDarkMedium: 'rgba(30, 58, 138, 0.08)',

    // Focus ring
    focusRing: 'rgba(30, 64, 175, 0.1)',

    // CSS variable overrides
    cssVars: {
      '--danger': '#3b82f6',
      '--danger-hover': '#2563eb',
      '--danger-light': '#60a5fa',
      '--danger-dark': '#1e3a8a',
    }
  },
};

/**
 * Helper function to get CSS gradient string
 */
export function getGradient(theme, type = 'primary') {
  const gradient = type === 'dark' ? theme.gradientDark : theme.gradientPrimary;
  return `linear-gradient(135deg, ${gradient.start} 0%, ${gradient.end} 100%)`;
}

/**
 * Helper function to get box-shadow string for cards
 */
export function getCardShadow(theme) {
  return `0 4px 20px ${theme.shadowPrimary}`;
}

/**
 * Helper function to get box-shadow string for hover state
 */
export function getCardHoverShadow(theme) {
  return `0 6px 24px ${theme.shadowPrimaryLight}`;
}

/**
 * Helper function to get multi-layer shadow for dashboard containers
 */
export function getDashboardContainerShadow(theme) {
  return `
    0 8px 32px ${theme.shadowDark},
    0 4px 16px ${theme.shadowDarkMedium},
    0 0 0 1px ${theme.shadowDarkLight} inset
  `;
}

/**
 * Helper function to get shadow for header container
 */
export function getHeaderContainerShadow(theme) {
  return `0 6px 24px ${theme.shadowDark}`;
}

/**
 * Helper function to get hover shadow for header container
 */
export function getHeaderContainerHoverShadow(theme) {
  return `
    0 12px 48px ${theme.shadowDarkMedium},
    0 0 0 1px ${theme.shadowPrimaryLight} inset
  `;
}

/**
 * Helper function to get shadow for chart cards
 */
export function getChartCardShadow(theme) {
  return `0 4px 16px ${theme.shadowPrimary}`;
}

/**
 * Helper function to get hover shadow for chart cards
 */
export function getChartCardHoverShadow(theme) {
  return `0 6px 20px ${theme.shadowPrimaryLight}`;
}

export default PERSONA_THEMES;
