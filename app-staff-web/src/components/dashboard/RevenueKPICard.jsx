import React from 'react';
import './KPICard.css';

/**
 * Revenue KPI Card Component
 * Displays a single revenue metric with trend indicator
 */
export default function RevenueKPICard({
  title,
  value,
  change,
  icon,
  iconBg = 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
  loading = false,
  format = 'number',
  prefix = '',
  suffix = ''
}) {

  const formatValue = (val) => {
    if (loading || val === null || val === undefined) {
      return '--';
    }

    if (format === 'currency') {
      return '$' + val.toLocaleString('en-US', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
      });
    } else if (format === 'decimal') {
      return val.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
    } else if (format === 'percent') {
      return val.toFixed(1) + '%';
    } else {
      return val.toLocaleString('en-US');
    }
  };

  const getTrendClass = () => {
    if (change === null || change === undefined || change === 0) {
      return 'trend-neutral';
    }
    return change > 0 ? 'trend-positive' : 'trend-negative';
  };

  const getTrendIcon = () => {
    if (change === null || change === undefined || change === 0) {
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <line x1="5" y1="12" x2="19" y2="12"></line>
        </svg>
      );
    }
    if (change > 0) {
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <polyline points="18 15 12 9 6 15"></polyline>
        </svg>
      );
    }
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <polyline points="6 9 12 15 18 9"></polyline>
      </svg>
    );
  };

  return (
    <div className="kpi-card">
      <div className="kpi-header">
        <div className="kpi-icon" style={{ background: iconBg }}>
          {icon}
        </div>
        <div className="kpi-title">{title}</div>
      </div>

      <div className="kpi-value">
        {prefix}{formatValue(value)}{suffix}
      </div>

      {change !== null && change !== undefined && (
        <div className={`kpi-change ${getTrendClass()}`}>
          {getTrendIcon()}
          <span>{Math.abs(change).toFixed(1)}%</span>
          <span className="kpi-change-label">vs prev period</span>
        </div>
      )}

      {loading && (
        <div style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.1)',
          backdropFilter: 'blur(2px)',
          borderRadius: 'var(--radius-lg)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}>
          <div className="spinner" style={{
            border: '2px solid rgba(255, 255, 255, 0.3)',
            borderTop: '2px solid white',
            borderRadius: '50%',
            width: '24px',
            height: '24px',
            animation: 'spin 1s linear infinite'
          }}></div>
        </div>
      )}
    </div>
  );
}
