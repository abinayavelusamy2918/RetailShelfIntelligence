import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { TrendingUp, TrendingDown, Package, Store, AlertTriangle, DollarSign, BarChart3, Target, CheckCircle } from 'lucide-react';
import ChatbotWidget from '../components/chatbot/ChatbotWidget';
import BrandInsights from '../components/brand/BrandInsights';
import './BrandDashboard.css';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export default function BrandDashboard() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [selectedBrand, setSelectedBrand] = useState('Great Grains');
  const [dateRange, setDateRange] = useState('7');
  const [activeTab, setActiveTab] = useState('overview');
  const [dashboardData, setDashboardData] = useState(null);
  const [skuData, setSkuData] = useState([]);
  const [sortBy, setSortBy] = useState('revenue');
  const [aiInsights, setAiInsights] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [shelfData, setShelfData] = useState(null);
  const [shelfLoading, setShelfLoading] = useState(false);

  // Real brands from your database
  const brands = ['Great Grains', 'Honey Bunches of Oats', 'Weet-Bix'];

  useEffect(() => {
    fetchBrandDashboard();
    fetchSkuPerformance();
    fetchBrandInsights();
  }, [selectedBrand, dateRange, sortBy]);

  useEffect(() => {
    if (activeTab === 'shelf') {
      fetchShelfAnalytics();
    }
  }, [activeTab, selectedBrand, dateRange]);

  const fetchBrandDashboard = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('access_token');
      const response = await fetch(
        `${API_BASE_URL}/brand/${encodeURIComponent(selectedBrand)}/dashboard?days=${dateRange}`,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        }
      );

      if (response.ok) {
        const data = await response.json();
        setDashboardData(data);
      } else {
        console.error('Failed to fetch brand dashboard');
      }
    } catch (error) {
      console.error('Error fetching brand dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchSkuPerformance = async () => {
    try {
      const token = localStorage.getItem('access_token');
      const response = await fetch(
        `${API_BASE_URL}/brand/${encodeURIComponent(selectedBrand)}/sku-performance?days=${dateRange}&sort_by=${sortBy}`,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        }
      );

      if (response.ok) {
        const data = await response.json();
        setSkuData(data.skus || []);
      } else {
        console.error('Failed to fetch SKU performance');
      }
    } catch (error) {
      console.error('Error fetching SKU performance:', error);
    }
  };

  const fetchBrandInsights = async () => {
    setAiLoading(true);
    try {
      const token = localStorage.getItem('access_token');
      const response = await fetch(
        `${API_BASE_URL}/brand/${encodeURIComponent(selectedBrand)}/ai-insights?days=${dateRange}`,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        }
      );

      if (response.ok) {
        const data = await response.json();
        setAiInsights(data);
      } else {
        setAiInsights({ error: 'The AI assistant could not generate insights right now. Please try again.' });
      }
    } catch (error) {
      console.error('Error fetching brand AI insights:', error);
      setAiInsights({ error: 'Something went wrong while fetching AI insights.' });
    } finally {
      setAiLoading(false);
    }
  };

  const fetchShelfAnalytics = async () => {
    setShelfLoading(true);
    try {
      const token = localStorage.getItem('access_token');
      const today = new Date();
      const startDate = new Date(today);
      startDate.setDate(today.getDate() - parseInt(dateRange));

      const response = await fetch(
        `${API_BASE_URL}/brand/${encodeURIComponent(selectedBrand)}/shelf-analytics?` +
        `start_date=${startDate.toISOString().split('T')[0]}&` +
        `end_date=${today.toISOString().split('T')[0]}`,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        }
      );

      if (response.ok) {
        const data = await response.json();
        setShelfData(data);
      } else {
        console.error('Failed to fetch shelf analytics');
        setShelfData(null);
      }
    } catch (error) {
      console.error('Error fetching shelf analytics:', error);
      setShelfData(null);
    } finally {
      setShelfLoading(false);
    }
  };

  const formatCurrency = (value) => {
    if (!value) return '$0.00';
    return `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const formatPercent = (value) => {
    if (value === null || value === undefined) return '0%';
    return `${value.toFixed(1)}%`;
  };

  const getPerformanceClass = (value) => {
    if (value > 0) return 'positive';
    if (value < 0) return 'negative';
    return 'neutral';
  };

  if (loading) {
    return (
      <div className="container">
        <div className="loading-container">
          <div className="spinner"></div>
          <p>Loading brand analytics...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="dashboard-header-container brand-dashboard-shell">
        <div className="page-header">
          <div className="header-left">
            <h1 className="page-title">Brand Analytics Dashboard</h1>
            <p className="page-subtitle">Track {selectedBrand} performance across all stores</p>
          </div>
        </div>

        <div className="global-date-filter">
          <div className="filter-group">
            <label>
              <Package size={16} style={{ marginRight: '6px' }} />
              Select Brand
            </label>
            <select
              value={selectedBrand}
              onChange={(e) => setSelectedBrand(e.target.value)}
              className="filter-input"
            >
              {brands.map((brand) => (
                <option key={brand} value={brand}>
                  {brand}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-group">
            <label>
              <BarChart3 size={16} style={{ marginRight: '6px' }} />
              Time Period
            </label>
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="filter-input"
            >
              <option value="7">Last 7 days</option>
              <option value="14">Last 14 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
            </select>
          </div>
        </div>
      </div>

      {/* Brand Insights - Always Visible */}
      <BrandInsights
        loading={aiLoading}
        insights={aiInsights}
        brandName={selectedBrand}
      />

      {/* KPI Cards Grid - Always Visible */}
      <div className="kpi-grid brand-manager-bg">
        <div className="kpi-card">
          <div className="kpi-header">
            <div className="kpi-icon" style={{ background: 'linear-gradient(135deg, #e11d48 0%, #f43f5e 100%)' }}>
              <DollarSign size={24} />
            </div>
            <div style={{ flex: 1 }}>
              <div className="kpi-title">Total Revenue</div>
            </div>
          </div>
          <div className="kpi-value">{formatCurrency(dashboardData?.summary_metrics?.total_revenue || 0)}</div>
          <div className={`kpi-change trend-${getPerformanceClass(5.2)}`}>
            <TrendingUp size={16} />
            <span>+5.2%</span>
            <span className="kpi-change-label">vs last period</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <div className="kpi-icon" style={{ background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)' }}>
              <Package size={24} />
            </div>
            <div style={{ flex: 1 }}>
              <div className="kpi-title">Share of Shelf</div>
            </div>
          </div>
          <div className="kpi-value">{formatPercent(dashboardData?.summary_metrics?.share_of_shelf_pct || 0)}</div>
          <div className={`kpi-change trend-${getPerformanceClass(1.3)}`}>
            <TrendingUp size={16} />
            <span>+1.3%</span>
            <span className="kpi-change-label">vs last period</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <div className="kpi-icon" style={{ background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)' }}>
              <CheckCircle size={24} />
            </div>
            <div style={{ flex: 1 }}>
              <div className="kpi-title">Restock Compliance</div>
            </div>
          </div>
          <div className="kpi-value">{formatPercent(dashboardData?.summary_metrics?.restock_compliance_pct || 0)}</div>
          <div className={`kpi-change trend-${getPerformanceClass(2.3)}`}>
            <TrendingUp size={16} />
            <span>+2.3%</span>
            <span className="kpi-change-label">vs last period</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <div className="kpi-icon" style={{ background: 'linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)' }}>
              <Target size={24} />
            </div>
            <div style={{ flex: 1 }}>
              <div className="kpi-title">Planogram Compliance</div>
            </div>
          </div>
          <div className="kpi-value">{formatPercent(dashboardData?.summary_metrics?.planogram_compliance_pct || 0)}</div>
          <div className={`kpi-change trend-${getPerformanceClass(1.5)}`}>
            <TrendingUp size={16} />
            <span>+1.5%</span>
            <span className="kpi-change-label">vs last period</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <div className="kpi-icon" style={{ background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)' }}>
              <AlertTriangle size={24} />
            </div>
            <div style={{ flex: 1 }}>
              <div className="kpi-title">Out of Stock Rate</div>
            </div>
          </div>
          <div className="kpi-value">{formatPercent(dashboardData?.summary_metrics?.oos_rate_pct || 0)}</div>
          <div className={`kpi-change trend-${getPerformanceClass(0.5)}`}>
            <TrendingUp size={16} />
            <span>Improved 0.5%</span>
            <span className="kpi-change-label">vs last period</span>
          </div>
        </div>
      </div>

      {/* Tabs and Content Container */}
      <div className="dashboard-tabs-container">
        {/* Tabs */}
        <div className="dashboard-tabs">
          <button
            className={`tab ${activeTab === 'overview' ? 'tab-active' : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            <BarChart3 size={18} />
            Overview
          </button>
          <button
            className={`tab ${activeTab === 'shelf' ? 'tab-active' : ''}`}
            onClick={() => setActiveTab('shelf')}
          >
            <Package size={18} />
            Shelf Analytics
          </button>
        </div>

        {/* Dashboard Content - Tab-Specific Content */}
        <div className="dashboard-content">
          {/* Tab-Specific Content */}
          {activeTab === 'overview' && (
            <>
              {/* Store Performance Section */}
              <div className="card">
        <div className="section-header">
          <h2 className="section-title">Store Performance</h2>
          <p className="section-subtitle">Top and bottom performing stores for {selectedBrand}</p>
        </div>

        <div className="store-performance-grid">
          {/* Top Performers */}
          <div className="performance-column">
            <h3 className="column-title top">
              <TrendingUp size={18} />
              Top Performers
            </h3>
            <div className="stores-list">
              {dashboardData?.top_performing_stores?.slice(0, 5).map((store, idx) => (
                <div
                  key={idx}
                  className="store-row top clickable"
                  onClick={() => console.log('Navigate to store:', store.store_id)}
                >
                  <div className="store-info">
                    <span className="store-rank">#{idx + 1}</span>
                    <div>
                      <p className="store-name">{store.store_name}</p>
                      <p className="store-id">{store.store_id}</p>
                    </div>
                    {store.oos_rate > 10 && (
                      <span className="oos-badge warning">OOS {store.oos_rate.toFixed(1)}%</span>
                    )}
                  </div>
                  <div className="store-metrics">
                    <div className="metric-item">
                      <span className="metric-label">Revenue (7d)</span>
                      <span className="metric-value">{formatCurrency(store.revenue_7d || 0)}</span>
                    </div>
                    <div className="metric-item">
                      <span className="metric-label">Compliance</span>
                      <span className="metric-value success">{formatPercent(store.compliance_score || 0)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Bottom Performers */}
          <div className="performance-column">
            <h3 className="column-title bottom">
              <TrendingDown size={18} />
              Needs Attention
            </h3>
            <div className="stores-list">
              {dashboardData?.bottom_performing_stores?.slice(0, 5).map((store, idx) => (
                <div
                  key={idx}
                  className="store-row bottom clickable"
                  onClick={() => console.log('Navigate to store:', store.store_id)}
                >
                  <div className="store-info">
                    <span className="store-rank warning">!</span>
                    <div>
                      <p className="store-name">{store.store_name}</p>
                      <p className="store-id">{store.store_id}</p>
                    </div>
                    {store.oos_rate > 10 && (
                      <span className="oos-badge danger">OOS {store.oos_rate.toFixed(1)}%</span>
                    )}
                  </div>
                  <div className="store-metrics">
                    <div className="metric-item">
                      <span className="metric-label">Revenue</span>
                      <span className="metric-value">{formatCurrency(store.revenue_7d || 0)}</span>
                    </div>
                    <div className="metric-item">
                      <span className="metric-label">Compliance</span>
                      <span className="metric-value warning">{formatPercent(store.compliance_score)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* SKU Performance Table */}
      <div className="card">
        <div className="section-header">
          <div>
            <h2 className="section-title">SKU Performance</h2>
            <p className="section-subtitle">Product-level metrics for {selectedBrand}</p>
          </div>
          <div className="filter-group">
            <label>Sort by</label>
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="filter-input">
              <option value="revenue">Revenue</option>
              <option value="facing_loss">Facing Loss</option>
              <option value="oos_pct">OOS %</option>
            </select>
          </div>
        </div>

        <div className="table-container">
          <table className="sku-table">
            <thead>
              <tr>
                <th>SKU Name</th>
                <th>Expected Facings</th>
                <th>Actual Facings</th>
                <th>Facing Loss</th>
                <th>OOS %</th>
                <th>Price Accuracy</th>
                <th>Revenue (7d)</th>
              </tr>
            </thead>
            <tbody>
              {skuData.slice(0, 10).map((sku, idx) => {
                const hasIssue = sku.oos_pct > 15 || sku.price_accuracy_pct < 95;
                return (
                  <tr key={idx} className={hasIssue ? 'row-warning' : ''}>
                    <td className="sku-name">{sku.sku_name}</td>
                    <td>{sku.expected_facings}</td>
                    <td>{sku.actual_facings}</td>
                    <td className={sku.facing_loss > 0 ? 'text-warning' : ''}>{sku.facing_loss}</td>
                    <td className={sku.oos_pct > 15 ? 'text-danger' : ''}>{sku.oos_pct.toFixed(1)}%</td>
                    <td className={sku.price_accuracy_pct < 95 ? 'text-danger' : 'text-success'}>
                      {sku.price_accuracy_pct.toFixed(1)}%
                    </td>
                    <td className="text-bold">{formatCurrency(sku.revenue_7d)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Charts Grid: Competitor Share & Violation Breakdown */}
      <div className="charts-grid">
        {/* Competitor Share of Shelf */}
        <div className="card">
          <div className="section-header">
            <h2 className="section-title">Share of Shelf</h2>
            <p className="section-subtitle">Comparison with competitors</p>
          </div>
          <div className="chart-content">
            {dashboardData?.competitor_shelf_share?.map((competitor, idx) => {
              const isCurrentBrand = competitor.brand_name === selectedBrand;
              const maxShare = Math.max(...(dashboardData?.competitor_shelf_share?.map(c => c.avg_share_of_shelf_pct) || [0]));
              const barWidth = (competitor.avg_share_of_shelf_pct / maxShare) * 100;

              return (
                <div key={idx} className="horizontal-bar-item">
                  <div className="bar-label">{competitor.brand_name}</div>
                  <div className="bar-container">
                    <div
                      className={`bar ${isCurrentBrand ? 'bar-primary' : 'bar-secondary'}`}
                      style={{ width: `${barWidth}%` }}
                    >
                      <span className="bar-value">{competitor.avg_share_of_shelf_pct.toFixed(1)}%</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Violation Breakdown */}
        <div className="card">
          <div className="section-header">
            <h2 className="section-title">What's Hurting Compliance?</h2>
            <p className="section-subtitle">Violation breakdown</p>
          </div>
          <div className="chart-content">
            <div className="donut-chart">
              {Object.entries(dashboardData?.violation_breakdown || {}).map(([key, value], idx) => {
                if (value === 0) return null;
                const colors = ['#ef4444', '#f59e0b', '#8b5cf6', '#3b82f6', '#6b7280'];
                const labels = {
                  missing_sku_pct: 'Missing SKU',
                  facing_loss_pct: 'Facing Loss',
                  misplaced_sku_pct: 'Misplaced',
                  price_mismatch_pct: 'Price Mismatch',
                  other_pct: 'Other'
                };

                return (
                  <div key={key} className="donut-item">
                    <div className="donut-color" style={{ backgroundColor: colors[idx] }}></div>
                    <div className="donut-label">{labels[key]}</div>
                    <div className="donut-value">{value}%</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Performance Trends - 4 Mini Charts */}
      <div className="card">
        <div className="section-header">
          <h2 className="section-title">Performance Trends</h2>
          <p className="section-subtitle">Key metrics over time ({dateRange} days)</p>
        </div>

        <div className="mini-charts-grid">
          {/* Share of Shelf Trend */}
          <div className="mini-chart">
            <h4 className="mini-chart-title">Share of Shelf</h4>
            <div className="sparkline">
              {dashboardData?.trends?.map((point, idx) => {
                const value = point.avg_share || 0;
                const maxValue = Math.max(...(dashboardData?.trends?.map(p => p.avg_share || 0) || [1]));
                const height = (value / maxValue) * 100;
                return (
                  <div key={idx} className="sparkline-bar" style={{ height: `${height}%` }}></div>
                );
              })}
            </div>
            <div className="mini-chart-value">{formatPercent(dashboardData?.summary_metrics?.share_of_shelf_pct || 0)}</div>
          </div>

          {/* Compliance Trend */}
          <div className="mini-chart">
            <h4 className="mini-chart-title">Compliance Score</h4>
            <div className="sparkline">
              {dashboardData?.trends?.map((point, idx) => {
                const value = point.avg_compliance || 0;
                const height = value;
                const isAboveTarget = value >= 95;
                return (
                  <div
                    key={idx}
                    className={`sparkline-bar ${isAboveTarget ? 'bar-success' : 'bar-warning'}`}
                    style={{ height: `${height}%` }}
                  ></div>
                );
              })}
            </div>
            <div className="mini-chart-value">{formatPercent(dashboardData?.summary_metrics?.compliance_score_pct || 0)}</div>
            <div className="mini-chart-subtitle">Target: 95%</div>
          </div>

          {/* OOS Rate Trend */}
          <div className="mini-chart">
            <h4 className="mini-chart-title">Out of Stock Rate</h4>
            <div className="sparkline">
              {dashboardData?.trends?.map((point, idx) => {
                const value = point.avg_oos || 0;
                const maxValue = Math.max(...(dashboardData?.trends?.map(p => p.avg_oos || 0) || [1]));
                const height = (value / maxValue) * 100;
                return (
                  <div key={idx} className="sparkline-bar bar-danger" style={{ height: `${height}%` }}></div>
                );
              })}
            </div>
            <div className="mini-chart-value">{formatPercent(dashboardData?.summary_metrics?.oos_rate_pct || 0)}</div>
          </div>

          {/* Revenue Trend */}
          <div className="mini-chart">
            <h4 className="mini-chart-title">Revenue</h4>
            <div className="sparkline">
              {dashboardData?.trends?.map((point, idx) => {
                const value = point.revenue || 0;
                const maxValue = Math.max(...(dashboardData?.trends?.map(p => p.revenue || 0) || [1]));
                const height = (value / maxValue) * 100;
                return (
                  <div key={idx} className="sparkline-bar bar-primary" style={{ height: `${height}%` }}></div>
                );
              })}
            </div>
            <div className="mini-chart-value">{formatCurrency(dashboardData?.summary_metrics?.total_revenue || 0)}</div>
          </div>
        </div>
      </div>
            </>
          )}

          {activeTab === 'shelf' && (
            <>
              <div className="shelf-analytics-content">
            {shelfLoading ? (
              <div className="loading-container">
                <div className="spinner"></div>
                <p>Loading shelf analytics...</p>
              </div>
            ) : shelfData ? (
              <>
                {/* Shelf Position Summary */}
                <div className="card" style={{ marginBottom: 'var(--spacing-2xl)' }}>
                  <div className="section-header">
                    <h2 className="section-title">Shelf Position Performance</h2>
                    <p className="section-subtitle">
                      Sales performance by shelf position for {selectedBrand}
                    </p>
                  </div>

                  <div className="position-summary-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 'var(--spacing-xl)', marginTop: 'var(--spacing-xl)' }}>
                    {shelfData.position_summary?.map((pos) => (
                      <div key={pos.position} className="kpi-card">
                        <div className="kpi-header">
                          <div className="kpi-title">{pos.position}</div>
                        </div>
                        <div className="kpi-value">{formatCurrency(pos.total_sales_amount || 0)}</div>
                        <div style={{ fontSize: 'var(--text-sm)', color: 'rgba(255, 255, 255, 0.7)', marginTop: 'var(--spacing-sm)' }}>
                          {pos.total_units_sold?.toLocaleString()} units sold
                        </div>
                        <div style={{ fontSize: 'var(--text-xs)', color: 'rgba(255, 255, 255, 0.6)', marginTop: 'var(--spacing-xs)' }}>
                          Across {pos.shelf_count} shelf sections
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Detailed Shelf Performance Table */}
                <div className="card">
                  <div className="section-header">
                    <h2 className="section-title">Detailed Shelf Analytics</h2>
                    <p className="section-subtitle">
                      Performance breakdown by aisle, shelf, and position
                    </p>
                  </div>

                  <div style={{ overflowX: 'auto', marginTop: 'var(--spacing-xl)' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                      <thead>
                        <tr style={{ borderBottom: '2px solid rgba(255, 255, 255, 0.1)', color: 'rgba(255, 255, 255, 0.9)' }}>
                          <th style={{ padding: 'var(--spacing-md)', textAlign: 'left' }}>Aisle</th>
                          <th style={{ padding: 'var(--spacing-md)', textAlign: 'left' }}>Shelf</th>
                          <th style={{ padding: 'var(--spacing-md)', textAlign: 'left' }}>Position</th>
                          <th style={{ padding: 'var(--spacing-md)', textAlign: 'left' }}>Category</th>
                          <th style={{ padding: 'var(--spacing-md)', textAlign: 'right' }}>Units Sold</th>
                          <th style={{ padding: 'var(--spacing-md)', textAlign: 'right' }}>Revenue</th>
                          <th style={{ padding: 'var(--spacing-md)', textAlign: 'right' }}>Units Growth</th>
                          <th style={{ padding: 'var(--spacing-md)', textAlign: 'right' }}>Sales Growth</th>
                        </tr>
                      </thead>
                      <tbody>
                        {shelfData.shelf_performance?.map((item, idx) => (
                          <tr key={idx} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
                            <td style={{ padding: 'var(--spacing-md)', color: 'rgba(255, 255, 255, 0.9)' }}>{item.aisle}</td>
                            <td style={{ padding: 'var(--spacing-md)', color: 'rgba(255, 255, 255, 0.8)' }}>{item.shelf}</td>
                            <td style={{ padding: 'var(--spacing-md)' }}>
                              <span style={{
                                padding: 'var(--spacing-xs) var(--spacing-sm)',
                                borderRadius: 'var(--radius-sm)',
                                fontSize: 'var(--text-xs)',
                                backgroundColor: item.position === 'Eye Level' ? 'rgba(16, 185, 129, 0.2)' :
                                                item.position === 'Top' ? 'rgba(59, 130, 246, 0.2)' :
                                                'rgba(245, 158, 11, 0.2)',
                                color: item.position === 'Eye Level' ? '#10b981' :
                                      item.position === 'Top' ? '#3b82f6' :
                                      '#f59e0b'
                              }}>
                                {item.position}
                              </span>
                            </td>
                            <td style={{ padding: 'var(--spacing-md)', color: 'rgba(255, 255, 255, 0.7)' }}>{item.category}</td>
                            <td style={{ padding: 'var(--spacing-md)', textAlign: 'right', color: 'rgba(255, 255, 255, 0.9)' }}>
                              {item.units_sold?.toLocaleString()}
                            </td>
                            <td style={{ padding: 'var(--spacing-md)', textAlign: 'right', color: 'rgba(255, 255, 255, 0.9)' }}>
                              {formatCurrency(item.sales_amount)}
                            </td>
                            <td style={{ padding: 'var(--spacing-md)', textAlign: 'right', color: item.units_sold_change_pct > 0 ? '#10b981' : item.units_sold_change_pct < 0 ? '#ef4444' : 'rgba(255, 255, 255, 0.7)' }}>
                              {item.units_sold_change_pct > 0 ? '+' : ''}{item.units_sold_change_pct}%
                            </td>
                            <td style={{ padding: 'var(--spacing-md)', textAlign: 'right', color: item.sales_amount_change_pct > 0 ? '#10b981' : item.sales_amount_change_pct < 0 ? '#ef4444' : 'rgba(255, 255, 255, 0.7)' }}>
                              {item.sales_amount_change_pct > 0 ? '+' : ''}{item.sales_amount_change_pct}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            ) : (
              <div className="card" style={{ textAlign: 'center', padding: 'var(--spacing-3xl)' }}>
                <p style={{ color: 'rgba(255, 255, 255, 0.6)' }}>
                  No shelf analytics data available for this brand.
                </p>
              </div>
            )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* AI Chatbot Widget - Fixed floating button */}
      <ChatbotWidget
        endpoint={`${API_BASE_URL}/brand/${encodeURIComponent(selectedBrand)}/chat`}
        contextKey={selectedBrand}
        title="Brand AI Assistant"
        subtitle="Understands your brand analytics"
        welcomeMessage={`👋 I'm your AI co-pilot for ${selectedBrand}. I know the numbers on this brand dashboard and the underlying DB data. Ask me to explain trends, compare stores, or suggest actions to grow revenue.`}
        welcomeSuggestions={[
          "Summarize this brand's performance",
          "Which stores need attention?",
          "How much revenue am I losing to OOS?",
          "Show me SKU performance issues"
        ]}
        placeholder="Ask about brand performance, compliance, OOS, shelf share..."
        ariaLabel="Open Brand AI Assistant"
      />
    </div>
  );
}
