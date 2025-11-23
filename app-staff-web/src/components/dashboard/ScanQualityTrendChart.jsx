import { useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { useTheme } from '../../context/ThemeContext';

export default function ScanQualityTrendChart({ data }) {
  const { theme } = useTheme();
  const [selectedLines, setSelectedLines] = useState({ high: true, medium: true, low: true });

  if (!data || data.length === 0) {
    return (
      <div style={{
        height: '400px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: theme === 'dark' ? 'rgba(255, 255, 255, 0.6)' : 'rgba(0, 0, 0, 0.6)'
      }}>
        No scan quality trend data available
      </div>
    );
  }

  // Format data for the chart
  const chartData = data.map(item => ({
    date: new Date(item.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    high: item.high_quality || 0,
    medium: item.medium_quality || 0,
    low: item.low_quality || 0,
    avgScore: item.avg_quality_score || 0
  }));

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

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      const total = data.high + data.medium + data.low;
      return (
        <div style={{
          backgroundColor: chartColors.tooltipBg,
          backdropFilter: 'blur(8px)',
          padding: '12px 16px',
          border: `1px solid ${chartColors.tooltipBorder}`,
          borderRadius: '8px',
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)'
        }}>
          <p style={{ margin: '0 0 10px 0', fontWeight: '600', color: chartColors.tooltipText, fontSize: '13px', borderBottom: `1px solid ${chartColors.tooltipBorder}`, paddingBottom: '8px' }}>
            {data.date}
          </p>
          <p style={{ margin: '6px 0', color: 'rgba(16, 185, 129, 1)', fontSize: '12px' }}>
            <span style={{ color: theme === 'dark' ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.7)' }}>High:</span> <strong>{data.high}</strong> ({total > 0 ? Math.round(data.high / total * 100) : 0}%)
          </p>
          <p style={{ margin: '6px 0', color: 'rgba(245, 158, 11, 1)', fontSize: '12px' }}>
            <span style={{ color: theme === 'dark' ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.7)' }}>Medium:</span> <strong>{data.medium}</strong> ({total > 0 ? Math.round(data.medium / total * 100) : 0}%)
          </p>
          <p style={{ margin: '6px 0', color: 'rgba(239, 68, 68, 1)', fontSize: '12px' }}>
            <span style={{ color: theme === 'dark' ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.7)' }}>Low:</span> <strong>{data.low}</strong> ({total > 0 ? Math.round(data.low / total * 100) : 0}%)
          </p>
          <p style={{ margin: '10px 0 0 0', color: 'rgba(99, 102, 241, 1)', fontSize: '12px', borderTop: `1px solid ${chartColors.tooltipBorder}`, paddingTop: '8px' }}>
            <span style={{ color: theme === 'dark' ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.7)' }}>Avg Score:</span> <strong>{data.avgScore}</strong>/100
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <ResponsiveContainer width="100%" height={400}>
      <LineChart data={chartData} margin={{ top: 20, right: 40, left: 20, bottom: 80 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
        <XAxis
          dataKey="date"
          tick={{ fill: chartColors.text, fontSize: 11, fontFamily: 'system-ui, -apple-system, sans-serif' }}
          stroke={chartColors.stroke}
          height={40}
        />
        <YAxis
          tick={{ fill: chartColors.text, fontSize: 11, fontFamily: 'system-ui, -apple-system, sans-serif' }}
          stroke={chartColors.stroke}
          label={{ value: 'Scan Count', angle: -90, position: 'insideLeft', style: { fill: chartColors.text, fontSize: 12, fontWeight: 500, fontFamily: 'system-ui, -apple-system, sans-serif' } }}
          domain={[0, 'auto']}
        />
        <Tooltip content={<CustomTooltip />} cursor={{ stroke: chartColors.stroke, strokeWidth: 1 }} />
        <Legend
          onClick={handleLegendClick}
          wrapperStyle={{ paddingTop: '20px', cursor: 'pointer' }}
          iconType="circle"
          iconSize={10}
          formatter={(value) => <span style={{ color: chartColors.text }}>{value}</span>}
        />
        <Line
          type="monotone"
          dataKey="high"
          stroke="#10b981"
          strokeWidth={2.5}
          dot={(props) => {
            const { payload, cx, cy } = props;
            if (!payload.high || payload.high === 0) return null;
            return <circle cx={cx} cy={cy} r={4} fill="#10b981" />;
          }}
          activeDot={{ r: 6, fill: '#10b981' }}
          name="High Quality"
          connectNulls
          opacity={selectedLines.high ? 1 : 0.2}
          strokeOpacity={selectedLines.high ? 1 : 0.3}
        />
        <Line
          type="monotone"
          dataKey="medium"
          stroke="#f59e0b"
          strokeWidth={2.5}
          dot={(props) => {
            const { payload, cx, cy } = props;
            if (!payload.medium || payload.medium === 0) return null;
            return <circle cx={cx} cy={cy} r={4} fill="#f59e0b" />;
          }}
          activeDot={{ r: 6, fill: '#f59e0b' }}
          name="Medium Quality"
          connectNulls
          opacity={selectedLines.medium ? 1 : 0.2}
          strokeOpacity={selectedLines.medium ? 1 : 0.3}
        />
        <Line
          type="monotone"
          dataKey="low"
          stroke="#ef4444"
          strokeWidth={2.5}
          dot={(props) => {
            const { payload, cx, cy } = props;
            if (!payload.low || payload.low === 0) return null;
            return <circle cx={cx} cy={cy} r={4} fill="#ef4444" />;
          }}
          activeDot={{ r: 6, fill: '#ef4444' }}
          name="Low Quality"
          connectNulls
          opacity={selectedLines.low ? 1 : 0.2}
          strokeOpacity={selectedLines.low ? 1 : 0.3}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
