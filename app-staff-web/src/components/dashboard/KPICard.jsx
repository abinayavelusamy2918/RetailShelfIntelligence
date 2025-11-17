import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import './KPICard.css';

export default function KPICard({ title, value, change, changeType, icon: Icon, color = '#3b82f6' }) {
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

  return (
    <div className="kpi-card">
      <div className="kpi-header">
        <div className="kpi-icon" style={{ backgroundColor: `${color}15`, color }}>
          {Icon && <Icon size={24} />}
        </div>
        <div className="kpi-title">{title}</div>
      </div>
      <div className="kpi-value">{value}</div>
      {change !== undefined && (
        <div className={`kpi-change ${getTrendClass()}`}>
          {getTrendIcon()}
          <span>{Math.abs(change)}%</span>
          <span className="kpi-change-label">vs last week</span>
        </div>
      )}
    </div>
  );
}
