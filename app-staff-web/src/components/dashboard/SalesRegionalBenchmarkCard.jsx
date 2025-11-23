import { TrendingUp, TrendingDown } from 'lucide-react';
import './SalesRegionalBenchmarkCard.css';

export default function SalesRegionalBenchmarkCard({ data, loading }) {
  if (loading) {
    return (
      <div className="sales-benchmark-card loading">
        <div className="benchmark-header">
          <h3>Regional Performance Comparison</h3>
          <p className="benchmark-subtitle">How your store compares to regional average</p>
        </div>
        <div className="benchmark-loading">
          <div className="spinner"></div>
        </div>
      </div>
    );
  }

  if (!data || !data.store_id) {
    return null; // Don't show if no store data
  }

  const metrics = [
    {
      label: 'Revenue',
      storeValue: data.store_revenue,
      regionalValue: data.regional_revenue,
      diff: data.revenue_vs_regional,
      format: 'currency'
    },
    {
      label: 'Transactions',
      storeValue: data.store_transactions,
      regionalValue: data.regional_transactions,
      diff: data.transactions_vs_regional,
      format: 'number'
    },
    {
      label: 'Avg Transaction',
      storeValue: data.store_avg_transaction,
      regionalValue: data.regional_avg_transaction,
      diff: data.avg_transaction_vs_regional,
      format: 'currency'
    },
    {
      label: 'Units Sold',
      storeValue: data.store_units_sold,
      regionalValue: data.regional_units_sold,
      diff: data.units_vs_regional,
      format: 'number'
    }
  ];

  const formatValue = (value, format) => {
    if (format === 'currency') {
      return `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }
    return value.toLocaleString('en-US', { maximumFractionDigits: 0 });
  };

  const getPerformanceClass = (diff) => {
    if (diff > 0) return 'positive';
    if (diff < 0) return 'negative';
    return 'neutral';
  };

  return (
    <div className="sales-benchmark-card">
      <div className="benchmark-header">
        <h3>Regional Performance Comparison</h3>
        <p className="benchmark-subtitle">Your store vs regional average (last 7 days)</p>
      </div>

      <div className="benchmark-grid">
        {metrics.map((metric, idx) => {
          const performanceClass = getPerformanceClass(metric.diff);

          return (
            <div key={idx} className="benchmark-metric">
              <div className="metric-label">{metric.label}</div>

              <div className="metric-values">
                <div className="metric-store">
                  <span className="metric-value">{formatValue(metric.storeValue, metric.format)}</span>
                  <span className="metric-tag">Your Store</span>
                </div>

                <div className="metric-regional">
                  <span className="metric-value regional">{formatValue(metric.regionalValue, metric.format)}</span>
                  <span className="metric-tag">Regional Avg</span>
                </div>
              </div>

              <div className={`metric-diff ${performanceClass}`}>
                {metric.diff > 0 ? (
                  <>
                    <TrendingUp size={16} />
                    <span>{metric.diff}% above regional</span>
                  </>
                ) : metric.diff < 0 ? (
                  <>
                    <TrendingDown size={16} />
                    <span>{Math.abs(metric.diff)}% below regional</span>
                  </>
                ) : (
                  <span>On par with regional</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="benchmark-footer">
        <p className="benchmark-info">
          Regional average includes all stores in your region. Positive percentages indicate above-average performance.
        </p>
      </div>
    </div>
  );
}
