import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { useTheme } from '../../context/ThemeContext';

export default function ResolutionTimeChart({ data, groupBy = 'store' }) {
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
        No resolution time data available
      </div>
    );
  }

  // Format data for the chart
  const chartData = data.map(item => ({
    name: item.store_name || item.group_key || 'N/A',
    hours: item.avg_resolution_hours || 0,
    count: item.completed_count || 0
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

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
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
            {payload[0].payload.name}
          </p>
          <p style={{ margin: '6px 0', color: 'rgba(99, 102, 241, 1)', fontSize: '12px' }}>
            <span style={{ color: theme === 'dark' ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.7)' }}>Avg Time:</span> <strong>{payload[0].value}</strong> hours
          </p>
          <p style={{ margin: '6px 0 0', color: chartColors.tooltipText, fontSize: '12px' }}>
            <span style={{ color: theme === 'dark' ? 'rgba(255, 255, 255, 0.6)' : 'rgba(0, 0, 0, 0.6)' }}>Completed:</span> {payload[0].payload.count} actions
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <ResponsiveContainer width="100%" height={400}>
      <BarChart data={chartData} margin={{ top: 20, right: 40, left: 20, bottom: 80 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
        <XAxis
          dataKey="name"
          tick={{ fill: chartColors.text, fontSize: 11, fontFamily: 'system-ui, -apple-system, sans-serif' }}
          stroke={chartColors.stroke}
          height={60}
        />
        <YAxis
          tick={{ fill: chartColors.text, fontSize: 11, fontFamily: 'system-ui, -apple-system, sans-serif' }}
          stroke={chartColors.stroke}
          label={{ value: 'Hours', angle: -90, position: 'insideLeft', style: { fill: chartColors.text, fontSize: 12, fontWeight: 500, fontFamily: 'system-ui, -apple-system, sans-serif' } }}
          domain={[0, 'auto']}
        />
        <Tooltip content={<CustomTooltip />} cursor={{ fill: theme === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)' }} />
        <Legend
          wrapperStyle={{ paddingTop: '20px' }}
          iconType="circle"
          iconSize={10}
          formatter={() => <span style={{ color: chartColors.text }}>Avg Resolution Time</span>}
        />
        <Bar
          dataKey="hours"
          fill="#6366f1"
          radius={[8, 8, 0, 0]}
          name="Avg Resolution Time"
          minPointSize={5}
          maxBarSize={60}
          opacity={0.9}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
