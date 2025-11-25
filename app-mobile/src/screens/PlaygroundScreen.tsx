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
import * as FileSystem from 'expo-file-system';
import { Asset } from 'expo-asset';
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
}

// Sample media items with actual shelf images
const SAMPLE_MEDIA: SampleMedia[] = [
  {
    id: 'cereal-1',
    type: 'image',
    title: 'Cereal Aisle - View 1',
    description: 'Post Honey Bunches, Weet-Bix, Great Grains',
    thumbnailSource: require('../../assets/samples/cereals1.jpeg'),
    category: 'Cereals',
  },
  {
    id: 'cereal-2',
    type: 'image',
    title: 'Cereal Aisle - View 2',
    description: 'Different angle showing product arrangement',
    thumbnailSource: require('../../assets/samples/cereals2.jpeg'),
    category: 'Cereals',
  },
  {
    id: 'cereal-3',
    type: 'image',
    title: 'Cereal Aisle - View 3',
    description: 'Another perspective for testing',
    thumbnailSource: require('../../assets/samples/cereals3.jpeg'),
    category: 'Cereals',
  },
  {
    id: 'video-1',
    type: 'video',
    title: 'Cereal Shelf Video',
    description: 'Video scan of cereal section',
    thumbnailSource: require('../../assets/samples/video_thumb_1.jpg'),
    fileSource: require('../../assets/samples/ceralsvideo.mp4'),
    category: 'Cereals',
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
      console.log(`[Playground] Starting upload for ${sample.title}...`);

      // Step 1: Load and download the bundled asset to get a local URI
      const assetModule = sample.type === 'video' ? sample.fileSource : sample.thumbnailSource;

      if (!assetModule) {
        throw new Error(
          `Asset file not found for ${sample.title}.\n\n` +
          `This may be due to:\n` +
          `• Video files not being bundled by Metro\n` +
          `• Missing metro.config.js configuration\n\n` +
          `Please restart Expo with: expo start --clear`
        );
      }

      const asset = Asset.fromModule(assetModule);
      console.log(`[Playground] Asset module loaded:`, {
        name: asset.name,
        type: asset.type,
        downloaded: asset.downloaded
      });

      if (!asset.downloaded) {
        console.log('[Playground] Downloading asset...');
        try {
          await asset.downloadAsync();
          console.log('[Playground] Asset downloaded successfully');
        } catch (downloadError: any) {
          console.error('[Playground] Asset download failed:', downloadError);
          throw new Error(
            `Failed to load ${sample.type} asset.\n\n` +
            `Error: ${downloadError.message}\n\n` +
            `If this is a video, ensure metro.config.js includes video extensions and restart with:\n` +
            `expo start --clear`
          );
        }
      }

      const localUri = asset.localUri || asset.uri;

      if (!localUri) {
        throw new Error(
          `Could not resolve local URI for ${sample.title}.\n\n` +
          `The asset may not be properly bundled. Try:\n` +
          `1. Check that the file exists in assets/samples/\n` +
          `2. Restart Expo: expo start --clear`
        );
      }

      console.log(`[Playground] Asset URI: ${localUri}`);

      // Step 2: Upload to backend based on type
      const timestamp = new Date().toISOString();
      let result;

      if (sample.type === 'image') {
        console.log('[Playground] Uploading image...');
        result = await ApiService.uploadImage(
          localUri,
          sample.category,
          timestamp,
          storeId
        );
      } else {
        console.log('[Playground] Uploading video...');
        result = await ApiService.uploadVideo(
          localUri,
          sample.category,
          timestamp,
          storeId
        );
      }

      console.log('[Playground] Upload result:', result);

      if (result.success) {
        setUploadResults((prev) => ({
          ...prev,
          [sample.id]: result,
        }));

        Alert.alert(
          'Success!',
          `${sample.type === 'video' ? 'Video processed' : 'Image analyzed'} successfully!\n\n` +
          `Scan ID: ${result.scanId}\n\n` +
          `View results in Upload History and My Actions.`,
          [
            { text: 'View History', onPress: () => navigation.navigate('History') },
            { text: 'View Actions', onPress: () => navigation.navigate('MyActions') },
            { text: 'OK' },
          ]
        );
      } else {
        Alert.alert('Upload Failed', result.message || 'Unknown error');
      }

    } catch (error: any) {
      console.error('[Playground] Upload error:', error);

      // Provide detailed error message
      let errorMessage = error.message || 'Failed to upload sample.';

      // Check if it's a network error
      if (error.code === 'NETWORK_ERROR' || error.message?.includes('Network')) {
        errorMessage = 'Network error. Please check your connection and try again.';
      }
      // Check if it's an API error
      else if (error.response) {
        errorMessage = `API Error: ${error.response.status}\n${error.response.data?.message || 'Unknown server error'}`;
      }

      Alert.alert(
        'Upload Failed',
        errorMessage
      );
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
          {/* Display actual thumbnail images */}
          <Image
            source={sample.thumbnailSource}
            style={styles.cardImage}
            resizeMode="cover"
          />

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
              <Ionicons name="folder-outline" size={14} color="#666" />
              <Text style={styles.metaText}>{sample.category}</Text>
            </View>
            <View style={styles.metaItem}>
              <Ionicons name={sample.type === 'video' ? 'videocam' : 'image'} size={14} color="#666" />
              <Text style={styles.metaText}>{sample.type}</Text>
            </View>
          </View>

          {result && result.success && (
            <View style={styles.resultBadge}>
              <Ionicons name="checkmark-circle" size={16} color="#4CAF50" />
              <Text style={styles.resultText}>Uploaded</Text>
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
        {SAMPLE_MEDIA.length === 0 ? (
          /* Empty State */
          <View style={styles.emptyState}>
            <Ionicons name="images-outline" size={64} color="#ccc" />
            <Text style={styles.emptyStateTitle}>No Sample Media Yet</Text>
            <Text style={styles.emptyStateText}>
              Sample images and videos can be added to demonstrate the shelf scanning feature.
            </Text>
            <Text style={styles.emptyStateHint}>
              For now, use the "Capture Shelf" screen to take photos or videos of actual shelves.
            </Text>
            <TouchableOpacity
              style={styles.captureButton}
              onPress={() => navigation.navigate('Camera')}
            >
              <Ionicons name="camera" size={20} color="#fff" />
              <Text style={styles.captureButtonText}>Go to Capture Shelf</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <Text style={styles.sectionTitle}>Sample Images</Text>
            <View style={styles.grid}>
              {SAMPLE_MEDIA.filter((s) => s.type === 'image').map(renderMediaCard)}
            </View>

            <Text style={styles.sectionTitle}>Sample Videos</Text>
            <View style={styles.grid}>
              {SAMPLE_MEDIA.filter((s) => s.type === 'video').map(renderMediaCard)}
            </View>
          </>
        )}

        {/* Instructions */}
        <View style={styles.instructions}>
          <Text style={styles.instructionsTitle}>How to Add Sample Media:</Text>
          <Text style={styles.instructionsText}>
            1. Add sample images (JPG/PNG) to:{'\n'}
            <Text style={styles.code}>   app-mobile/assets/samples/</Text>
          </Text>
          <Text style={styles.instructionsText}>
            2. Add sample videos (MP4) to the same folder
          </Text>
          <Text style={styles.instructionsText}>
            3. Update the SAMPLE_MEDIA array in PlaygroundScreen.tsx
          </Text>
          <Text style={styles.instructionsText}>
            4. Restart Expo to bundle the new assets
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
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 40,
  },
  emptyStateTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyStateText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginBottom: 8,
    lineHeight: 20,
  },
  emptyStateHint: {
    fontSize: 13,
    color: '#999',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 18,
  },
  captureButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2196F3',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  captureButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
});
