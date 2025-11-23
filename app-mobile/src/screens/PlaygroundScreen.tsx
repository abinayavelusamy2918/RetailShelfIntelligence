/**
 * Media Playground Screen
 *
 * Allows judges and testers to quickly demo the product without needing physical shelves.
 * Provides sample images and videos that can be uploaded for instant analysis.
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useStore } from '../context/StoreContext';
import ApiService from '../services/api';

const { width } = Dimensions.get('window');
const imageWidth = (width - 60) / 2; // 2 columns with padding

interface SampleMedia {
  id: string;
  type: 'image' | 'video';
  title: string;
  description: string;
  thumbnailSource: any; // require() return type
  fileSource?: any; // For videos, separate file
  category: string;
  expectedViolations: number;
  expectedProducts: number;
}

// Sample media items - these would reference actual assets in the app
const SAMPLE_MEDIA: SampleMedia[] = [
  {
    id: 'cereal-1',
    type: 'image',
    title: 'Cereal Aisle - Good',
    description: 'Well-stocked cereal shelf with minor issues',
    thumbnailSource: require('../../assets/samples/cereal_sample_1.jpg'), // Placeholder - needs actual asset
    category: 'Cereals',
    expectedViolations: 2,
    expectedProducts: 12,
  },
  {
    id: 'cereal-2',
    type: 'image',
    title: 'Cereal Aisle - Issues',
    description: 'Multiple out-of-stock and misplaced items',
    thumbnailSource: require('../../assets/samples/cereal_sample_2.jpg'), // Placeholder
    category: 'Cereals',
    expectedViolations: 5,
    expectedProducts: 8,
  },
  {
    id: 'snacks-1',
    type: 'image',
    title: 'Snacks Section',
    description: 'Chips and snacks with planogram violations',
    thumbnailSource: require('../../assets/samples/snacks_sample_1.jpg'), // Placeholder
    category: 'Snacks',
    expectedViolations: 3,
    expectedProducts: 10,
  },
  {
    id: 'video-1',
    type: 'video',
    title: 'Cereal Shelf Video',
    description: '5-second pan across cereal shelf',
    thumbnailSource: require('../../assets/samples/video_thumb_1.jpg'), // Placeholder
    fileSource: require('../../assets/samples/shelf_video_1.mp4'), // Placeholder
    category: 'Cereals',
    expectedViolations: 4,
    expectedProducts: 15,
  },
  {
    id: 'video-2',
    type: 'video',
    title: 'Snacks Shelf Video',
    description: 'Quick scan of snacks section',
    thumbnailSource: require('../../assets/samples/video_thumb_2.jpg'), // Placeholder
    fileSource: require('../../assets/samples/shelf_video_2.mp4'), // Placeholder
    category: 'Snacks',
    expectedViolations: 2,
    expectedProducts: 12,
  },
];

export default function PlaygroundScreen({ navigation }: any) {
  const { storeId } = useStore();
  const [uploading, setUploading] = useState<string | null>(null);
  const [uploadResults, setUploadResults] = useState<{ [key: string]: any }>({});

  const handleUploadSample = async (sample: SampleMedia) => {
    if (!storeId) {
      Alert.alert('Error', 'No store selected. Please select a store first.');
      return;
    }

    setUploading(sample.id);

    try {
      // In a real implementation, we would:
      // 1. Get the actual file URI from the asset
      // 2. Upload it through the appropriate endpoint

      // For now, simulate with a placeholder approach
      Alert.alert(
        'Sample Upload',
        `This feature requires bundling sample media files into the app.\n\n` +
        `Sample: ${sample.title}\n` +
        `Type: ${sample.type}\n` +
        `Category: ${sample.category}\n\n` +
        `Expected Results:\n` +
        `- ${sample.expectedProducts} products detected\n` +
        `- ${sample.expectedViolations} violations found\n\n` +
        `To enable this:\n` +
        `1. Add sample images/videos to assets/samples/\n` +
        `2. Update require() paths in this file\n` +
        `3. Implement file URI extraction for upload`,
        [{ text: 'OK' }]
      );

      // Mock result for demonstration
      const mockResult = {
        scanId: `DEMO_${sample.id}_${Date.now()}`,
        success: true,
        detections: sample.expectedProducts,
        violations: sample.expectedViolations,
        timestamp: new Date().toISOString(),
      };

      setUploadResults((prev) => ({
        ...prev,
        [sample.id]: mockResult,
      }));

      // Uncomment when assets are available:
      /*
      const timestamp = new Date().toISOString();
      const result = sample.type === 'image'
        ? await ApiService.uploadImage(
            sample.fileSource || sample.thumbnailSource,
            sample.category,
            timestamp,
            'PLAYGROUND_DEMO'
          )
        : await ApiService.uploadVideo(
            sample.fileSource,
            sample.category,
            timestamp,
            'PLAYGROUND_DEMO'
          );

      if (result.success) {
        setUploadResults((prev) => ({
          ...prev,
          [sample.id]: result,
        }));

        Alert.alert(
          'Success!',
          `${sample.type === 'video' ? 'Video processed' : 'Image analyzed'} successfully!\n\n` +
          `Scan ID: ${result.scanId}\n\n` +
          `View results in the Scan History tab.`,
          [
            { text: 'View History', onPress: () => navigation.navigate('History') },
            { text: 'OK' },
          ]
        );
      } else {
        Alert.alert('Upload Failed', result.message || 'Unknown error');
      }
      */

    } catch (error: any) {
      console.error('Sample upload error:', error);
      Alert.alert('Error', error.message || 'Failed to upload sample');
    } finally {
      setUploading(null);
    }
  };

  const renderMediaCard = (sample: SampleMedia) => {
    const isUploading = uploading === sample.id;
    const result = uploadResults[sample.id];

    return (
      <TouchableOpacity
        key={sample.id}
        style={styles.card}
        onPress={() => handleUploadSample(sample)}
        disabled={isUploading}
      >
        <View style={styles.cardImageContainer}>
          {/* Placeholder - in production, use actual thumbnails */}
          <View style={styles.placeholderImage}>
            <Ionicons
              name={sample.type === 'video' ? 'videocam' : 'image'}
              size={48}
              color="#999"
            />
          </View>

          {/* Uncomment when assets are available:
          <Image
            source={sample.thumbnailSource}
            style={styles.cardImage}
            resizeMode="cover"
          />
          */}

          {sample.type === 'video' && (
            <View style={styles.videoOverlay}>
              <Ionicons name="play-circle" size={48} color="rgba(255,255,255,0.9)" />
            </View>
          )}

          {isUploading && (
            <View style={styles.uploadingOverlay}>
              <ActivityIndicator size="large" color="#fff" />
              <Text style={styles.uploadingText}>
                {sample.type === 'video' ? 'Processing...' : 'Analyzing...'}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.cardContent}>
          <Text style={styles.cardTitle}>{sample.title}</Text>
          <Text style={styles.cardDescription}>{sample.description}</Text>

          <View style={styles.cardMeta}>
            <View style={styles.metaItem}>
              <Ionicons name="cube-outline" size={14} color="#666" />
              <Text style={styles.metaText}>{sample.expectedProducts} items</Text>
            </View>
            <View style={styles.metaItem}>
              <Ionicons name="warning-outline" size={14} color="#ff9800" />
              <Text style={styles.metaText}>{sample.expectedViolations} issues</Text>
            </View>
          </View>

          {result && (
            <View style={styles.resultBadge}>
              <Ionicons name="checkmark-circle" size={16} color="#4CAF50" />
              <Text style={styles.resultText}>Analyzed</Text>
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Media Playground</Text>
        <Text style={styles.headerSubtitle}>
          Test the system with sample images and videos
        </Text>
      </View>

      {/* Info Banner */}
      <View style={styles.infoBanner}>
        <Ionicons name="information-circle" size={20} color="#2196F3" />
        <Text style={styles.infoText}>
          Tap any sample to upload and analyze. Results will appear in Scan History.
        </Text>
      </View>

      {/* Store Info */}
      {storeId && (
        <View style={styles.storeInfo}>
          <Ionicons name="storefront" size={16} color="#666" />
          <Text style={styles.storeText}>Store: {storeId}</Text>
        </View>
      )}

      {/* Media Grid */}
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        <Text style={styles.sectionTitle}>Sample Images</Text>
        <View style={styles.grid}>
          {SAMPLE_MEDIA.filter((s) => s.type === 'image').map(renderMediaCard)}
        </View>

        <Text style={styles.sectionTitle}>Sample Videos</Text>
        <View style={styles.grid}>
          {SAMPLE_MEDIA.filter((s) => s.type === 'video').map(renderMediaCard)}
        </View>

        {/* Instructions */}
        <View style={styles.instructions}>
          <Text style={styles.instructionsTitle}>How to Enable Sample Media:</Text>
          <Text style={styles.instructionsText}>
            1. Add sample images (JPG/PNG) to:{'\n'}
            <Text style={styles.code}>   app-mobile/assets/samples/</Text>
          </Text>
          <Text style={styles.instructionsText}>
            2. Add sample videos (MP4) to the same folder
          </Text>
          <Text style={styles.instructionsText}>
            3. Update the require() paths in PlaygroundScreen.tsx
          </Text>
          <Text style={styles.instructionsText}>
            4. Rebuild the app to bundle the assets
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    backgroundColor: '#fff',
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  infoBanner: {
    backgroundColor: '#E3F2FD',
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    marginHorizontal: 20,
    marginTop: 16,
    borderRadius: 8,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    color: '#1976D2',
    marginLeft: 8,
  },
  storeInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  storeText: {
    fontSize: 14,
    color: '#666',
    marginLeft: 6,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginTop: 16,
    marginBottom: 12,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -8,
  },
  card: {
    width: imageWidth,
    backgroundColor: '#fff',
    borderRadius: 12,
    margin: 8,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  cardImageContainer: {
    width: '100%',
    height: 120,
    position: 'relative',
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  placeholderImage: {
    width: '100%',
    height: '100%',
    backgroundColor: '#e0e0e0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.2)',
  },
  uploadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  uploadingText: {
    color: '#fff',
    marginTop: 8,
    fontSize: 12,
  },
  cardContent: {
    padding: 12,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  cardDescription: {
    fontSize: 12,
    color: '#666',
    marginBottom: 8,
  },
  cardMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaText: {
    fontSize: 11,
    color: '#666',
    marginLeft: 4,
  },
  resultBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    paddingVertical: 4,
    paddingHorizontal: 8,
    backgroundColor: '#E8F5E9',
    borderRadius: 4,
    alignSelf: 'flex-start',
  },
  resultText: {
    fontSize: 11,
    color: '#4CAF50',
    marginLeft: 4,
    fontWeight: '600',
  },
  instructions: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    marginTop: 24,
    marginBottom: 40,
  },
  instructionsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  instructionsText: {
    fontSize: 13,
    color: '#666',
    marginBottom: 8,
    lineHeight: 20,
  },
  code: {
    fontFamily: 'Courier',
    backgroundColor: '#f5f5f5',
    paddingHorizontal: 4,
    fontSize: 12,
  },
});
