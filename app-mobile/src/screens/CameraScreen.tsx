import React, { useState, useRef, useEffect } from 'react';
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
  Animated,
} from 'react-native';
import { CameraView, CameraType, useCameraPermissions, FlashMode } from 'expo-camera';
import { StatusBar } from 'expo-status-bar';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';
import { format } from 'date-fns';
import { useStore } from '../context/StoreContext';
import ApiService from '../services/api';
import { addPendingUpload, addToHistory, getPendingUploads, removePendingUpload } from '../services/storage';
import { quickQualityCheck, QualityResult } from '../services/imageQuality';

const { width, height } = Dimensions.get('window');

interface CameraScreenProps {
  navigation?: any;
}

function CameraScreen({ navigation }: CameraScreenProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>('back');
  const [flash, setFlash] = useState<FlashMode>('off');
  const [torchOn, setTorchOn] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [aisle, setAisle] = useState('A1');
  const [isUploading, setIsUploading] = useState(false);
  const [showAisleModal, setShowAisleModal] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [qualityResult, setQualityResult] = useState<QualityResult | null>(null);
  const [goodQualityDuration, setGoodQualityDuration] = useState(0);
  const [autoCapturing, setAutoCapturing] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [debugInfo, setDebugInfo] = useState({ fileSize: 0, brightness: 0, status: '' });
  const [forceCapture, setForceCapture] = useState(false);
  const [poorQualityDuration, setPoorQualityDuration] = useState(0);
  const [thresholds, setThresholds] = useState<{
    brightness_min: number;
    brightness_max: number;
    blur_min: number;
    glare_max: number;
  } | null>(null);
  const [previewQuality, setPreviewQuality] = useState<{
    brightness: number;
    blur: number;
    glare: number;
    status: 'poor' | 'fair' | 'good';
    message: string;
    color: string;
    thresholds?: {
      brightness_min: number;
      brightness_max: number;
      blur_min: number;
      glare_max: number;
    };
  } | null>(null);
  const cameraRef = useRef<CameraView>(null);
  const { storeId } = useStore();
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    loadPendingCount();
    // Check for connectivity and auto-sync every 30 seconds
    const syncInterval = setInterval(autoSyncPendingUploads, 30000);
    // Also sync immediately on mount
    autoSyncPendingUploads();

    return () => clearInterval(syncInterval);
  }, []);

  const loadPendingCount = async () => {
    const pending = await getPendingUploads();
    setPendingCount(pending.length);
  };

  // Check quality when entering preview mode
  useEffect(() => {
    if (!capturedImage) {
      setPreviewQuality(null);
      return;
    }

    const checkPreviewQuality = async () => {
      console.log('📸 Checking captured image quality for preview...');
      console.log('📸 Image URI:', capturedImage);

      try {
        const result = await ApiService.checkImageQuality(capturedImage);
        console.log('📸 API result:', JSON.stringify(result, null, 2));

        if (result.success && result.quality) {
          // Check if API returns the new format (with metrics object)
          if ((result.quality as any).metrics) {
            // Convert API format to display format
            const { metrics, ok, issues } = result.quality as any;
            const brightness = (metrics.brightness * 100); // Convert 0-1 to 0-100
            const blur = metrics.blur_score || 50;
            const glare = 0; // API doesn't return glare yet

            let status: 'poor' | 'fair' | 'good' = 'good';
            let message = 'Image quality is good';
            let color = '#4CAF50';

            if (!ok) {
              if (issues.includes('too_dark')) {
                status = 'poor';
                message = 'Too dark — Increase lighting';
                color = '#F44336';
              } else if (issues.includes('too_bright')) {
                status = 'poor';
                message = 'Too bright — Reduce lighting';
                color = '#F44336';
              } else if (issues.includes('too_blurry')) {
                status = 'poor';
                message = 'Image is blurry — Hold steady';
                color = '#F44336';
              } else if (issues.includes('low_coverage')) {
                status = 'fair';
                message = 'Low coverage — Check framing';
                color = '#FF9800';
              } else {
                status = 'fair';
                message = issues.join(', ');
                color = '#FF9800';
              }
            }

            setPreviewQuality({
              brightness,
              blur,
              glare,
              status,
              message,
              color,
            });
            console.log('✅ Preview quality set:', status);
          } else if ((result.quality as any).status) {
            // Old format - use directly
            setPreviewQuality(result.quality);
            console.log('✅ Preview quality set:', result.quality.status);
          } else {
            console.log('❌ Unknown quality format');
            setPreviewQuality({
              brightness: 0,
              blur: 0,
              glare: 0,
              status: 'fair',
              message: 'Quality check format error',
              color: '#FF9800',
            });
          }
        } else {
          console.log('❌ Preview quality check failed - no quality data');
          console.log('   Result:', JSON.stringify(result, null, 2));
          // Set a fallback quality result
          setPreviewQuality({
            brightness: 0,
            blur: 0,
            glare: 0,
            status: 'fair',
            message: result.message || 'Quality check unavailable',
            color: '#FF9800',
          });
        }
      } catch (error: any) {
        console.error('❌ Preview quality check error:', error.message);
        // Set a fallback quality result
        setPreviewQuality({
          brightness: 0,
          blur: 0,
          glare: 0,
          status: 'fair',
          message: 'Quality analysis failed',
          color: '#FF9800',
        });
      }
    };

    checkPreviewQuality();
  }, [capturedImage]);

  const autoSyncPendingUploads = async () => {
    try {
      // Check if server is online
      const isOnline = await ApiService.checkHealth();
      if (!isOnline) return;

      // Get pending uploads
      const pending = await getPendingUploads();
      if (pending.length === 0) return;

      console.log(`Auto-syncing ${pending.length} pending uploads...`);

      // Upload each pending item
      for (const upload of pending) {
        try {
          const result = await ApiService.uploadImage(
            upload.uri,
            upload.storeId,
            upload.aisle,
            upload.timestamp
          );

          if (result.success) {
            // Remove from pending
            await removePendingUpload(upload.id);

            // Update history status to success
            await addToHistory({
              id: upload.id,
              storeId: upload.storeId,
              aisle: upload.aisle,
              timestamp: upload.timestamp,
              scanId: result.scanId,
              status: 'success',
            });

            console.log(`✅ Auto-synced: ${upload.id}`);
          }
        } catch (error) {
          console.error(`Failed to sync ${upload.id}:`, error);
        }
      }

      // Reload pending count
      await loadPendingCount();
    } catch (error) {
      // Silently fail - this is background sync
      console.log('Auto-sync check failed (expected when offline)');
    }
  };

  // Real-time quality checking via backend
  useEffect(() => {
    // Stop quality checking when image is captured (entering preview mode)
    if (capturedImage) {
      return;
    }

    let isActive = true;
    let qualityCheckInterval: NodeJS.Timeout;

    const checkQuality = async () => {
      if (!cameraRef.current || !isActive || capturedImage) return;

      try {
        // Capture preview for analysis
        const preview = await cameraRef.current.takePictureAsync({
          quality: 0.05, // Low quality for fast upload
          skipProcessing: true,
        });

        if (!preview || !isActive) return;

        console.log('Preview captured, sending to API for quality check...');

        // Send directly to backend for quality analysis (skip resize to avoid deprecated API)
        const result = await ApiService.checkImageQuality(preview.uri);

        console.log('Preview quality result:', result);

        if (!isActive) return;

        if (result.success && result.quality) {
          let brightness, blur, glare, status, message, color, apiThresholds;

          // Check if API returns the new format (with metrics object)
          if ((result.quality as any).metrics) {
            // Convert API format to display format
            const { metrics, ok, issues } = result.quality as any;
            brightness = metrics.brightness * 100; // Convert 0-1 to 0-100
            blur = metrics.blur_score || 50;
            glare = 0; // API doesn't return glare yet

            status = 'good';
            message = 'Image quality is good';
            color = '#4CAF50';

            if (!ok) {
              if (issues.includes('too_dark') || issues.includes('low_brightness')) {
                status = 'poor';
                message = 'Too dark — Turn on torch';
                color = '#F44336';
              } else if (issues.includes('too_bright')) {
                status = 'poor';
                message = 'Too bright — Reduce lighting';
                color = '#F44336';
              } else if (issues.includes('too_blurry')) {
                status = 'poor';
                message = 'Hold steady — Image is blurry';
                color = '#F44336';
              } else if (issues.includes('low_coverage')) {
                status = 'fair';
                message = 'Move closer — Frame incomplete';
                color = '#FF9800';
              } else {
                status = 'fair';
                message = 'Adjust position';
                color = '#FF9800';
              }
            }

            // Set default thresholds from config.yml values (converted to 0-100 scale)
            if (!apiThresholds) {
              apiThresholds = {
                brightness_min: 25, // 0.25 * 100
                brightness_max: 90, // 0.90 * 100
                blur_min: 50, // Reasonable blur threshold
                glare_max: 40, // Reasonable glare threshold
              };
            }
          } else {
            // Old format - use directly
            ({ brightness, blur, glare, status, message, color, thresholds: apiThresholds } = result.quality as any);
          }

          setQualityResult({
            metrics: { brightness, blur, glare, coverage: 85 },
            status,
            message,
            color,
          });

          // Store thresholds if available
          if (apiThresholds) {
            setThresholds(apiThresholds);
          }

          setDebugInfo({
            fileSize: 0,
            brightness: brightness,
            status: `Backend: ${status} | Blur: ${blur}`,
          });

          // Track good quality duration for auto-capture
          if (status === 'good') {
            setGoodQualityDuration(prev => prev + 1000);
            setPoorQualityDuration(0);
          } else {
            setGoodQualityDuration(0);
            setPoorQualityDuration(prev => prev + 1000);
          }
        } else {
          console.log('Quality check failed, using fallback');
          // Fallback on error
          setQualityResult({
            metrics: { blur: 0, brightness: 0, glare: 0, coverage: 0 },
            status: 'fair',
            message: 'Quality check unavailable',
            color: '#FF9800',
          });
        }

        // Clean up preview image - try-catch to handle any file system errors
        try {
          await FileSystem.deleteAsync(preview.uri, { idempotent: true });
        } catch (cleanupError: any) {
          // Silently ignore cleanup errors - file might already be deleted or not accessible
          console.log('Preview cleanup skipped:', cleanupError?.message);
        }
      } catch (error: any) {
        // Silently handle all quality check errors - these are non-critical background checks
        // that shouldn't interrupt the user experience with error messages
        console.log('Quality check failed (expected during transitions):', error?.message || 'Unknown error');

        if (isActive) {
          setQualityResult({
            metrics: { blur: 0, brightness: 0, glare: 0, coverage: 0 },
            status: 'fair',
            message: 'Checking quality...',
            color: '#FF9800',
          });
        }
      }
    };

    // Start quality checking every 1 second
    qualityCheckInterval = setInterval(checkQuality, 1000);
    checkQuality(); // Check immediately

    return () => {
      isActive = false;
      if (qualityCheckInterval) {
        clearInterval(qualityCheckInterval);
      }
    };
  }, [capturedImage]);

  // Auto-capture when good quality maintained for 0.7s
  useEffect(() => {
    // DISABLED for now - auto-capture needs more testing
    return;

    if (goodQualityDuration >= 700 && !autoCapturing && !capturedImage) {
      // Start countdown
      const countdownValue = Math.ceil((700 - goodQualityDuration % 700) / 1000) + 3;
      setCountdown(countdownValue);
      setAutoCapturing(true);

      // Pulse animation for visual feedback
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.2,
            duration: 500,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 500,
            useNativeDriver: true,
          }),
        ])
      ).start();

      // Countdown timer
      const countdownInterval = setInterval(() => {
        setCountdown(prev => {
          if (prev <= 1) {
            clearInterval(countdownInterval);
            takePicture(); // Auto-capture
            setAutoCapturing(false);
            pulseAnim.setValue(1);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => {
        clearInterval(countdownInterval);
        setAutoCapturing(false);
        pulseAnim.setValue(1);
      };
    }
  }, [goodQualityDuration, autoCapturing, capturedImage]);

  if (!permission) {
    return <View style={styles.container}><Text>Requesting camera permission...</Text></View>;
  }

  if (!permission.granted) {
    return (
      <View style={styles.permissionContainer}>
        <Text style={styles.permissionText}>Camera permission is required</Text>
        <TouchableOpacity style={styles.button} onPress={requestPermission}>
          <Text style={styles.buttonText}>Grant Permission</Text>
        </TouchableOpacity>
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
        const photo = await cameraRef.current.takePictureAsync({
          quality: 0.8,
          base64: false,
        });
        setCapturedImage(photo!.uri);
        setForceCapture(false); // Reset force capture flag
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
      // Request permission
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'We need camera roll permissions to select images.');
        return;
      }

      // Launch image picker
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: 'images' as any,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        const selectedUri = result.assets[0].uri;

        // Show checking alert
        Alert.alert('Analyzing Image', 'Checking image quality...', [], { cancelable: false });

        // Check quality of selected image
        const qualityCheck = await ApiService.checkImageQuality(selectedUri);

        if (qualityCheck.success && qualityCheck.quality) {
          const { status, message, brightness, blur, glare, thresholds } = qualityCheck.quality;

          if (status === 'poor' || status === 'fair') {
            // Build detailed message
            let detailsMessage = `${message}\n\nQuality Metrics:\n`;

            if (thresholds) {
              // Brightness check
              const brightnessPass = brightness >= thresholds.brightness_min && brightness <= thresholds.brightness_max;
              detailsMessage += `${brightnessPass ? '✅' : '❌'} Brightness: ${brightness.toFixed(1)} (need ${thresholds.brightness_min}-${thresholds.brightness_max})\n`;

              // Blur check
              const blurPass = blur >= thresholds.blur_min;
              detailsMessage += `${blurPass ? '✅' : '❌'} Sharpness: ${blur.toFixed(1)} (need ${thresholds.blur_min}+)\n`;

              // Glare check
              const glarePass = glare <= thresholds.glare_max;
              detailsMessage += `${glarePass ? '✅' : '❌'} Glare: ${glare.toFixed(1)} (max ${thresholds.glare_max})\n`;
            }

            detailsMessage += '\nDo you want to use this image anyway?';

            // Show quality warning dialog
            Alert.alert(
              status === 'poor' ? 'Poor Image Quality' : 'Image Quality Warning',
              detailsMessage,
              [
                {
                  text: 'Cancel',
                  style: 'cancel',
                  onPress: () => console.log('Library image rejected due to quality')
                },
                {
                  text: 'Use Anyway',
                  onPress: () => {
                    console.log('Library image accepted despite quality warning');
                    setCapturedImage(selectedUri);
                  }
                }
              ]
            );
          } else {
            // Good quality - proceed directly
            console.log('Library image has good quality');
            setCapturedImage(selectedUri);
          }
        } else {
          // Quality check failed - allow user to decide
          Alert.alert(
            'Quality Check Failed',
            'Unable to analyze image quality. Do you want to use this image anyway?',
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Use Anyway', onPress: () => setCapturedImage(selectedUri) }
            ]
          );
        }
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
      // Check if online
      const isOnline = await ApiService.checkHealth();

      if (isOnline) {
        // Upload directly
        const result = await ApiService.uploadImage(
          capturedImage,
          storeId,
          aisle,
          timestamp
        );

        if (result.success) {
          // Add to history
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
        // Save for later upload
        const uploadId = `upload_${Date.now()}`;

        // Store the original URI for offline upload
        // React Native will keep the image accessible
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

          {/* Quality Metrics Panel for Preview */}
          <View style={{
            backgroundColor: 'rgba(0, 0, 0, 0.85)',
            padding: 15,
            marginHorizontal: 20,
            marginTop: 10,
            borderRadius: 8,
            borderWidth: 1,
            borderColor: 'rgba(255, 255, 255, 0.2)',
          }}>
            <Text style={{ color: '#FFF', fontSize: 12, fontWeight: 'bold', marginBottom: 8 }}>
              IMAGE QUALITY REPORT:
            </Text>

            {previewQuality ? (
              <>
                {previewQuality.thresholds ? (
                  <>
                    {/* Brightness Check */}
                    <Text style={{ color: '#FFF', fontSize: 11, marginBottom: 4 }}>
                      {previewQuality.brightness >= previewQuality.thresholds.brightness_min &&
                       previewQuality.brightness <= previewQuality.thresholds.brightness_max ? '✅' : '❌'}
                      {' '}Brightness: {previewQuality.brightness.toFixed(1)}
                      / {previewQuality.thresholds.brightness_min}-{previewQuality.thresholds.brightness_max}
                    </Text>

                    {/* Blur Check */}
                    <Text style={{ color: '#FFF', fontSize: 11, marginBottom: 4 }}>
                      {previewQuality.blur >= previewQuality.thresholds.blur_min ? '✅' : '❌'}
                      {' '}Sharpness: {previewQuality.blur.toFixed(1)}
                      / {previewQuality.thresholds.blur_min}+
                    </Text>

                    {/* Glare Check */}
                    <Text style={{ color: '#FFF', fontSize: 11, marginBottom: 4 }}>
                      {previewQuality.glare <= previewQuality.thresholds.glare_max ? '✅' : '❌'}
                      {' '}Glare: {previewQuality.glare.toFixed(1)}
                      / {previewQuality.thresholds.glare_max} max
                    </Text>
                  </>
                ) : null}

                <View style={{ borderTopWidth: 1, borderTopColor: 'rgba(255, 255, 255, 0.2)', marginTop: 8, paddingTop: 8 }}>
                  <Text style={{
                    color: previewQuality.status === 'good' ? '#4CAF50' :
                           previewQuality.status === 'fair' ? '#FF9800' : '#F44336',
                    fontSize: 12,
                    fontWeight: 'bold'
                  }}>
                    Status: {previewQuality.status?.toUpperCase() || 'CHECKING'}
                  </Text>
                  <Text style={{ color: '#FFF', fontSize: 11, marginTop: 4 }}>
                    {previewQuality.message}
                  </Text>
                </View>
              </>
            ) : (
              <Text style={{ color: '#FFF', fontSize: 11 }}>
                Analyzing image quality...
              </Text>
            )}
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

      <CameraView
        ref={cameraRef}
        style={styles.camera}
        facing={facing}
        flash={flash}
        enableTorch={torchOn}
      />

      {/* All UI elements with absolute positioning */}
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
          {qualityResult?.message || 'Checking quality...'}
        </Text>
      </View>

      {/* Enhanced Debug Panel with Metric Comparisons */}
      <View style={{
        position: 'absolute',
        top: 310,
        left: 20,
        right: 20,
        backgroundColor: 'rgba(0, 0, 0, 0.85)',
        padding: 15,
        borderRadius: 8,
        zIndex: 9999,
        elevation: 9999,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.2)',
      }}>
        <Text style={{ color: '#FFF', fontSize: 12, fontWeight: 'bold', marginBottom: 8 }}>
          QUALITY METRICS:
        </Text>

        {thresholds && qualityResult ? (
          <>
            {/* Brightness Check */}
            <Text style={{ color: '#FFF', fontSize: 11, marginBottom: 4 }}>
              {qualityResult.metrics.brightness >= thresholds.brightness_min &&
               qualityResult.metrics.brightness <= thresholds.brightness_max ? '✅' : '❌'}
              Brightness: {qualityResult.metrics.brightness.toFixed(1)}
              / {thresholds.brightness_min}-{thresholds.brightness_max}
            </Text>

            {/* Blur Check */}
            <Text style={{ color: '#FFF', fontSize: 11, marginBottom: 4 }}>
              {qualityResult.metrics.blur >= thresholds.blur_min ? '✅' : '❌'}
              Blur: {qualityResult.metrics.blur.toFixed(1)}
              / {thresholds.blur_min}+
            </Text>

            {/* Glare Check */}
            <Text style={{ color: '#FFF', fontSize: 11, marginBottom: 4 }}>
              {qualityResult.metrics.glare <= thresholds.glare_max ? '✅' : '❌'}
              Glare: {qualityResult.metrics.glare.toFixed(1)}
              / {thresholds.glare_max} max
            </Text>
          </>
        ) : (
          <Text style={{ color: '#FFF', fontSize: 11 }}>
            Loading metrics...
          </Text>
        )}

        <View style={{ borderTopWidth: 1, borderTopColor: 'rgba(255, 255, 255, 0.2)', marginTop: 8, paddingTop: 8 }}>
          <Text style={{ color: '#FFF', fontSize: 11 }}>
            Overall: {qualityResult?.status?.toUpperCase() || 'CHECKING'}
          </Text>
          <Text style={{ color: '#FFF', fontSize: 11 }}>
            Capture: {qualityResult?.status !== 'good' && !forceCapture ? 'DISABLED' : 'ENABLED'}
          </Text>
        </View>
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
            qualityResult?.status !== 'good' && !forceCapture && styles.captureButtonDisabled
          ]}
          onPress={takePicture}
          disabled={qualityResult?.status !== 'good' && !forceCapture}
        >
          <View style={[
            styles.captureButtonInner,
            qualityResult?.status !== 'good' && !forceCapture && styles.captureButtonInnerDisabled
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

      {/* Force Capture Button (appears after 3 seconds of poor quality) */}
      {poorQualityDuration >= 3000 && qualityResult?.status !== 'good' && (
        <View style={styles.forceButtonContainer}>
          <TouchableOpacity
            style={styles.forceButton}
            onPress={() => setForceCapture(true)}
          >
            <Text style={styles.forceButtonText}>
              ⚠️ Capture Anyway (Not Recommended)
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Photo Library Button */}
      <View style={styles.bottomButtonContainer}>
        <TouchableOpacity style={styles.libraryButton} onPress={pickImage}>
          <Text style={styles.libraryButtonText}>Select from Library</Text>
        </TouchableOpacity>
      </View>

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
  forceButtonContainer: {
    position: 'absolute',
    bottom: 160,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  forceButton: {
    backgroundColor: 'rgba(255, 152, 0, 0.95)',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.5)',
  },
  forceButtonText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: 'bold',
    letterSpacing: 0.5,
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
  qualityIndicatorContainer: {
    position: 'absolute',
    top: 160,
    left: 20,
    right: 20,
    alignItems: 'center',
    zIndex: 1000,
    elevation: 1000,
  },
  qualityIndicator: {
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderRadius: 12,
    minWidth: 280,
    maxWidth: 320,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.8,
    shadowRadius: 12,
    elevation: 20,
    borderWidth: 3,
    borderColor: 'rgba(255, 255, 255, 0.5)',
  },
  qualityMessage: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  countdownContainer: {
    alignItems: 'center',
  },
  countdownText: {
    color: '#fff',
    fontSize: 48,
    fontWeight: 'bold',
    marginBottom: 8,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
});

export default CameraScreen;
