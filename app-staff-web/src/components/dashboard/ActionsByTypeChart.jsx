import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell } from 'recharts';

const COLORS = {
  RESTOCK: '#3b82f6',
  MOVE: '#8b5cf6',
  REMOVE_OR_RELOCATE: '#ef4444',
  ADD_FACINGS: '#10b981',
  REPRINT_LABEL: '#f59e0b'
};

export default function ActionsByTypeChart({ data, onClick }) {
  const handleBarClick = (entry) => {
    console.log('🔍 Bar clicked, entry:', entry);
    if (onClick && entry && entry.typeKey) {
      console.log('✅ Extracted typeKey:', entry.typeKey);
      onClick(entry.typeKey);
    } else {
      console.log('❌ Bar click data structure not as expected:', entry);
    }
  };

  return (
    <div style={{ width: '100%', height: 300 }}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis
            dataKey="type"
            tick={{ fontSize: 12, fill: '#6b7280' }}
            tickLine={{ stroke: '#e5e7eb' }}
          />
          <YAxis
            tick={{ fontSize: 12, fill: '#6b7280' }}
            tickLine={{ stroke: '#e5e7eb' }}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'white',
              border: '1px solid #e5e7eb',
              borderRadius: '8px',
              boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)'
            }}
            cursor={{ fill: 'rgba(59, 130, 246, 0.1)' }}
          />
          <Legend wrapperStyle={{ fontSize: '13px' }} />
          <Bar
            dataKey="count"
            name="Actions"
            radius={[8, 8, 0, 0]}
            onClick={handleBarClick}
            style={{ cursor: onClick ? 'pointer' : 'default' }}
          >
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={COLORS[entry.typeKey] || '#6b7280'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
