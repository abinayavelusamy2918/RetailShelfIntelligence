import React, { useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell } from 'recharts';
import { useTheme } from '../../context/ThemeContext';

// Vibrant color palette for violation types
const COLORS = {
  misaligned: '#F43F5E',           // Rose
  out_of_stock: '#FB923C',         // Orange
  overstocked: '#60A5FA',          // Sky blue
  wrong_location: '#A78BFA',       // Purple
  damaged: '#F472B6',              // Pink
  expired: '#EF4444',              // Red
  low: '#34D399',                  // Emerald
  medium: '#FBBF24',               // Amber
  high: '#F87171',                 // Light red
  excess_quantity: '#14B8A6',      // Teal
  insufficient_quantity: '#FB7185' // Pink-red
};

function ViolationBreakdownChart({ data, groupBy = 'type' }) {
  const { theme } = useTheme();

  if (!data || data.length === 0) {
    return (
      <div style={{
        height: '400px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: theme === 'dark' ? 'rgba(255, 255, 255, 0.6)' : 'rgba(0, 0, 0, 0.6)'
      }}>
        No violation breakdown data available
      </div>
    );
  }

  // Format data for the chart with useMemo
  const chartData = useMemo(() => data.map(item => ({
    name: item.store_name || item.group_key || 'Unknown',
    count: item.count || 0,
    percentage: item.percentage || 0
  })), [data]);

  const getColor = (name) => {
    const lowerName = name.toLowerCase().replace(/\s+/g, '_');
    return COLORS[lowerName] || '#64748b';
  };

  // Format label to add spaces between words
  const formatLabel = (value) => {
    return value.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  };

  // Theme-dependent colors
  const chartColors = {
    text: theme === 'dark' ? '#ffffff' : '#1f2937',
    stroke: theme === 'dark' ? 'rgba(255, 255, 255, 0.3)' : 'rgba(0, 0, 0, 0.2)',
    grid: theme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)',
    tooltipBg: theme === 'dark' ? 'rgba(0, 0, 0, 0.8)' : 'rgba(255, 255, 255, 0.95)',
    tooltipBorder: theme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)',
    tooltipText: theme === 'dark' ? '#fff' : '#1f2937'
  };

  return (
    <ResponsiveContainer width="100%" height={400}>
      <BarChart data={chartData} margin={{ top: 20, right: 40, left: 20, bottom: 80 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
        <XAxis
          dataKey="name"
          tick={<CustomXAxisTick theme={theme} />}
          stroke={chartColors.stroke}
          angle={0}
          textAnchor="middle"
          height={80}
          interval={0}
        />
        <YAxis
          tick={{ fill: chartColors.text, fontSize: 11, fontFamily: 'system-ui, -apple-system, sans-serif' }}
          stroke={chartColors.stroke}
          label={{ value: 'Count', angle: -90, position: 'insideLeft', style: { fill: chartColors.text, fontSize: 12, fontWeight: 500, fontFamily: 'system-ui, -apple-system, sans-serif' } }}
          domain={[0, 'auto']}
        />
        <Tooltip content={<CustomTooltip theme={theme} />} cursor={{ fill: theme === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)' }} />
        <Legend
          wrapperStyle={{ paddingTop: '20px' }}
          iconType="circle"
          iconSize={10}
          formatter={() => <span style={{ color: chartColors.text }}>Violations</span>}
        />
        <Bar
          dataKey="count"
          radius={[8, 8, 0, 0]}
          name="Violations"
          minPointSize={3}
          maxBarSize={60}
          isAnimationActive={false}
        >
          {chartData.map((entry, index) => (
            <Cell key={`cell-${index}`} fill={getColor(entry.name)} opacity={0.95} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

// Helper function for colors
const getColor = (name) => {
  const lowerName = name.toLowerCase().replace(/\s+/g, '_');
  return COLORS[lowerName] || '#64748b';
};

// Custom X-Axis Tick with multi-line support
const CustomXAxisTick = ({ x, y, payload, theme }) => {
  const formatLabel = (value) => {
    return value.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  };

  const text = formatLabel(payload.value);
  const words = text.split(' ');

  // Split into lines (max 2 words per line for better readability)
  const lines = [];
  for (let i = 0; i < words.length; i += 2) {
    lines.push(words.slice(i, i + 2).join(' '));
  }

  const textColor = theme === 'dark' ? 'rgba(255, 255, 255, 0.85)' : 'rgba(0, 0, 0, 0.85)';

  return (
    <g transform={`translate(${x},${y})`}>
      {lines.map((line, index) => (
        <text
          key={index}
          x={0}
          y={0}
          dy={index * 14 + 10}
          textAnchor="middle"
          fill={textColor}
          fontSize="11"
          fontFamily="system-ui, -apple-system, sans-serif"
          fontWeight="500"
        >
          {line}
        </text>
      ))}
    </g>
  );
};

// Move CustomTooltip outside component
const CustomTooltip = ({ active, payload, theme }) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      const isDark = theme === 'dark';
      const tooltipBg = isDark ? 'rgba(0, 0, 0, 0.85)' : 'rgba(255, 255, 255, 0.95)';
      const tooltipBorder = isDark ? 'rgba(255, 255, 255, 0.15)' : 'rgba(0, 0, 0, 0.1)';
      const tooltipText = isDark ? 'white' : '#1f2937';

      return (
        <div style={{
          backgroundColor: tooltipBg,
          backdropFilter: 'blur(8px)',
          padding: '12px 16px',
          border: `1px solid ${tooltipBorder}`,
          borderRadius: '8px',
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)'
        }}>
          <p style={{ margin: '0 0 10px 0', fontWeight: '600', color: tooltipText, fontSize: '13px', borderBottom: `1px solid ${tooltipBorder}`, paddingBottom: '8px' }}>
            {data.name}
          </p>
          <p style={{ margin: '6px 0', color: getColor(data.name), fontSize: '12px' }}>
            <span style={{ color: isDark ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.7)' }}>Count:</span> <strong>{data.count}</strong>
          </p>
          <p style={{ margin: '6px 0 0', color: tooltipText, fontSize: '12px' }}>
            <span style={{ color: isDark ? 'rgba(255, 255, 255, 0.6)' : 'rgba(0, 0, 0, 0.6)' }}>Percentage:</span> <strong>{data.percentage}%</strong>
          </p>
        </div>
      );
    }
    return null;
};

export default React.memo(ViolationBreakdownChart);
