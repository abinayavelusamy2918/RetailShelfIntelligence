import React, { useMemo, useCallback } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { useTheme } from '../../context/ThemeContext';

// Define color palette outside component
const COLORS = [
  '#3b82f6', // blue
  '#10b981', // green
  '#f59e0b', // amber
  '#ef4444', // red
  '#8b5cf6', // purple
  '#ec4899', // pink
  '#14b8a6', // teal
  '#fb923c', // orange
  '#6366f1', // indigo
  '#22c55e', // lime
];

// Helper function to format product name for display
const formatProductLabel = (productName, brand) => {
    if (!productName) return 'Unknown Product';

    // If we have a brand, use brand-focused format
    if (brand && brand !== 'Unknown') {
      // Extract the unique part after brand name and dashes
      const parts = productName.split('-').map(p => p.trim());
      if (parts.length > 1) {
        // Take first meaningful part after brand (usually flavor/variant)
        const variant = parts[1].substring(0, 20);
        return `${brand} - ${variant}${parts[1].length > 20 ? '...' : ''}`;
      }
      // If no dash separation, just show first 25 chars
      return productName.substring(0, 25) + (productName.length > 25 ? '...' : '');
    }

    // No brand: show first 25 characters
    return productName.substring(0, 25) + (productName.length > 25 ? '...' : '');
};

const formatCurrency = (value) => {
  return '$' + value.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
};

// Move CustomTooltip outside and make it theme-aware
const CustomTooltip = ({ active, payload, theme }) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      const isDark = theme === 'dark';

      return (
        <div style={{
          backgroundColor: isDark ? 'rgba(0, 0, 0, 0.85)' : 'rgba(255, 255, 255, 0.95)',
          backdropFilter: 'blur(8px)',
          border: isDark ? '1px solid rgba(255, 255, 255, 0.15)' : '1px solid rgba(0, 0, 0, 0.1)',
          borderRadius: '8px',
          padding: '12px 16px',
          color: isDark ? '#fff' : '#1f2937',
          maxWidth: '280px',
          boxShadow: isDark ? '0 4px 12px rgba(0, 0, 0, 0.3)' : '0 4px 12px rgba(0, 0, 0, 0.15)'
        }}>
          <p style={{
            margin: '0 0 10px',
            fontWeight: '600',
            fontSize: '13px',
            borderBottom: isDark ? '1px solid rgba(255, 255, 255, 0.1)' : '1px solid rgba(0, 0, 0, 0.1)',
            paddingBottom: '8px',
            lineHeight: '1.3'
          }}>
            {data.fullName}
          </p>
          {data.brand && data.brand !== 'Unknown' && (
            <p style={{ margin: '6px 0', fontSize: '11px', color: isDark ? 'rgba(255, 255, 255, 0.7)' : '#6b7280' }}>
              <span style={{ fontWeight: '500' }}>Brand:</span> {data.brand}
            </p>
          )}
          <p style={{ margin: '6px 0', fontSize: '12px', fontWeight: '500' }}>
            <span style={{ color: isDark ? 'rgba(255, 255, 255, 0.7)' : '#6b7280' }}>Revenue:</span> {formatCurrency(data.revenue)}
          </p>
          <p style={{ margin: '6px 0', fontSize: '12px' }}>
            <span style={{ color: isDark ? 'rgba(255, 255, 255, 0.7)' : '#6b7280' }}>Units Sold:</span> {data.units.toLocaleString()}
          </p>
          <p style={{ margin: '6px 0 0', fontSize: '12px' }}>
            <span style={{ color: isDark ? 'rgba(255, 255, 255, 0.7)' : '#6b7280' }}>Transactions:</span> {data.transactions.toLocaleString()}
          </p>
        </div>
      );
    }
    return null;
};

/**
 * Top Products Chart Component
 * Displays best-selling products by revenue or units
 */
function TopProductsChart({ data = [], metric = 'revenue', loading = false }) {
  const { theme } = useTheme();

  // Transform API data to chart format
  const chartData = useMemo(() => data.map((d, index) => ({
    name: formatProductLabel(d.product_name, d.brand),
    fullName: d.product_name || 'Unknown Product',
    value: metric === 'revenue' ? d.total_revenue : d.total_quantity,
    revenue: d.total_revenue,
    units: d.total_quantity,
    transactions: d.total_transactions,
    brand: d.brand,
    color: COLORS[index % COLORS.length]
  })), [data, metric]);

  if (loading) {
    return (
      <div className="chart-container" style={{ height: '400px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="spinner" style={{
          border: '3px solid #f3f4f6',
          borderTop: '3px solid #3b82f6',
          borderRadius: '50%',
          width: '40px',
          height: '40px',
          animation: 'spin 1s linear infinite'
        }}></div>
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="chart-container" style={{ height: '400px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center', color: '#6b7280' }}>
          <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ margin: '0 auto 12px' }}>
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
            <line x1="9" y1="9" x2="15" y2="15"></line>
            <line x1="15" y1="9" x2="9" y2="15"></line>
          </svg>
          <p style={{ margin: 0, fontSize: '14px', fontWeight: '500' }}>No product data available</p>
          <p style={{ margin: '4px 0 0', fontSize: '12px' }}>Top products will appear here once sales are recorded</p>
        </div>
      </div>
    );
  }

  // Theme-dependent colors
  const chartColors = {
    text: theme === 'dark' ? 'rgba(255, 255, 255, 0.85)' : '#1f2937',
    stroke: theme === 'dark' ? 'rgba(255, 255, 255, 0.2)' : 'rgba(0, 0, 0, 0.2)',
    grid: theme === 'dark' ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)',
    cursor: theme === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)'
  };

  return (
    <div className="chart-container" style={{ height: '400px' }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          layout="vertical"
          margin={{ top: 10, right: 40, left: 20, bottom: 10 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
          <XAxis
            type="number"
            tick={{ fontSize: 11, fill: chartColors.text }}
            stroke={chartColors.stroke}
            tickFormatter={metric === 'revenue' ? formatCurrency : (value) => value.toLocaleString()}
          />
          <YAxis
            type="category"
            dataKey="name"
            tick={{ fontSize: 11, fill: chartColors.text, fontWeight: 500 }}
            stroke={chartColors.stroke}
            width={200}
            interval={0}
          />
          <Tooltip content={<CustomTooltip theme={theme} />} cursor={{ fill: chartColors.cursor }} />
          <Bar
            dataKey="value"
            radius={[0, 8, 8, 0]}
            maxBarSize={35}
            isAnimationActive={false}
          >
            {chartData.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.color} opacity={0.9} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export default React.memo(TopProductsChart);
