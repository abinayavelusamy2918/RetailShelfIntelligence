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
  ScrollView,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { CameraView, CameraType, useCameraPermissions, FlashMode } from 'expo-camera';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';
import { format } from 'date-fns';
import { useFocusEffect } from '@react-navigation/native';
import { useStore } from '../context/StoreContext';
import ApiService from '../services/api';
import { addPendingUpload, addToHistory, getPendingUploads, removePendingUpload } from '../services/storage';
import { quickQualityCheck, QualityResult } from '../services/imageQuality';
import UploadQueue from '../services/uploadQueue';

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
  const [shelves, setShelves] = useState<any[]>([]);
  const [selectedShelf, setSelectedShelf] = useState<any | null>(null);

  useEffect(() => {
    // Start upload queue auto-sync
    const syncInterval = UploadQueue.startAutoSync(30000);

    return () => {
      clearInterval(syncInterval);
    };
  }, []);

  // Fetch shelves for the store
  useEffect(() => {
    const fetchShelves = async () => {
      if (!storeId) {
        console.log('[CAMERA] No storeId, skipping shelf fetch');
        return;
      }

      try {
        console.log(`[CAMERA] Fetching shelves for store: ${storeId}`);
        const response = await ApiService.getShelves(storeId);
        console.log(`[SUCCESS] Received shelves:`, response);
        const shelfList = response.shelves || [];
        setShelves(shelfList);
        if (shelfList.length > 0) {
          setSelectedShelf(shelfList[0]); // Set first shelf as default
          console.log(`[SUCCESS] Selected default shelf: ${shelfList[0].shelf_id}`);
        }
      } catch (error) {
        console.error('[ERROR] Failed to fetch shelves:', error);
      }
    };

    fetchShelves();
  }, [storeId]);

  // Check quality when entering preview mode
  useEffect(() => {
    if (!capturedImage) {
      setPreviewQuality(null);
      return;
    }

    const checkPreviewQuality = async () => {
      console.log('[CAMERA] Checking captured image quality for preview...');
      console.log('[CAMERA] Image URI:', capturedImage);

      try {
        const result = await ApiService.checkImageQuality(capturedImage);
        console.log('[CAMERA] API result:', JSON.stringify(result, null, 2));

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
            console.log('[SUCCESS] Preview quality set:', status);
          } else if ((result.quality as any).status) {
            // Old format - use directly
            setPreviewQuality(result.quality);
            console.log('[SUCCESS] Preview quality set:', result.quality.status);
          } else {
            console.log('[ERROR] Unknown quality format');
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
          console.log('[ERROR] Preview quality check failed - no quality data');
          console.log('[ERROR] Result:', JSON.stringify(result, null, 2));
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
        console.error('[ERROR] Preview quality check error:', error.message);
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
            selectedCategory || upload.photos || 'Cereals',
            upload.timestamp
          );

          if (result.success) {
            // Remove from pending
            await removePendingUpload(upload.id);

            // Update history status to success
            await addToHistory({
              id: upload.id,
              storeId: storeId,  // Use current user's store ID
              photos: selectedCategory || upload.photos || 'Cereals',
              timestamp: upload.timestamp,
              scanId: result.scanId,
              status: 'success',
              imageUri: upload.uri,
            });

            console.log(`[SUCCESS] Auto-synced: ${upload.id}`);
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

  // Real-time quality checking via backend - ONLY when screen is focused
  useFocusEffect(
    React.useCallback(() => {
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

          console.log('[QUALITY CHECK] Preview captured, sending to API...');

          // Send directly to backend for quality analysis (skip resize to avoid deprecated API)
          const result = await ApiService.checkImageQuality(preview.uri);

          console.log('[QUALITY CHECK] Preview quality result:', result);

          if (!isActive) return;

          // If API call fails, use fallback quality check (allow capture)
          if (!result.success) {
            console.log('[QUALITY CHECK] API failed, using fallback - allowing capture');
            setQualityResult({
              metrics: { blur: 0, brightness: 0, glare: 0, coverage: 0 },
              status: 'fair',
              message: 'Quality check unavailable - you can still capture',
              color: '#FF9800',
            });
            return;
          }

          if (result.quality) {
            let brightness, blur, glare, status, message, color, apiThresholds;

            // Check if API returns the new format (with metrics object)
            if ((result.quality as any).metrics) {
              // Convert API format to display format
              const { metrics, ok, issues } = result.quality as any;
              brightness = metrics.brightness * 100; // Convert 0-1 to 0-100
              blur = metrics.blur_score || 50;
              glare = 0; // API doesn't return glare yet

              status = 'good';
              message = ''; // No message for good quality
              color = '#5C9B6D'; // Muted green

              if (!ok) {
                if (issues.includes('too_dark') || issues.includes('low_brightness')) {
                  status = 'poor';
                  message = 'Too dark — Turn on torch';
                  color = '#D97070'; // Softer coral/red
                } else if (issues.includes('too_bright')) {
                  status = 'poor';
                  message = 'Too bright — Reduce lighting';
                  color = '#D97070'; // Softer coral/red
                } else if (issues.includes('too_blurry')) {
                  status = 'poor';
                  message = 'Hold steady — Image is blurry';
                  color = '#D97070'; // Softer coral/red
                } else if (issues.includes('low_coverage')) {
                  // Low coverage is fair quality - allow capture, don't show warning
                  status = 'fair';
                  message = ''; // No message for fair quality
                  color = '#E6A84E'; // Muted amber
                } else {
                  status = 'fair';
                  message = ''; // No message for fair quality
                  color = '#E6A84E'; // Muted amber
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
              setGoodQualityDuration(prev => prev + 500);
              setPoorQualityDuration(0);
            } else {
              setGoodQualityDuration(0);
              if (status === 'poor') {
                setPoorQualityDuration(prev => prev + 500);
              } else {
                setPoorQualityDuration(0);
              }
            }
          } else {
            console.log('[QUALITY CHECK] Failed, using fallback');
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
            console.log('[QUALITY CHECK] Preview cleanup skipped:', cleanupError?.message);
          }
        } catch (error: any) {
          // Silently handle all quality check errors - these are non-critical background checks
          // that shouldn't interrupt the user experience with error messages
          console.log('[QUALITY CHECK] Failed (expected during transitions):', error?.message || 'Unknown error');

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

      console.log('[CAMERA] Screen focused - starting quality checks');

      // Start quality checking every 500ms for more responsive feedback
      qualityCheckInterval = setInterval(checkQuality, 500);
      checkQuality(); // Check immediately

      return () => {
        console.log('[CAMERA] Screen unfocused - stopping quality checks');
        isActive = false;
        if (qualityCheckInterval) {
          clearInterval(qualityCheckInterval);
        }
      };
    }, [capturedImage])
  );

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
              detailsMessage += `${brightnessPass ? '[PASS]' : '[FAIL]'} Brightness: ${brightness.toFixed(1)} (need ${thresholds.brightness_min}-${thresholds.brightness_max})\n`;

              // Blur check
              const blurPass = blur >= thresholds.blur_min;
              detailsMessage += `${blurPass ? '[PASS]' : '[FAIL]'} Sharpness: ${blur.toFixed(1)} (need ${thresholds.blur_min}+)\n`;

              // Glare check
              const glarePass = glare <= thresholds.glare_max;
              detailsMessage += `${glarePass ? '[PASS]' : '[FAIL]'} Glare: ${glare.toFixed(1)} (max ${thresholds.glare_max})\n`;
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
          // Quality check failed - allow capture without showing error
          console.log('[QUALITY CHECK] API failed for library image, allowing anyway');
          setCapturedImage(selectedUri);
        }
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image');
    }
  };

  const uploadImage = () => {
    if (!capturedImage || !storeId) return;

    // Use standard UTC ISO format for server storage
    const timestamp = new Date().toISOString();
    const imageUriToUpload = capturedImage; // Capture the value before clearing

    // CRITICAL: Clear preview IMMEDIATELY - this must be synchronous
    // We do this BEFORE any async operations
    setCapturedImage(null);
    setPreviewQuality(null);

    // Show brief success feedback
    Alert.alert(
      'Uploaded',
      'Processing in background',
      [{ text: 'OK' }],
      { cancelable: true }
    );

    // Queue upload in background (completely non-blocking)
    const categoryToSave = selectedShelf?.category || 'Cereals';
    const shelfIdToSave = selectedShelf?.shelf_id || null;
    console.log(`[CAMERA] Uploading image with shelf: ${shelfIdToSave}, category: ${categoryToSave}`);

    UploadQueue.addToQueue(
      imageUriToUpload,
      categoryToSave,
      timestamp,
      'normal', // priority
      shelfIdToSave  // Pass shelf_id to upload queue
    ).then((uploadId) => {
      console.log(`[SUCCESS] Image queued successfully with ID: ${uploadId}, shelf: ${shelfIdToSave}`);
      // NOTE: We no longer add to old history system - UploadQueue is the single source of truth
    }).catch((error) => {
      console.error('Queue error:', error);
      Alert.alert('Error', 'Failed to queue upload. Please try again.');
    });

    // User can now take next photo immediately!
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
            {selectedShelf && (
              <>
                <Text style={styles.infoText}>
                  Shelf: {selectedShelf.category} - Aisle {selectedShelf.aisle}
                </Text>
                <Text style={styles.infoTextSmall}>
                  ID: {selectedShelf.shelf_id}
                </Text>
              </>
            )}
            <Text style={styles.infoText}>Source: Camera</Text>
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
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                      <Ionicons
                        name={previewQuality.brightness >= previewQuality.thresholds.brightness_min &&
                              previewQuality.brightness <= previewQuality.thresholds.brightness_max ?
                              "checkmark-circle" : "close-circle"}
                        size={14}
                        color={previewQuality.brightness >= previewQuality.thresholds.brightness_min &&
                               previewQuality.brightness <= previewQuality.thresholds.brightness_max ?
                               "#4CAF50" : "#F44336"}
                      />
                      <Text style={{ color: '#FFF', fontSize: 11, marginLeft: 4 }}>
                        Brightness: {previewQuality.brightness.toFixed(1)}
                        / {previewQuality.thresholds.brightness_min}-{previewQuality.thresholds.brightness_max}
                      </Text>
                    </View>

                    {/* Blur Check */}
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                      <Ionicons
                        name={previewQuality.blur >= previewQuality.thresholds.blur_min ?
                              "checkmark-circle" : "close-circle"}
                        size={14}
                        color={previewQuality.blur >= previewQuality.thresholds.blur_min ?
                               "#4CAF50" : "#F44336"}
                      />
                      <Text style={{ color: '#FFF', fontSize: 11, marginLeft: 4 }}>
                        Sharpness: {previewQuality.blur.toFixed(1)}
                        / {previewQuality.thresholds.blur_min}+
                      </Text>
                    </View>

                    {/* Glare Check */}
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                      <Ionicons
                        name={previewQuality.glare <= previewQuality.thresholds.glare_max ?
                              "checkmark-circle" : "close-circle"}
                        size={14}
                        color={previewQuality.glare <= previewQuality.thresholds.glare_max ?
                               "#4CAF50" : "#F44336"}
                      />
                      <Text style={{ color: '#FFF', fontSize: 11, marginLeft: 4 }}>
                        Glare: {previewQuality.glare.toFixed(1)}
                        / {previewQuality.thresholds.glare_max} max
                      </Text>
                    </View>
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
            >
              <Text style={styles.actionButtonText}>Retake</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionButton, styles.uploadButton]}
              onPress={uploadImage}
            >
              <Text style={styles.actionButtonText}>Upload</Text>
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

      {/* Top Bar with Category */}
      <View style={styles.topBar}>
        {/* Quality Status - Top Left */}
        <View style={[styles.qualityStatusBadge, {
          backgroundColor: qualityResult?.color || '#4CAF50',
        }]}>
          <Text style={styles.qualityStatusText}>
            {qualityResult?.status?.toUpperCase() || 'CHECKING'}
          </Text>
        </View>

        {/* Shelf Selector - Top Right */}
        {shelves.length > 0 && selectedShelf && (
          <View style={styles.categoryContainerRight}>
            <View style={styles.categoryButton}>
              <Text style={styles.categoryButtonValue}>
                {selectedShelf.category} - {selectedShelf.aisle}
              </Text>
              {shelves.length > 1 && <Text style={styles.categoryButtonArrow}>▼</Text>}
            </View>
            <Picker
              selectedValue={selectedShelf.shelf_id}
              onValueChange={(shelfId) => {
                const shelf = shelves.find(s => s.shelf_id === shelfId);
                if (shelf) {
                  console.log(`[CAMERA] Shelf selected: ${shelf.shelf_id} (${shelf.category} - ${shelf.aisle})`);
                  setSelectedShelf(shelf);
                }
              }}
              style={styles.categoryPickerOverlay}
              itemStyle={styles.categoryPickerItem}
            >
              {shelves.map((shelf) => (
                <Picker.Item
                  key={shelf.shelf_id}
                  label={`${shelf.category} - ${shelf.aisle}`}
                  value={shelf.shelf_id}
                />
              ))}
            </Picker>
          </View>
        )}
      </View>

      {/* Shelf Information Display - Below Top Bar */}
      {selectedShelf && (
        <View style={styles.shelfInfoContainer}>
          <View style={styles.shelfInfoBadge}>
            <Text style={styles.shelfInfoLabel}>SCANNING:</Text>
            <Text style={styles.shelfInfoText}>
              {selectedShelf.category} - Aisle {selectedShelf.aisle}
            </Text>
            <Text style={styles.shelfInfoId}>
              ({selectedShelf.shelf_id})
            </Text>
          </View>
        </View>
      )}

      {/* Consolidated Quality Metrics Panel - Below Shelf Info */}
      <View style={{
        position: 'absolute',
        top: 180,
        left: 20,
        right: 20,
        backgroundColor: 'rgba(0, 0, 0, 0.85)',
        padding: 15,
        borderRadius: 8,
        zIndex: 9998,
        elevation: 9998,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.2)',
      }}>
        <Text style={{ color: '#FFF', fontSize: 12, fontWeight: 'bold', marginBottom: 8 }}>
          QUALITY METRICS:
        </Text>

        {thresholds && qualityResult ? (
          <>
            {/* Brightness Check */}
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
              <Ionicons
                name={qualityResult.metrics.brightness >= thresholds.brightness_min &&
                      qualityResult.metrics.brightness <= thresholds.brightness_max ?
                      "checkmark-circle" : "close-circle"}
                size={14}
                color={qualityResult.metrics.brightness >= thresholds.brightness_min &&
                       qualityResult.metrics.brightness <= thresholds.brightness_max ?
                       "#4CAF50" : "#F44336"}
              />
              <Text style={{ color: '#FFF', fontSize: 11, marginLeft: 4 }}>
                Brightness: {qualityResult.metrics.brightness.toFixed(1)}
                / {thresholds.brightness_min}-{thresholds.brightness_max}
              </Text>
            </View>

            {/* Blur Check */}
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
              <Ionicons
                name={qualityResult.metrics.blur >= thresholds.blur_min ?
                      "checkmark-circle" : "close-circle"}
                size={14}
                color={qualityResult.metrics.blur >= thresholds.blur_min ?
                       "#4CAF50" : "#F44336"}
              />
              <Text style={{ color: '#FFF', fontSize: 11, marginLeft: 4 }}>
                Sharpness: {qualityResult.metrics.blur.toFixed(1)}
                / {thresholds.blur_min}+
              </Text>
            </View>

            {/* Glare Check */}
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
              <Ionicons
                name={qualityResult.metrics.glare <= thresholds.glare_max ?
                      "checkmark-circle" : "close-circle"}
                size={14}
                color={qualityResult.metrics.glare <= thresholds.glare_max ?
                       "#4CAF50" : "#F44336"}
              />
              <Text style={{ color: '#FFF', fontSize: 11, marginLeft: 4 }}>
                Glare: {qualityResult.metrics.glare.toFixed(1)}
                / {thresholds.glare_max} max
              </Text>
            </View>
          </>
        ) : (
          <Text style={{ color: '#FFF', fontSize: 11 }}>
            Loading metrics...
          </Text>
        )}

        {/* Status Messages in Debug Panel - Only show if there's a message */}
        {qualityResult?.message && (
          <View style={{ borderTopWidth: 1, borderTopColor: 'rgba(255, 255, 255, 0.2)', marginTop: 8, paddingTop: 8 }}>
            <Text style={{
              color: qualityResult?.status === 'good' ? '#4CAF50' :
                     qualityResult?.status === 'fair' ? '#FF9800' : '#F44336',
              fontSize: 11,
              fontWeight: 'bold',
              marginBottom: 4,
            }}>
              {qualityResult.message}
            </Text>
            <Text style={{ color: '#AAA', fontSize: 10 }}>
              Capture: {qualityResult?.status === 'poor' && !forceCapture ? 'DISABLED' : 'ENABLED'}
            </Text>
            {poorQualityDuration >= 3000 && qualityResult?.status === 'poor' && (
              <TouchableOpacity onPress={() => setForceCapture(true)} style={{ marginTop: 4 }}>
                <Text style={{ color: '#FF9800', fontSize: 10, textDecorationLine: 'underline' }}>
                  Tap to capture anyway (not recommended)
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}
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
            qualityResult?.status === 'poor' && !forceCapture && styles.captureButtonDisabled
          ]}
          onPress={takePicture}
          disabled={qualityResult?.status === 'poor' && !forceCapture}
        >
          <View style={[
            styles.captureButtonInner,
            qualityResult?.status === 'poor' && !forceCapture && styles.captureButtonInnerDisabled
          ]} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.controlButton}
          onPress={pickImage}
        >
          <View style={styles.iconCircle}>
            <Ionicons name="image" size={24} color="#fff" />
          </View>
          <Text style={styles.controlLabel}>Photos</Text>
        </TouchableOpacity>
      </View>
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
    backgroundColor: '#e11d48',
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
  topBar: {
    position: 'absolute',
    top: 50,
    left: 20,
    right: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 100,
  },
  qualityStatusBadge: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.5)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  qualityStatusText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  categoryContainerRight: {
    height: 50,
    minWidth: 150,
  },
  categoryButton: {
    backgroundColor: '#5A7FA0', // Muted slate blue
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  categoryButtonValue: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
    marginRight: 6,
  },
  categoryButtonArrow: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
  },
  categoryPickerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0,
  },
  categoryPickerItem: {
    fontSize: 18,
    color: '#007AFF',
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
  infoTextSmall: {
    color: '#9CA3AF',
    fontSize: 14,
    marginBottom: 5,
    fontStyle: 'italic',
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
    backgroundColor: '#e11d48',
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
  shelfInfoContainer: {
    position: 'absolute',
    top: 110,
    left: 20,
    right: 20,
    alignItems: 'center',
    zIndex: 90,
    elevation: 90,
  },
  shelfInfoBadge: {
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#4A90E2',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  shelfInfoLabel: {
    color: '#4A90E2',
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  shelfInfoText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  shelfInfoId: {
    color: '#9CA3AF',
    fontSize: 12,
    fontWeight: '500',
  },
});

export default CameraScreen;
