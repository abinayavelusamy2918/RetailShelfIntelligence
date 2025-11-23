import { TrendingUp, TrendingDown, Minus, Info } from 'lucide-react';
import { useState } from 'react';
import './KPICard.css';

export default function KPICard({ title, subtitle, value, change, changeType, icon: Icon, color = '#3b82f6', gradient, tooltip, noDataMessage }) {
  const [showTooltip, setShowTooltip] = useState(false);
  const getTrendIcon = () => {
    if (changeType === 'positive') return <TrendingUp size={16} />;
    if (changeType === 'negative') return <TrendingDown size={16} />;
    return <Minus size={16} />;
  };

  const getTrendClass = () => {
    if (changeType === 'positive') return 'trend-positive';
    if (changeType === 'negative') return 'trend-negative';
    return 'trend-neutral';
  };

  // Use gradient if provided, otherwise use solid color with transparency
  const iconStyle = gradient
    ? { background: gradient }
    : { backgroundColor: `${color}15`, color };

  return (
    <div className="kpi-card">
      <div className="kpi-header">
        <div className="kpi-icon" style={iconStyle}>
          {Icon && <Icon size={24} />}
        </div>
        <div style={{ flex: 1 }}>
          <div className="kpi-title">
            {title}
            {tooltip && (
              <span
                className="kpi-tooltip-trigger"
                onMouseEnter={() => setShowTooltip(true)}
                onMouseLeave={() => setShowTooltip(false)}
              >
                <Info size={14} />
              </span>
            )}
          </div>
          {subtitle && <div className="kpi-subtitle">{subtitle}</div>}
        </div>
      </div>
      {tooltip && showTooltip && (
        <div className="kpi-tooltip">
          {tooltip}
        </div>
      )}
      <div className="kpi-value">{value}</div>
      {change !== undefined && change !== null ? (
        <div className={`kpi-change ${getTrendClass()}`}>
          {getTrendIcon()}
          <span>{Math.abs(change)}%</span>
          <span className="kpi-change-label">vs last week</span>
        </div>
      ) : noDataMessage ? (
        <div className="kpi-no-data">
          <span>{noDataMessage}</span>
        </div>
      ) : null}
    </div>
  );
}
