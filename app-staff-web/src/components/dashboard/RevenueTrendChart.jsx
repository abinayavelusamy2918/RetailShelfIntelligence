import React, { useMemo, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { useTheme } from '../../context/ThemeContext';

/**
 * Revenue Trend Chart Component
 * Displays daily revenue trends over the selected period
 */
function RevenueTrendChart({ data = [], loading = false }) {
  const { theme } = useTheme();
  const [selectedLines, setSelectedLines] = useState({ revenue: true, transactions: true });

  // Transform API data to chart format
  const chartData = useMemo(() => data.map(d => {
    const date = new Date(d.date);
    return {
      date: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      revenue: d.revenue,
      transactions: d.transaction_count,
      avgTransaction: d.avg_transaction_value,
      units: d.units_sold
    };
  }), [data]);

  const formatCurrency = (value) => {
    return '$' + value.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  };

  if (loading) {
    return (
      <div className="chart-container" style={{ height: '350px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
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
      <div className="chart-container" style={{ height: '350px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center', color: '#6b7280' }}>
          <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ margin: '0 auto 12px' }}>
            <line x1="18" y1="20" x2="18" y2="10"></line>
            <line x1="12" y1="20" x2="12" y2="4"></line>
            <line x1="6" y1="20" x2="6" y2="14"></line>
          </svg>
          <p style={{ margin: 0, fontSize: '14px', fontWeight: '500' }}>No revenue data available</p>
          <p style={{ margin: '4px 0 0', fontSize: '12px' }}>Sales data will appear here once generated</p>
        </div>
      </div>
    );
  }

  // Theme-dependent colors
  const chartColors = {
    text: theme === 'dark' ? '#ffffff' : '#1f2937',
    stroke: theme === 'dark' ? 'rgba(255, 255, 255, 0.3)' : 'rgba(0, 0, 0, 0.2)',
    grid: theme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)',
    tooltipBg: theme === 'dark' ? 'rgba(0, 0, 0, 0.8)' : 'rgba(255, 255, 255, 0.95)',
    tooltipBorder: theme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)',
    tooltipText: theme === 'dark' ? '#fff' : '#1f2937'
  };

  const handleLegendClick = (e) => {
    const dataKey = e.dataKey;
    setSelectedLines(prev => ({
      ...prev,
      [dataKey]: !prev[dataKey]
    }));
  };

  return (
    <div className="chart-container" style={{ height: '350px' }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 11, fill: chartColors.text }}
            stroke={chartColors.stroke}
          />
          <YAxis
            yAxisId="left"
            tick={{ fontSize: 11, fill: chartColors.text }}
            stroke={chartColors.stroke}
            tickFormatter={formatCurrency}
          />
          <YAxis
            yAxisId="right"
            orientation="right"
            tick={{ fontSize: 11, fill: chartColors.text }}
            stroke={chartColors.stroke}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: chartColors.tooltipBg,
              border: `1px solid ${chartColors.tooltipBorder}`,
              borderRadius: '6px',
              color: chartColors.tooltipText
            }}
            formatter={(value, name) => {
              if (name === 'revenue' || name === 'avgTransaction') {
                return [formatCurrency(value), name === 'revenue' ? 'Revenue' : 'Avg Transaction'];
              }
              return [value, name === 'transactions' ? 'Transactions' : 'Units Sold'];
            }}
          />
          <Legend
            onClick={handleLegendClick}
            wrapperStyle={{ fontSize: '12px', fontWeight: '500', color: chartColors.text, cursor: 'pointer' }}
            iconType="circle"
          />
          <Line
            yAxisId="left"
            type="monotone"
            dataKey="revenue"
            stroke="#3b82f6"
            strokeWidth={2}
            dot={{ r: 4, fill: '#3b82f6' }}
            activeDot={{ r: 6 }}
            name="Revenue"
            isAnimationActive={false}
            opacity={selectedLines.revenue ? 1 : 0.2}
            strokeOpacity={selectedLines.revenue ? 1 : 0.3}
          />
          <Line
            yAxisId="right"
            type="monotone"
            dataKey="transactions"
            stroke="#10b981"
            strokeWidth={2}
            dot={{ r: 4, fill: '#10b981' }}
            activeDot={{ r: 6 }}
            name="Transactions"
            isAnimationActive={false}
            opacity={selectedLines.transactions ? 1 : 0.2}
            strokeOpacity={selectedLines.transactions ? 1 : 0.3}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export default React.memo(RevenueTrendChart);
