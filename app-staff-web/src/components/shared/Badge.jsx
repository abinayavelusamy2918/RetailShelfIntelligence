import React from 'react';
import './Badge.css';

/**
 * Badge Component
 * Reusable badge for displaying status, priority, and categories
 *
 * @param {Object} props
 * @param {string} props.variant - 'priority-high' | 'priority-medium' | 'priority-low' | 'status-completed' | 'status-pending' | 'neutral' | 'success' | 'warning' | 'danger'
 * @param {string} props.size - 'sm' | 'md' | 'lg'
 * @param {React.ReactNode} props.children - Badge content
 * @param {string} props.className - Additional CSS classes
 */
const Badge = ({
  variant = 'neutral',
  size = 'md',
  children,
  className = '',
  ...rest
}) => {
  const classNames = [
    'badge',
    `badge-${variant}`,
    `badge-${size}`,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <span className={classNames} {...rest}>
      {children}
    </span>
  );
};

/**
 * Priority Badge Helper
 * Automatically selects the correct variant based on priority value
 */
export const PriorityBadge = ({ priority, ...props }) => {
  const variant = `priority-${priority.toLowerCase()}`;
  const label = priority.charAt(0).toUpperCase() + priority.slice(1);

  return (
    <Badge variant={variant} {...props}>
      {label}
    </Badge>
  );
};

/**
 * Status Badge Helper
 * Automatically selects the correct variant based on status value
 */
export const StatusBadge = ({ status, ...props }) => {
  const variant = `status-${status.toLowerCase()}`;
  const label = status.charAt(0).toUpperCase() + status.slice(1);

  return (
    <Badge variant={variant} {...props}>
      {label}
    </Badge>
  );
};

export default Badge;
