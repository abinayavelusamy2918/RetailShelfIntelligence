import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator,
  Platform,
  Modal,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { BarChart, PieChart, LineChart } from 'react-native-chart-kit';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useNavigation } from '@react-navigation/native';
import { useStore } from '../context/StoreContext';
import apiService from '../services/api';

const screenWidth = Dimensions.get('window').width;

interface KPICardProps {
  title: string;
  value: string | number;
  color: string;
  icon?: string;
}

const KPICard: React.FC<KPICardProps> = ({ title, value, color }) => (
  <View style={[styles.kpiCard, { borderLeftColor: color }]}>
    <Text style={styles.kpiTitle}>{title}</Text>
    <Text style={[styles.kpiValue, { color }]}>{value}</Text>
  </View>
);

export default function DashboardScreen() {
  const navigation = useNavigation();
  const { selectedStore, user } = useStore();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');

  // KPI State
  const [totalActions, setTotalActions] = useState(0);
  const [pendingActions, setPendingActions] = useState(0);
  const [completedActions, setCompletedActions] = useState(0);
  const [complianceScore, setComplianceScore] = useState(0);

  // Chart Data
  const [actionsByType, setActionsByType] = useState<any[]>([]);
  const [priorityData, setPriorityData] = useState<any[]>([]);
  const [trendData, setTrendData] = useState<any[]>([]);
  const [storePerformance, setStorePerformance] = useState<any[]>([]);

  // Actions list state
  const [actionsByDay, setActionsByDay] = useState<any[]>([]);
  const [actionTypeFilter, setActionTypeFilter] = useState<string | null>(null);
  const [priorityFilter, setPriorityFilter] = useState<string | null>(null);
  const [selectedAction, setSelectedAction] = useState<any>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [resolvingActionId, setResolvingActionId] = useState<string | null>(null);

  // Date filters (default: last 7 days)
  const [dateFrom, setDateFrom] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() - 7);
    return date;
  });
  const [dateTo, setDateTo] = useState(new Date());
  const [showDateFromPicker, setShowDateFromPicker] = useState(false);
  const [showDateToPicker, setShowDateToPicker] = useState(false);

  // Track committed dates (only fetch when picker is closed)
  const [committedDateFrom, setCommittedDateFrom] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() - 7);
    return date;
  });
  const [committedDateTo, setCommittedDateTo] = useState(new Date());

  useEffect(() => {
    if (selectedStore) {
      fetchDashboardData();
    }
  }, [selectedStore, committedDateFrom, committedDateTo]);

  useEffect(() => {
    // Fetch actions when on actions tab or date range changes
    // Note: Filters now trigger immediately on click, so they're not in dependencies
    console.log('[DASHBOARD] useEffect triggered - activeTab:', activeTab);
    if (activeTab === 'actions' && selectedStore) {
      console.log('[DASHBOARD] Fetching actions by day');
      fetchActionsByDay();
    }
  }, [activeTab, selectedStore, committedDateFrom, committedDateTo]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);

      const params = {
        store_id: selectedStore?.id,
        from_date: committedDateFrom.toISOString().split('T')[0],
        to_date: committedDateTo.toISOString().split('T')[0],
      };

      // Fetch all data in parallel using Promise.allSettled to handle partial failures
      // This allows the dashboard to show data from successful endpoints even if some fail
      // Store Performance is only available for store_manager and regional_manager roles
      const apiCalls = [
        apiService.getKPIs(params),
        apiService.getAnalyticsActionsByType(params),
        apiService.getAnalyticsCompliance(params),
        apiService.getAnalyticsTrends({ days: 7 }),
      ];

      // Only fetch store performance for managers
      if (user?.role === 'store_manager' || user?.role === 'regional_manager') {
        apiCalls.push(apiService.getAnalyticsStorePerformance(params));
      }

      const results = await Promise.allSettled(apiCalls);

      // Extract data from settled promises
      const kpisData = results[0].status === 'fulfilled' ? results[0].value : { total_actions: 0, pending_actions: 0, completed_actions: 0, compliance_score: 0 };
      const actionsByTypeData = results[1].status === 'fulfilled' ? results[1].value : [];
      const complianceData = results[2].status === 'fulfilled' ? results[2].value : [];
      const trendsData = results[3].status === 'fulfilled' ? results[3].value : [];
      // Store performance is at index 4 only if user has manager role
      const storePerformanceData = (user?.role === 'store_manager' || user?.role === 'regional_manager') && results[4]
        ? (results[4].status === 'fulfilled' ? results[4].value : [])
        : [];

      // Log any failed requests
      results.forEach((result, index) => {
        if (result.status === 'rejected') {
          const endpoints = ['KPIs', 'Actions by Type', 'Compliance', 'Trends', 'Store Performance'];
          console.warn(`Failed to fetch ${endpoints[index]}:`, result.reason);
        }
      });

      // Update KPIs from analytics endpoint
      setTotalActions(kpisData.total_actions || 0);
      setPendingActions(kpisData.pending_actions || 0);
      setCompletedActions(kpisData.completed_actions || 0);
      setComplianceScore(kpisData.compliance_score || 0);

      // Prepare chart data from analytics endpoint (returns array directly)
      const chartData = (Array.isArray(actionsByTypeData) ? actionsByTypeData : []).map((item: any) => ({
        name: item.typeKey || item.action_type,
        count: item.count || 0,
      }));
      setActionsByType(chartData);

      // Process compliance data for pie chart
      // API returns: [{name: "Low Priority", value: 12.5}, {name: "Medium Priority", value: 37.5}, {name: "High Priority", value: 50.0}]
      const complianceChartData = (Array.isArray(complianceData) ? complianceData : []).map((item: any) => ({
        name: item.name || 'Unknown',
        count: Math.round(item.value || 0), // Round to whole number
        color: item.name === 'High Priority' ? '#ef4444' : item.name === 'Medium Priority' ? '#f59e0b' : '#10b981',
        legendFontColor: '#374151',
        legendFontSize: 12,
      })).filter(item => item.count > 0);

      setPriorityData(complianceChartData);

      // Set trends data - map API response to chart format
      // API returns: [{date: "2025-01-15", completed: 5, pending: 3, total: 8}, ...]
      const trendsChartData = (Array.isArray(trendsData) ? trendsData : []).map((item: any) => ({
        date: item.date || '',
        count: item.total || 0,
        completed: item.completed || 0,
        pending: item.pending || 0,
      }));
      setTrendData(trendsChartData);

      // Set store performance data (may be empty if user doesn't have regional_manager role)
      setStorePerformance(Array.isArray(storePerformanceData) ? storePerformanceData : []);

    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchDashboardData();
    if (activeTab === 'actions') {
      fetchActionsByDay();
    }
  };

  const fetchActionsByDay = async () => {
    try {
      setLoading(true);

      const params: any = {
        store_id: selectedStore?.id,
        from_date: committedDateFrom.toISOString().split('T')[0],
        to_date: committedDateTo.toISOString().split('T')[0],
        status: 'OPEN', // Only show open actions
      };

      // Add action type filter if set
      if (actionTypeFilter) {
        params.action_type = actionTypeFilter;
      }

      // Add priority filter if set
      if (priorityFilter) {
        params.priority = priorityFilter;
      }

      console.log('[DASHBOARD] Calling getActionsByDay with params:', params);
      const response = await apiService.getActionsByDay(params);
      console.log('[DASHBOARD] getActionsByDay response:', response);
      setActionsByDay(response.days || []);
    } catch (error) {
      console.error('Failed to fetch actions by day:', error);
      setActionsByDay([]);
    } finally {
      setLoading(false);
    }
  };

  const handleResolveAction = async (actionId: string) => {
    setResolvingActionId(actionId);
    try {
      await apiService.updateAction(actionId, {
        status: 'DONE',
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

  const handleShowDetails = (action: any) => {
    setSelectedAction(action);
    setShowDetailModal(true);
  };

  const clearFilters = () => {
    setActionTypeFilter(null);
    setPriorityFilter(null);
  };

  // Handle chart clicks to navigate to actions tab with filters
  const handleActionTypeClick = (actionType: string) => {
    console.log('[CHART] Action type clicked:', actionType);
    setActionTypeFilter(actionType);
    setPriorityFilter(null);
    setActiveTab('actions');
  };

  const handlePriorityClick = (priority: string) => {
    console.log('[CHART] Priority clicked:', priority);
    // Map from chart labels to priority values
    const priorityMap: { [key: string]: string } = {
      'High Priority': 'High',
      'Medium Priority': 'Medium',
      'Low Priority': 'Low',
    };
    setPriorityFilter(priorityMap[priority] || priority);
    setActionTypeFilter(null);
    setActiveTab('actions');
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case 'overview':
        return (
          <View>
            {/* KPI Cards */}
            <View style={styles.kpiGrid}>
              <KPICard
                title="Total Actions"
                value={totalActions}
                color="#3b82f6"
              />
              <KPICard
                title="Pending"
                value={pendingActions}
                color="#f59e0b"
              />
              <KPICard
                title="Completed"
                value={completedActions}
                color="#10b981"
              />
              <KPICard
                title="Compliance"
                value={`${complianceScore}%`}
                color="#8b5cf6"
              />
            </View>

            {/* Actions by Type Chart - Custom styled to match web */}
            {actionsByType.length > 0 && (
              <View style={styles.chartCard}>
                <Text style={styles.chartTitle}>Actions by Type</Text>
                <View style={{ padding: 16 }}>
                  {(() => {
                    const maxCount = Math.max(...actionsByType.map(i => i.count), 1);
                    const typeMap: { [key: string]: string } = {
                      'RESTOCK': 'Restock',
                      'MOVE': 'Move',
                      'REORDER': 'Reorder',
                      'REMOVE_EXCESS': 'Remove Excess',
                      'ADD_FACINGS': 'Add Facings',
                      'REPRINT_LABEL': 'Reprint',
                      'REMOVE_OR_RELOCATE': 'Remove',
                      'REMOVE': 'Remove',
                    };
                    // Match web app colors exactly
                    const colorMap: { [key: string]: string } = {
                      'RESTOCK': '#3b82f6',
                      'MOVE': '#8b5cf6',
                      'REORDER': '#8b5cf6',
                      'REMOVE_EXCESS': '#5b5b5b',
                      'REMOVE': '#6b7280',
                      'REMOVE_OR_RELOCATE': '#6b7280',
                      'ADD_FACINGS': '#10b981',
                      'REPRINT_LABEL': '#f59e0b',
                    };

                    return actionsByType.map((item, index) => {
                      const displayName = typeMap[item.name] || item.name.replace(/_/g, ' ');
                      const color = colorMap[item.name] || '#6b7280';
                      const barWidth = (item.count / maxCount) * 100;

                      return (
                        <TouchableOpacity
                          key={index}
                          onPress={() => handleActionTypeClick(item.name)}
                          style={{ marginBottom: 16 }}
                        >
                          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                            <Text style={{ fontSize: 12, color: '#6b7280', width: 90, fontWeight: '500' }}>
                              {displayName}
                            </Text>
                            <View style={{ flex: 1, height: 32, backgroundColor: '#f9fafb', borderRadius: 8, overflow: 'hidden', marginLeft: 8 }}>
                              <View
                                style={{
                                  height: '100%',
                                  width: `${barWidth}%`,
                                  backgroundColor: color,
                                  borderTopRightRadius: 8,
                                  borderBottomRightRadius: 8,
                                }}
                              />
                            </View>
                            <Text style={{ fontSize: 13, fontWeight: '700', color: '#111827', marginLeft: 8, width: 40, textAlign: 'right' }}>
                              {item.count}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      );
                    });
                  })()}
                </View>

                {/* Filter Hint */}
                <View style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
                  <Text style={{ fontSize: 11, color: '#9ca3af', fontStyle: 'italic', textAlign: 'center' }}>
                    Tap any bar to filter actions by type
                  </Text>
                </View>
              </View>
            )}

            {/* Compliance Status Pie Chart */}
            {priorityData.length > 0 && (
              <View style={styles.chartCard}>
                <Text style={styles.chartTitle}>Compliance Distribution</Text>
                <View style={styles.pieChartWrapper}>
                  <PieChart
                    data={priorityData.map((item) => ({
                      name: `${item.count}%`,
                      population: item.count,
                      color: item.color,
                      legendFontColor: '#374151',
                      legendFontSize: 13,
                    }))}
                    width={screenWidth - 40}
                    height={220}
                    chartConfig={{
                      color: (opacity = 1) => `rgba(255, 255, 255, ${opacity})`,
                    }}
                    accessor="population"
                    backgroundColor="transparent"
                    paddingLeft="15"
                    center={[10, 10]}
                    absolute
                    hasLegend={false}
                  />
                </View>

                {/* Clickable Legend */}
                <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, borderTopWidth: 1, borderTopColor: '#e5e7eb' }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, flexWrap: 'wrap' }}>
                    {priorityData.map((item, index) => (
                      <TouchableOpacity
                        key={index}
                        onPress={() => {
                          console.log('[COMPLIANCE] Tapped priority:', item.name);
                          handlePriorityClick(item.name);
                        }}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          paddingVertical: 8,
                          paddingHorizontal: 14,
                          backgroundColor: '#f9fafb',
                          borderRadius: 16,
                          borderWidth: 1,
                          borderColor: '#e5e7eb'
                        }}
                        activeOpacity={0.7}
                      >
                        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: item.color, marginRight: 6 }} />
                        <Text style={{ fontSize: 12, color: '#374151', fontWeight: '600' }}>
                          {item.name.replace(' Priority', '')}
                        </Text>
                        <Text style={{ fontSize: 11, color: '#6b7280', marginLeft: 4 }}>
                          {item.count}%
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <Text style={{ fontSize: 10, color: '#9ca3af', fontStyle: 'italic', textAlign: 'center', marginTop: 8 }}>
                    Tap to filter by priority
                  </Text>
                </View>
              </View>
            )}
          </View>
        );

      case 'actions':
        return (
          <View>
            {/* Filter Controls */}
            <View style={styles.filterCard}>
              <Text style={styles.filterSectionTitle}>Filter Actions</Text>

              {/* Action Type Filter */}
              <View style={styles.filterSection}>
                <Text style={styles.filterLabel}>Action Type</Text>
                <View style={styles.filterChipsContainer}>
                  <TouchableOpacity
                    style={[styles.filterChip, !actionTypeFilter && styles.filterChipActive]}
                    onPress={() => {
                      console.log('[FILTER] Action type changed to: All');
                      setActionTypeFilter(null);
                      fetchActionsByDay();
                    }}
                  >
                    <Text style={[styles.filterChipText, !actionTypeFilter && styles.filterChipTextActive]}>
                      All
                    </Text>
                  </TouchableOpacity>
                  {['RESTOCK', 'MOVE', 'REORDER', 'REMOVE_EXCESS', 'ADD_FACINGS', 'REPRINT_LABEL'].map((type) => (
                    <TouchableOpacity
                      key={type}
                      style={[styles.filterChip, actionTypeFilter === type && styles.filterChipActive]}
                      onPress={() => {
                        console.log('[FILTER] Action type changed to:', type);
                        setActionTypeFilter(type);
                        fetchActionsByDay();
                      }}
                    >
                      <Text style={[styles.filterChipText, actionTypeFilter === type && styles.filterChipTextActive]}>
                        {type.replace(/_/g, ' ')}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Priority Filter */}
              <View style={styles.filterSection}>
                <Text style={styles.filterLabel}>Priority</Text>
                <View style={styles.filterChipsContainer}>
                  <TouchableOpacity
                    style={[styles.filterChip, !priorityFilter && styles.filterChipActive]}
                    onPress={() => {
                      console.log('[FILTER] Priority changed to: All');
                      setPriorityFilter(null);
                      fetchActionsByDay();
                    }}
                  >
                    <Text style={[styles.filterChipText, !priorityFilter && styles.filterChipTextActive]}>
                      All
                    </Text>
                  </TouchableOpacity>
                  {['High', 'Medium', 'Low'].map((priority) => (
                    <TouchableOpacity
                      key={priority}
                      style={[styles.filterChip, priorityFilter === priority && styles.filterChipActive]}
                      onPress={() => {
                        console.log('[FILTER] Priority changed to:', priority);
                        setPriorityFilter(priority);
                        fetchActionsByDay();
                      }}
                    >
                      <Text style={[styles.filterChipText, priorityFilter === priority && styles.filterChipTextActive]}>
                        {priority}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Clear All Filters Button */}
              {(actionTypeFilter || priorityFilter) && (
                <TouchableOpacity style={styles.clearAllFiltersButton} onPress={clearFilters}>
                  <Text style={styles.clearAllFiltersText}>Clear All Filters</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Actions List */}
            {actionsByDay.length === 0 ? (
              <View style={styles.emptyActionsContainer}>
                <Text style={styles.emptyActionsTitle}>No Actions Found</Text>
                <Text style={styles.emptyActionsText}>
                  No open actions found for the selected date range.
                </Text>
              </View>
            ) : (
              actionsByDay.map((day) => (
                <View key={day.date} style={styles.dayCard}>
                  {/* Day Header */}
                  <View style={styles.dayHeader}>
                    <Text style={styles.dayDate}>
                      {new Date(day.date).toLocaleDateString('en-US', {
                        month: 'long',
                        day: 'numeric',
                        year: 'numeric'
                      })}
                    </Text>
                    <View style={styles.daySummary}>
                      <Text style={styles.daySummaryText}>
                        Total: <Text style={styles.daySummaryBold}>{day.summary?.total || 0}</Text>
                      </Text>
                      <Text style={styles.daySummaryHighPriority}>
                        High: <Text style={styles.daySummaryBold}>{day.summary?.high_priority || 0}</Text>
                      </Text>
                    </View>
                  </View>

                  {/* Actions */}
                  {day.actions.map((action: any) => (
                    <View key={action.action_id} style={styles.actionItem}>
                      <View style={styles.actionInfo}>
                        <View style={styles.actionHeader}>
                          <View style={[
                            styles.priorityBadge,
                            action.priority === 'High' ? styles.priorityHigh :
                            action.priority === 'Medium' ? styles.priorityMedium :
                            styles.priorityLow
                          ]}>
                            <Text style={styles.priorityText}>{action.priority}</Text>
                          </View>
                          <Text style={styles.actionType}>{action.action_type}</Text>
                        </View>
                        <Text style={styles.actionDescription}>{action.description}</Text>
                        {action.aisle && (
                          <Text style={styles.actionMeta}>Aisle: {action.aisle}</Text>
                        )}
                      </View>

                      <View style={styles.actionButtons}>
                        <TouchableOpacity
                          style={styles.detailsButton}
                          onPress={() => handleShowDetails(action)}
                        >
                          <Text style={styles.detailsButtonText}>Details</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[
                            styles.resolveButton,
                            resolvingActionId === action.action_id && styles.resolveButtonDisabled
                          ]}
                          onPress={() => handleResolveAction(action.action_id)}
                          disabled={resolvingActionId === action.action_id}
                        >
                          <Text style={styles.resolveButtonText}>
                            {resolvingActionId === action.action_id ? 'Resolving...' : 'Resolve'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </View>
              ))
            )}

            {/* Detail Modal */}
            <Modal
              visible={showDetailModal}
              transparent={true}
              animationType="fade"
              onRequestClose={() => setShowDetailModal(false)}
            >
              <TouchableOpacity
                style={styles.modalOverlay}
                activeOpacity={1}
                onPress={() => setShowDetailModal(false)}
              >
                <TouchableOpacity
                  activeOpacity={1}
                  style={styles.detailModal}
                  onPress={(e) => e.stopPropagation()}
                >
                  <View style={styles.detailModalHeader}>
                    <Text style={styles.detailModalTitle}>Action Details</Text>
                    <TouchableOpacity onPress={() => setShowDetailModal(false)}>
                      <Text style={styles.detailModalClose}>✕</Text>
                    </TouchableOpacity>
                  </View>

                  {selectedAction && (
                    <ScrollView style={styles.detailModalContent}>
                      <View style={styles.detailField}>
                        <Text style={styles.detailFieldLabel}>ACTION ID</Text>
                        <Text style={styles.detailFieldValue}>{selectedAction.action_id}</Text>
                      </View>

                      <View style={styles.detailField}>
                        <Text style={styles.detailFieldLabel}>TYPE</Text>
                        <Text style={styles.detailFieldValue}>{selectedAction.action_type}</Text>
                      </View>

                      <View style={styles.detailField}>
                        <Text style={styles.detailFieldLabel}>PRIORITY</Text>
                        <Text style={styles.detailFieldValue}>{selectedAction.priority}</Text>
                      </View>

                      <View style={styles.detailField}>
                        <Text style={styles.detailFieldLabel}>STORE</Text>
                        <Text style={styles.detailFieldValue}>{selectedAction.store_id}</Text>
                      </View>

                      {selectedAction.aisle && (
                        <View style={styles.detailField}>
                          <Text style={styles.detailFieldLabel}>AISLE</Text>
                          <Text style={styles.detailFieldValue}>{selectedAction.aisle}</Text>
                        </View>
                      )}

                      <View style={styles.detailField}>
                        <Text style={styles.detailFieldLabel}>DESCRIPTION</Text>
                        <Text style={styles.detailFieldValue}>{selectedAction.description}</Text>
                      </View>

                      {selectedAction.details && Object.keys(selectedAction.details).length > 0 && (
                        <View style={styles.detailField}>
                          <Text style={styles.detailFieldLabel}>ADDITIONAL DETAILS</Text>
                          <Text style={styles.detailFieldValue}>
                            {JSON.stringify(selectedAction.details, null, 2)}
                          </Text>
                        </View>
                      )}

                      <View style={styles.detailField}>
                        <Text style={styles.detailFieldLabel}>CREATED AT</Text>
                        <Text style={styles.detailFieldValue}>
                          {new Date(selectedAction.created_at).toLocaleString()}
                        </Text>
                      </View>
                    </ScrollView>
                  )}
                </TouchableOpacity>
              </TouchableOpacity>
            </Modal>
          </View>
        );

      case 'trends':
        return (
          <View>
            {trendData.length > 0 && (
              <View style={styles.chartCard}>
                <Text style={styles.chartTitle}>Actions Trend (Last 7 Days)</Text>
                <LineChart
                  data={{
                    labels: trendData.map(item => item.date?.substring(5) || ''),
                    datasets: [
                      {
                        data: trendData.map(item => item.completed || 0),
                        color: (opacity = 1) => `rgba(16, 185, 129, ${opacity})`, // Green for Completed
                        strokeWidth: 2,
                      },
                      {
                        data: trendData.map(item => item.pending || 0),
                        color: (opacity = 1) => `rgba(245, 158, 11, ${opacity})`, // Orange for Pending
                        strokeWidth: 2,
                      },
                      {
                        data: trendData.map(item => item.count || 0),
                        color: (opacity = 1) => `rgba(59, 130, 246, ${opacity})`, // Blue for Total
                        strokeWidth: 2,
                      },
                    ],
                    legend: ['Completed', 'Pending', 'Total'],
                  }}
                  width={screenWidth - 40}
                  height={240}
                  yAxisLabel=""
                  yAxisSuffix=""
                  chartConfig={{
                    backgroundColor: '#ffffff',
                    backgroundGradientFrom: '#ffffff',
                    backgroundGradientTo: '#ffffff',
                    decimalPlaces: 0,
                    color: (opacity = 1) => `rgba(59, 130, 246, ${opacity})`,
                    labelColor: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
                    style: {
                      borderRadius: 16,
                    },
                    propsForLabels: {
                      fontSize: 10,
                    },
                  }}
                  style={styles.chart}
                  bezier
                />
              </View>
            )}

            {/* Actions by Type Chart - Custom styled to match web */}
            {actionsByType.length > 0 && (
              <View style={styles.chartCard}>
                <Text style={styles.chartTitle}>Actions by Type</Text>
                <View style={{ padding: 16 }}>
                  {(() => {
                    const maxCount = Math.max(...actionsByType.map(i => i.count), 1);
                    const typeMap: { [key: string]: string } = {
                      'RESTOCK': 'Restock',
                      'MOVE': 'Move',
                      'REORDER': 'Reorder',
                      'REMOVE_EXCESS': 'Remove Excess',
                      'ADD_FACINGS': 'Add Facings',
                      'REPRINT_LABEL': 'Reprint',
                      'REMOVE_OR_RELOCATE': 'Remove',
                      'REMOVE': 'Remove',
                    };
                    // Match web app colors exactly
                    const colorMap: { [key: string]: string } = {
                      'RESTOCK': '#3b82f6',
                      'MOVE': '#8b5cf6',
                      'REORDER': '#8b5cf6',
                      'REMOVE_EXCESS': '#5b5b5b',
                      'REMOVE': '#6b7280',
                      'REMOVE_OR_RELOCATE': '#6b7280',
                      'ADD_FACINGS': '#10b981',
                      'REPRINT_LABEL': '#f59e0b',
                    };

                    return actionsByType.map((item, index) => {
                      const displayName = typeMap[item.name] || item.name.replace(/_/g, ' ');
                      const color = colorMap[item.name] || '#6b7280';
                      const barWidth = (item.count / maxCount) * 100;

                      return (
                        <TouchableOpacity
                          key={index}
                          onPress={() => handleActionTypeClick(item.name)}
                          style={{ marginBottom: 16 }}
                        >
                          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                            <Text style={{ fontSize: 12, color: '#6b7280', width: 90, fontWeight: '500' }}>
                              {displayName}
                            </Text>
                            <View style={{ flex: 1, height: 32, backgroundColor: '#f9fafb', borderRadius: 8, overflow: 'hidden', marginLeft: 8 }}>
                              <View
                                style={{
                                  height: '100%',
                                  width: `${barWidth}%`,
                                  backgroundColor: color,
                                  borderTopRightRadius: 8,
                                  borderBottomRightRadius: 8,
                                }}
                              />
                            </View>
                            <Text style={{ fontSize: 13, fontWeight: '700', color: '#111827', marginLeft: 8, width: 40, textAlign: 'right' }}>
                              {item.count}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      );
                    });
                  })()}
                </View>

                {/* Filter Hint */}
                <View style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
                  <Text style={{ fontSize: 11, color: '#9ca3af', fontStyle: 'italic', textAlign: 'center' }}>
                    Tap any bar to filter actions by type
                  </Text>
                </View>
              </View>
            )}
          </View>
        );

      case 'performance':
        const topStore = storePerformance.length > 0 ? storePerformance[0] : null;
        const needsAttention = storePerformance.length > 0 ? storePerformance[storePerformance.length - 1] : null;

        return (
          <View>
            {storePerformance.length > 0 && (
              <View style={styles.chartCard}>
                <Text style={styles.chartTitle}>Store Performance Comparison</Text>
                <BarChart
                  data={{
                    labels: storePerformance.slice(0, 5).map(item => item.store_name?.substring(0, 8) || ''),
                    datasets: [{
                      data: storePerformance.slice(0, 5).map(item => item.compliance || 0),
                    }],
                  }}
                  width={screenWidth - 40}
                  height={220}
                  yAxisLabel=""
                  yAxisSuffix="%"
                  chartConfig={{
                    backgroundColor: '#ffffff',
                    backgroundGradientFrom: '#ffffff',
                    backgroundGradientTo: '#ffffff',
                    decimalPlaces: 0,
                    color: (opacity = 1) => `rgba(16, 185, 129, ${opacity})`,
                    labelColor: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
                    style: {
                      borderRadius: 16,
                    },
                    propsForLabels: {
                      fontSize: 10,
                    },
                  }}
                  style={styles.chart}
                  fromZero
                  showValuesOnTopOfBars
                />
              </View>
            )}

            {/* Performance KPIs */}
            <View style={styles.performanceGrid}>
              <View style={styles.performanceCard}>
                <Text style={styles.performanceCardTitle}>Top Performing Store</Text>
                {topStore ? (
                  <View>
                    <Text style={[styles.performanceStoreName, { color: '#10b981' }]}>
                      {topStore.store_name}
                    </Text>
                    <Text style={styles.performanceDetail}>
                      {topStore.compliance}% Compliance Score
                    </Text>
                    <Text style={styles.performanceDetail}>
                      {topStore.violations} Active Violations
                    </Text>
                  </View>
                ) : (
                  <Text style={styles.performanceDetail}>No data available</Text>
                )}
              </View>

              <View style={styles.performanceCard}>
                <Text style={styles.performanceCardTitle}>Needs Attention</Text>
                {needsAttention ? (
                  <View>
                    <Text style={[styles.performanceStoreName, { color: '#f59e0b' }]}>
                      {needsAttention.store_name}
                    </Text>
                    <Text style={styles.performanceDetail}>
                      {needsAttention.compliance}% Compliance Score
                    </Text>
                    <Text style={styles.performanceDetail}>
                      {needsAttention.violations} Active Violations
                    </Text>
                  </View>
                ) : (
                  <Text style={styles.performanceDetail}>No data available</Text>
                )}
              </View>
            </View>
          </View>
        );

      default:
        return null;
    }
  };

  if (!selectedStore) {
    return (
      <View style={styles.container}>
        <Text style={styles.emptyText}>Please select a store from Settings</Text>
      </View>
    );
  }

  if (loading && !refreshing) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#3b82f6" />
        <Text style={styles.loadingText}>Loading dashboard...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      {/* Store Info */}
      <View style={styles.infoBar}>
        <Text style={styles.storeName}>{selectedStore.name}</Text>
      </View>

      {/* Date Filter */}
      <View style={styles.dateFilterContainer}>
        <Text style={styles.dateFilterLabel}>Date Range:</Text>
        <View style={styles.datePickerRow}>
          <TouchableOpacity
            style={styles.datePickerButton}
            onPress={() => setShowDateFromPicker(true)}
          >
            <Text style={styles.datePickerText}>
              {dateFrom.toLocaleDateString()}
            </Text>
          </TouchableOpacity>
          <Text style={styles.dateRangeSeparator}>to</Text>
          <TouchableOpacity
            style={styles.datePickerButton}
            onPress={() => setShowDateToPicker(true)}
          >
            <Text style={styles.datePickerText}>
              {dateTo.toLocaleDateString()}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Date Pickers - iOS needs Modal wrapper, Android shows native picker */}
      {Platform.OS === 'ios' ? (
        <>
          <Modal
            visible={showDateFromPicker}
            transparent={true}
            animationType="slide"
            onRequestClose={() => setShowDateFromPicker(false)}
          >
            <TouchableOpacity
              style={styles.modalOverlay}
              activeOpacity={1}
              onPress={() => {
                setShowDateFromPicker(false);
                setDateFrom(committedDateFrom); // Revert to committed date if cancelled
              }}
            >
              <TouchableOpacity
                activeOpacity={1}
                style={styles.datePickerModal}
                onPress={(e) => e.stopPropagation()}
              >
                <View style={styles.datePickerHeader}>
                  <Text style={styles.datePickerTitle}>Select Start Date</Text>
                  <TouchableOpacity
                    style={styles.datePickerDoneButton}
                    onPress={() => {
                      setShowDateFromPicker(false);
                      setCommittedDateFrom(dateFrom); // Commit the date when Done is pressed
                    }}
                  >
                    <Text style={styles.datePickerDoneText}>Done</Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.datePickerContainer}>
                  <DateTimePicker
                    value={dateFrom}
                    mode="date"
                    display="spinner"
                    onChange={(event, selectedDate) => {
                      if (selectedDate) {
                        setDateFrom(selectedDate);
                      }
                    }}
                    textColor="#000000"
                  />
                </View>
              </TouchableOpacity>
            </TouchableOpacity>
          </Modal>

          <Modal
            visible={showDateToPicker}
            transparent={true}
            animationType="slide"
            onRequestClose={() => setShowDateToPicker(false)}
          >
            <TouchableOpacity
              style={styles.modalOverlay}
              activeOpacity={1}
              onPress={() => {
                setShowDateToPicker(false);
                setDateTo(committedDateTo); // Revert to committed date if cancelled
              }}
            >
              <TouchableOpacity
                activeOpacity={1}
                style={styles.datePickerModal}
                onPress={(e) => e.stopPropagation()}
              >
                <View style={styles.datePickerHeader}>
                  <Text style={styles.datePickerTitle}>Select End Date</Text>
                  <TouchableOpacity
                    style={styles.datePickerDoneButton}
                    onPress={() => {
                      setShowDateToPicker(false);
                      setCommittedDateTo(dateTo); // Commit the date when Done is pressed
                    }}
                  >
                    <Text style={styles.datePickerDoneText}>Done</Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.datePickerContainer}>
                  <DateTimePicker
                    value={dateTo}
                    mode="date"
                    display="spinner"
                    onChange={(event, selectedDate) => {
                      if (selectedDate) {
                        setDateTo(selectedDate);
                      }
                    }}
                    textColor="#000000"
                  />
                </View>
              </TouchableOpacity>
            </TouchableOpacity>
          </Modal>
        </>
      ) : (
        <>
          {showDateFromPicker && (
            <DateTimePicker
              value={dateFrom}
              mode="date"
              display="default"
              onChange={(event, selectedDate) => {
                setShowDateFromPicker(false);
                if (selectedDate) {
                  setDateFrom(selectedDate);
                  setCommittedDateFrom(selectedDate);
                }
              }}
            />
          )}
          {showDateToPicker && (
            <DateTimePicker
              value={dateTo}
              mode="date"
              display="default"
              onChange={(event, selectedDate) => {
                setShowDateToPicker(false);
                if (selectedDate) {
                  setDateTo(selectedDate);
                  setCommittedDateTo(selectedDate);
                }
              }}
            />
          )}
        </>
      )}

      {/* Tabs */}
      <View style={styles.tabsContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'overview' && styles.tabActive]}
          onPress={() => setActiveTab('overview')}
        >
          <Text style={[styles.tabText, activeTab === 'overview' && styles.tabTextActive]}>
            Overview
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'actions' && styles.tabActive]}
          onPress={() => setActiveTab('actions')}
        >
          <Text style={[styles.tabText, activeTab === 'actions' && styles.tabTextActive]}>
            Actions
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'trends' && styles.tabActive]}
          onPress={() => setActiveTab('trends')}
        >
          <Text style={[styles.tabText, activeTab === 'trends' && styles.tabTextActive]}>
            Trends
          </Text>
        </TouchableOpacity>
        {/* Store Performance tab only visible to managers */}
        {(user?.role === 'store_manager' || user?.role === 'regional_manager') && (
          <TouchableOpacity
            style={[styles.tab, activeTab === 'performance' && styles.tabActive]}
            onPress={() => setActiveTab('performance')}
          >
            <Text style={[styles.tabText, activeTab === 'performance' && styles.tabTextActive]}>
              Performance
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Tab Content */}
      <View style={styles.tabContent}>
        {renderTabContent()}
      </View>

      {/* Bottom Padding */}
      <View style={{ height: 32 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f9fafb',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#6b7280',
  },
  emptyText: {
    textAlign: 'center',
    marginTop: 100,
    fontSize: 16,
    color: '#6b7280',
  },
  infoBar: {
    backgroundColor: '#eff6ff',
    padding: 12,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#bfdbfe',
  },
  storeName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e40af',
  },
  dateFilterContainer: {
    backgroundColor: '#eff6ff',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#bfdbfe',
  },
  dateFilterLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1e40af',
    marginBottom: 8,
  },
  datePickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  datePickerButton: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    minWidth: 120,
    alignItems: 'center',
  },
  datePickerText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#1e40af',
  },
  dateRangeSeparator: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6b7280',
  },
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    marginHorizontal: 2,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabActive: {
    backgroundColor: '#3b82f6',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6b7280',
    textAlign: 'center',
  },
  tabTextActive: {
    color: '#ffffff',
  },
  tabContent: {
    paddingTop: 16,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 16,
    gap: 12,
  },
  kpiCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  kpiTitle: {
    fontSize: 13,
    color: '#6b7280',
    marginBottom: 8,
    fontWeight: '500',
  },
  kpiValue: {
    fontSize: 28,
    fontWeight: 'bold',
  },
  chartCard: {
    backgroundColor: '#ffffff',
    margin: 16,
    marginTop: 8,
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  chartTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 16,
  },
  chart: {
    borderRadius: 12,
  },
  pieChartWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  chartLegendContainer: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  chartLegendTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6b7280',
    marginBottom: 12,
  },
  chartLegendChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chartLegendChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#f3f4f6',
    borderWidth: 1,
    borderColor: '#d1d5db',
    marginRight: 8,
    marginBottom: 8,
  },
  chartLegendChipText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#374151',
  },
  complianceLegendContainer: {
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    flexDirection: 'row',
    justifyContent: 'space-around',
    flexWrap: 'wrap',
  },
  complianceLegendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  complianceLegendDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    marginRight: 8,
  },
  complianceLegendText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  complianceLegendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  complianceLegendChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#f3f4f6',
    borderWidth: 1,
    borderColor: '#d1d5db',
    marginRight: 8,
    marginBottom: 8,
  },
  comingSoonContainer: {
    backgroundColor: '#ffffff',
    margin: 16,
    borderRadius: 12,
    padding: 32,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  comingSoonTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 8,
  },
  comingSoonText: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    marginBottom: 16,
  },
  navigateButton: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  navigateButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  performanceGrid: {
    padding: 16,
    gap: 12,
  },
  performanceCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  performanceCardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 12,
  },
  performanceStoreName: {
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 8,
  },
  performanceDetail: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  datePickerModal: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 34,
  },
  datePickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  datePickerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
  },
  datePickerDoneButton: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 8,
  },
  datePickerDoneText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  datePickerContainer: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 0,
    paddingVertical: 10,
  },
  filterCard: {
    backgroundColor: '#ffffff',
    margin: 16,
    marginTop: 0,
    borderRadius: 12,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  filterSectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 16,
  },
  filterSection: {
    marginBottom: 20,
  },
  filterLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 12,
  },
  filterChipsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#f3f4f6',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  filterChipActive: {
    backgroundColor: '#3b82f6',
    borderColor: '#3b82f6',
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#6b7280',
    textTransform: 'capitalize',
  },
  filterChipTextActive: {
    color: '#ffffff',
    fontWeight: '600',
  },
  clearAllFiltersButton: {
    marginTop: 4,
    backgroundColor: '#fef2f2',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  clearAllFiltersText: {
    color: '#dc2626',
    fontSize: 14,
    fontWeight: '600',
  },
  emptyActionsContainer: {
    backgroundColor: '#ffffff',
    margin: 16,
    borderRadius: 12,
    padding: 48,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  emptyActionsTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  emptyActionsText: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
  },
  dayCard: {
    backgroundColor: '#ffffff',
    margin: 16,
    marginTop: 0,
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  dayHeader: {
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
    paddingBottom: 12,
    marginBottom: 12,
  },
  dayDate: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 8,
  },
  daySummary: {
    flexDirection: 'row',
    gap: 16,
  },
  daySummaryText: {
    fontSize: 14,
    color: '#6b7280',
  },
  daySummaryHighPriority: {
    fontSize: 14,
    color: '#dc2626',
  },
  daySummaryBold: {
    fontWeight: '700',
  },
  actionItem: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    backgroundColor: '#f9fafb',
  },
  actionInfo: {
    marginBottom: 12,
  },
  actionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  priorityBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  priorityHigh: {
    backgroundColor: '#fee2e2',
  },
  priorityMedium: {
    backgroundColor: '#fef3c7',
  },
  priorityLow: {
    backgroundColor: '#e0e7ff',
  },
  priorityText: {
    fontSize: 12,
    fontWeight: '600',
  },
  actionType: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  actionDescription: {
    fontSize: 14,
    color: '#4b5563',
    marginBottom: 4,
  },
  actionMeta: {
    fontSize: 12,
    color: '#6b7280',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  detailsButton: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#d1d5db',
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
  },
  detailsButtonText: {
    color: '#374151',
    fontSize: 14,
    fontWeight: '500',
  },
  resolveButton: {
    flex: 1,
    backgroundColor: '#10b981',
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
  },
  resolveButtonDisabled: {
    backgroundColor: '#9ca3af',
  },
  resolveButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  detailModal: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    marginHorizontal: 20,
    maxHeight: '80%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 5,
  },
  detailModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  detailModalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
  },
  detailModalClose: {
    fontSize: 24,
    color: '#6b7280',
    fontWeight: '400',
  },
  detailModalContent: {
    padding: 20,
  },
  detailField: {
    marginBottom: 16,
  },
  detailFieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6b7280',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  detailFieldValue: {
    fontSize: 14,
    color: '#111827',
  },
});
