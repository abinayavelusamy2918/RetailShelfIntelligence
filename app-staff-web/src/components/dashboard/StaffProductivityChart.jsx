import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { useTheme } from '../../context/ThemeContext';
import { Award } from 'lucide-react';

export default function StaffProductivityChart({ data }) {
  const { theme } = useTheme();

  if (!data || data.length === 0) {
    return (
      <div style={{
        height: '300px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: theme === 'dark' ? 'white' : '#1f2937'
      }}>
        No staff productivity data available
      </div>
    );
  }

  // Sort by completed actions and take top 10
  const topStaff = [...data]
    .sort((a, b) => (b.completed_actions || 0) - (a.completed_actions || 0))
    .slice(0, 10);

  // Format data for the chart
  const chartData = topStaff.map((item, index) => ({
    rank: index + 1,
    userId: item.user_id || 'Unknown',
    displayName: `Staff ${item.user_id?.slice(-4) || 'N/A'}`,
    completed: item.completed_actions || 0,
    avgHours: item.avg_resolution_hours || 0,
    isTopPerformer: index === 0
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
      const data = payload[0].payload;
      return (
        <div style={{
          backgroundColor: chartColors.tooltipBg,
          padding: '12px',
          border: `1px solid ${chartColors.tooltipBorder}`,
          borderRadius: '6px',
          boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', marginBottom: '8px' }}>
            <p style={{ margin: 0, fontWeight: '600', color: chartColors.tooltipText }}>
              {data.displayName}
            </p>
            {data.isTopPerformer && (
              <Award size={16} style={{ marginLeft: '6px', color: '#fbbf24' }} />
            )}
          </div>
          <p style={{ margin: '4px 0', color: '#10b981', fontSize: '14px' }}>
            Completed: <strong>{data.completed}</strong> actions
          </p>
          <p style={{ margin: '4px 0', color: '#6366f1', fontSize: '14px' }}>
            Avg Time: <strong>{data.avgHours}</strong> hours
          </p>
          <p style={{ margin: '4px 0', color: theme === 'dark' ? '#9ca3af' : '#64748b', fontSize: '12px' }}>
            Rank: #{data.rank}
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div>
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={chartData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
          <XAxis
            dataKey="displayName"
            tick={{ fill: chartColors.text, fontSize: 12 }}
            stroke={chartColors.stroke}
            angle={-45}
            textAnchor="end"
            height={80}
          />
          <YAxis
            yAxisId="left"
            tick={{ fill: chartColors.text, fontSize: 12 }}
            stroke={chartColors.stroke}
            label={{ value: 'Actions Completed', angle: -90, position: 'insideLeft', style: { fill: chartColors.text } }}
          />
          <YAxis
            yAxisId="right"
            orientation="right"
            tick={{ fill: chartColors.text, fontSize: 12 }}
            stroke={chartColors.stroke}
            label={{ value: 'Avg Hours', angle: 90, position: 'insideRight', style: { fill: chartColors.text } }}
          />
          <Tooltip content={<CustomTooltip />} />
          <Legend wrapperStyle={{ paddingTop: '10px', color: chartColors.text }} />
          <Bar
            yAxisId="left"
            dataKey="completed"
            fill="#10b981"
            radius={[6, 6, 0, 0]}
            name="Actions Completed"
          />
          <Bar
            yAxisId="right"
            dataKey="avgHours"
            fill="#6366f1"
            radius={[6, 6, 0, 0]}
            name="Avg Resolution Time (hrs)"
          />
        </BarChart>
      </ResponsiveContainer>

      {chartData.length > 0 && chartData[0].isTopPerformer && (
        <div style={{
          marginTop: '16px',
          padding: '12px',
          backgroundColor: theme === 'dark' ? 'rgba(251, 191, 36, 0.1)' : '#fef3c7',
          borderRadius: '8px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          border: theme === 'dark' ? '1px solid rgba(251, 191, 36, 0.3)' : 'none'
        }}>
          <Award size={20} style={{ color: '#f59e0b' }} />
          <span style={{ fontSize: '14px', color: theme === 'dark' ? '#fbbf24' : '#92400e' }}>
            <strong>{chartData[0].displayName}</strong> is the top performer with {chartData[0].completed} completed actions!
          </span>
        </div>
      )}
    </div>
  );
}
