import { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import { format, subDays } from 'date-fns';
import { Activity, AlertTriangle, CheckCircle, TrendingUp, BarChart3, Calendar, ClipboardList, Info, X, Clock, Target, Package, Users, DollarSign, ShoppingCart } from 'lucide-react';
import { analyticsAPI, actionsAPI, salesAnalyticsAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { getGradient, getHeaderContainerShadow } from '../constants/personaThemes';
import './Dashboard.css';

// Eager-load KPI cards (small, always visible)
import KPICard from '../components/dashboard/KPICard';
import RegionalBenchmarkCard from '../components/dashboard/RegionalBenchmarkCard';
import RevenueKPICard from '../components/dashboard/RevenueKPICard';
import SalesRegionalBenchmarkCard from '../components/dashboard/SalesRegionalBenchmarkCard';

// Lazy-load chart components (large, reduces initial bundle)
const ActionsTrendChart = lazy(() => import('../components/dashboard/ActionsTrendChart'));
const ActionsByTypeChart = lazy(() => import('../components/dashboard/ActionsByTypeChart'));
const ComplianceScoreChart = lazy(() => import('../components/dashboard/ComplianceScoreChart'));
const StorePerformanceChart = lazy(() => import('../components/dashboard/StorePerformanceChart'));
const ResolutionTimeChart = lazy(() => import('../components/dashboard/ResolutionTimeChart'));
const CategoryPerformanceChart = lazy(() => import('../components/dashboard/CategoryPerformanceChart'));
const AislePerformanceChart = lazy(() => import('../components/dashboard/AislePerformanceChart'));
const ScanQualityTrendChart = lazy(() => import('../components/dashboard/ScanQualityTrendChart'));
const ViolationBreakdownChart = lazy(() => import('../components/dashboard/ViolationBreakdownChart'));
const StaffProductivityChart = lazy(() => import('../components/dashboard/StaffProductivityChart'));
const RevenueTrendChart = lazy(() => import('../components/dashboard/RevenueTrendChart'));
const TopProductsChart = lazy(() => import('../components/dashboard/TopProductsChart'));
const RevenueComplianceTrendChart = lazy(() => import('../components/dashboard/RevenueComplianceTrendChart'));
const ActionCompletionRateTrendChart = lazy(() => import('../components/dashboard/ActionCompletionRateTrendChart'));

// Import Chatbot Widget
import ChatbotWidget from '../components/chatbot/ChatbotWidget';

// Import Dashboard Summary
import DashboardSummary from '../components/dashboard/DashboardSummary';

// Import Shelf Analytics
import ShelfAnalytics from './ShelfAnalytics';

// Loading fallback component
const ChartLoader = () => (
  <div style={{
    height: '300px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: 'rgba(255, 255, 255, 0.6)'
  }}>
    <div className="spinner" style={{
      border: '3px solid rgba(255, 255, 255, 0.1)',
      borderTop: '3px solid #3b82f6',
      borderRadius: '50%',
      width: '32px',
      height: '32px',
      animation: 'spin 1s linear infinite'
    }} />
  </div>
);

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
  const { personaTheme } = useTheme();
  // Set default tab to compliance overview for all users
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(false);
  const [dateFrom, setDateFrom] = useState(format(subDays(new Date(), 7), 'yyyy-MM-dd'));
  const [dateTo, setDateTo] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [kpiData, setKpiData] = useState({
    totalActions: 0,
    pendingActions: 0,
    completedActions: 0,
    complianceScore: 0,
    restockCompliance: 0,
    planogramCompliance: 0
  });
  const [trendData, setTrendData] = useState([]);
  const [actionsByType, setActionsByType] = useState([]);
  const [complianceData, setComplianceData] = useState([]);
  const [storePerformance, setStorePerformance] = useState([]);

  // Enhanced performance metrics state
  const [completionRate, setCompletionRate] = useState(null);
  const [completionRateTrends, setCompletionRateTrends] = useState([]);
  const [resolutionTime, setResolutionTime] = useState([]);
  const [categoryPerformance, setCategoryPerformance] = useState([]);
  const [aislePerformance, setAislePerformance] = useState([]);
  const [scanQualityTrends, setScanQualityTrends] = useState([]);
  const [violationBreakdown, setViolationBreakdown] = useState([]);
  const [staffProductivity, setStaffProductivity] = useState([]);
  const [inventoryEfficiency, setInventoryEfficiency] = useState(null);
  const [regionalBenchmarks, setRegionalBenchmarks] = useState(null);
  const [timeComparison, setTimeComparison] = useState(null);
  const [complianceTrend, setComplianceTrend] = useState(null);
  const [restockComplianceTrend, setRestockComplianceTrend] = useState(null);
  const [planogramComplianceTrend, setPlanogramComplianceTrend] = useState(null);
  const [resolutionTimeTrend, setResolutionTimeTrend] = useState(null);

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

  // Chart-specific filters for store managers
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedAisle, setSelectedAisle] = useState('all');
  const [selectedResolutionStore, setSelectedResolutionStore] = useState('all');

  // Sales & Revenue state (store managers only)
  const [salesKPIs, setSalesKPIs] = useState(null);
  const [revenueTrends, setRevenueTrends] = useState([]);
  const [topProducts, setTopProducts] = useState([]);
  const [salesBenchmarks, setSalesBenchmarks] = useState(null);

  useEffect(() => {
    // Only fetch data relevant to the current tab
    if (activeTab === 'overview' || activeTab === 'performance') {
      fetchDashboardData();
    }

    // Auto-refresh every 90 seconds (reduced from 30s for better performance)
    // Only refresh when page is visible and on relevant tabs
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible' && (activeTab === 'overview' || activeTab === 'performance')) {
        fetchDashboardData();
      }
    }, 90000);

    return () => clearInterval(interval);
  }, [dateFrom, dateTo, selectedStoreId, activeTab]);

  // Fetch sales data for store managers (needed for AI insights on all tabs)
  useEffect(() => {
    if (user?.role === 'store_manager') {
      fetchSalesData();
    }
  }, [dateFrom, dateTo, user]);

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
      } else if (user?.store_ids?.length > 0 && user.role !== 'regional_manager') {
        // For store managers, use their store_id
        params.store_id = user.store_ids[0];
      }

      // Fetch analytics data in parallel
      // Base data for all roles
      const promises = [
        analyticsAPI.getKPIs(params),
        analyticsAPI.getTrends({ days: 7, ...params }),
        analyticsAPI.getActionsByType(params),
        analyticsAPI.getCompliance(params),
        analyticsAPI.getTimeComparison({ ...params, metric: 'actions' }),
        analyticsAPI.getTimeComparison({ ...params, metric: 'compliance' }),
        analyticsAPI.getTimeComparison({ ...params, metric: 'restock_compliance' }),
        analyticsAPI.getTimeComparison({ ...params, metric: 'planogram_compliance' }),
        analyticsAPI.getTimeComparison({ ...params, metric: 'resolution_time' })
      ];

      // Manager-only data (store_manager and regional_manager)
      if (user?.role === 'store_manager' || user?.role === 'regional_manager') {
        promises.push(
          analyticsAPI.getActionCompletionRate(params),
          analyticsAPI.getActionCompletionRateTrends({ days: 7, ...params }),
          analyticsAPI.getAverageResolutionTime({ ...params, group_by: 'store' }),
          analyticsAPI.getCategoryPerformance(params),
          analyticsAPI.getAislePerformance(params),
          analyticsAPI.getScanQualityTrends({ days: 7, ...params }),
          analyticsAPI.getViolationBreakdown({ ...params, group_by: 'type' }),
          analyticsAPI.getStaffProductivity(params),
          analyticsAPI.getInventoryEfficiency(params),
          analyticsAPI.getRegionalBenchmarks(params)
        );
      }

      // Regional manager-only data
      if (user?.role === 'regional_manager') {
        promises.push(analyticsAPI.getStorePerformance(params));
      }

      const results = await Promise.all(promises);

      // Parse results based on role
      let kpis, trends, actionTypes, compliance, timeComp, complianceTrendData, restockComplianceTrendData, planogramComplianceTrendData, resolutionTimeTrendData;
      let completionRateData, completionRateTrendsData, resolutionTimeData, categoryPerf, aislePerf, qualityTrends, violationBreak, staffProd, inventoryEff, regionalBench;
      let storePerf;

      if (user?.role === 'store_staff') {
        // Store staff gets basic data + all trend comparisons
        [kpis, trends, actionTypes, compliance, timeComp, complianceTrendData, restockComplianceTrendData, planogramComplianceTrendData, resolutionTimeTrendData] = results;
      } else if (user?.role === 'store_manager') {
        // Store manager gets basic + trend comparisons + manager data
        [kpis, trends, actionTypes, compliance, timeComp, complianceTrendData, restockComplianceTrendData, planogramComplianceTrendData, resolutionTimeTrendData, completionRateData, completionRateTrendsData, resolutionTimeData, categoryPerf, aislePerf, qualityTrends, violationBreak, staffProd, inventoryEff, regionalBench] = results;
      } else if (user?.role === 'regional_manager') {
        // Regional manager gets all data
        [kpis, trends, actionTypes, compliance, timeComp, complianceTrendData, restockComplianceTrendData, planogramComplianceTrendData, resolutionTimeTrendData, completionRateData, completionRateTrendsData, resolutionTimeData, categoryPerf, aislePerf, qualityTrends, violationBreak, staffProd, inventoryEff, regionalBench, storePerf] = results;
      }

      setKpiData({
        totalActions: kpis.total_actions,
        pendingActions: kpis.pending_actions,
        completedActions: kpis.completed_actions,
        complianceScore: kpis.compliance_score,
        restockCompliance: kpis.restock_compliance || 0,
        planogramCompliance: kpis.planogram_compliance || 0
      });
      setTrendData(trends);
      setActionsByType(actionTypes);
      // Filter out 0% compliance values to match mobile app
      setComplianceData(compliance.filter(item => item.value > 0));

      // Set enhanced metrics (only for managers)
      if (user?.role === 'store_manager' || user?.role === 'regional_manager') {
        setCompletionRate(completionRateData || null);
        setCompletionRateTrends(completionRateTrendsData || []);
        setResolutionTime(resolutionTimeData || []);
        setCategoryPerformance(categoryPerf || []);
        setAislePerformance(aislePerf || []);
        setScanQualityTrends(qualityTrends || []);
        setViolationBreakdown(violationBreak || []);
        setStaffProductivity(staffProd || []);
        setInventoryEfficiency(inventoryEff || []);
        setRegionalBenchmarks(regionalBench || null);
      } else {
        // Clear manager data for store staff
        setCompletionRate(null);
        setCompletionRateTrends([]);
        setResolutionTime([]);
        setCategoryPerformance([]);
        setAislePerformance([]);
        setScanQualityTrends([]);
        setViolationBreakdown([]);
        setStaffProductivity([]);
        setInventoryEfficiency([]);
        setRegionalBenchmarks(null);
      }

      setTimeComparison(timeComp);
      setComplianceTrend(complianceTrendData);
      setRestockComplianceTrend(restockComplianceTrendData);
      setPlanogramComplianceTrend(planogramComplianceTrendData);
      setResolutionTimeTrend(resolutionTimeTrendData);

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

  const fetchSalesData = async () => {
    if (user?.role !== 'store_manager') return;

    try {
      const salesParams = {
        start_date: dateFrom,
        end_date: dateTo
      };

      // Add store filter
      if (user?.store_ids?.length > 0) {
        salesParams.store_ids = user.store_ids.join(',');
      }

      console.log('🛒 Fetching sales data with params:', salesParams);

      // Prepare benchmark params (need store_id, not store_ids)
      const benchmarkParams = {
        start_date: dateFrom,
        end_date: dateTo,
        store_id: user?.store_ids?.[0] // Use first store ID for benchmarking
      };

      const [kpisData, trendsData, productsData, benchmarksData] = await Promise.all([
        salesAnalyticsAPI.getKPIs(salesParams),
        salesAnalyticsAPI.getRevenueTrends({ ...salesParams, days: 7 }),
        salesAnalyticsAPI.getProductPerformance({ ...salesParams, limit: 5, sort_by: 'revenue' }),
        salesAnalyticsAPI.getRegionalBenchmarks(benchmarkParams)
      ]);

      console.log('✅ Sales KPIs received:', kpisData);
      console.log('📊 Growth Rates Debug:');
      console.log('  - revenue_growth_rate:', kpisData?.revenue_growth_rate);
      console.log('  - transactions_growth_rate:', kpisData?.transactions_growth_rate);
      console.log('  - avg_transaction_growth_rate:', kpisData?.avg_transaction_growth_rate);
      console.log('  - units_sold_growth_rate:', kpisData?.units_sold_growth_rate);
      console.log('✅ Revenue Trends received:', trendsData?.length || 0, 'days');
      console.log('✅ Top Products received:', productsData?.length || 0, 'products');
      console.log('✅ Sales Benchmarks received:', benchmarksData);

      setSalesKPIs(kpisData);
      setRevenueTrends(trendsData);
      setTopProducts(productsData);
      setSalesBenchmarks(benchmarksData);
    } catch (salesError) {
      console.error('❌ Error fetching sales data:', salesError);
      console.error('❌ Error details:', salesError.response?.data || salesError.message);
      // Don't fail the whole dashboard if sales data fails
      setSalesKPIs(null);
      setRevenueTrends([]);
      setTopProducts([]);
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

  const handleResolveAction = useCallback(async (actionId) => {
    setResolvingActionId(actionId);
    try {
      await actionsAPI.updateAction(actionId, {
        status: 'DONE',
        completed_by: user?.email || 'Unknown'
      });

      // Refresh both actions list AND dashboard data
      await Promise.all([
        fetchActionsByDay(),
        fetchDashboardData()
      ]);
      setResolvingActionId(null);
    } catch (error) {
      console.error('Error resolving action:', error);
      alert('Failed to resolve action. Please try again.');
      setResolvingActionId(null);
    }
  }, [user]);

  const handleShowDetails = useCallback((action) => {
    setSelectedAction(action);
    setShowDetailModal(true);
  }, []);

  const handleActionTypeClick = useCallback((typeKey) => {
    console.log('📊 Action type clicked:', typeKey);
    // Toggle: if same type clicked again, deselect it
    setActionTypeFilter(prev => prev === typeKey ? null : typeKey);
    // Don't auto-switch tabs - let user click "Apply Filters" button
  }, []);

  const handleSeverityClick = useCallback((severity) => {
    console.log('🎯 Severity clicked:', severity);
    // Toggle: if same severity clicked again, deselect it
    setSeverityFilter(prev => prev === severity ? null : severity);
    // Don't auto-switch tabs - let user click "Apply Filters" button
  }, []);

  const handleApplyFilters = useCallback(() => {
    console.log('🚀 Applying filters and switching to actions tab');
    console.log('   Action Type Filter:', actionTypeFilter);
    console.log('   Severity Filter:', severityFilter);
    setActiveTab('actions');
  }, [actionTypeFilter, severityFilter]);

  const handleRemoveActionTypeFilter = useCallback(() => {
    setActionTypeFilter(null);
  }, []);

  const handleRemoveSeverityFilter = useCallback(() => {
    setSeverityFilter(null);
  }, []);

  const clearFilters = () => {
    setActionTypeFilter(null);
    setSeverityFilter(null);
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'overview':
        return (
          <>
            {/* KPI Cards - with regional benchmarks ONLY for regional managers */}
            <div
              className={`kpi-grid ${user?.role === 'store_manager' ? 'store-manager-bg' : user?.role === 'store_staff' ? 'store-staff-bg' : ''}`}
            >
              {user?.role === 'regional_manager' && regionalBenchmarks && regionalBenchmarks.store_id ? (
                <>
                  <RegionalBenchmarkCard
                    title="Compliance Score"
                    storeValue={regionalBenchmarks.store_compliance || 0}
                    regionalValue={regionalBenchmarks.regional_compliance || 0}
                    unit="%"
                    icon={TrendingUp}
                    color="#c4b5fd"
                    higherIsBetter={true}
                  />
                  <RegionalBenchmarkCard
                    title="Action Completion"
                    storeValue={completionRate?.completion_rate || 0}
                    regionalValue={regionalBenchmarks.regional_completion_rate || 0}
                    unit="%"
                    icon={CheckCircle}
                    color="#34d399"
                    higherIsBetter={true}
                  />
                  <RegionalBenchmarkCard
                    title="Avg Resolution Time"
                    storeValue={regionalBenchmarks.store_resolution_time || 0}
                    regionalValue={regionalBenchmarks.regional_resolution_time || 0}
                    unit=" hrs"
                    icon={Clock}
                    color="#60a5fa"
                    higherIsBetter={false}
                  />
                  <KPICard
                    title="Pending Actions"
                    value={kpiData.pendingActions}
                    change={timeComparison?.week_over_week_change || 0}
                    changeType={kpiData.pendingActions < (timeComparison?.previous_week || 0) ? 'positive' : 'negative'}
                    icon={AlertTriangle}
                    gradient="linear-gradient(135deg, #f59e0b 0%, #d97706 100%)"
                  />
                </>
              ) : user?.role === 'store_manager' ? (
                <>
                  <KPICard
                    title="Overall Compliance"
                    subtitle="Aggregated Score"
                    value={`${kpiData.complianceScore}%`}
                    change={complianceTrend?.week_over_week_change}
                    changeType={complianceTrend?.week_over_week_change !== null && complianceTrend?.week_over_week_change >= 0 ? 'positive' : 'negative'}
                    icon={TrendingUp}
                    gradient="linear-gradient(135deg, #10b981 0%, #059669 100%)"
                    tooltip="Overall compliance score aggregated from both restock and planogram compliance metrics. Based on completed vs total actions."
                    noDataMessage={complianceTrend?.week_over_week_change === null ? "Insufficient data for trend" : null}
                  />
                  <KPICard
                    title="Restock Compliance"
                    value={`${kpiData.restockCompliance}%`}
                    change={restockComplianceTrend?.week_over_week_change}
                    changeType={restockComplianceTrend?.week_over_week_change !== null && restockComplianceTrend?.week_over_week_change >= 0 ? 'positive' : 'negative'}
                    icon={Package}
                    gradient="linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)"
                    tooltip="Percentage of restock actions that have been completed out of all restock actions generated."
                    noDataMessage={restockComplianceTrend?.week_over_week_change === null ? "Insufficient data for trend" : null}
                  />
                  <KPICard
                    title="Planogram Compliance"
                    value={`${kpiData.planogramCompliance}%`}
                    change={planogramComplianceTrend?.week_over_week_change}
                    changeType={planogramComplianceTrend?.week_over_week_change !== null && planogramComplianceTrend?.week_over_week_change >= 0 ? 'positive' : 'negative'}
                    icon={Target}
                    gradient="linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)"
                    tooltip="Percentage of planogram-related actions (move, reposition, add facings, remove) that have been completed."
                    noDataMessage={planogramComplianceTrend?.week_over_week_change === null ? "Insufficient data for trend" : null}
                  />
                  <KPICard
                    title="Avg Resolution Time"
                    value={`${regionalBenchmarks?.store_resolution_time || 0} hrs`}
                    change={resolutionTimeTrend?.week_over_week_change}
                    changeType={resolutionTimeTrend?.week_over_week_change !== null && resolutionTimeTrend?.week_over_week_change <= 0 ? 'positive' : 'negative'}
                    icon={Clock}
                    gradient="linear-gradient(135deg, #f59e0b 0%, #d97706 100%)"
                    tooltip="Average time to complete actions. Lower is better."
                    noDataMessage={resolutionTimeTrend?.week_over_week_change === null ? "Insufficient data for trend" : null}
                  />
                  <KPICard
                    title="Pending Actions"
                    value={kpiData.pendingActions}
                    change={timeComparison?.week_over_week_change}
                    changeType={timeComparison?.week_over_week_change !== null && timeComparison?.week_over_week_change <= 0 ? 'positive' : 'negative'}
                    icon={AlertTriangle}
                    gradient={getGradient(personaTheme, 'dark')}
                    tooltip="Number of pending actions. Decrease is positive."
                    noDataMessage={timeComparison?.week_over_week_change === null ? "Insufficient data for trend" : null}
                  />
                </>
              ) : (
                <>
                  {/* First Row - Compliance Metrics */}
                  <KPICard
                    title="Overall Compliance"
                    subtitle="Aggregated Score"
                    value={`${kpiData.complianceScore}%`}
                    change={complianceTrend?.week_over_week_change}
                    changeType={complianceTrend?.week_over_week_change !== null && complianceTrend?.week_over_week_change >= 0 ? 'positive' : 'negative'}
                    icon={TrendingUp}
                    gradient="linear-gradient(135deg, #10b981 0%, #059669 100%)"
                    tooltip="Overall compliance score aggregated from both restock and planogram compliance metrics."
                    noDataMessage={complianceTrend?.week_over_week_change === null ? "Insufficient data for trend" : null}
                  />
                  <KPICard
                    title="Restock Compliance"
                    value={`${kpiData.restockCompliance}%`}
                    change={restockComplianceTrend?.week_over_week_change}
                    changeType={restockComplianceTrend?.week_over_week_change !== null && restockComplianceTrend?.week_over_week_change >= 0 ? 'positive' : 'negative'}
                    icon={Package}
                    gradient="linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)"
                    tooltip="Percentage of restock actions completed out of all restock actions generated."
                    noDataMessage={restockComplianceTrend?.week_over_week_change === null ? "Insufficient data for trend" : null}
                  />
                  <KPICard
                    title="Planogram Compliance"
                    value={`${kpiData.planogramCompliance}%`}
                    change={planogramComplianceTrend?.week_over_week_change}
                    changeType={planogramComplianceTrend?.week_over_week_change !== null && planogramComplianceTrend?.week_over_week_change >= 0 ? 'positive' : 'negative'}
                    icon={Target}
                    gradient="linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)"
                    tooltip="Percentage of planogram actions (move, reposition, add/remove facings) completed."
                    noDataMessage={planogramComplianceTrend?.week_over_week_change === null ? "Insufficient data for trend" : null}
                  />
                  {/* Action Metrics Row - Store Staff Only */}
                  <KPICard
                    title="Total Actions"
                    value={kpiData.totalActions}
                    change={timeComparison?.week_over_week_change}
                    changeType={timeComparison?.week_over_week_change !== null && timeComparison?.week_over_week_change >= 0 ? 'positive' : 'negative'}
                    icon={ClipboardList}
                    gradient="linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)"
                    tooltip="Total number of actions created in the selected period."
                    noDataMessage={timeComparison?.week_over_week_change === null ? "Insufficient data for trend" : null}
                  />
                  <KPICard
                    title="Completed Actions"
                    value={kpiData.completedActions}
                    change={timeComparison?.week_over_week_change}
                    changeType={timeComparison?.week_over_week_change !== null && timeComparison?.week_over_week_change >= 0 ? 'positive' : 'negative'}
                    icon={CheckCircle}
                    gradient="linear-gradient(135deg, #10b981 0%, #059669 100%)"
                    tooltip="Number of actions successfully completed in the selected period."
                    noDataMessage={timeComparison?.week_over_week_change === null ? "Insufficient data for trend" : null}
                  />
                  <KPICard
                    title="Pending Actions"
                    value={kpiData.pendingActions}
                    change={timeComparison?.week_over_week_change}
                    changeType={timeComparison?.week_over_week_change !== null && timeComparison?.week_over_week_change <= 0 ? 'positive' : 'negative'}
                    icon={AlertTriangle}
                    gradient={getGradient(personaTheme, 'dark')}
                    tooltip="Number of actions awaiting completion. Lower is better."
                    noDataMessage={timeComparison?.week_over_week_change === null ? "Insufficient data for trend" : null}
                  />
                </>
              )}
            </div>

            {/* Additional Metrics - Only show for managers */}
            {(user?.role === 'store_manager' || user?.role === 'regional_manager') && (completionRate || (staffProductivity && staffProductivity.length > 0)) && (
              <>
                <div className="metrics-section-header">
                  <h3 className="metrics-section-title">
                    Advanced Metrics
                  </h3>
                  <p className="metrics-section-subtitle">
                    Detailed performance indicators for store management
                  </p>
                </div>
                <div
                  className={`kpi-grid ${user?.role === 'store_manager' ? 'store-manager-bg' : user?.role === 'store_staff' ? 'store-staff-bg' : ''}`}
                >
                  {completionRate && (
                    <KPICard
                      title="Action Completion Rate"
                      value={`${completionRate.completion_rate}%`}
                      icon={Target}
                      color="#8b5cf6"
                      tooltip="Percentage of individual actions completed. This gives credit for partial progress, unlike Overall Compliance which requires all actions in a scan to be done."
                    />
                  )}
                  {staffProductivity && staffProductivity.length > 0 && (
                    <KPICard
                      title="Active Staff"
                      value={staffProductivity.length}
                      icon={Users}
                      color="#14b8a6"
                    />
                  )}
                </div>

                {/* Action Completion Rate Trend Chart - NOT for store managers */}
                {completionRateTrends && completionRateTrends.length > 0 && user?.role !== 'store_manager' && (
                  <div className="card chart-card chart-card-full">
                    <h3 className="chart-title">Action Completion Rate Trends (Last 7 Days)</h3>
                    <Suspense fallback={<ChartLoader />}>
                      <ActionCompletionRateTrendChart data={completionRateTrends} />
                    </Suspense>
                  </div>
                )}
              </>
            )}

            {/* Revenue & Compliance Trend Chart - Full Width (Only if data available) */}
            {revenueTrends && revenueTrends.length > 0 && (
              <div className="card chart-card chart-card-full">
                <h3 className="chart-title">Revenue & Compliance Trends (Last 7 Days)</h3>
                <Suspense fallback={<ChartLoader />}>
                  <RevenueComplianceTrendChart
                    revenueTrends={revenueTrends}
                    regionalBenchmarks={salesBenchmarks}
                  />
                </Suspense>
              </div>
            )}

            {/* Charts Grid */}
            <div className="charts-grid">
              <div className="card chart-card">
                <h3 className="chart-title">Actions by Type</h3>
                {actionsByType && actionsByType.length > 0 ? (
                  <Suspense fallback={<ChartLoader />}>
                    <ActionsByTypeChart
                      data={actionsByType}
                      onClick={handleActionTypeClick}
                      selectedType={actionTypeFilter}
                    />
                  </Suspense>
                ) : (
                  <div className="empty-chart-state">
                    <Package size={48} style={{ opacity: 0.3 }} />
                    <p style={{ color: 'white' }}>No actions data available</p>
                  </div>
                )}
              </div>
              <div className="card chart-card">
                <h3 className="chart-title">Actions by Priority</h3>
                {complianceData && complianceData.length > 0 ? (
                  <Suspense fallback={<ChartLoader />}>
                    <ComplianceScoreChart
                      data={complianceData}
                      onClick={handleSeverityClick}
                      selectedSeverity={severityFilter}
                    />
                  </Suspense>
                ) : (
                  <div className="empty-chart-state">
                    <Target size={48} style={{ opacity: 0.3 }} />
                    <p style={{ color: 'white' }}>No priority data available</p>
                  </div>
                )}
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

            {/* Manager-Only Charts: Category, Aisle, Resolution Time, Scan Quality, Violations */}
            {(user?.role === 'store_manager' || user?.role === 'regional_manager') && (
              <>
                {/* Performance by Category and Violations by Type - Side by Side */}
                {(categoryPerformance.length > 0 || violationBreakdown.length > 0) && (
                  <div className="charts-grid">
                    {categoryPerformance.length > 0 && (
                      <div className="card chart-card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <h3 className="chart-title" style={{ margin: 0 }}>Performance by Category</h3>
                          {user?.role === 'store_manager' && (
                            <select
                              value={selectedCategory}
                              onChange={(e) => setSelectedCategory(e.target.value)}
                              style={{
                                padding: '8px 12px',
                                borderRadius: '8px',
                                border: '1px solid rgba(255, 255, 255, 0.2)',
                                backgroundColor: 'rgba(0, 0, 0, 0.3)',
                                color: 'white',
                                fontSize: '13px',
                                cursor: 'pointer',
                                outline: 'none'
                              }}
                            >
                              <option value="all">All Categories</option>
                              {categoryPerformance.map(cat => (
                                <option key={cat.category} value={cat.category}>{cat.category}</option>
                              ))}
                            </select>
                          )}
                        </div>
                        <Suspense fallback={<ChartLoader />}>
                          <CategoryPerformanceChart data={selectedCategory === 'all' ? categoryPerformance : categoryPerformance.filter(c => c.category === selectedCategory)} />
                        </Suspense>
                      </div>
                    )}
                    {violationBreakdown.length > 0 && (
                      <div className="card chart-card">
                        <h3 className="chart-title">Violations by Type</h3>
                        <Suspense fallback={<ChartLoader />}>
                          <ViolationBreakdownChart data={violationBreakdown} groupBy="type" />
                        </Suspense>
                      </div>
                    )}
                  </div>
                )}

                {/* Performance by Aisle - Hidden for Store Managers */}
                {aislePerformance.length > 0 && user?.role !== 'store_manager' && (
                  <div className="charts-grid">
                    <div className="card chart-card">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <h3 className="chart-title" style={{ margin: 0 }}>Performance by Aisle</h3>
                      </div>
                      <Suspense fallback={<ChartLoader />}>
                        <AislePerformanceChart data={selectedAisle === 'all' ? aislePerformance : aislePerformance.filter(a => a.aisle === selectedAisle)} />
                      </Suspense>
                    </div>
                  </div>
                )}

                {/* Resolution Time and Scan Quality - Hidden for Store Managers */}
                {user?.role !== 'store_manager' && (resolutionTime.length > 0 || scanQualityTrends.length > 0) && (
                  <div className="charts-grid">
                    {resolutionTime.length > 0 && (
                      <div className="card chart-card">
                        <h3 className="chart-title">Average Resolution Time</h3>
                        <Suspense fallback={<ChartLoader />}>
                          <ResolutionTimeChart data={resolutionTime} />
                        </Suspense>
                      </div>
                    )}
                    {scanQualityTrends.length > 0 && (
                      <div className="card chart-card">
                        <h3 className="chart-title">Scan Quality Trend (Last 7 Days)</h3>
                        <Suspense fallback={<ChartLoader />}>
                          <ScanQualityTrendChart data={scanQualityTrends} />
                        </Suspense>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </>
        );

      case 'performance':
        const topStore = storePerformance.length > 0 ? storePerformance[0] : null;
        const needsAttention = storePerformance.length > 0 ? storePerformance[storePerformance.length - 1] : null;

        return (
          <div className="charts-grid">
            <div className="card chart-card chart-card-full">
              <h3 className="chart-title">Store Performance Comparison</h3>
              <Suspense fallback={<ChartLoader />}>
                <StorePerformanceChart data={storePerformance} />
              </Suspense>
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
                  <div style={{ fontSize: '14px', color: 'white' }}>No data available</div>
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
                  <div style={{ fontSize: '14px', color: 'white' }}>No data available</div>
                )}
              </div>
            </div>
          </div>
        );

      case 'sales':
        return (
          <div className="charts-grid">
            {/* Revenue KPI Cards */}
            <div
              className={`kpi-grid ${user?.role === 'store_manager' ? 'store-manager-bg' : user?.role === 'store_staff' ? 'store-staff-bg' : ''}`}
              style={{
                gridColumn: '1 / -1'
              }}
            >
              <RevenueKPICard
                title="Total Revenue"
                value={salesKPIs?.total_revenue || 0}
                change={salesKPIs?.revenue_growth_rate}
                icon={<DollarSign size={24} color="white" />}
                iconBg="linear-gradient(135deg, #667eea 0%, #764ba2 100%)"
                format="currency"
                loading={loading}
              />
              <RevenueKPICard
                title="Transactions"
                value={salesKPIs?.total_transactions || 0}
                change={salesKPIs?.transactions_growth_rate}
                icon={<ShoppingCart size={24} color="white" />}
                iconBg="linear-gradient(135deg, #f093fb 0%, #f5576c 100%)"
                format="number"
                loading={loading}
              />
              <RevenueKPICard
                title="Avg Transaction"
                value={salesKPIs?.avg_transaction_value || 0}
                change={salesKPIs?.avg_transaction_growth_rate}
                icon={<TrendingUp size={24} color="white" />}
                iconBg="linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)"
                format="currency"
                loading={loading}
              />
              <RevenueKPICard
                title="Units Sold"
                value={salesKPIs?.total_units_sold || 0}
                change={salesKPIs?.units_sold_growth_rate}
                icon={<Package size={24} color="white" />}
                iconBg="linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)"
                format="number"
                loading={loading}
              />
            </div>

            {/* Sales Regional Benchmarks */}
            <div style={{ gridColumn: '1 / -1' }}>
              <SalesRegionalBenchmarkCard data={salesBenchmarks} loading={loading} />
            </div>

            {/* Revenue Trend Chart */}
            <div className="card chart-card chart-card-full">
              <h3 className="chart-title">Revenue Trends (Last 7 Days)</h3>
              <Suspense fallback={<ChartLoader />}>
                <RevenueTrendChart data={revenueTrends} loading={loading} />
              </Suspense>
            </div>

            {/* Top Products Chart */}
            <div className="card chart-card chart-card-full">
              <h3 className="chart-title">Top Products by Revenue</h3>
              <Suspense fallback={<ChartLoader />}>
                <TopProductsChart data={topProducts} metric="revenue" loading={loading} />
              </Suspense>
            </div>
          </div>
        );

      case 'shelf':
        // Shelf Analytics Tab - Store Managers only
        return (
          <ShelfAnalytics
            storeId={user?.store_ids?.[0]}
            startDate={dateFrom}
            endDate={dateTo}
            loading={loading}
          />
        );

      case 'actions':
        return (
          <div>
            {/* Filter Controls */}
            <div className="card" style={{ marginBottom: 'var(--spacing-2xl)' }}>
              <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ flex: '1', minWidth: '200px' }}>
                  <label style={{ display: 'block', fontSize: '14px', fontWeight: '600', marginBottom: '0.5rem', textTransform: 'none' }}>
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
                  <label style={{ display: 'block', fontSize: '14px', fontWeight: '600', marginBottom: '0.5rem', textTransform: 'none' }}>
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
                        background: 'var(--gradient-primary)',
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
                <h3 style={{ fontSize: '18px', fontWeight: '600', color: 'white', marginBottom: '0.5rem' }}>
                  No Actions Found
                </h3>
                <p style={{ fontSize: '14px', color: 'white' }}>
                  No open actions found for the selected date range.
                </p>
              </div>
            ) : (
              actionsByDay.map((day) => (
                <div key={day.date} className="card" style={{ marginBottom: 'var(--spacing-2xl)' }}>
                  {/* Day Header */}
                  <div style={{
                    borderBottom: '1px solid rgba(255, 255, 255, 0.2)',
                    paddingBottom: '1rem',
                    marginBottom: '1rem'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <h3 style={{ fontSize: '18px', fontWeight: '600', color: 'white' }}>
                        {format(new Date(day.date), 'MMMM dd, yyyy')}
                      </h3>
                      <div style={{ display: 'flex', gap: '1rem', fontSize: '14px' }}>
                        <span style={{ color: 'rgba(255, 255, 255, 0.9)' }}>
                          Total Actions: <strong>{day.summary.total}</strong>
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
                          border: '1px solid rgba(255, 255, 255, 0.2)',
                          borderRadius: '8px',
                          backgroundColor: 'rgba(255, 255, 255, 0.1)',
                          backdropFilter: 'blur(10px)',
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
                                backgroundColor: action.priority === 'High' ? 'rgba(239, 68, 68, 0.2)' : action.priority === 'Medium' ? 'rgba(245, 158, 11, 0.2)' : 'rgba(59, 130, 246, 0.2)',
                                color: 'white',
                                border: action.priority === 'High' ? '1px solid rgba(239, 68, 68, 0.4)' : action.priority === 'Medium' ? '1px solid rgba(245, 158, 11, 0.4)' : '1px solid rgba(59, 130, 246, 0.4)'
                              }}
                            >
                              {action.priority}
                            </span>
                            {/* Action Type */}
                            <span style={{ fontSize: '14px', fontWeight: '600', color: 'white' }}>
                              {action.action_type}
                            </span>
                            {/* Store ID */}
                            <span style={{ fontSize: '12px', color: 'rgba(255, 255, 255, 0.8)' }}>
                              Store: {action.store_id}
                            </span>
                            {action.aisle && (
                              <span style={{ fontSize: '12px', color: 'rgba(255, 255, 255, 0.8)' }}>
                                Aisle: {action.aisle}
                              </span>
                            )}
                          </div>
                          {/* Description */}
                          <p style={{ fontSize: '14px', color: 'rgba(255, 255, 255, 0.9)', margin: 0 }}>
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
                              background: resolvingActionId === action.action_id ? '#9ca3af' : 'var(--gradient-primary)',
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
      {/* Unified Dashboard Header with Date Filter */}
      <div
        className="dashboard-header-container"
        style={{
          boxShadow: getHeaderContainerShadow(personaTheme)
        }}
      >
        <div className="page-header">
          <div>
            <h1 className="page-title">
              {user?.role === 'store_staff' ? 'Store Staff Action Hub' :
               user?.role === 'store_manager' ? 'Store Manager Command Center' :
               'Dashboard'}
            </h1>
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

        {/* Global Date Filter - Integrated into header */}
        <div className="global-date-filter">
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

      {/* Tabs and Content Container */}
      <div className="dashboard-tabs-container">
        {/* Tabs */}
        <div className="dashboard-tabs">
          {/* Tab 1: Compliance Overview - FIRST for all users */}
          <button
            className={`tab ${activeTab === 'overview' ? 'tab-active' : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            <BarChart3 size={18} />
            Compliance Overview
          </button>
          {/* Tab 2: Actions - SECOND for all users */}
          <button
            className={`tab ${activeTab === 'actions' ? 'tab-active' : ''}`}
            onClick={() => setActiveTab('actions')}
          >
            <ClipboardList size={18} />
            Actions
          </button>
          {/* Tab 3: Shelf Analytics - THIRD for Store Managers only */}
          {user?.role === 'store_manager' && (
            <button
              className={`tab ${activeTab === 'shelf' ? 'tab-active' : ''}`}
              onClick={() => setActiveTab('shelf')}
            >
              <Package size={18} />
              Shelf Analytics
            </button>
          )}
          {/* Tab 4: Sales & Revenue - FOURTH for Store Managers only */}
          {user?.role === 'store_manager' && (
            <button
              className={`tab ${activeTab === 'sales' ? 'tab-active' : ''}`}
              onClick={() => setActiveTab('sales')}
            >
              <DollarSign size={18} />
              Sales & Revenue
            </button>
          )}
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
          {/* AI-Powered Dashboard Summary - Above Tabs */}
          <DashboardSummary
            data={{
              kpiData,
              salesKPIs,
              trendData,
              categoryPerformance,
              violationBreakdown,
              storePerformance,
              topProducts: topProducts?.slice(0, 3),
              actionsByDay,
              completionRate
            }}
            userRole={user?.role}
            activeTab={activeTab}
            loading={loading}
          />
          
          {renderContent()}
        </div>
      </div>

      {/* AI Chatbot Widget */}
      <ChatbotWidget />
    </div>
  );
}
