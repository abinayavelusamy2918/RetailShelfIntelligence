import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { useTheme } from '../../context/ThemeContext';
import { STORE_PERFORMANCE_COLORS } from '../../constants/chartColors';

export default function StorePerformanceChart({ data }) {
  const { theme } = useTheme();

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
    <div style={{ width: '100%', height: 300 }}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
          <XAxis
            dataKey="store"
            tick={{ fontSize: 12, fill: chartColors.text, fontWeight: 500 }}
            tickLine={{ stroke: chartColors.stroke }}
            stroke={chartColors.stroke}
          />
          <YAxis
            tick={{ fontSize: 12, fill: chartColors.text, fontWeight: 500 }}
            tickLine={{ stroke: chartColors.stroke }}
            stroke={chartColors.stroke}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: chartColors.tooltipBg,
              border: `1px solid ${chartColors.tooltipBorder}`,
              borderRadius: '8px',
              boxShadow: '0 4px 12px rgba(0, 0, 0, 0.2)',
              color: chartColors.tooltipText
            }}
          />
          <Legend wrapperStyle={{ fontSize: '14px', color: chartColors.text, fontWeight: 600 }} />
          <Bar
            dataKey="compliance"
            fill={STORE_PERFORMANCE_COLORS.compliance}
            name="Compliance Score"
            radius={[8, 8, 0, 0]}
          />
          <Bar
            dataKey="violations"
            fill={STORE_PERFORMANCE_COLORS.violations}
            name="Violations"
            radius={[8, 8, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
