import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRoute } from '@react-navigation/native';
import { useStore } from '../context/StoreContext';
import apiService from '../services/api';

interface Action {
  action_id: string;
  action_type: string;
  description: string;
  priority: string;
  status: string;
  created_at: string;
  aisle?: string;
  sku_id?: string;
  slot_id?: string;
  details?: any;
}

const ACTION_TYPE_LABELS: { [key: string]: string } = {
  RESTOCK: 'Restock',
  MOVE: 'Move',
  REMOVE_EXCESS: 'Remove Excess',
  REMOVE_OR_RELOCATE: 'Remove/Relocate',
  ADD_FACINGS: 'Add Facings',
  REPRINT_LABEL: 'Reprint Label',
  REORDER: 'Reorder',
  REMOVE: 'Remove',
  REPOSITION: 'Reposition',
  REPOSITIONING: 'Reposition',
};

const PRIORITY_COLORS: { [key: string]: string } = {
  High: '#ef4444',
  Medium: '#f59e0b',
  Low: '#10b981',
};

export default function MyActionsScreen() {
  const route = useRoute();
  const { selectedStore } = useStore();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actions, setActions] = useState<Action[]>([]);
  const [filter, setFilter] = useState<'OPEN' | 'DONE'>('OPEN');
  const [actionTypeFilter, setActionTypeFilter] = useState<string | null>(null);
  const [priorityFilter, setPriorityFilter] = useState<string | null>(null);
  const [expandedActionId, setExpandedActionId] = useState<string | null>(null);

  // Get action type from route params if provided
  useEffect(() => {
    const params = route.params as { actionType?: string } | undefined;
    if (params?.actionType) {
      setActionTypeFilter(params.actionType);
    } else {
      // Clear filter if no action type in params
      setActionTypeFilter(null);
    }
  }, [route.params]);

  useEffect(() => {
    if (selectedStore) {
      fetchActions();
    }
  }, [selectedStore, filter, actionTypeFilter, priorityFilter]);

  const fetchActions = async () => {
    try {
      setLoading(true);

      const params: any = {
        store_id: selectedStore?.id,
        status: filter,
        from_date: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        to_date: new Date().toISOString().split('T')[0],
      };

      // Add action type filter if present
      if (actionTypeFilter) {
        params.action_type = actionTypeFilter;
      }

      // Add priority filter if present
      if (priorityFilter) {
        params.priority = priorityFilter;
      }

      const response = await apiService.getActions(params);

      // Sort actions by date (newest first)
      const sortedActions = (response.actions || []).sort((a: Action, b: Action) => {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });

      setActions(sortedActions);
    } catch (error) {
      console.error('Failed to fetch actions:', error);
      Alert.alert('Error', 'Failed to load actions. Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchActions();
  };

  // Group actions by date
  const groupActionsByDate = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const groups: { [key: string]: Action[] } = {};

    actions.forEach((action) => {
      const actionDate = new Date(action.created_at);
      actionDate.setHours(0, 0, 0, 0);

      let dateKey: string;
      if (actionDate.getTime() === today.getTime()) {
        dateKey = 'Today';
      } else {
        dateKey = actionDate.toISOString().split('T')[0];
      }

      if (!groups[dateKey]) {
        groups[dateKey] = [];
      }
      groups[dateKey].push(action);
    });

    // Convert to array and sort (Today first, then by date descending)
    return Object.entries(groups)
      .sort(([dateA], [dateB]) => {
        if (dateA === 'Today') return -1;
        if (dateB === 'Today') return 1;
        return new Date(dateB).getTime() - new Date(dateA).getTime();
      })
      .map(([date, actions]) => ({ date, actions }));
  };

  const handleCompleteAction = async (actionId: string) => {
    Alert.alert(
      'Complete Action',
      'Mark this action as completed?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Complete',
          onPress: async () => {
            try {
              await apiService.updateAction(actionId, {
                status: 'DONE',
                completed_at: new Date().toISOString(),
              });
              Alert.alert('Success', 'Action marked as completed!');
              fetchActions();
            } catch (error) {
              console.error('Failed to update action:', error);
              Alert.alert('Error', 'Failed to update action. Please try again.');
            }
          },
        },
      ]
    );
  };

  if (!selectedStore) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyText}>Please select a store from Settings</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Store Info */}
      <View style={styles.infoBar}>
        <Text style={styles.storeName}>{selectedStore.name}</Text>
        {actionTypeFilter && (
          <TouchableOpacity
            style={styles.filterBadge}
            onPress={() => setActionTypeFilter(null)}
          >
            <Text style={styles.filterBadgeText}>
              {ACTION_TYPE_LABELS[actionTypeFilter] || actionTypeFilter}
            </Text>
            <Text style={styles.filterBadgeClose}>×</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterTabs}>
        <TouchableOpacity
          style={[styles.filterTab, filter === 'OPEN' && styles.filterTabActive]}
          onPress={() => setFilter('OPEN')}
        >
          <Text style={[styles.filterTabText, filter === 'OPEN' && styles.filterTabTextActive]}>
            Open
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterTab, filter === 'DONE' && styles.filterTabActive]}
          onPress={() => setFilter('DONE')}
        >
          <Text style={[styles.filterTabText, filter === 'DONE' && styles.filterTabTextActive]}>
            Completed
          </Text>
        </TouchableOpacity>
      </View>

      {/* Priority Filter */}
      <View style={styles.priorityFilterContainer}>
        <Text style={styles.priorityFilterLabel}>Priority:</Text>
        <View style={styles.priorityButtons}>
          <TouchableOpacity
            style={[
              styles.priorityButton,
              priorityFilter === null && styles.priorityButtonActive,
              priorityFilter === null && { backgroundColor: '#e11d48' },
            ]}
            onPress={() => setPriorityFilter(null)}
          >
            <Text style={[
              styles.priorityButtonText,
              priorityFilter === null && styles.priorityButtonTextActive,
            ]}>
              All
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.priorityButton,
              priorityFilter === 'High' && styles.priorityButtonActive,
              priorityFilter === 'High' && { backgroundColor: '#ef4444' },
            ]}
            onPress={() => setPriorityFilter('High')}
          >
            <Text style={[
              styles.priorityButtonText,
              priorityFilter === 'High' && styles.priorityButtonTextActive,
            ]}>
              High
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.priorityButton,
              priorityFilter === 'Medium' && styles.priorityButtonActive,
              priorityFilter === 'Medium' && { backgroundColor: '#f59e0b' },
            ]}
            onPress={() => setPriorityFilter('Medium')}
          >
            <Text style={[
              styles.priorityButtonText,
              priorityFilter === 'Medium' && styles.priorityButtonTextActive,
            ]}>
              Medium
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.priorityButton,
              priorityFilter === 'Low' && styles.priorityButtonActive,
              priorityFilter === 'Low' && { backgroundColor: '#e11d48' },
            ]}
            onPress={() => setPriorityFilter('Low')}
          >
            <Text style={[
              styles.priorityButtonText,
              priorityFilter === 'Low' && styles.priorityButtonTextActive,
            ]}>
              Low
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Actions List */}
      {loading && !refreshing ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#e11d48" />
          <Text style={styles.loadingText}>Loading actions...</Text>
        </View>
      ) : actions.length === 0 ? (
        <ScrollView
          contentContainerStyle={styles.emptyContainer}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        >
          <Text style={styles.emptyText}>
            No {filter.toLowerCase()} actions found
          </Text>
        </ScrollView>
      ) : (
        <ScrollView
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        >
          {groupActionsByDate().map((group) => (
            <View key={group.date} style={styles.dateSection}>
              {/* Date Header */}
              <View style={styles.dateHeader}>
                <Text style={styles.dateText}>
                  {group.date === 'Today'
                    ? 'Today'
                    : new Date(group.date).toLocaleDateString('en-US', {
                        weekday: 'long',
                        month: 'long',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                </Text>
                <Text style={styles.dateCount}>
                  {group.actions.length} {group.actions.length === 1 ? 'action' : 'actions'}
                </Text>
              </View>

              {/* Actions for this date */}
              {group.actions.map((action) => {
                const priorityColor = PRIORITY_COLORS[action.priority] || '#6b7280';
                const actionTypeLabel = ACTION_TYPE_LABELS[action.action_type] || action.action_type;
                const isExpanded = expandedActionId === action.action_id;

                return (
                  <View key={action.action_id} style={[styles.actionCard, { borderLeftColor: priorityColor }]}>
                    {/* Header Row - Priority Badge + Action Type */}
                    <View style={styles.actionHeader}>
                      <View style={[styles.priorityBadge, { backgroundColor: priorityColor }]}>
                        <Text style={styles.priorityText}>{action.priority}</Text>
                      </View>
                      <Text style={styles.actionTypeTitle}>{actionTypeLabel}</Text>
                    </View>

                    {/* Description - Always visible */}
                    <Text style={styles.descriptionText} numberOfLines={isExpanded ? undefined : 2}>
                      {action.description}
                    </Text>

                    {/* Key Details - Always visible */}
                    <View style={styles.keyDetailsRow}>
                      {action.aisle && (
                        <View style={styles.detailChip}>
                          <Ionicons name="location-outline" size={14} color="#6b7280" />
                          <Text style={styles.detailChipText}>{action.aisle}</Text>
                        </View>
                      )}
                      {action.sku_id && (
                        <View style={styles.detailChip}>
                          <Ionicons name="barcode-outline" size={14} color="#6b7280" />
                          <Text style={styles.detailChipText}>{action.sku_id}</Text>
                        </View>
                      )}
                    </View>

                    {/* Expanded Details - Only when expanded */}
                    {isExpanded && (
                      <>
                        {action.slot_id && (
                          <View style={styles.expandedDetail}>
                            <Text style={styles.expandedDetailLabel}>Slot:</Text>
                            <Text style={styles.expandedDetailValue}>{action.slot_id}</Text>
                          </View>
                        )}

                        {/* Action-specific details */}
                        {action.details && action.details.action && (
                          <View style={styles.actionDetailsBox}>
                            <Text style={styles.actionDetailsText}>{action.details.action}</Text>
                          </View>
                        )}

                        {/* Timestamp */}
                        <View style={styles.timestampContainer}>
                          <Ionicons name="time-outline" size={12} color="#9ca3af" />
                          <Text style={styles.timestamp}>
                            {new Date(action.created_at).toLocaleString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              hour: 'numeric',
                              minute: '2-digit',
                              hour12: true,
                            })}
                          </Text>
                        </View>
                      </>
                    )}

                    {/* Footer - Complete button and expand toggle */}
                    <View style={styles.actionFooter}>
                      {action.status === 'OPEN' && (
                        <TouchableOpacity
                          style={styles.completeButton}
                          onPress={() => handleCompleteAction(action.action_id)}
                          activeOpacity={0.8}
                        >
                          <Text style={styles.completeButtonText}>Complete</Text>
                        </TouchableOpacity>
                      )}
                      <TouchableOpacity
                        style={styles.expandButton}
                        onPress={() => setExpandedActionId(isExpanded ? null : action.action_id)}
                        activeOpacity={0.7}
                      >
                        <Text style={styles.expandButtonText}>
                          {isExpanded ? 'Show Less' : 'More Details'}
                        </Text>
                        <Ionicons
                          name={isExpanded ? "chevron-up" : "chevron-down"}
                          size={16}
                          color="#e11d48"
                        />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  infoBar: {
    backgroundColor: '#ffe4e6',
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#fecdd3',
  },
  storeName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#be123c',
  },
  filterBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e11d48',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  filterBadgeText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#ffffff',
  },
  filterBadgeClose: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#ffffff',
    marginLeft: 2,
  },
  filterTabs: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  filterTab: {
    flex: 1,
    padding: 16,
    alignItems: 'center',
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
  },
  filterTabActive: {
    borderBottomColor: '#e11d48',
  },
  filterTabText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#6b7280',
  },
  filterTabTextActive: {
    color: '#e11d48',
    fontWeight: '600',
  },
  priorityFilterContainer: {
    backgroundColor: '#ffffff',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  priorityFilterLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  priorityButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  priorityButton: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#f3f4f6',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  priorityButtonActive: {
    borderColor: '#e11d48',
  },
  priorityButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6b7280',
  },
  priorityButtonTextActive: {
    color: '#ffffff',
  },
  listContent: {
    padding: 16,
    paddingBottom: 32,
  },
  actionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  actionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 10,
  },
  priorityBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    minWidth: 60,
    alignItems: 'center',
  },
  priorityText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#ffffff',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  actionTypeTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
    flex: 1,
  },
  descriptionText: {
    fontSize: 14,
    color: '#4b5563',
    lineHeight: 20,
    marginBottom: 12,
  },
  keyDetailsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
    flexWrap: 'wrap',
  },
  detailChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    gap: 4,
  },
  detailChipText: {
    fontSize: 12,
    color: '#6b7280',
    fontWeight: '500',
  },
  expandedDetail: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 6,
  },
  expandedDetailLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6b7280',
  },
  expandedDetailValue: {
    fontSize: 13,
    color: '#374151',
  },
  actionDetailsBox: {
    backgroundColor: '#fef2f2',
    padding: 12,
    borderRadius: 8,
    marginBottom: 10,
    borderLeftWidth: 3,
    borderLeftColor: '#e11d48',
  },
  actionDetailsText: {
    fontSize: 13,
    color: '#374151',
    lineHeight: 18,
  },
  timestampContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  timestamp: {
    fontSize: 12,
    color: '#9ca3af',
  },
  actionFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
    gap: 10,
  },
  completeButton: {
    backgroundColor: '#e11d48',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    flex: 1,
    alignItems: 'center',
    shadowColor: '#e11d48',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  completeButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  expandButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  expandButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#e11d48',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#6b7280',
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
  },
  dateSection: {
    marginBottom: 24,
  },
  dateHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 2,
    borderBottomColor: '#e11d48',
    marginBottom: 12,
  },
  dateText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
  },
  dateCount: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6b7280',
  },
});
