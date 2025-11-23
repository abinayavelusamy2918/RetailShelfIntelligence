import { useState, useEffect } from 'react';
import { Search, Filter, TrendingUp, TrendingDown } from 'lucide-react';
import './ShelfAnalytics.css';

/**
 * Shelf Analytics Component
 *
 * Displays sales performance by shelf position (Eye Level, Top, Bottom)
 * Shows aisle, shelf, position, category, units sold, and sales amount with growth indicators
 */
export default function ShelfAnalytics({ storeId, startDate, endDate, loading: parentLoading }) {
  const [shelfData, setShelfData] = useState([]);
  const [filteredData, setFilteredData] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterPosition, setFilterPosition] = useState('all');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [totals, setTotals] = useState({ total_units_sold: 0, total_sales_amount: 0 });

  // Fetch shelf analytics data
  useEffect(() => {
    if (!storeId || !startDate || !endDate) return;

    const fetchShelfAnalytics = async () => {
      setLoading(true);
      setError(null);

      try {
        const token = localStorage.getItem('access_token');
        const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

        console.log('Fetching shelf analytics:', { storeId, startDate, endDate });

        const response = await fetch(
          `${API_BASE_URL}/analytics/shelf/performance?store_id=${storeId}&start_date=${startDate}&end_date=${endDate}`,
          {
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
            }
          }
        );

        console.log('Shelf analytics response status:', response.status);

        if (!response.ok) {
          const errorText = await response.text();
          console.error('Shelf analytics error response:', errorText);
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const data = await response.json();
        console.log('Shelf analytics data:', data);

        setShelfData(data.shelf_performance || []);
        setFilteredData(data.shelf_performance || []);
        setTotals(data.totals || { total_units_sold: 0, total_sales_amount: 0 });
      } catch (err) {
        console.error('Error fetching shelf analytics:', err);
        setError(err.message);
        setShelfData([]);
        setFilteredData([]);
      } finally {
        setLoading(false);
      }
    };

    fetchShelfAnalytics();
  }, [storeId, startDate, endDate]);

  // Filter data based on search and position filter
  useEffect(() => {
    let filtered = [...shelfData];

    // Search filter
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(
        item =>
          item.aisle?.toLowerCase().includes(term) ||
          item.category?.toLowerCase().includes(term) ||
          item.position?.toLowerCase().includes(term)
      );
    }

    // Position filter
    if (filterPosition !== 'all') {
      filtered = filtered.filter(item => item.position === filterPosition);
    }

    setFilteredData(filtered);
  }, [searchTerm, filterPosition, shelfData]);

  // Get position badge class
  const getPositionBadgeClass = (position) => {
    switch (position) {
      case 'Eye Level':
        return 'position-badge eye-level';
      case 'Top':
        return 'position-badge top';
      case 'Bottom':
        return 'position-badge bottom';
      default:
        return 'position-badge';
    }
  };

  // Format currency
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2
    }).format(amount);
  };

  // Render growth indicator
  const renderGrowth = (value) => {
    if (!value || value === 0) return <span className="growth-neutral">0%</span>;

    const isPositive = value > 0;
    const icon = isPositive ? <TrendingUp size={14} /> : <TrendingDown size={14} />;
    const className = isPositive ? 'growth-positive' : 'growth-negative';

    return (
      <span className={`growth-indicator ${className}`}>
        {icon}
        {isPositive ? '+' : ''}{value}%
      </span>
    );
  };

  // Show loading state
  if (loading) {
    return (
      <div className="shelf-analytics-loading">
        <div className="spinner"></div>
        <p>Loading shelf analytics...</p>
      </div>
    );
  }

  // Show error state
  if (error) {
    return (
      <div className="shelf-analytics-container">
        <div className="shelf-analytics-error">
          <p>Error loading shelf analytics: {error}</p>
          <button
            onClick={() => window.location.reload()}
            style={{
              marginTop: '1rem',
              padding: '0.5rem 1rem',
              background: 'rgba(239, 68, 68, 0.2)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              borderRadius: '8px',
              color: 'white',
              cursor: 'pointer'
            }}
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="shelf-analytics-container">
      {/* Header with Search and Filter */}
      <div className="shelf-analytics-header">
        <div className="header-left">
          <h2 className="shelf-title">Shelf Analytics Overview</h2>
          <p className="shelf-subtitle">Sales performance by shelf position and location</p>
        </div>
      </div>

      {/* Search and Filter Bar */}
      <div className="shelf-filter-bar">
        <div className="search-box">
          <Search size={18} />
          <input
            type="text"
            placeholder="Search by Category or Position..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
          />
        </div>

        <div className="filter-group">
          <Filter size={18} />
          <select
            value={filterPosition}
            onChange={(e) => setFilterPosition(e.target.value)}
            className="filter-select"
          >
            <option value="all">All Positions</option>
            <option value="Eye Level">Eye Level</option>
            <option value="Top">Top Shelf</option>
            <option value="Bottom">Bottom Shelf</option>
          </select>
        </div>
      </div>

      {/* Analytics Table */}
      <div className="shelf-table-container">
        {filteredData.length === 0 ? (
          <div className="no-data-message">
            <p>No shelf analytics data available for the selected period.</p>
            <p className="no-data-hint">
              {searchTerm || filterPosition !== 'all'
                ? 'Try clearing your search and filters.'
                : 'Shelf analytics requires scan data with product positions and sales data. Please ensure scans have been performed and sales data is available.'}
            </p>
          </div>
        ) : (
          <table className="shelf-table">
            <thead>
              <tr>
                <th>Aisle</th>
                <th>Shelf</th>
                <th>Position</th>
                <th>Category</th>
                <th>Units Sold</th>
                <th>Sales Amount</th>
              </tr>
            </thead>
            <tbody>
              {filteredData.map((row, index) => (
                <tr key={index} className="shelf-row">
                  <td className="aisle-cell">{row.aisle || '-'}</td>
                  <td className="shelf-cell">{row.shelf || '-'}</td>
                  <td className="position-cell">
                    <span className={getPositionBadgeClass(row.position)}>
                      {row.position || '-'}
                    </span>
                  </td>
                  <td className="category-cell">{row.category || '-'}</td>
                  <td className="units-cell">
                    <div className="metric-with-growth">
                      <span className="metric-value">{row.units_sold?.toLocaleString() || 0}</span>
                      {renderGrowth(row.units_sold_change_pct)}
                    </div>
                  </td>
                  <td className="sales-cell">
                    <div className="metric-with-growth">
                      <span className="metric-value">{formatCurrency(row.sales_amount || 0)}</span>
                      {renderGrowth(row.sales_amount_change_pct)}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="total-row">
                <td colSpan="4" className="total-label">Total</td>
                <td className="total-value">{totals.total_units_sold?.toLocaleString() || 0}</td>
                <td className="total-value">{formatCurrency(totals.total_sales_amount || 0)}</td>
              </tr>
            </tfoot>
          </table>
        )}
      </div>
    </div>
  );
}
