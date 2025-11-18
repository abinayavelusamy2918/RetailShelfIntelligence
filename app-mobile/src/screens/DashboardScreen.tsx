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
    // Fetch actions when on actions tab or filters change
    if (activeTab === 'actions' && selectedStore) {
      fetchActionsByDay();
    }
  }, [activeTab, selectedStore, committedDateFrom, committedDateTo, actionTypeFilter, priorityFilter]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);

      const params = {
        store_id: selectedStore?.id,
        from_date: committedDateFrom.toISOString().split('T')[0],
        to_date: committedDateTo.toISOString().split('T')[0],
      };

      // Fetch all data in parallel using analytics endpoints (matching web dashboard)
      const [kpisData, actionsByTypeData, complianceData, trendsData, storePerformanceData] = await Promise.all([
        apiService.getKPIs(params),
        apiService.getAnalyticsActionsByType(params),
        apiService.getAnalyticsCompliance(params),
        apiService.getAnalyticsTrends({ days: 7 }),
        apiService.getAnalyticsStorePerformance(params),
      ]);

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
      const complianceChartData = (Array.isArray(complianceData) ? complianceData : []).map((item: any) => ({
        name: item.severity || 'Unknown',
        count: item.count || 0,
        color: item.severity === 'High' ? '#ef4444' : item.severity === 'Medium' ? '#f59e0b' : '#10b981',
        legendFontColor: '#374151',
        legendFontSize: 12,
      })).filter(item => item.count > 0);

      setPriorityData(complianceChartData);

      // Set trends data
      setTrendData(Array.isArray(trendsData) ? trendsData : []);

      // Set store performance data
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

      const response = await apiService.getActionsByDay(params);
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

            {/* Actions by Type Chart */}
            {actionsByType.length > 0 && (
              <View style={styles.chartCard}>
                <Text style={styles.chartTitle}>Actions by Type</Text>
                <BarChart
                  data={{
                    labels: actionsByType.map(item => {
                      const typeMap: { [key: string]: string } = {
                        'RESTOCK': 'Restock',
                        'MOVE': 'Move',
                        'REMOVE_OR_RELOCATE': 'Remove',
                        'ADD_FACINGS': 'Add',
                        'REPRINT_LABEL': 'Reprint',
                      };
                      return typeMap[item.name] || item.name;
                    }),
                    datasets: [{
                      data: actionsByType.map(item => item.count),
                    }],
                  }}
                  width={screenWidth - 40}
                  height={220}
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
                  fromZero
                  showValuesOnTopOfBars
                />
              </View>
            )}

            {/* Compliance Status Pie Chart */}
            {priorityData.length > 0 && (
              <View style={styles.chartCard}>
                <Text style={styles.chartTitle}>Compliance Status</Text>
                <PieChart
                  data={priorityData}
                  width={screenWidth - 40}
                  height={220}
                  chartConfig={{
                    backgroundColor: '#ffffff',
                    backgroundGradientFrom: '#ffffff',
                    backgroundGradientTo: '#ffffff',
                    color: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
                  }}
                  accessor="count"
                  backgroundColor="transparent"
                  paddingLeft="15"
                  absolute
                />
              </View>
            )}
          </View>
        );

      case 'actions':
        return (
          <View>
            {/* Filter Controls */}
            <View style={styles.filterCard}>
              <View style={styles.filterRow}>
                <View style={styles.filterGroup}>
                  <Text style={styles.filterLabel}>Action Type</Text>
                  <Picker
                    selectedValue={actionTypeFilter || ''}
                    onValueChange={(value) => setActionTypeFilter(value || null)}
                    style={styles.picker}
                  >
                    <Picker.Item label="All Types" value="" />
                    <Picker.Item label="Restock" value="RESTOCK" />
                    <Picker.Item label="Move" value="MOVE" />
                    <Picker.Item label="Reorder" value="REORDER" />
                    <Picker.Item label="Remove Excess" value="REMOVE_EXCESS" />
                    <Picker.Item label="Add Facings" value="ADD_FACINGS" />
                    <Picker.Item label="Reprint Label" value="REPRINT_LABEL" />
                  </Picker>
                </View>

                <View style={styles.filterGroup}>
                  <Text style={styles.filterLabel}>Priority</Text>
                  <Picker
                    selectedValue={priorityFilter || ''}
                    onValueChange={(value) => setPriorityFilter(value || null)}
                    style={styles.picker}
                  >
                    <Picker.Item label="All Priorities" value="" />
                    <Picker.Item label="High" value="High" />
                    <Picker.Item label="Medium" value="Medium" />
                    <Picker.Item label="Low" value="Low" />
                  </Picker>
                </View>
              </View>

              {(actionTypeFilter || priorityFilter) && (
                <TouchableOpacity style={styles.clearFiltersButton} onPress={clearFilters}>
                  <Text style={styles.clearFiltersText}>Clear Filters</Text>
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
                    datasets: [{
                      data: trendData.map(item => item.count || 0),
                    }],
                  }}
                  width={screenWidth - 40}
                  height={220}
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

            {/* Actions by Type Chart */}
            {actionsByType.length > 0 && (
              <View style={styles.chartCard}>
                <Text style={styles.chartTitle}>Actions by Type</Text>
                <BarChart
                  data={{
                    labels: actionsByType.map(item => {
                      const typeMap: { [key: string]: string } = {
                        'RESTOCK': 'Restock',
                        'MOVE': 'Move',
                        'REMOVE_OR_RELOCATE': 'Remove',
                        'ADD_FACINGS': 'Add',
                        'REPRINT_LABEL': 'Reprint',
                      };
                      return typeMap[item.name] || item.name;
                    }),
                    datasets: [{
                      data: actionsByType.map(item => item.count),
                    }],
                  }}
                  width={screenWidth - 40}
                  height={220}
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
                  fromZero
                  showValuesOnTopOfBars
                />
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
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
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
              Action Trends
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'performance' && styles.tabActive]}
            onPress={() => setActiveTab('performance')}
          >
            <Text style={[styles.tabText, activeTab === 'performance' && styles.tabTextActive]}>
              Store Performance
            </Text>
          </TouchableOpacity>
        </ScrollView>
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
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
    paddingVertical: 8,
  },
  tab: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    marginHorizontal: 4,
    borderRadius: 8,
  },
  tabActive: {
    backgroundColor: '#3b82f6',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6b7280',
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
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 12,
  },
  filterGroup: {
    flex: 1,
  },
  filterLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#374151',
    marginBottom: 8,
  },
  picker: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    height: 50,
  },
  clearFiltersButton: {
    marginTop: 12,
    backgroundColor: '#ef4444',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  clearFiltersText: {
    color: '#ffffff',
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
