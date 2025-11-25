import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  Alert,
  ActivityIndicator,
  Image,
  Modal,
} from 'react-native';
import { format } from 'date-fns';
import { useFocusEffect } from '@react-navigation/native';
import {
  getUploadHistory,
  getPendingUploads,
  removePendingUpload,
  addToHistory,
  clearFailedUploads,
  clearHistory,
  clearAllPendingUploads,
  UploadHistory,
  PendingUpload,
} from '../services/storage';
import ApiService from '../services/api';
import UploadQueue, { QueuedUpload } from '../services/uploadQueue';
import { useStore } from '../context/StoreContext';
import API_CONFIG from '../config/api';

// Helper function to convert relative URLs to absolute URLs
const getAbsoluteImageUrl = (url: string | null | undefined): string | null => {
  if (!url) return null;
  if (url.startsWith('http')) return url; // Already absolute
  return `${API_CONFIG.BASE_URL}${url}`; // Prepend base URL
};

interface DatabaseScan {
  scan_id: string;
  store_id: string;
  aisle: string;
  category: string;
  timestamp: string;
  image_url: string;
  thumbnail_url: string;
  quality_status: string;
  total_detections: number;
  total_violations: number;
  processing_status: string;
  created_at: string;
}

function HistoryScreen() {
  const { selectedStore } = useStore();
  const [history, setHistory] = useState<UploadHistory[]>([]);
  const [pending, setPending] = useState<PendingUpload[]>([]);
  const [queuedUploads, setQueuedUploads] = useState<QueuedUpload[]>([]);
  const [databaseScans, setDatabaseScans] = useState<DatabaseScan[]>([]);
  const [loadingScans, setLoadingScans] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [expandedImage, setExpandedImage] = useState<string | null>(null);

  // Subscribe to upload queue updates
  useEffect(() => {
    const unsubscribe = UploadQueue.subscribe((queue) => {
      setQueuedUploads(queue);
    });

    // Load initial queue
    UploadQueue.getQueue().then(setQueuedUploads);

    return unsubscribe;
  }, []);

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

    // Always load database scans
    await loadDatabaseScans();
  };

  const loadDatabaseScans = async () => {
    try {
      setLoadingScans(true);
      console.log('[HISTORY] Loading database scans...');
      console.log('[HISTORY] Selected store:', selectedStore);

      // Build params - only filter by store if one is selected
      const params: any = {};
      if (selectedStore?.id) {
        params.store_id = selectedStore.id;
        console.log('[HISTORY] Filtering by store ID:', selectedStore.id);
      } else {
        console.log('[HISTORY] Loading all scans (no store filter)');
      }

      const response = await ApiService.getScans(params);

      console.log('[HISTORY] API Response:', JSON.stringify(response, null, 2));

      const scans = response.scans || [];
      console.log('[HISTORY] Loaded database scans:', scans.length);

      if (scans.length > 0) {
        console.log('[HISTORY] First scan full data:', JSON.stringify(scans[0], null, 2));
        console.log('[HISTORY] First scan image_url:', scans[0].image_url);
        console.log('[HISTORY] First scan thumbnail_url:', scans[0].thumbnail_url);
      }

      setDatabaseScans(scans);
    } catch (error: any) {
      console.error('[HISTORY] Failed to load database scans:', error);
      console.error('[HISTORY] Error details:', error.message, error.response?.status);
      // Don't show error to user, just log it
    } finally {
      setLoadingScans(false);
    }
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
          upload.photos,
          upload.timestamp
        );

        if (result.success) {
          await removePendingUpload(upload.id);
          await addToHistory({
            id: upload.id,
            storeId: upload.storeId,
            photos: upload.photos,
            timestamp: upload.timestamp,
            scanId: result.scanId,
            status: 'success',
            imageUri: upload.uri,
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

  const handleRetryQueue = async () => {
    const stuckUploads = activeQueue.filter(
      u => u.status === 'uploading' || u.status === 'queued' || u.status === 'failed'
    );

    if (stuckUploads.length === 0) {
      Alert.alert('Info', 'No uploads to retry');
      return;
    }

    Alert.alert(
      'Retry Uploads',
      `Retry ${stuckUploads.length} upload(s) in the queue?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Retry All',
          onPress: async () => {
            let retryCount = 0;
            for (const upload of stuckUploads) {
              await UploadQueue.retryUpload(upload.id);
              retryCount++;
            }
            Alert.alert('Success', `Retrying ${retryCount} upload(s)`);
            // Trigger queue processing
            UploadQueue.processQueue();
          },
        },
      ]
    );
  };

  const handleClearQueue = async () => {
    if (activeQueue.length === 0) {
      Alert.alert('Info', 'Queue is already empty');
      return;
    }

    Alert.alert(
      'Clear Upload Queue',
      `This will remove ALL ${activeQueue.length} upload(s) from the queue. This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: async () => {
            await UploadQueue.clearAll();
            Alert.alert('Success', 'Upload queue cleared');
          },
        },
      ]
    );
  };

  const renderQueuedItem = ({ item }: { item: QueuedUpload }) => {
    console.log(`[HISTORY] Rendering queued item - ID: ${item.id.substring(0, 10)}, Category: ${item.photos}`);
    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View
            style={[
              styles.statusBadge,
              item.status === 'uploading' && styles.statusUploading,
              item.status === 'queued' && styles.statusQueued,
              item.status === 'completed' && styles.statusSuccess,
              item.status === 'failed' && styles.statusFailed,
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              {item.status === 'uploading' && (
                <ActivityIndicator size="small" color="#FF9800" style={{ marginRight: 6 }} />
              )}
              <Text style={styles.statusText}>
                {item.status === 'uploading' && `PROCESSING ${item.progress}%`}
                {item.status === 'queued' && 'QUEUED'}
                {item.status === 'completed' && 'COMPLETED'}
                {item.status === 'failed' && `FAILED (${item.retryCount}/${3})`}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.cardBody}>
          <View style={styles.contentRow}>
            {item.imageUri && (
              <TouchableOpacity onPress={() => setExpandedImage(item.imageUri)}>
                <Image source={{ uri: item.imageUri }} style={styles.thumbnail} resizeMode="cover" />
              </TouchableOpacity>
            )}
            <View style={styles.infoColumn}>
              <View style={styles.infoRow}>
                <Text style={styles.label}>Category:</Text>
                <Text style={styles.value}>{item.photos || 'N/A'}</Text>
              </View>
            <View style={styles.infoRow}>
              <Text style={styles.label}>Time:</Text>
              <Text style={styles.value}>
                {new Date(item.timestamp).toLocaleString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: false
                })}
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
        {item.error && (
          <View style={[styles.infoRow, { marginTop: 8 }]}>
            <Text style={[styles.value, { color: '#F44336', flex: 1 }]}>
              {item.error}
            </Text>
          </View>
        )}
        {item.status === 'failed' && item.retryCount < 3 && (
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => UploadQueue.retryUpload(item.id)}
          >
            <Text style={styles.retryButtonText}>Retry Now</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
    );
  };

  const renderHistoryItem = ({ item }: { item: UploadHistory }) => {
    console.log(`[HISTORY] Rendering history item - ID: ${item.id.substring(0, 10)}, Category: ${item.photos}`);
    return (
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
        <View style={styles.contentRow}>
          {item.imageUri && (
            <TouchableOpacity onPress={() => setExpandedImage(item.imageUri)}>
              <Image source={{ uri: item.imageUri }} style={styles.thumbnail} resizeMode="cover" />
            </TouchableOpacity>
          )}
          <View style={styles.infoColumn}>
            <View style={styles.infoRow}>
              <Text style={styles.label}>Category:</Text>
              <Text style={styles.value}>{item.photos || 'N/A'}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.label}>Time:</Text>
              <Text style={styles.value}>
                {new Date(item.timestamp).toLocaleString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: false
                })}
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
      </View>
    </View>
    );
  };

  const renderDatabaseScan = ({ item }: { item: DatabaseScan }) => {
    console.log(`[HISTORY] Rendering database scan - ID: ${item.scan_id.substring(0, 10)}, Category: ${item.category}`);

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={[styles.statusBadge, styles.statusSuccess]}>
            <Text style={styles.statusText}>COMPLETED</Text>
          </View>
        </View>

        <View style={styles.cardBody}>
          <View style={styles.contentRow}>
            {item.thumbnail_url && (
              <TouchableOpacity onPress={() => setExpandedImage(getAbsoluteImageUrl(item.image_url || item.thumbnail_url))}>
                {(() => {
                  const absoluteUrl = getAbsoluteImageUrl(item.thumbnail_url);
                  console.log(`[HISTORY] Rendering image - Thumbnail URL: ${item.thumbnail_url}`);
                  console.log(`[HISTORY] Absolute URL passed to Image: ${absoluteUrl}`);
                  return (
                    <Image
                      source={{ uri: absoluteUrl }}
                      style={styles.thumbnail}
                      resizeMode="cover"
                      onError={(error) => console.error(`[HISTORY] Image load error:`, error.nativeEvent)}
                      onLoad={() => console.log(`[HISTORY] Image loaded successfully: ${absoluteUrl}`)}
                    />
                  );
                })()}
              </TouchableOpacity>
            )}
            <View style={styles.infoColumn}>
              <View style={styles.infoRow}>
                <Text style={styles.label}>Category:</Text>
                <Text style={styles.value}>{item.category || 'N/A'}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.label}>Time:</Text>
                <Text style={styles.value}>
                  {format(new Date(item.timestamp), 'MMM dd, HH:mm')}
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.label}>Scan ID:</Text>
                <Text style={styles.value}>{item.scan_id.substring(0, 12)}...</Text>
              </View>
              {item.total_violations > 0 && (
                <View style={styles.infoRow}>
                  <Text style={styles.label}>Violations:</Text>
                  <Text style={[styles.value, { color: '#ef4444', fontWeight: '600' }]}>
                    {item.total_violations}
                  </Text>
                </View>
              )}
              {item.total_detections > 0 && (
                <View style={styles.infoRow}>
                  <Text style={styles.label}>Detections:</Text>
                  <Text style={styles.value}>{item.total_detections}</Text>
                </View>
              )}
            </View>
          </View>
        </View>
      </View>
    );
  };

  // Show ALL queue items including completed ones (completed = upload history)
  const activeQueue = queuedUploads;

  // Get scan IDs from queue to avoid showing duplicates from database
  const queuedScanIds = new Set(
    activeQueue
      .filter(q => q.scanId)
      .map(q => q.scanId)
  );

  // Get IDs of items in queue to avoid duplicates with old history
  const queuedIds = new Set(activeQueue.map(q => q.id));

  // Filter database scans to exclude those already in queue
  const uniqueDatabaseScans = databaseScans.filter(scan => !queuedScanIds.has(scan.scan_id));

  // Sort database scans by timestamp (most recent first)
  const sortedDatabaseScans = [...uniqueDatabaseScans].sort((a, b) => {
    return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
  });

  // Filter history to exclude items that are in the queue
  // Sort history by timestamp (most recent first)
  const sortedHistory = [...history]
    .filter(h => !queuedIds.has(h.id))
    .sort((a, b) => {
      const timeA = new Date(a.timestamp).getTime();
      const timeB = new Date(b.timestamp).getTime();
      return timeB - timeA; // Most recent first
    });

  console.log('[HISTORY] Render stats:', {
    queuedUploadsTotal: queuedUploads.length,
    activeQueueLength: activeQueue.length,
    historyLength: history.length,
    databaseScansLength: databaseScans.length,
    uniqueDatabaseScansLength: sortedDatabaseScans.length,
    pendingLength: pending.length,
    loadingScans,
  });

  // Items that need action (not completed)
  const itemsNeedingAction = queuedUploads.filter(u => u.status !== 'completed');

  return (
    <View style={styles.container}>

      {history.length === 0 && activeQueue.length === 0 && databaseScans.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No upload history yet</Text>
          <Text style={styles.emptySubtext}>
            Capture shelf images to start tracking
          </Text>
        </View>
      ) : (
        <FlatList
          data={[]}
          renderItem={() => null}
          keyExtractor={(item, index) => `empty-${index}`}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          ListHeaderComponent={
            <>
              {/* Action Buttons - only show if there are any buttons to display */}
              {(itemsNeedingAction.length > 0 ||
                queuedUploads.length > 0 ||
                history.length > 0 ||
                pending.length > 0 ||
                history.filter(item => item.status === 'failed').length > 0) && (
                <View style={styles.actionButtonsContainer}>
                  {itemsNeedingAction.length > 0 && (
                    <View style={styles.buttonRow}>
                      <TouchableOpacity
                        style={styles.syncButton}
                        onPress={handleRetryQueue}
                      >
                        <Text style={styles.syncButtonText}>Retry Queue</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.clearButton}
                        onPress={handleClearQueue}
                      >
                        <Text style={styles.clearButtonText}>Clear Queue</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                  {(queuedUploads.length > 0 || history.length > 0 || pending.length > 0) && (
                    <View style={styles.buttonRow}>
                      <TouchableOpacity
                        style={[styles.clearButton, { backgroundColor: '#e11d48' }]}
                        onPress={async () => {
                          const totalCount = queuedUploads.length + history.length + pending.length;
                          Alert.alert(
                            'Clear ALL History & Queue',
                            `Remove ALL ${totalCount} item(s) from queue, history, and pending uploads? This cannot be undone.`,
                            [
                              { text: 'Cancel', style: 'cancel' },
                              {
                                text: 'Clear Everything',
                                style: 'destructive',
                                onPress: async () => {
                                  // Clear all three systems
                                  await UploadQueue.clearAll();
                                  await clearHistory();
                                  await clearAllPendingUploads();

                                  // Reload data to reflect changes
                                  await loadData();

                                  console.log('[CLEAR] Cleared all upload data from all systems');
                                  Alert.alert('Success', 'All upload data cleared from queue, history, and pending uploads');
                                },
                              },
                            ]
                          );
                        }}
                      >
                        <Text style={styles.clearButtonText}>
                          Clear ALL ({queuedUploads.length + history.length + pending.length})
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                  {pending.length > 0 && (
                    <View style={styles.buttonRow}>
                      <TouchableOpacity
                        style={styles.syncButton}
                        onPress={syncPendingUploads}
                        disabled={syncing}
                      >
                        <Text style={styles.syncButtonText}>
                          {syncing ? 'Syncing...' : `Sync ${pending.length} pending`}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                  {history.filter(item => item.status === 'failed').length > 0 && (
                    <View style={styles.buttonRow}>
                      <TouchableOpacity
                        style={styles.clearButton}
                        onPress={handleClearFailedUploads}
                      >
                        <Text style={styles.clearButtonText}>Clear Failed</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              )}

              {activeQueue.length > 0 && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>
                    Processing Queue ({activeQueue.length})
                  </Text>
                  {activeQueue.map((item, index) => (
                    <View key={`queue-${item.id}-${index}`}>
                      {renderQueuedItem({ item })}
                    </View>
                  ))}
                </View>
              )}
              {sortedHistory.length > 0 && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>
                    Upload History ({sortedHistory.length})
                  </Text>
                  {sortedHistory.map((item, index) => (
                    <View key={`history-${item.id}-${index}`}>
                      {renderHistoryItem({ item })}
                    </View>
                  ))}
                </View>
              )}
              {sortedDatabaseScans.length > 0 && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>
                    Database Scans ({sortedDatabaseScans.length})
                  </Text>
                  {sortedDatabaseScans.map((item, index) => (
                    <View key={`scan-${item.scan_id}-${index}`}>
                      {renderDatabaseScan({ item })}
                    </View>
                  ))}
                </View>
              )}
            </>
          }
        />
      )}

      {/* Image Expansion Modal */}
      <Modal
        visible={expandedImage !== null}
        transparent={true}
        onRequestClose={() => setExpandedImage(null)}
        animationType="fade"
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setExpandedImage(null)}
        >
          <View style={styles.modalContent}>
            {expandedImage && (
              <Image
                source={{ uri: expandedImage }}
                style={styles.expandedImage}
                resizeMode="contain"
              />
            )}
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  actionButtonsContainer: {
    backgroundColor: '#fff',
    padding: 15,
    paddingTop: 10,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    gap: 10,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 10,
  },
  syncButton: {
    backgroundColor: '#e11d48',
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
  statusUploading: {
    backgroundColor: '#FFF3E0',
  },
  statusQueued: {
    backgroundColor: '#E3F2FD',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
    paddingHorizontal: 5,
  },
  retryButton: {
    backgroundColor: '#e11d48',
    padding: 10,
    borderRadius: 6,
    marginTop: 10,
    alignItems: 'center',
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  cardBody: {
    padding: 15,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  thumbnail: {
    width: 100,
    height: 100,
    borderRadius: 8,
    marginRight: 12,
    backgroundColor: '#f0f0f0',
  },
  infoColumn: {
    flex: 1,
    justifyContent: 'flex-start',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  expandedImage: {
    width: '95%',
    height: '90%',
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
