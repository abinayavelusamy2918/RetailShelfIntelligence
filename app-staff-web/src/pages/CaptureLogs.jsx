import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { format, subDays, addDays } from 'date-fns';
import { scansAPI, storeAPI, categoriesAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Check, AlertTriangle, Camera } from 'lucide-react';
import './CaptureLogs.css';

export default function CaptureLogs() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [scans, setScans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [storeId, setStoreId] = useState('');
  const [stores, setStores] = useState([]);
  const [categories, setCategories] = useState([]);
  const [category, setCategory] = useState('');
  const [dateFrom, setDateFrom] = useState(format(subDays(new Date(), 7), 'yyyy-MM-dd'));
  // Add 1 day to "to" date to include all of today (midnight tomorrow = end of today)
  const [dateTo, setDateTo] = useState(format(addDays(new Date(), 1), 'yyyy-MM-dd'));

  // Check if user can view multiple stores
  const canViewAllStores = user?.role === 'store_manager' || user?.role === 'regional_manager';

  // Initialize storeId when user becomes available
  useEffect(() => {
    if (user && !storeId) {
      const initialStoreId = user.store_id || user.store_ids?.[0];
      if (initialStoreId) {
        console.log('📍 Setting initial storeId:', initialStoreId);
        setStoreId(initialStoreId);
      }
    }
  }, [user, storeId]);

  // Load stores if user has access to multiple stores
  useEffect(() => {
    const loadStores = async () => {
      if (canViewAllStores) {
        try {
          const data = await storeAPI.getStores();
          setStores(data.stores || []);

          // Set default store if not already set
          if (!storeId && data.stores && data.stores.length > 0) {
            console.log('📍 Setting storeId from stores list:', data.stores[0].id);
            setStoreId(data.stores[0].id);
          }
        } catch (err) {
          console.error('Failed to load stores:', err);
          // Use hardcoded stores as fallback
          const fallbackStores = [
            { id: 'SG001', name: 'Singapore - Orchard' },
            { id: 'SG002', name: 'Singapore - Marina' },
            { id: 'MY001', name: 'Malaysia - KL Central' },
          ];
          setStores(fallbackStores);

          // Set first fallback store as default if no storeId
          if (!storeId) {
            console.log('📍 Setting storeId from fallback stores:', fallbackStores[0].id);
            setStoreId(fallbackStores[0].id);
          }
        }
      }
    };

    loadStores();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canViewAllStores]); // Remove 'user' to prevent infinite loop

  // Load categories when store changes
  useEffect(() => {
    const loadCategories = async () => {
      if (storeId) {
        try {
          const data = await categoriesAPI.getStoreCategories(storeId);
          setCategories(data || []);
        } catch (err) {
          console.error('Failed to load categories:', err);
          // Use fallback categories
          setCategories(['Snacks', 'Dairy', 'Beverages', 'Frozen']);
        }
      }
    };

    loadCategories();
  }, [storeId]);

  const fetchScans = useCallback(async () => {
    console.log('🔍 fetchScans called with:', { storeId, dateFrom, dateTo, category });

    try {
      setLoading(true);
      setError(null);

      const params = {
        store_id: storeId,
        from: dateFrom,
        to: dateTo,
      };

      if (category) {
        params.category = category;
      }

      console.log('📡 Calling scansAPI.getScans with params:', params);
      const data = await scansAPI.getScans(params);
      console.log('✅ Received data from API:', data);
      console.log('📊 Number of scans:', data.scans?.length || 0);
      setScans(data.scans || []);
    } catch (err) {
      console.error('❌ Error fetching scans:', err);
      setError('Failed to load capture logs. Please try again.');
      // Use mock data for demo
      setScans(generateMockScans());
    } finally {
      setLoading(false);
    }
  }, [storeId, dateFrom, dateTo, category]);

  // Fetch scans when filters change
  useEffect(() => {
    console.log('⚡ useEffect triggered - storeId:', storeId);
    if (storeId) {
      console.log('✅ storeId exists, calling fetchScans');
      fetchScans();
    } else {
      console.log('❌ No storeId, skipping fetchScans');
    }
  }, [storeId, fetchScans]);

  const handleRowClick = useCallback((scanId) => {
    navigate(`/scans/${scanId}`);
  }, [navigate]);

  const getQualityBadge = useCallback((scan) => {
    // Check quality_status field from API response
    if (scan.quality_status === 'GOOD') {
      return (
        <span className="badge badge-success">
          <Check size={14} style={{ marginRight: '4px' }} />
          Pass
        </span>
      );
    }
    return (
      <span className="badge badge-warning">
        <AlertTriangle size={14} style={{ marginRight: '4px' }} />
        Issues
      </span>
    );
  }, []);

  const getViolationCount = useCallback((scan) => {
    // Use total_violations from API response directly
    if (scan && scan.total_violations !== undefined) {
      return scan.total_violations;
    }
    // Fallback to computing from summary for mock data
    if (scan && scan.summary) {
      return (scan.summary.missing || 0) + (scan.summary.misplaced || 0) +
             (scan.summary.unexpected || 0) + (scan.summary.facings_short || 0);
    }
    return 0;
  }, []);

  const getStatusBadge = useCallback((scan) => {
    // Determine status based on action completion
    const totalActions = scan.total_actions || 0;
    const pendingActions = scan.pending_actions || 0;
    const completedActions = scan.completed_actions || 0;

    if (totalActions === 0) {
      // No actions means no issues detected
      return (
        <span className="badge badge-success">
          <Check size={14} style={{ marginRight: '4px' }} />
          Good
        </span>
      );
    }

    if (pendingActions === 0 && completedActions > 0) {
      // All actions completed
      return (
        <span className="badge badge-success">
          <Check size={14} style={{ marginRight: '4px' }} />
          Resolved
        </span>
      );
    }

    if (completedActions > 0 && pendingActions > 0) {
      // Partially completed
      return (
        <span className="badge badge-info">
          <AlertTriangle size={14} style={{ marginRight: '4px' }} />
          In Progress ({completedActions}/{totalActions})
        </span>
      );
    }

    // Has pending actions
    return (
      <span className="badge badge-warning">
        <AlertTriangle size={14} style={{ marginRight: '4px' }} />
        Needs Attention
      </span>
    );
  }, []);

  return (
    <div className="container">
      <div className="page-header">
        <h1 className="page-title">Capture Logs</h1>
        <p className="page-subtitle">
          View and filter shelf scan history
        </p>
      </div>

      {/* Filters */}
      <div className="card filters-card">
        <div className="filters-grid">
          {/* Store filter - only show for managers */}
          {canViewAllStores && stores.length > 0 && (
            <div className="filter-group">
              <label htmlFor="store">Store</label>
              <select
                id="store"
                value={storeId}
                onChange={(e) => setStoreId(e.target.value)}
                className="filter-input"
              >
                {stores.map((store) => (
                  <option key={store.id} value={store.id}>
                    {store.id} - {store.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Category filter - dynamic from database */}
          <div className="filter-group">
            <label htmlFor="category">Category</label>
            <select
              id="category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="filter-input"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Date filters */}
          <div className="filter-group">
            <label htmlFor="dateFrom">From</label>
            <input
              type="date"
              id="dateFrom"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="filter-input"
            />
          </div>

          <div className="filter-group">
            <label htmlFor="dateTo">To</label>
            <input
              type="date"
              id="dateTo"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="filter-input"
            />
          </div>
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="loading">
          <div className="spinner"></div>
        </div>
      ) : error ? (
        <div className="card">
          <div className="error-message">{error}</div>
        </div>
      ) : scans.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <Camera size={48} className="empty-state-icon" />
            <div className="empty-state-title">No scans found</div>
            <div className="empty-state-description">
              No shelf scans match your filters. Try adjusting the date range or category.
            </div>
          </div>
        </div>
      ) : (
        <div className="card scans-table-card">
          <div className="table-responsive">
            <table className="scans-table">
              <thead>
                <tr>
                  <th>Image</th>
                  <th>Scan ID</th>
                  <th>Timestamp</th>
                  <th>Category</th>
                  <th>Quality</th>
                  <th>Violations</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {scans.map((scan) => (
                  <tr
                    key={scan.scan_id}
                    onClick={() => handleRowClick(scan.scan_id)}
                    className="scan-row"
                  >
                    <td className="thumbnail-cell">
                      <img
                        src={scan.thumbnail_url || scan.image_url}
                        alt={`Scan ${scan.scan_id}`}
                        className="scan-thumbnail"
                        onLoad={(e) => {
                          console.log('✅ Image loaded successfully:', e.target.src, `(${e.target.naturalWidth}x${e.target.naturalHeight})`);
                        }}
                        onError={(e) => {
                          // Prevent infinite loop
                          if (!e.target.src.includes('placeholder')) {
                            console.error('❌ Image failed to load:', e.target.src);
                            console.error('   Scan ID:', scan.scan_id);
                            console.error('   Current URL:', window.location.href);
                            e.target.src = 'https://via.placeholder.com/80x60.png?text=No+Image';
                          }
                        }}
                      />
                    </td>
                    <td className="scan-id-cell">
                      <code>{scan.scan_id}</code>
                    </td>
                    <td>{format(new Date(scan.timestamp), 'MMM dd, yyyy HH:mm')}</td>
                    <td>
                      <span className="category-tag">{scan.category}</span>
                    </td>
                    <td>{getQualityBadge(scan)}</td>
                    <td>
                      <span className="violation-count">
                        {getViolationCount(scan)}
                      </span>
                    </td>
                    <td>
                      {getStatusBadge(scan)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="table-footer">
            <div className="table-info">
              Showing {scans.length} scan{scans.length !== 1 ? 's' : ''}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Mock data generator for demo
function generateMockScans() {
  const categories = ['Snacks', 'Dairy', 'Beverages'];
  const scans = [];

  for (let i = 0; i < 15; i++) {
    const hasViolations = Math.random() > 0.4;
    scans.push({
      scan_id: `SCN${String(i + 1).padStart(3, '0')}`,
      timestamp: new Date(Date.now() - i * 3600000).toISOString(),
      category: categories[i % categories.length],
      quality: {
        ok: Math.random() > 0.2,
        issues: Math.random() > 0.8 ? ['brightness'] : [],
      },
      summary: hasViolations ? {
        missing: Math.floor(Math.random() * 3),
        misplaced: Math.floor(Math.random() * 2),
        unexpected: Math.floor(Math.random() * 2),
        facings_short: Math.floor(Math.random() * 2),
      } : { missing: 0, misplaced: 0, unexpected: 0, facings_short: 0 },
    });
  }

  return scans;
}
