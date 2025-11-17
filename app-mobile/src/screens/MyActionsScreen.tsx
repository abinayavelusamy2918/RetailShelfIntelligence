import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from 'react-native';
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
  MOVE: 'Move Product',
  REMOVE_EXCESS: 'Remove Excess',
  REMOVE_OR_RELOCATE: 'Remove/Relocate',
  ADD_FACINGS: 'Add Facings',
  REPRINT_LABEL: 'Reprint Label',
  REORDER: 'Reorder',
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

  // Get action type from route params if provided
  useEffect(() => {
    const params = route.params as { actionType?: string } | undefined;
    if (params?.actionType) {
      setActionTypeFilter(params.actionType);
    }
  }, [route.params]);

  useEffect(() => {
    if (selectedStore) {
      fetchActions();
    }
  }, [selectedStore, filter, actionTypeFilter]);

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

      const response = await apiService.getActions(params);
      setActions(response.actions || []);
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

  const renderActionItem = ({ item }: { item: Action }) => {
    const priorityColor = PRIORITY_COLORS[item.priority] || '#6b7280';
    const actionTypeLabel = ACTION_TYPE_LABELS[item.action_type] || item.action_type;

    return (
      <View style={[styles.actionCard, { borderLeftColor: priorityColor }]}>
        {/* Header */}
        <View style={styles.actionHeader}>
          <View style={styles.actionHeaderLeft}>
            <Text style={styles.actionType}>{actionTypeLabel}</Text>
            <View style={[styles.priorityBadge, { backgroundColor: priorityColor }]}>
              <Text style={styles.priorityText}>{item.priority}</Text>
            </View>
          </View>
          {item.status === 'OPEN' && (
            <TouchableOpacity
              style={styles.completeButton}
              onPress={() => handleCompleteAction(item.action_id)}
            >
              <Text style={styles.completeButtonText}>Complete</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Description */}
        <Text style={styles.productName}>{item.description}</Text>

        {/* Details */}
        <View style={styles.detailsRow}>
          {item.aisle && (
            <Text style={styles.detailText}>Aisle: {item.aisle}</Text>
          )}
          {item.sku_id && (
            <Text style={styles.detailText}>SKU: {item.sku_id}</Text>
          )}
          {item.slot_id && (
            <Text style={styles.detailText}>Slot: {item.slot_id}</Text>
          )}
        </View>

        {/* Action-specific details */}
        {item.details && item.details.action && (
          <View style={styles.actionDetails}>
            <Text style={styles.detailText}>{item.details.action}</Text>
          </View>
        )}

        {/* Footer */}
        <Text style={styles.timestamp}>
          {new Date(item.created_at).toLocaleDateString()} {new Date(item.created_at).toLocaleTimeString()}
        </Text>
      </View>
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

      {/* Actions List */}
      {loading && !refreshing ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3b82f6" />
          <Text style={styles.loadingText}>Loading actions...</Text>
        </View>
      ) : (
        <FlatList
          data={actions}
          renderItem={renderActionItem}
          keyExtractor={(item) => item.action_id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>
                No {filter.toLowerCase()} actions found
              </Text>
            </View>
          }
        />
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
    backgroundColor: '#eff6ff',
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#bfdbfe',
  },
  storeName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e40af',
  },
  filterBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#3b82f6',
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
    borderBottomColor: '#3b82f6',
  },
  filterTabText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#6b7280',
  },
  filterTabTextActive: {
    color: '#3b82f6',
    fontWeight: '600',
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
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  actionHeaderLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionType: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
  },
  priorityBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  priorityText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#ffffff',
  },
  completeButton: {
    backgroundColor: '#10b981',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  completeButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  productName: {
    fontSize: 15,
    color: '#374151',
    marginBottom: 8,
    fontWeight: '500',
  },
  detailsRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 8,
  },
  detailText: {
    fontSize: 13,
    color: '#6b7280',
  },
  actionDetails: {
    backgroundColor: '#f9fafb',
    padding: 10,
    borderRadius: 8,
    marginBottom: 8,
  },
  timestamp: {
    fontSize: 12,
    color: '#9ca3af',
    marginTop: 4,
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
});
