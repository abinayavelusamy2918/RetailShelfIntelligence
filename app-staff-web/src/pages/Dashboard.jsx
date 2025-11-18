import { useState, useEffect } from 'react';
import { format, subDays } from 'date-fns';
import { Activity, AlertTriangle, CheckCircle, TrendingUp, BarChart3, Calendar, ClipboardList, Info, X } from 'lucide-react';
import KPICard from '../components/dashboard/KPICard';
import ActionsTrendChart from '../components/dashboard/ActionsTrendChart';
import ActionsByTypeChart from '../components/dashboard/ActionsByTypeChart';
import ComplianceScoreChart from '../components/dashboard/ComplianceScoreChart';
import StorePerformanceChart from '../components/dashboard/StorePerformanceChart';
import { analyticsAPI, actionsAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import './Dashboard.css';

// Action type display names
const ACTION_TYPE_NAMES = {
  'RESTOCK': 'Restock',
  'MOVE': 'Move',
  'REMOVE_OR_RELOCATE': 'Remove/Relocate',
  'ADD_FACINGS': 'Add Facings',
  'REPRINT_LABEL': 'Reprint Label',
  'REORDER': 'Reorder',
  'REMOVE_EXCESS': 'Remove Excess'
};

export default function Dashboard() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(false);
  const [dateFrom, setDateFrom] = useState(format(subDays(new Date(), 7), 'yyyy-MM-dd'));
  const [dateTo, setDateTo] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [kpiData, setKpiData] = useState({
    totalActions: 0,
    pendingActions: 0,
    completedActions: 0,
    complianceScore: 0
  });
  const [trendData, setTrendData] = useState([]);
  const [actionsByType, setActionsByType] = useState([]);
  const [complianceData, setComplianceData] = useState([]);
  const [storePerformance, setStorePerformance] = useState([]);

  // Actions by day state
  const [actionsByDay, setActionsByDay] = useState([]);
  const [selectedAction, setSelectedAction] = useState(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [resolvingActionId, setResolvingActionId] = useState(null);

  // Filter state
  const [actionTypeFilter, setActionTypeFilter] = useState(null);
  const [severityFilter, setSeverityFilter] = useState(null);

  // Store filter for regional managers
  const [selectedStoreId, setSelectedStoreId] = useState(null);

  useEffect(() => {
    fetchDashboardData();

    // Auto-refresh every 30 seconds
    const interval = setInterval(fetchDashboardData, 30000);
    return () => clearInterval(interval);
  }, [dateFrom, dateTo, selectedStoreId]);

  useEffect(() => {
    // Fetch actions by day when on actions tab or filters change
    if (activeTab === 'actions') {
      fetchActionsByDay();
    }
  }, [activeTab, dateFrom, dateTo, actionTypeFilter, severityFilter, selectedStoreId]);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const params = {
        from_date: dateFrom,
        to_date: dateTo
      };

      // Add store filter for regional managers if a specific store is selected
      if (user?.role === 'regional_manager' && selectedStoreId) {
        params.store_id = selectedStoreId;
      }

      // Fetch analytics data in parallel
      // Only fetch store performance for regional managers
      const promises = [
        analyticsAPI.getKPIs(params),
        analyticsAPI.getTrends({ days: 7, ...params }),
        analyticsAPI.getActionsByType(params),
        analyticsAPI.getCompliance(params)
      ];

      // Only regional managers can access store performance
      if (user?.role === 'regional_manager') {
        promises.push(analyticsAPI.getStorePerformance(params));
      }

      const results = await Promise.all(promises);
      const [kpis, trends, actionTypes, compliance, storePerf] = results;

      setKpiData({
        totalActions: kpis.total_actions,
        pendingActions: kpis.pending_actions,
        completedActions: kpis.completed_actions,
        complianceScore: kpis.compliance_score
      });
      setTrendData(trends);
      setActionsByType(actionTypes);
      setComplianceData(compliance);

      // Only set store performance if user is regional manager
      if (user?.role === 'regional_manager' && storePerf) {
        setStorePerformance(storePerf);
      }

      setLoading(false);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
      setLoading(false);
    }
  };

  const fetchActionsByDay = async () => {
    setLoading(true);
    try {
      const params = {
        from_date: dateFrom,
        to_date: dateTo,
        status: 'OPEN', // Only show open actions
      };

      // Add store_id filter for staff users OR if regional manager has selected a specific store
      if (user?.store_ids?.length > 0 && user.role === 'store_staff') {
        params.store_id = user.store_ids[0];
      } else if (user?.role === 'regional_manager' && selectedStoreId) {
        params.store_id = selectedStoreId;
      }

      // Add action type filter if set
      if (actionTypeFilter) {
        params.action_type = actionTypeFilter;
        console.log('🔍 Applying action type filter:', actionTypeFilter);
      }

      // Add severity/priority filter if set
      if (severityFilter) {
        params.priority = severityFilter;
        console.log('🔍 Applying priority filter:', severityFilter);
      }

      console.log('📡 Fetching actions with params:', params);
      const response = await actionsAPI.getActionsByDay(params);
      console.log('✅ Received actions:', response.days?.length || 0, 'days');
      setActionsByDay(response.days || []);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching actions by day:', error);
      setLoading(false);
    }
  };

  const handleResolveAction = async (actionId) => {
    setResolvingActionId(actionId);
    try {
      await actionsAPI.updateAction(actionId, {
        status: 'DONE',
        completed_by: user?.email || 'Unknown'
      });

      // Refresh actions
      await fetchActionsByDay();
      setResolvingActionId(null);
    } catch (error) {
      console.error('Error resolving action:', error);
      alert('Failed to resolve action. Please try again.');
      setResolvingActionId(null);
    }
  };

  const handleShowDetails = (action) => {
    setSelectedAction(action);
    setShowDetailModal(true);
  };

  const handleActionTypeClick = (typeKey) => {
    console.log('📊 Action type clicked:', typeKey);
    // Toggle: if same type clicked again, deselect it
    if (actionTypeFilter === typeKey) {
      setActionTypeFilter(null);
      console.log('🔄 Deselected action type filter');
    } else {
      setActionTypeFilter(typeKey);
      console.log('✅ Selected action type filter:', typeKey);
    }
    // Don't auto-switch tabs - let user click "Apply Filters" button
  };

  const handleSeverityClick = (severity) => {
    console.log('🎯 Severity clicked:', severity);
    // Toggle: if same severity clicked again, deselect it
    if (severityFilter === severity) {
      setSeverityFilter(null);
      console.log('🔄 Deselected severity filter');
    } else {
      setSeverityFilter(severity);
      console.log('✅ Selected severity filter:', severity);
    }
    // Don't auto-switch tabs - let user click "Apply Filters" button
  };

  const handleApplyFilters = () => {
    console.log('🚀 Applying filters and switching to actions tab');
    console.log('   Action Type Filter:', actionTypeFilter);
    console.log('   Severity Filter:', severityFilter);
    setActiveTab('actions');
  };

  const handleRemoveActionTypeFilter = () => {
    setActionTypeFilter(null);
  };

  const handleRemoveSeverityFilter = () => {
    setSeverityFilter(null);
  };

  const clearFilters = () => {
    setActionTypeFilter(null);
    setSeverityFilter(null);
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'overview':
        return (
          <>
            {/* KPI Cards */}
            <div className="kpi-grid">
              <KPICard
                title="Total Actions"
                value={kpiData.totalActions}
                change={12}
                changeType="positive"
                icon={Activity}
                color="#3b82f6"
              />
              <KPICard
                title="Pending Actions"
                value={kpiData.pendingActions}
                change={-5}
                changeType="positive"
                icon={AlertTriangle}
                color="#f59e0b"
              />
              <KPICard
                title="Completed Actions"
                value={kpiData.completedActions}
                change={18}
                changeType="positive"
                icon={CheckCircle}
                color="#10b981"
              />
              <KPICard
                title="Compliance Score"
                value={`${kpiData.complianceScore}%`}
                change={3}
                changeType="positive"
                icon={TrendingUp}
                color="#8b5cf6"
              />
            </div>

            {/* Charts Grid */}
            <div className="charts-grid">
              <div className="card chart-card">
                <h3 className="chart-title">Actions by Type</h3>
                <ActionsByTypeChart
                  data={actionsByType}
                  onClick={handleActionTypeClick}
                  selectedType={actionTypeFilter}
                />
              </div>
              <div className="card chart-card">
                <h3 className="chart-title">Compliance Status</h3>
                <ComplianceScoreChart
                  data={complianceData}
                  onClick={handleSeverityClick}
                  selectedSeverity={severityFilter}
                />
              </div>
            </div>

            {/* Filter Panel - Only show if filters are active */}
            {(actionTypeFilter || severityFilter) && (
              <div className="filter-panel">
                <div className="filter-panel-header">
                  <Info size={18} />
                  <span>Active Filters:</span>
                </div>
                <div className="filter-badges">
                  {actionTypeFilter && (
                    <span className="filter-badge">
                      {ACTION_TYPE_NAMES[actionTypeFilter] || actionTypeFilter}
                      <X size={14} className="remove-filter-icon" onClick={handleRemoveActionTypeFilter} />
                    </span>
                  )}
                  {severityFilter && (
                    <span className="filter-badge">
                      Priority: {severityFilter}
                      <X size={14} className="remove-filter-icon" onClick={handleRemoveSeverityFilter} />
                    </span>
                  )}
                </div>
                <div className="filter-panel-actions">
                  <button onClick={handleApplyFilters} className="btn-apply-filters">
                    View Filtered Actions →
                  </button>
                  <button onClick={clearFilters} className="btn-clear-filters">
                    Clear All Filters
                  </button>
                </div>
              </div>
            )}
          </>
        );

      case 'trends':
        return (
          <div className="charts-grid">
            <div className="card chart-card chart-card-full">
              <h3 className="chart-title">Actions Trend (Last 7 Days)</h3>
              <ActionsTrendChart data={trendData} />
            </div>
            <div className="card chart-card">
              <h3 className="chart-title">Actions by Type</h3>
              <ActionsByTypeChart data={actionsByType} />
            </div>
            <div className="card chart-card">
              <h3 className="chart-title">Compliance Distribution</h3>
              <ComplianceScoreChart data={complianceData} />
            </div>
          </div>
        );

      case 'performance':
        const topStore = storePerformance.length > 0 ? storePerformance[0] : null;
        const needsAttention = storePerformance.length > 0 ? storePerformance[storePerformance.length - 1] : null;

        return (
          <div className="charts-grid">
            <div className="card chart-card chart-card-full">
              <h3 className="chart-title">Store Performance Comparison</h3>
              <StorePerformanceChart data={storePerformance} />
            </div>
            {/* Performance KPIs */}
            <div className="card chart-card">
              <h3 className="chart-title">Top Performing Store</h3>
              <div style={{ padding: '20px' }}>
                {topStore ? (
                  <>
                    <div style={{ fontSize: '32px', fontWeight: '700', color: '#10b981', marginBottom: '8px' }}>
                      {topStore.store_name}
                    </div>
                    <div style={{ fontSize: '14px', color: '#6b7280' }}>
                      {topStore.compliance}% Compliance Score
                    </div>
                    <div style={{ fontSize: '14px', color: '#6b7280' }}>
                      {topStore.violations} Active Violations
                    </div>
                  </>
                ) : (
                  <div style={{ fontSize: '14px', color: '#6b7280' }}>No data available</div>
                )}
              </div>
            </div>
            <div className="card chart-card">
              <h3 className="chart-title">Needs Attention</h3>
              <div style={{ padding: '20px' }}>
                {needsAttention ? (
                  <>
                    <div style={{ fontSize: '32px', fontWeight: '700', color: '#f59e0b', marginBottom: '8px' }}>
                      {needsAttention.store_name}
                    </div>
                    <div style={{ fontSize: '14px', color: '#6b7280' }}>
                      {needsAttention.compliance}% Compliance Score
                    </div>
                    <div style={{ fontSize: '14px', color: '#6b7280' }}>
                      {needsAttention.violations} Active Violations
                    </div>
                  </>
                ) : (
                  <div style={{ fontSize: '14px', color: '#6b7280' }}>No data available</div>
                )}
              </div>
            </div>
          </div>
        );

      case 'actions':
        return (
          <div style={{ marginTop: '1rem' }}>
            {/* Filter Controls */}
            <div className="card" style={{ marginBottom: '1.5rem' }}>
              <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ flex: '1', minWidth: '200px' }}>
                  <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#374151', marginBottom: '0.5rem' }}>
                    Action Type
                  </label>
                  <select
                    value={actionTypeFilter || ''}
                    onChange={(e) => setActionTypeFilter(e.target.value || null)}
                    className="filter-input"
                    style={{
                      width: '100%',
                      padding: '0.5rem',
                      borderRadius: '6px',
                      border: '1px solid #d1d5db',
                      fontSize: '14px'
                    }}
                  >
                    <option value="">All Types</option>
                    <option value="RESTOCK">Restock</option>
                    <option value="MOVE">Move</option>
                    <option value="REORDER">Reorder</option>
                    <option value="REMOVE_EXCESS">Remove Excess</option>
                    <option value="ADD_FACINGS">Add Facings</option>
                    <option value="REPRINT_LABEL">Reprint Label</option>
                  </select>
                </div>

                <div style={{ flex: '1', minWidth: '200px' }}>
                  <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#374151', marginBottom: '0.5rem' }}>
                    Priority
                  </label>
                  <select
                    value={severityFilter || ''}
                    onChange={(e) => setSeverityFilter(e.target.value || null)}
                    className="filter-input"
                    style={{
                      width: '100%',
                      padding: '0.5rem',
                      borderRadius: '6px',
                      border: '1px solid #d1d5db',
                      fontSize: '14px'
                    }}
                  >
                    <option value="">All Priorities</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>

                {(actionTypeFilter || severityFilter) && (
                  <div style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: '0.5rem' }}>
                    <button
                      onClick={clearFilters}
                      style={{
                        padding: '0.5rem 1rem',
                        borderRadius: '6px',
                        border: 'none',
                        backgroundColor: '#ef4444',
                        color: '#fff',
                        fontSize: '14px',
                        fontWeight: '500',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                    >
                      <X size={14} />
                      Clear Filters
                    </button>
                  </div>
                )}
              </div>
            </div>

            {actionsByDay.length === 0 ? (
              <div className="card" style={{ padding: '3rem', textAlign: 'center' }}>
                <ClipboardList size={48} style={{ margin: '0 auto', color: '#9ca3af', marginBottom: '1rem' }} />
                <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#374151', marginBottom: '0.5rem' }}>
                  No Actions Found
                </h3>
                <p style={{ fontSize: '14px', color: '#6b7280' }}>
                  No open actions found for the selected date range.
                </p>
              </div>
            ) : (
              actionsByDay.map((day) => (
                <div key={day.date} className="card" style={{ marginBottom: '1.5rem' }}>
                  {/* Day Header */}
                  <div style={{
                    borderBottom: '1px solid #e5e7eb',
                    paddingBottom: '1rem',
                    marginBottom: '1rem'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#111827' }}>
                        {format(new Date(day.date), 'MMMM dd, yyyy')}
                      </h3>
                      <div style={{ display: 'flex', gap: '1rem', fontSize: '14px' }}>
                        <span style={{ color: '#6b7280' }}>
                          Total: <strong>{day.summary.total}</strong>
                        </span>
                        <span style={{ color: '#dc2626' }}>
                          High Priority: <strong>{day.summary.high_priority}</strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Actions List */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {day.actions.map((action) => (
                      <div
                        key={action.action_id}
                        style={{
                          padding: '1rem',
                          border: '1px solid #e5e7eb',
                          borderRadius: '8px',
                          backgroundColor: '#f9fafb',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center'
                        }}
                      >
                        {/* Action Info */}
                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
                            {/* Priority Badge */}
                            <span
                              style={{
                                padding: '2px 8px',
                                borderRadius: '4px',
                                fontSize: '12px',
                                fontWeight: '600',
                                backgroundColor: action.priority === 'High' ? '#fee2e2' : action.priority === 'Medium' ? '#fef3c7' : '#e0e7ff',
                                color: action.priority === 'High' ? '#dc2626' : action.priority === 'Medium' ? '#d97706' : '#4f46e5'
                              }}
                            >
                              {action.priority}
                            </span>
                            {/* Action Type */}
                            <span style={{ fontSize: '14px', fontWeight: '600', color: '#374151' }}>
                              {action.action_type}
                            </span>
                            {/* Store ID */}
                            <span style={{ fontSize: '12px', color: '#6b7280' }}>
                              Store: {action.store_id}
                            </span>
                            {action.aisle && (
                              <span style={{ fontSize: '12px', color: '#6b7280' }}>
                                Aisle: {action.aisle}
                              </span>
                            )}
                          </div>
                          {/* Description */}
                          <p style={{ fontSize: '14px', color: '#4b5563', margin: 0 }}>
                            {action.description}
                          </p>
                        </div>

                        {/* Action Buttons */}
                        <div style={{ display: 'flex', gap: '0.5rem', marginLeft: '1rem' }}>
                          <button
                            onClick={() => handleShowDetails(action)}
                            style={{
                              padding: '6px 12px',
                              borderRadius: '6px',
                              border: '1px solid #d1d5db',
                              backgroundColor: '#fff',
                              color: '#374151',
                              fontSize: '14px',
                              fontWeight: '500',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                          >
                            <Info size={14} />
                            Details
                          </button>
                          <button
                            onClick={() => handleResolveAction(action.action_id)}
                            disabled={resolvingActionId === action.action_id}
                            style={{
                              padding: '6px 16px',
                              borderRadius: '6px',
                              border: 'none',
                              backgroundColor: resolvingActionId === action.action_id ? '#9ca3af' : '#10b981',
                              color: '#fff',
                              fontSize: '14px',
                              fontWeight: '500',
                              cursor: resolvingActionId === action.action_id ? 'not-allowed' : 'pointer'
                            }}
                          >
                            {resolvingActionId === action.action_id ? 'Resolving...' : 'Resolve'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}

            {/* Detail Modal */}
            {showDetailModal && selectedAction && (
              <div
                style={{
                  position: 'fixed',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  backgroundColor: 'rgba(0, 0, 0, 0.5)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  zIndex: 1000
                }}
                onClick={() => setShowDetailModal(false)}
              >
                <div
                  style={{
                    backgroundColor: '#fff',
                    borderRadius: '12px',
                    padding: '2rem',
                    maxWidth: '600px',
                    width: '90%',
                    maxHeight: '80vh',
                    overflow: 'auto'
                  }}
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Modal Header */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                    <h2 style={{ fontSize: '24px', fontWeight: '700', color: '#111827', margin: 0 }}>
                      Action Details
                    </h2>
                    <button
                      onClick={() => setShowDetailModal(false)}
                      style={{
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        padding: '4px',
                        color: '#6b7280'
                      }}
                    >
                      <X size={24} />
                    </button>
                  </div>

                  {/* Modal Content */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <div>
                      <label style={{ fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
                        Action ID
                      </label>
                      <p style={{ fontSize: '14px', color: '#111827', margin: '4px 0 0 0' }}>
                        {selectedAction.action_id}
                      </p>
                    </div>

                    <div>
                      <label style={{ fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
                        Type
                      </label>
                      <p style={{ fontSize: '14px', color: '#111827', margin: '4px 0 0 0' }}>
                        {selectedAction.action_type}
                      </p>
                    </div>

                    <div>
                      <label style={{ fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
                        Priority
                      </label>
                      <p style={{ fontSize: '14px', color: '#111827', margin: '4px 0 0 0' }}>
                        {selectedAction.priority}
                      </p>
                    </div>

                    <div>
                      <label style={{ fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
                        Store
                      </label>
                      <p style={{ fontSize: '14px', color: '#111827', margin: '4px 0 0 0' }}>
                        {selectedAction.store_id}
                      </p>
                    </div>

                    {selectedAction.aisle && (
                      <div>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
                          Aisle
                        </label>
                        <p style={{ fontSize: '14px', color: '#111827', margin: '4px 0 0 0' }}>
                          {selectedAction.aisle}
                        </p>
                      </div>
                    )}

                    <div>
                      <label style={{ fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
                        Description
                        </label>
                      <p style={{ fontSize: '14px', color: '#111827', margin: '4px 0 0 0' }}>
                        {selectedAction.description}
                      </p>
                    </div>

                    {selectedAction.details && Object.keys(selectedAction.details).length > 0 && (
                      <div>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
                          Additional Details
                        </label>
                        <pre style={{
                          fontSize: '12px',
                          color: '#111827',
                          margin: '4px 0 0 0',
                          padding: '0.75rem',
                          backgroundColor: '#f3f4f6',
                          borderRadius: '6px',
                          overflow: 'auto'
                        }}>
                          {JSON.stringify(selectedAction.details, null, 2)}
                        </pre>
                      </div>
                    )}

                    <div>
                      <label style={{ fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
                        Created At
                      </label>
                      <p style={{ fontSize: '14px', color: '#111827', margin: '4px 0 0 0' }}>
                        {format(new Date(selectedAction.created_at), 'MMMM dd, yyyy HH:mm')}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">
            Monitor store performance and compliance metrics
          </p>
        </div>
        {loading && (
          <div className="auto-refresh-indicator">
            <div className="spinner-small"></div>
            <span>Updating...</span>
          </div>
        )}
      </div>

      {/* Date Filter */}
      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <div className="date-filter-container">
          {/* Store Filter - Only for Regional Managers with multiple stores */}
          {user?.role === 'regional_manager' && user?.store_ids?.length > 1 && (
            <div className="filter-group">
              <label htmlFor="dashboardStoreFilter">
                <Activity size={14} style={{ marginRight: '4px', display: 'inline' }} />
                Store Filter
              </label>
              <select
                id="dashboardStoreFilter"
                value={selectedStoreId || ''}
                onChange={(e) => setSelectedStoreId(e.target.value || null)}
                className="filter-input"
              >
                <option value="">All Stores</option>
                {user.store_ids.map((storeId) => (
                  <option key={storeId} value={storeId}>
                    {storeId}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="filter-group">
            <label htmlFor="dashboardDateFrom">
              <Calendar size={14} style={{ marginRight: '4px', display: 'inline' }} />
              From Date
            </label>
            <input
              type="date"
              id="dashboardDateFrom"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="filter-input"
            />
          </div>
          <div className="filter-group">
            <label htmlFor="dashboardDateTo">
              <Calendar size={14} style={{ marginRight: '4px', display: 'inline' }} />
              To Date
            </label>
            <input
              type="date"
              id="dashboardDateTo"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="filter-input"
            />
          </div>
        </div>
      </div>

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
          className={`tab ${activeTab === 'actions' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('actions')}
        >
          <ClipboardList size={18} />
          Actions
        </button>
        <button
          className={`tab ${activeTab === 'trends' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('trends')}
        >
          <TrendingUp size={18} />
          Actions Trends
        </button>
        {/* Store Performance tab - Regional Managers only */}
        {user?.role === 'regional_manager' && (
          <button
            className={`tab ${activeTab === 'performance' ? 'tab-active' : ''}`}
            onClick={() => setActiveTab('performance')}
          >
            <Activity size={18} />
            Store Performance
          </button>
        )}
      </div>

      {/* Content */}
      <div className="dashboard-content">
        {renderContent()}
      </div>
    </div>
  );
}
