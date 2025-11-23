import { useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { useTheme } from '../../context/ThemeContext';
import { format } from 'date-fns';

/**
 * Revenue & Compliance Trend Chart Component
 * Shows daily sales revenue and compliance percentage with regional averages
 */
export default function RevenueComplianceTrendChart({ revenueTrends, regionalBenchmarks }) {
  const { theme } = useTheme();
  const [selectedLines, setSelectedLines] = useState({
    storeRevenue: true,
    regionalAvgRevenue: true,
    storeCompliance: true,
    regionalAvgCompliance: true
  });

  if (!revenueTrends || revenueTrends.length === 0) {
    return (
      <div className="empty-chart-state">
        <p>No trend data available</p>
      </div>
    );
  }

  // Format data for dual-axis chart
  const chartData = revenueTrends.map((item) => ({
    date: format(new Date(item.date), 'MMM dd'),
    fullDate: item.date,
    storeRevenue: item.revenue || 0,
    regionalAvgRevenue: regionalBenchmarks?.regional_revenue || 0,
    storeCompliance: item.compliance_score || 0,
    regionalAvgCompliance: regionalBenchmarks?.regional_compliance || 0
  }));

  // Theme-dependent colors - Using distinct, accessible colors
  const chartColors = {
    text: theme === 'dark' ? '#ffffff' : '#1f2937',
    stroke: theme === 'dark' ? 'rgba(255, 255, 255, 0.3)' : 'rgba(0, 0, 0, 0.2)',
    grid: theme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)',
    tooltipBg: theme === 'dark' ? 'rgba(0, 0, 0, 0.9)' : 'rgba(255, 255, 255, 0.95)',
    tooltipBorder: theme === 'dark' ? 'rgba(255, 255, 255, 0.2)' : 'rgba(0, 0, 0, 0.1)',
    tooltipText: theme === 'dark' ? '#fff' : '#1f2937',
    // Revenue colors - Blue tones
    storeRevenue: '#2563eb',        // Bright blue (darker than before)
    regionalRevenue: '#93c5fd',     // Light blue
    // Compliance colors - Green/Emerald tones
    storeCompliance: '#059669',     // Emerald green (darker)
    regionalCompliance: '#6ee7b7'   // Light emerald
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
      return (
        <div style={{
          background: chartColors.tooltipBg,
          border: `2px solid ${chartColors.tooltipBorder}`,
          borderRadius: '12px',
          padding: '16px',
          backdropFilter: 'blur(10px)',
          boxShadow: '0 4px 12px rgba(0,0,0,0.3)'
        }}>
          <p style={{
            margin: '0 0 12px 0',
            fontWeight: '700',
            color: chartColors.tooltipText,
            fontSize: '14px',
            borderBottom: `1px solid ${chartColors.tooltipBorder}`,
            paddingBottom: '8px'
          }}>
            {data.fullDate}
          </p>

          {/* Revenue Section */}
          <div style={{ marginBottom: '12px' }}>
            <p style={{
              margin: '0 0 6px 0',
              fontSize: '11px',
              fontWeight: '600',
              color: chartColors.tooltipText,
              textTransform: 'uppercase',
              opacity: 0.7
            }}>
              💰 Revenue
            </p>
            <div style={{ fontSize: '13px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px' }}>
                <span style={{ color: chartColors.storeRevenue, fontWeight: '600', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <span style={{ fontSize: '16px' }}>●</span> Your Store
                </span>
                <span style={{ color: chartColors.tooltipText, fontWeight: '700' }}>
                  ${data.storeRevenue.toLocaleString()}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px' }}>
                <span style={{ color: chartColors.regionalRevenue, fontWeight: '600', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <span style={{ fontSize: '16px' }}>⋯</span> Regional Avg
                </span>
                <span style={{ color: chartColors.tooltipText, fontWeight: '600' }}>
                  ${data.regionalAvgRevenue.toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          {/* Compliance Section */}
          <div>
            <p style={{
              margin: '0 0 6px 0',
              fontSize: '11px',
              fontWeight: '600',
              color: chartColors.tooltipText,
              textTransform: 'uppercase',
              opacity: 0.7
            }}>
              ✓ Compliance
            </p>
            <div style={{ fontSize: '13px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px' }}>
                <span style={{ color: chartColors.storeCompliance, fontWeight: '600', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <span style={{ fontSize: '16px' }}>●</span> Your Store
                </span>
                <span style={{ color: chartColors.tooltipText, fontWeight: '700' }}>
                  {data.storeCompliance.toFixed(1)}%
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px' }}>
                <span style={{ color: chartColors.regionalCompliance, fontWeight: '600', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <span style={{ fontSize: '16px' }}>⋯</span> Regional Avg
                </span>
                <span style={{ color: chartColors.tooltipText, fontWeight: '600' }}>
                  {data.regionalAvgCompliance.toFixed(1)}%
                </span>
              </div>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <ResponsiveContainer width="100%" height={350}>
      <LineChart data={chartData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
        <XAxis
          dataKey="date"
          stroke={chartColors.stroke}
          tick={{ fill: chartColors.text, fontSize: 12 }}
        />
        {/* Left Y-Axis for Revenue */}
        <YAxis
          yAxisId="left"
          stroke={chartColors.stroke}
          tick={{ fill: chartColors.text, fontSize: 12 }}
          tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`}
          label={{
            value: 'Revenue',
            angle: -90,
            position: 'insideLeft',
            style: { fill: chartColors.text, fontSize: 12 }
          }}
        />
        {/* Right Y-Axis for Compliance % */}
        <YAxis
          yAxisId="right"
          orientation="right"
          stroke={chartColors.stroke}
          tick={{ fill: chartColors.text, fontSize: 12 }}
          tickFormatter={(value) => `${value.toFixed(0)}%`}
          domain={[0, 100]}
          label={{
            value: 'Compliance %',
            angle: 90,
            position: 'insideRight',
            style: { fill: chartColors.text, fontSize: 12 }
          }}
        />
        <Tooltip content={<CustomTooltip />} />
        <Legend
          onClick={handleLegendClick}
          wrapperStyle={{
            color: chartColors.text,
            paddingTop: '20px',
            fontSize: '13px',
            fontWeight: '600',
            cursor: 'pointer'
          }}
          iconType="line"
          iconSize={20}
          formatter={(value) => <span style={{ marginLeft: '4px' }}>{value}</span>}
        />

        {/* Revenue Lines (Left Axis) - Blue tones */}
        <Line
          yAxisId="left"
          type="monotone"
          dataKey="storeRevenue"
          name="💰 Your Store Revenue"
          stroke={chartColors.storeRevenue}
          strokeWidth={4}
          dot={{ fill: chartColors.storeRevenue, r: 5, strokeWidth: 2, stroke: '#fff' }}
          activeDot={{ r: 7 }}
          opacity={selectedLines.storeRevenue ? 1 : 0.2}
          strokeOpacity={selectedLines.storeRevenue ? 1 : 0.3}
        />
        <Line
          yAxisId="left"
          type="monotone"
          dataKey="regionalAvgRevenue"
          name="💰 Regional Avg Revenue"
          stroke={chartColors.regionalRevenue}
          strokeWidth={3}
          strokeDasharray="8 4"
          dot={{ fill: chartColors.regionalRevenue, r: 4, strokeWidth: 2, stroke: '#fff' }}
          opacity={selectedLines.regionalAvgRevenue ? 1 : 0.2}
          strokeOpacity={selectedLines.regionalAvgRevenue ? 1 : 0.3}
        />

        {/* Compliance Lines (Right Axis) - Green tones */}
        <Line
          yAxisId="right"
          type="monotone"
          dataKey="storeCompliance"
          name="✓ Your Store Compliance %"
          stroke={chartColors.storeCompliance}
          strokeWidth={4}
          dot={{ fill: chartColors.storeCompliance, r: 5, strokeWidth: 2, stroke: '#fff' }}
          activeDot={{ r: 7 }}
          opacity={selectedLines.storeCompliance ? 1 : 0.2}
          strokeOpacity={selectedLines.storeCompliance ? 1 : 0.3}
        />
        <Line
          yAxisId="right"
          type="monotone"
          dataKey="regionalAvgCompliance"
          name="✓ Regional Avg Compliance %"
          stroke={chartColors.regionalCompliance}
          strokeWidth={3}
          strokeDasharray="8 4"
          dot={{ fill: chartColors.regionalCompliance, r: 4, strokeWidth: 2, stroke: '#fff' }}
          opacity={selectedLines.regionalAvgCompliance ? 1 : 0.2}
          strokeOpacity={selectedLines.regionalAvgCompliance ? 1 : 0.3}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
