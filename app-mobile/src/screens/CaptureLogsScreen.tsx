import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../context/StoreContext';
import ApiService from '../services/api';

interface Scan {
  id: string;
  store_id: string;
  category: string;
  timestamp: string;
  uploaded_by?: string;
  aisle?: string;
  image_path?: string;
  total_products?: number;
  missing_products?: number;
  misplaced_products?: number;
}

interface Store {
  id: string;
  name: string;
  location: string;
}

function CaptureLogsScreen() {
  const { user } = useAuth();
  const [scans, setScans] = useState<Scan[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [selectedStore, setSelectedStore] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Determine if user should see store selector
  const showStoreSelector = user?.role === 'store_manager' || user?.role === 'regional_manager';

  // Load stores and scans on mount
  useFocusEffect(
    React.useCallback(() => {
      loadInitialData();
    }, [])
  );

  const loadInitialData = async () => {
    setIsLoading(true);
    try {
      // Load stores if user has access to multiple stores
      if (showStoreSelector) {
        const storesData = await ApiService.getStores();
        setStores(storesData.stores || []);

        // Set default selected store to first store
        if (storesData.stores && storesData.stores.length > 0) {
          setSelectedStore(storesData.stores[0].id);
        }
      } else {
        // For staff, use their single store
        if (user?.store_ids?.[0]) {
          setSelectedStore(user.store_ids[0]);
        }
      }

      // Load scans
      await loadScans();
    } catch (error: any) {
      console.error('Failed to load initial data:', error);
      Alert.alert('Error', error.message || 'Failed to load data');
    } finally {
      setIsLoading(false);
    }
  };

  const loadScans = async (storeId?: string) => {
    try {
      const params: any = {};

      // Add store filter if specific store selected
      if (storeId || selectedStore) {
        params.store_id = storeId || selectedStore;
      }

      const response = await ApiService.getScans(params);
      setScans(response.scans || []);
    } catch (error: any) {
      console.error('Failed to load scans:', error);
      Alert.alert('Error', error.message || 'Failed to load scans');
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadScans();
    setRefreshing(false);
  };

  const handleStoreChange = async (storeId: string) => {
    setSelectedStore(storeId);
    setIsLoading(true);
    await loadScans(storeId);
    setIsLoading(false);
  };

  const formatDate = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getStatusColor = (scan: Scan) => {
    if (scan.missing_products && scan.missing_products > 0) {
      return '#dc3545'; // Red for missing products
    }
    if (scan.misplaced_products && scan.misplaced_products > 0) {
      return '#ffc107'; // Yellow for misplaced products
    }
    return '#28a745'; // Green for all good
  };

  const renderScanItem = ({ item }: { item: Scan }) => (
    <View style={styles.scanCard}>
      <View style={styles.scanHeader}>
        <Text style={styles.scanId}>Scan #{item.id.substring(0, 8)}</Text>
        <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item) }]}>
          <Text style={styles.statusText}>
            {item.missing_products || 0} missing
          </Text>
        </View>
      </View>

      <View style={styles.scanDetails}>
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Store:</Text>
          <Text style={styles.detailValue}>{item.store_id}</Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Aisle:</Text>
          <Text style={styles.detailValue}>{item.aisle || 'N/A'}</Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Category:</Text>
          <Text style={styles.detailValue}>{item.category}</Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Products:</Text>
          <Text style={styles.detailValue}>{item.total_products || 0}</Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Time:</Text>
          <Text style={styles.detailValue}>{formatDate(item.timestamp)}</Text>
        </View>
        {item.uploaded_by && (
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>By:</Text>
            <Text style={styles.detailValue}>{item.uploaded_by}</Text>
          </View>
        )}
      </View>

      {item.misplaced_products && item.misplaced_products > 0 && (
        <View style={styles.warningBanner}>
          <Text style={styles.warningText}>
            {item.misplaced_products} misplaced product{item.misplaced_products !== 1 ? 's' : ''}
          </Text>
        </View>
      )}
    </View>
  );

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading scans...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {showStoreSelector && stores.length > 0 && (
        <View style={styles.storeSelector}>
          <Text style={styles.storeSelectorLabel}>Select Store:</Text>
          <View style={styles.pickerContainer}>
            <Picker
              selectedValue={selectedStore}
              onValueChange={handleStoreChange}
              style={styles.picker}
            >
              {stores.map((store) => (
                <Picker.Item
                  key={store.id}
                  label={`${store.id} - ${store.name}`}
                  value={store.id}
                />
              ))}
            </Picker>
          </View>
        </View>
      )}

      <View style={styles.header}>
        <Text style={styles.headerTitle}>
          {scans.length} Scan{scans.length !== 1 ? 's' : ''}
        </Text>
        <TouchableOpacity onPress={onRefresh} disabled={refreshing}>
          <Text style={styles.refreshButton}>Refresh</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={scans}
        renderItem={renderScanItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContainer}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#007AFF"
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No scans found</Text>
            <Text style={styles.emptySubtext}>
              Pull down to refresh or capture a new shelf image
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
  },
  storeSelector: {
    backgroundColor: '#fff',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  storeSelectorLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  pickerContainer: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    backgroundColor: '#f9f9f9',
  },
  picker: {
    height: 50,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  refreshButton: {
    fontSize: 16,
    color: '#007AFF',
    fontWeight: '600',
  },
  listContainer: {
    padding: 15,
  },
  scanCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 15,
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  scanHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  scanId: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#fff',
  },
  scanDetails: {
    gap: 8,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  detailLabel: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 14,
    color: '#333',
    fontWeight: '600',
  },
  warningBanner: {
    marginTop: 12,
    padding: 8,
    backgroundColor: '#fff3cd',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#ffc107',
  },
  warningText: {
    fontSize: 13,
    color: '#856404',
    fontWeight: '600',
    textAlign: 'center',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#999',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#bbb',
    textAlign: 'center',
  },
});

export default CaptureLogsScreen;
