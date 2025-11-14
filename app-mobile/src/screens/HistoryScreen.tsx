import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  Alert,
} from 'react-native';
import { format } from 'date-fns';
import { useFocusEffect } from '@react-navigation/native';
import {
  getUploadHistory,
  getPendingUploads,
  removePendingUpload,
  addToHistory,
  clearFailedUploads,
  UploadHistory,
  PendingUpload,
} from '../services/storage';
import ApiService from '../services/api';

function HistoryScreen() {
  const [history, setHistory] = useState<UploadHistory[]>([]);
  const [pending, setPending] = useState<PendingUpload[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [syncing, setSyncing] = useState(false);

  // Reload data whenever the screen comes into focus
  useFocusEffect(
    React.useCallback(() => {
      loadData();
    }, [])
  );

  const loadData = async () => {
    const historyData = await getUploadHistory();
    const pendingData = await getPendingUploads();
    setHistory(historyData);
    setPending(pendingData);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const syncPendingUploads = async () => {
    if (pending.length === 0) {
      Alert.alert('Info', 'No pending uploads to sync');
      return;
    }

    setSyncing(true);
    let successCount = 0;
    let failCount = 0;

    for (const upload of pending) {
      try {
        const result = await ApiService.uploadImage(
          upload.uri,
          upload.storeId,
          upload.aisle,
          upload.timestamp
        );

        if (result.success) {
          await removePendingUpload(upload.id);
          await addToHistory({
            id: upload.id,
            storeId: upload.storeId,
            aisle: upload.aisle,
            timestamp: upload.timestamp,
            scanId: result.scanId,
            status: 'success',
          });
          successCount++;
        } else {
          failCount++;
        }
      } catch (error) {
        console.error('Sync error:', error);
        failCount++;
      }
    }

    setSyncing(false);
    await loadData();

    Alert.alert(
      'Sync Complete',
      `Successfully uploaded: ${successCount}\nFailed: ${failCount}`
    );
  };

  const handleClearFailedUploads = async () => {
    const failedCount = history.filter(item => item.status === 'failed').length;

    if (failedCount === 0) {
      Alert.alert('Info', 'No failed uploads to clear');
      return;
    }

    Alert.alert(
      'Clear Failed Uploads',
      `Remove ${failedCount} failed upload(s) from history?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            await clearFailedUploads();
            await loadData();
            Alert.alert('Success', `Removed ${failedCount} failed upload(s)`);
          },
        },
      ]
    );
  };

  const renderHistoryItem = ({ item }: { item: UploadHistory }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View
          style={[
            styles.statusBadge,
            item.status === 'success' && styles.statusSuccess,
            item.status === 'pending' && styles.statusPending,
            item.status === 'failed' && styles.statusFailed,
          ]}
        >
          <Text style={styles.statusText}>
            {item.status === 'success' && 'UPLOADED'}
            {item.status === 'pending' && 'PENDING'}
            {item.status === 'failed' && 'FAILED'}
          </Text>
        </View>
      </View>

      <View style={styles.cardBody}>
        <View style={styles.infoRow}>
          <Text style={styles.label}>Store:</Text>
          <Text style={styles.value}>{item.storeId}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.label}>Aisle:</Text>
          <Text style={styles.value}>{item.aisle}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.label}>Time:</Text>
          <Text style={styles.value}>
            {format(new Date(item.timestamp), 'MMM dd, HH:mm')}
          </Text>
        </View>
        {item.scanId && (
          <View style={styles.infoRow}>
            <Text style={styles.label}>Scan ID:</Text>
            <Text style={styles.value}>{item.scanId}</Text>
          </View>
        )}
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Upload History</Text>
        <View style={styles.buttonRow}>
          {pending.length > 0 && (
            <TouchableOpacity
              style={styles.syncButton}
              onPress={syncPendingUploads}
              disabled={syncing}
            >
              <Text style={styles.syncButtonText}>
                {syncing ? 'Syncing...' : `Sync ${pending.length} pending`}
              </Text>
            </TouchableOpacity>
          )}
          {history.filter(item => item.status === 'failed').length > 0 && (
            <TouchableOpacity
              style={styles.clearButton}
              onPress={handleClearFailedUploads}
            >
              <Text style={styles.clearButtonText}>Clear Failed</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {history.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No upload history yet</Text>
          <Text style={styles.emptySubtext}>
            Capture shelf images to start tracking
          </Text>
        </View>
      ) : (
        <FlatList
          data={history}
          renderItem={renderHistoryItem}
          keyExtractor={(item, index) => `${item.id}-${index}`}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    backgroundColor: '#fff',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 10,
  },
  syncButton: {
    backgroundColor: '#007AFF',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    flex: 1,
  },
  syncButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  clearButton: {
    backgroundColor: '#FF3B30',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    flex: 1,
  },
  clearButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  list: {
    padding: 15,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginBottom: 15,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  cardHeader: {
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 5,
    alignSelf: 'flex-start',
  },
  statusSuccess: {
    backgroundColor: '#E8F5E9',
  },
  statusPending: {
    backgroundColor: '#FFF3E0',
  },
  statusFailed: {
    backgroundColor: '#FFEBEE',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  cardBody: {
    padding: 15,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  label: {
    fontSize: 14,
    color: '#777',
    fontWeight: '600',
  },
  value: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#999',
    marginBottom: 10,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#bbb',
    textAlign: 'center',
  },
});

export default HistoryScreen;
