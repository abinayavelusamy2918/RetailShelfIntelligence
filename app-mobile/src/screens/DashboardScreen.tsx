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
} from 'react-native';
import { BarChart, PieChart } from 'react-native-chart-kit';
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

  // KPI State
  const [totalActions, setTotalActions] = useState(0);
  const [pendingActions, setPendingActions] = useState(0);
  const [completedActions, setCompletedActions] = useState(0);
  const [complianceScore, setComplianceScore] = useState(0);

  // Chart Data
  const [actionsByType, setActionsByType] = useState<any[]>([]);
  const [priorityData, setPriorityData] = useState<any[]>([]);

  // Date filters (default: last 7 days)
  const [dateFrom, setDateFrom] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() - 7);
    return date;
  });
  const [dateTo, setDateTo] = useState(new Date());
  const [showDateFromPicker, setShowDateFromPicker] = useState(false);
  const [showDateToPicker, setShowDateToPicker] = useState(false);

  useEffect(() => {
    if (selectedStore) {
      fetchDashboardData();
    }
  }, [selectedStore, dateFrom, dateTo]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);

      const params = {
        store_id: selectedStore?.id,
        from_date: dateFrom.toISOString().split('T')[0],
        to_date: dateTo.toISOString().split('T')[0],
      };

      // Fetch all data in parallel using analytics endpoints (matching web dashboard)
      const [kpisData, actionsByTypeData, allActionsData] = await Promise.all([
        apiService.getKPIs(params),
        apiService.getAnalyticsActionsByType(params),
        apiService.getActions(params), // Get all actions for priority breakdown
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

      // Calculate priority breakdown from actions (not available in analytics/compliance which is for violations)
      const actions = allActionsData.actions || [];
      const highPriority = actions.filter((a: any) => a.priority === 'High').length;
      const mediumPriority = actions.filter((a: any) => a.priority === 'Medium').length;
      const lowPriority = actions.filter((a: any) => a.priority === 'Low').length;

      const priorityChartData = [
        {
          name: 'High',
          count: highPriority,
          color: '#ef4444',
          legendFontColor: '#374151',
          legendFontSize: 13,
        },
        {
          name: 'Medium',
          count: mediumPriority,
          color: '#f59e0b',
          legendFontColor: '#374151',
          legendFontSize: 13,
        },
        {
          name: 'Low',
          count: lowPriority,
          color: '#10b981',
          legendFontColor: '#374151',
          legendFontSize: 13,
        },
      ].filter(item => item.count > 0); // Only show priorities with data

      setPriorityData(priorityChartData);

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
      {/* Store and Date Info */}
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

      {/* Date Pickers */}
      {showDateFromPicker && (
        <DateTimePicker
          value={dateFrom}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(event, selectedDate) => {
            setShowDateFromPicker(Platform.OS === 'ios');
            if (selectedDate) {
              setDateFrom(selectedDate);
            }
          }}
        />
      )}
      {showDateToPicker && (
        <DateTimePicker
          value={dateTo}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(event, selectedDate) => {
            setShowDateToPicker(Platform.OS === 'ios');
            if (selectedDate) {
              setDateTo(selectedDate);
            }
          }}
        />
      )}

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
                // Shorten labels for mobile display
                const typeMap: { [key: string]: string } = {
                  'RESTOCK': 'Restock',
                  'MOVE': 'Move',
                  'REMOVE_OR_RELOCATE': 'Remove',
                  'ADD_FACINGS': 'Add Facings',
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

          {/* Clickable Action Type List */}
          <View style={styles.actionTypeList}>
            <Text style={styles.actionTypeListTitle}>Tap to filter by type:</Text>
            <View style={styles.actionTypeGrid}>
              {actionsByType.map((item, index) => {
                const typeMap: { [key: string]: string } = {
                  'RESTOCK': 'Restock',
                  'MOVE': 'Move',
                  'REMOVE_OR_RELOCATE': 'Remove',
                  'ADD_FACINGS': 'Add Facings',
                  'REPRINT_LABEL': 'Reprint',
                };
                const label = typeMap[item.name] || item.name;

                return (
                  <TouchableOpacity
                    key={index}
                    style={styles.actionTypeChip}
                    onPress={() => navigation.navigate('MyActions' as never, { actionType: item.name } as never)}
                  >
                    <Text style={styles.actionTypeChipLabel}>{label}</Text>
                    <View style={styles.actionTypeChipCount}>
                      <Text style={styles.actionTypeChipCountText}>{item.count}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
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

          {/* Priority Legend with Percentages */}
          <View style={styles.priorityLegend}>
            {priorityData.map((item, index) => {
              const total = priorityData.reduce((sum, i) => sum + i.count, 0);
              const percentage = total > 0 ? Math.round((item.count / total) * 100) : 0;
              return (
                <View key={index} style={styles.priorityLegendItem}>
                  <View style={[styles.priorityDot, { backgroundColor: item.color }]} />
                  <Text style={styles.priorityLegendText}>
                    {item.name} Priority: {item.count} ({percentage}%)
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      )}

      {/* Quick Actions */}
      <View style={styles.quickActions}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => navigation.navigate('MyActions' as never)}
        >
          <Text style={styles.actionButtonText}>View All Actions</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionButton, styles.actionButtonSecondary]}
          onPress={() => navigation.navigate('Camera' as never)}
        >
          <Text style={styles.actionButtonTextSecondary}>Capture New Shelf</Text>
        </TouchableOpacity>
      </View>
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
  actionTypeList: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  actionTypeListTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6b7280',
    marginBottom: 12,
  },
  actionTypeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  actionTypeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    gap: 8,
  },
  actionTypeChipLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#1e40af',
  },
  actionTypeChipCount: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    minWidth: 24,
    alignItems: 'center',
  },
  actionTypeChipCountText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#ffffff',
  },
  quickActions: {
    padding: 16,
    paddingBottom: 32,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 12,
  },
  actionButton: {
    backgroundColor: '#3b82f6',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  actionButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  actionButtonSecondary: {
    backgroundColor: '#ffffff',
    borderWidth: 2,
    borderColor: '#3b82f6',
  },
  actionButtonTextSecondary: {
    color: '#3b82f6',
    fontSize: 16,
    fontWeight: '600',
  },
  priorityLegend: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  priorityLegendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  priorityDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 8,
  },
  priorityLegendText: {
    fontSize: 14,
    color: '#374151',
    fontWeight: '500',
  },
});
