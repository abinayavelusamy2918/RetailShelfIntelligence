import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Image,
  Dimensions,
  Modal,
  TextInput,
} from 'react-native';
import { Camera, useCameraDevice, useCameraPermission, useFrameProcessor } from 'react-native-vision-camera';
import { StatusBar } from 'expo-status-bar';
import * as ImagePicker from 'expo-image-picker';
import { runOnJS } from 'react-native-worklets-core';
import { format } from 'date-fns';
import { useStore } from '../context/StoreContext';
import ApiService from '../services/api';
import { addPendingUpload, addToHistory, getPendingUploads, removePendingUpload } from '../services/storage';
import { QualityResult, quickQualityCheck } from '../services/imageQuality';
import { determineQuality } from '../services/frameProcessor';

const { width, height } = Dimensions.get('window');

interface CameraScreenProps {
  navigation?: any;
}

function CameraScreenVision({ navigation }: CameraScreenProps) {
  const { hasPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('back');
  const [torchOn, setTorchOn] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [aisle, setAisle] = useState('A1');
  const [isUploading, setIsUploading] = useState(false);
  const [showAisleModal, setShowAisleModal] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [qualityResult, setQualityResult] = useState<QualityResult | null>(null);
  const [debugInfo, setDebugInfo] = useState({ fileSize: 0, brightness: 0, status: '' });
  const cameraRef = useRef<Camera>(null);
  const { storeId } = useStore();

  useEffect(() => {
    loadPendingCount();
    const syncInterval = setInterval(autoSyncPendingUploads, 30000);
    autoSyncPendingUploads();
    return () => clearInterval(syncInterval);
  }, []);

  const loadPendingCount = async () => {
    const pending = await getPendingUploads();
    setPendingCount(pending.length);
  };

  const autoSyncPendingUploads = async () => {
    try {
      const isOnline = await ApiService.checkHealth();
      if (!isOnline) return;

      const pending = await getPendingUploads();
      if (pending.length === 0) return;

      console.log(`Auto-syncing ${pending.length} pending uploads...`);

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
            console.log(`[SUCCESS] Auto-synced: ${upload.id}`);
          }
        } catch (error) {
          console.error(`Failed to sync ${upload.id}:`, error);
        }
      }

      await loadPendingCount();
    } catch (error) {
      console.log('Auto-sync check failed (expected when offline)');
    }
  };

  // Frame processor for real-time quality analysis
  const updateQuality = useCallback((brightness: number) => {
    const result = determineQuality(brightness, torchOn);
    setQualityResult(result);
    setDebugInfo({
      fileSize: 0,
      brightness,
      status: `Real-time: ${result.status}`
    });
  }, [torchOn]);

  const frameProcessor = useFrameProcessor((frame) => {
    'worklet';

    // Simple brightness estimation based on frame
    // In production, you'd use actual pixel analysis
    const estimatedBrightness = torchOn ? 70 : 40;

    runOnJS(updateQuality)(estimatedBrightness);
  }, [torchOn]);

  if (!hasPermission) {
    return (
      <View style={styles.permissionContainer}>
        <Text style={styles.permissionText}>Camera permission is required</Text>
        <TouchableOpacity style={styles.button} onPress={requestPermission}>
          <Text style={styles.buttonText}>Grant Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!device) {
    return (
      <View style={styles.permissionContainer}>
        <Text style={styles.permissionText}>No camera device found</Text>
      </View>
    );
  }

  if (!storeId) {
    return (
      <View style={styles.permissionContainer}>
        <Text style={styles.permissionText}>Please set Store ID in Settings</Text>
        <TouchableOpacity
          style={styles.button}
          onPress={() => navigation?.navigate('Settings')}
        >
          <Text style={styles.buttonText}>Go to Settings</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const takePicture = async () => {
    if (cameraRef.current) {
      try {
        const photo = await cameraRef.current.takePhoto({
          qualityPrioritization: 'quality',
        });
        setCapturedImage(`file://${photo.path}`);
      } catch (error) {
        console.error('Error taking picture:', error);
        Alert.alert('Error', 'Failed to capture image');
      }
    }
  };

  const retakePicture = () => {
    setCapturedImage(null);
  };

  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'We need camera roll permissions to select images.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: 'images' as any,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        setCapturedImage(result.assets[0].uri);
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image');
    }
  };

  const uploadImage = async () => {
    if (!capturedImage || !storeId) return;

    setIsUploading(true);
    const timestamp = new Date().toISOString();

    try {
      const isOnline = await ApiService.checkHealth();

      if (isOnline) {
        const result = await ApiService.uploadImage(
          capturedImage,
          storeId,
          aisle,
          timestamp
        );

        if (result.success) {
          await addToHistory({
            id: result.scanId || Date.now().toString(),
            storeId,
            aisle,
            timestamp,
            scanId: result.scanId,
            status: 'success',
          });

          Alert.alert(
            'Upload Successful',
            `Scan ID: ${result.scanId || 'N/A'}\nStore: ${storeId}\nAisle: ${aisle}`,
            [{ text: 'OK', onPress: () => setCapturedImage(null) }]
          );
        } else {
          throw new Error(result.message || 'Upload failed');
        }
      } else {
        const uploadId = `upload_${Date.now()}`;

        await addPendingUpload({
          id: uploadId,
          uri: capturedImage,
          storeId,
          aisle,
          timestamp,
        });

        await addToHistory({
          id: uploadId,
          storeId,
          aisle,
          timestamp,
          status: 'pending',
        });

        setPendingCount(prev => prev + 1);

        Alert.alert(
          'Saved Offline',
          'Image saved locally and will be uploaded when connection is available.',
          [{ text: 'OK', onPress: () => setCapturedImage(null) }]
        );
      }
    } catch (error: any) {
      console.error('Upload error:', error);
      Alert.alert('Error', error.message || 'Failed to upload image');
    } finally {
      setIsUploading(false);
    }
  };

  const toggleTorch = () => {
    setTorchOn(current => !current);
  };

  const renderGridOverlay = () => (
    <View style={styles.gridOverlay}>
      <View style={styles.gridRow}>
        <View style={styles.gridCell} />
        <View style={styles.gridCell} />
        <View style={styles.gridCell} />
      </View>
      <View style={styles.gridRow}>
        <View style={styles.gridCell} />
        <View style={styles.gridCell} />
        <View style={styles.gridCell} />
      </View>
      <View style={styles.gridRow}>
        <View style={styles.gridCell} />
        <View style={styles.gridCell} />
        <View style={styles.gridCell} />
      </View>
    </View>
  );

  if (capturedImage) {
    return (
      <View style={styles.container}>
        <StatusBar style="light" />
        <Image source={{ uri: capturedImage }} style={styles.previewImage} />

        <View style={styles.previewOverlay}>
          <View style={styles.infoContainer}>
            <Text style={styles.infoText}>Store: {storeId}</Text>
            <Text style={styles.infoText}>Aisle: {aisle}</Text>
            <Text style={styles.infoText}>{format(new Date(), 'PPpp')}</Text>
          </View>

          <View style={styles.previewButtons}>
            <TouchableOpacity
              style={[styles.actionButton, styles.retakeButton]}
              onPress={retakePicture}
              disabled={isUploading}
            >
              <Text style={styles.actionButtonText}>Retake</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionButton, styles.uploadButton]}
              onPress={uploadImage}
              disabled={isUploading}
            >
              {isUploading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.actionButtonText}>Upload</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      <Camera
        ref={cameraRef}
        style={styles.camera}
        device={device}
        isActive={!capturedImage}
        photo={true}
        torch={torchOn ? 'on' : 'off'}
        frameProcessor={frameProcessor}
      >
        {renderGridOverlay()}

        <View style={styles.headerContainer}>
          <View style={styles.infoBar}>
            <Text style={styles.headerText}>Store: {storeId}</Text>
            <Text style={styles.headerText}>Aisle: {aisle}</Text>
          </View>

          {pendingCount > 0 && (
            <View style={styles.pendingBadge}>
              <Text style={styles.pendingText}>{pendingCount} pending</Text>
            </View>
          )}
        </View>

        {/* Quality Indicator */}
        <View style={{
          position: 'absolute',
          top: 200,
          left: 20,
          right: 20,
          backgroundColor: qualityResult?.color || '#4CAF50',
          padding: 20,
          borderRadius: 12,
          zIndex: 9999,
          elevation: 9999,
          borderWidth: 3,
          borderColor: 'rgba(255, 255, 255, 0.5)',
        }}>
          <Text style={{
            color: '#FFFFFF',
            fontSize: 16,
            fontWeight: 'bold',
            textAlign: 'center',
          }}>
            {qualityResult?.message || 'Analyzing...'}
          </Text>
        </View>

        {/* Debug Panel */}
        <View style={{
          position: 'absolute',
          top: 310,
          left: 20,
          right: 20,
          backgroundColor: 'rgba(0, 0, 0, 0.8)',
          padding: 15,
          borderRadius: 8,
          zIndex: 9999,
          elevation: 9999,
        }}>
          <Text style={{ color: '#FFF', fontSize: 12, fontWeight: 'bold', marginBottom: 5 }}>
            DEBUG INFO (Vision Camera):
          </Text>
          <Text style={{ color: '#FFF', fontSize: 11 }}>
            Brightness: {debugInfo.brightness}
          </Text>
          <Text style={{ color: '#FFF', fontSize: 11 }}>
            Status: {debugInfo.status}
          </Text>
          <Text style={{ color: '#FFF', fontSize: 11 }}>
            Button Disabled: {qualityResult?.status !== 'good' ? 'YES' : 'NO'}
          </Text>
        </View>

        <View style={styles.controlsContainer}>
          <TouchableOpacity style={styles.controlButton} onPress={toggleTorch}>
            <View style={[styles.iconCircle, torchOn && styles.iconCircleActive]}>
              <Text style={styles.controlIconText}>{torchOn ? 'ON' : 'OFF'}</Text>
            </View>
            <Text style={styles.controlLabel}>Torch</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.captureButton,
              qualityResult?.status !== 'good' && styles.captureButtonDisabled
            ]}
            onPress={takePicture}
            disabled={qualityResult?.status !== 'good'}
          >
            <View style={[
              styles.captureButtonInner,
              qualityResult?.status !== 'good' && styles.captureButtonInnerDisabled
            ]} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.controlButton}
            onPress={() => setShowAisleModal(true)}
          >
            <View style={styles.iconCircle}>
              <Text style={styles.controlIconText}>PIN</Text>
            </View>
            <Text style={styles.controlLabel}>Aisle</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.bottomButtonContainer}>
          <TouchableOpacity style={styles.libraryButton} onPress={pickImage}>
            <Text style={styles.libraryButtonText}>Select from Library</Text>
          </TouchableOpacity>
        </View>
      </Camera>

      <Modal
        visible={showAisleModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowAisleModal(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Set Aisle Location</Text>
            <TextInput
              style={styles.input}
              value={aisle}
              onChangeText={setAisle}
              placeholder="Enter aisle (e.g., A1, B2)"
              autoCapitalize="characters"
              autoCorrect={false}
            />
            <TouchableOpacity
              style={styles.modalButton}
              onPress={() => setShowAisleModal(false)}
            >
              <Text style={styles.modalButtonText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  permissionContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  permissionText: {
    fontSize: 18,
    textAlign: 'center',
    marginBottom: 20,
  },
  button: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 10,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  camera: {
    flex: 1,
  },
  gridOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'space-between',
  },
  gridRow: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  gridCell: {
    flex: 1,
    borderWidth: 0.5,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  headerContainer: {
    position: 'absolute',
    top: 50,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
  },
  infoBar: {
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    padding: 15,
    borderRadius: 10,
  },
  headerText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  pendingBadge: {
    backgroundColor: '#FF9500',
    padding: 8,
    borderRadius: 5,
    marginTop: 10,
    alignSelf: 'flex-start',
  },
  pendingText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  controlsContainer: {
    position: 'absolute',
    bottom: 40,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingHorizontal: 30,
  },
  controlButton: {
    alignItems: 'center',
  },
  iconCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 5,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.5)',
  },
  iconCircleActive: {
    backgroundColor: 'rgba(255, 200, 0, 0.8)',
    borderColor: '#FFC800',
  },
  controlIconText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  controlLabel: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  captureButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: '#fff',
  },
  captureButtonDisabled: {
    opacity: 0.3,
    borderColor: '#999',
  },
  captureButtonInner: {
    width: 65,
    height: 65,
    borderRadius: 32.5,
    backgroundColor: '#fff',
  },
  captureButtonInnerDisabled: {
    backgroundColor: '#999',
  },
  previewImage: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  previewOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'space-between',
  },
  infoContainer: {
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    padding: 20,
    marginTop: 50,
    marginHorizontal: 20,
    borderRadius: 10,
  },
  infoText: {
    color: '#fff',
    fontSize: 16,
    marginBottom: 5,
  },
  previewButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  actionButton: {
    flex: 1,
    paddingVertical: 18,
    borderRadius: 10,
    marginHorizontal: 10,
    alignItems: 'center',
  },
  retakeButton: {
    backgroundColor: '#FF3B30',
  },
  uploadButton: {
    backgroundColor: '#34C759',
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  modalContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContent: {
    backgroundColor: '#fff',
    padding: 30,
    borderRadius: 15,
    width: '80%',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 20,
    textAlign: 'center',
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    padding: 15,
    borderRadius: 10,
    fontSize: 16,
    marginBottom: 20,
  },
  modalButton: {
    backgroundColor: '#007AFF',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  modalButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  bottomButtonContainer: {
    position: 'absolute',
    bottom: 120,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  libraryButton: {
    backgroundColor: 'rgba(0, 122, 255, 0.95)',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  libraryButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
});

export default CameraScreenVision;
