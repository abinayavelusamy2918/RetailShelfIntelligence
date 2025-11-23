/**
 * Chart Color Constants
 * Centralized color definitions for all charts
 * Maps to CSS variables defined in tokens.css
 */

// Get CSS variable value
const getCSSVar = (variable) => {
  if (typeof window !== 'undefined') {
    return getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
  }
  // Fallback for SSR or initial render
  return variable;
};

/**
 * Action Type Colors
 * Used in ActionsByTypeChart
 */
export const ACTION_TYPE_COLORS = {
  RESTOCK: '#10b981',           // Green
  MOVE: '#8b5cf6',              // Purple
  REORDER: '#8b5cf6',           // Purple
  REMOVE_OR_RELOCATE: '#6b7280', // Gray
  REMOVE: '#6b7280',            // Gray
  REMOVE_EXCESS: '#5b5b5b',     // Dark Gray
  ADD_FACINGS: '#14b8a6',       // Teal
  REPRINT_LABEL: '#f59e0b',     // Orange
};

/**
 * Priority/Severity Colors
 * Used in ComplianceScoreChart (Pie Chart)
 */
export const PRIORITY_COLORS = [
  '#10b981',  // Low Priority - Green (var(--chart-green))
  '#f59e0b',  // Medium Priority - Orange (var(--chart-orange))
  '#ef4444',  // High Priority - Red (var(--chart-red))
];

/**
 * Trend Chart Colors
 * Used in ActionsTrendChart (Line Chart)
 */
export const TREND_COLORS = {
  completed: '#10b981',   // Green
  pending: '#f59e0b',     // Orange
  total: '#ef4444',       // Red
};

/**
 * Store Performance Colors
 * Used in StorePerformanceChart
 */
export const STORE_PERFORMANCE_COLORS = {
  compliance: '#10b981',  // Green (var(--success))
  violations: '#ef4444',  // Red (var(--danger))
};

/**
 * Chart Configuration Helper
 * Returns standard Recharts configuration object
 */
export const getChartConfig = (opacity = 1) => ({
  backgroundColor: '#ffffff',
  backgroundGradientFrom: '#ffffff',
  backgroundGradientTo: '#ffffff',
  decimalPlaces: 0,
  color: (op = 1) => `rgba(139, 92, 246, ${op})`, // Purple
  labelColor: (op = 1) => `rgba(0, 0, 0, ${op})`,
  style: {
    borderRadius: 8, // var(--radius-md)
  },
  propsForDots: {
    r: '4',
    strokeWidth: '2',
  },
  propsForLabels: {
    fontSize: 12, // var(--text-xs)
  },
});

/**
 * Get color with opacity
 * Helper function to convert hex to rgba
 */
export const getColorWithOpacity = (hexColor, opacity) => {
  const r = parseInt(hexColor.slice(1, 3), 16);
  const g = parseInt(hexColor.slice(3, 5), 16);
  const b = parseInt(hexColor.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
};

/**
 * Color mapping for action type display names
 * Ensures consistency across the application
 */
export const ACTION_TYPE_NAMES = {
  RESTOCK: 'Restock',
  MOVE: 'Move Product',
  REORDER: 'Reorder',
  REMOVE_OR_RELOCATE: 'Remove',
  REMOVE: 'Remove',
  REMOVE_EXCESS: 'Remove Excess',
  ADD_FACINGS: 'Add Facings',
  REPRINT_LABEL: 'Reprint Label',
};

/**
 * Priority display names and colors
 */
export const PRIORITY_CONFIG = {
  high: {
    label: 'High Priority',
    color: '#ef4444',      // var(--danger)
    bgColor: '#fee2e2',    // var(--priority-high-bg)
    textColor: '#991b1b',  // var(--priority-high-text)
  },
  medium: {
    label: 'Medium Priority',
    color: '#f59e0b',      // var(--warning)
    bgColor: '#fef3c7',    // var(--priority-medium-bg)
    textColor: '#92400e',  // var(--priority-medium-text)
  },
  low: {
    label: 'Low Priority',
    color: '#10b981',      // Green
    bgColor: '#d1fae5',    // Light green bg
    textColor: '#065f46',  // Dark green text
  },
};

/**
 * Status display names and colors
 */
export const STATUS_CONFIG = {
  completed: {
    label: 'Completed',
    color: '#10b981',      // var(--success)
    bgColor: '#d1fae5',    // var(--status-completed-bg)
    textColor: '#065f46',  // var(--status-completed-text)
  },
  pending: {
    label: 'Pending',
    color: '#f59e0b',      // var(--warning)
    bgColor: '#fed7aa',    // var(--status-pending-bg)
    textColor: '#9a3412',  // var(--status-pending-text)
  },
};

export default {
  ACTION_TYPE_COLORS,
  PRIORITY_COLORS,
  TREND_COLORS,
  STORE_PERFORMANCE_COLORS,
  getChartConfig,
  getColorWithOpacity,
  ACTION_TYPE_NAMES,
  PRIORITY_CONFIG,
  STATUS_CONFIG,
};
