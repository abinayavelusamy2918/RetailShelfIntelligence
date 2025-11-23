import AsyncStorage from '@react-native-async-storage/async-storage';
import ApiService from './api';
import { Alert } from 'react-native';

export interface QueuedUpload {
  id: string;
  imageUri: string;
  photos: string;
  timestamp: string;
  status: 'queued' | 'uploading' | 'completed' | 'failed';
  priority: 'high' | 'normal' | 'low';
  retryCount: number;
  progress: number;
  error?: string;
  createdAt: number;
  scanId?: string;
  shelfId?: string;  // NEW: Shelf ID for scan
}

const QUEUE_KEY = '@upload_queue';
const MAX_CONCURRENT_UPLOADS = 2;
const MAX_RETRY_ATTEMPTS = 3;
const RETRY_DELAYS = [1000, 3000, 10000]; // Exponential backoff

class UploadQueueManager {
  private activeUploads: Set<string> = new Set();
  private listeners: ((queue: QueuedUpload[]) => void)[] = [];

  /**
   * Add an upload to the queue
   */
  async addToQueue(
    imageUri: string,
    photos: string,
    timestamp: string,
    priority: 'high' | 'normal' | 'low' = 'normal',
    shelfId?: string
  ): Promise<string> {
    const upload: QueuedUpload = {
      id: `upload_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      imageUri,
      photos,
      timestamp,
      status: 'queued',
      priority,
      retryCount: 0,
      progress: 0,
      createdAt: Date.now(),
      ...(shelfId && { shelfId }),
    };

    const queue = await this.getQueue();
    queue.push(upload);
    await this.saveQueue(queue);

    console.log(`[QUEUE] Added to queue: ${upload.id} (priority: ${priority}, category: ${photos})`);

    // Notify listeners
    this.notifyListeners(queue);

    // Start processing if not already running
    this.processQueue();

    return upload.id;
  }

  /**
   * Get current upload queue
   */
  async getQueue(): Promise<QueuedUpload[]> {
    try {
      const queueJson = await AsyncStorage.getItem(QUEUE_KEY);
      if (!queueJson) {
        console.log('[QUEUE] No queue found in storage');
        return [];
      }

      const queue = JSON.parse(queueJson);
      console.log(`[QUEUE] Loaded ${queue.length} items from storage`);

      // MIGRATION: Remove any uploads with old format (containing storeId or other old properties)
      const validQueue = queue.filter((upload: any) => {
        // Check for old format indicators
        if ('storeId' in upload) {
          console.log(`[MIGRATION] Removing old upload with storeId: ${upload.id}`);
          return false;
        }

        // Remove uploads that are very old (> 24 hours) and failed
        const ageHours = (Date.now() - upload.createdAt) / (1000 * 60 * 60);
        if (upload.status === 'failed' && ageHours > 24) {
          console.log(`[MIGRATION] Removing old failed upload (${ageHours.toFixed(1)}h old): ${upload.id}`);
          return false;
        }

        return true;
      });

      // Save cleaned queue if we removed any
      if (validQueue.length !== queue.length) {
        console.log(`[MIGRATION] Cleaned queue from ${queue.length} to ${validQueue.length} items`);
        await this.saveQueue(validQueue);
      }

      return validQueue;
    } catch (error) {
      console.error('[QUEUE] Failed to get queue:', error);
      return [];
    }
  }

  /**
   * Save queue to storage
   */
  private async saveQueue(queue: QueuedUpload[]): Promise<void> {
    try {
      await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
    } catch (error) {
      console.error('Failed to save queue:', error);
    }
  }

  /**
   * Update specific upload in queue
   */
  private async updateUpload(uploadId: string, updates: Partial<QueuedUpload>): Promise<void> {
    const queue = await this.getQueue();
    const index = queue.findIndex((u) => u.id === uploadId);

    if (index !== -1) {
      queue[index] = { ...queue[index], ...updates };
      await this.saveQueue(queue);
      this.notifyListeners(queue);
    }
  }

  /**
   * Remove upload from queue
   */
  async removeFromQueue(uploadId: string): Promise<void> {
    const queue = await this.getQueue();
    const filteredQueue = queue.filter((u) => u.id !== uploadId);
    await this.saveQueue(filteredQueue);
    this.notifyListeners(filteredQueue);
  }

  /**
   * Process the upload queue (non-blocking)
   */
  processQueue(): void {
    // Run asynchronously in background
    (async () => {
      const queue = await this.getQueue();

      // Get uploads that are ready to process
      const pendingUploads = queue
        .filter((u) => u.status === 'queued' || u.status === 'failed')
        .filter((u) => u.retryCount < MAX_RETRY_ATTEMPTS)
        .sort((a, b) => {
          // Sort by priority then by creation time
          const priorityOrder = { high: 0, normal: 1, low: 2 };
          if (priorityOrder[a.priority] !== priorityOrder[b.priority]) {
            return priorityOrder[a.priority] - priorityOrder[b.priority];
          }
          return a.createdAt - b.createdAt;
        });

      // Check if we can start more uploads
      const availableSlots = MAX_CONCURRENT_UPLOADS - this.activeUploads.size;

      if (availableSlots <= 0 || pendingUploads.length === 0) {
        return; // No slots available or no pending uploads
      }

      // Start uploads for available slots (non-blocking!)
      const uploadsToStart = pendingUploads.slice(0, availableSlots);

      for (const upload of uploadsToStart) {
        // Start upload in background (don't await!)
        this.startUpload(upload);
      }
    })();
  }

  /**
   * Start a single upload
   */
  private async startUpload(upload: QueuedUpload): Promise<void> {
    this.activeUploads.add(upload.id);

    // Apply retry delay if this is a retry
    if (upload.retryCount > 0) {
      const delay = RETRY_DELAYS[upload.retryCount - 1] || RETRY_DELAYS[RETRY_DELAYS.length - 1];
      console.log(`[RETRY] Retrying upload ${upload.id} in ${delay}ms (attempt ${upload.retryCount + 1})`);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }

    await this.updateUpload(upload.id, {
      status: 'uploading',
      progress: 0,
    });

    console.log(`[UPLOAD] Starting upload: ${upload.id}, shelf: ${upload.shelfId || 'none'}`);

    try {
      const result = await ApiService.uploadImage(
        upload.imageUri,
        upload.photos,
        upload.timestamp,
        upload.shelfId
      );

      if (result.success) {
        const scanId = result.scanId || result.scan_id;
        console.log(`[SUCCESS] Upload completed: ${upload.id}, scanId: ${scanId}`);

        // Since backend processing is synchronous, scan is already completed
        // Mark as completed immediately
        await this.updateUpload(upload.id, {
          status: 'completed',
          progress: 100,
          scanId: scanId,
        });

        // Remove from queue after 2 seconds so user can see completion status
        // Then it will appear in "Database Scans" section
        setTimeout(async () => {
          await this.removeFromQueue(upload.id);
          console.log(`[QUEUE] Removed completed upload from queue: ${upload.id}`);
        }, 2000);
      } else {
        throw new Error(result.message || 'Upload failed');
      }
    } catch (error: any) {
      console.error(`[ERROR] Upload failed: ${upload.id}`, error.message);

      const newRetryCount = upload.retryCount + 1;

      // Create user-friendly error message
      let userMessage = error.message;
      let isAuthError = false;

      if (error.message.includes('Session expired') ||
          error.message.includes('refresh token') ||
          error.message.includes('401') ||
          error.message.includes('Unauthorized') ||
          error.message.includes('Missing authorization')) {
        userMessage = 'Login expired. Please log in again.';
        isAuthError = true;
      } else if (error.message.includes('Network')) {
        userMessage = 'Network issue. Check your connection.';
      } else if (error.message.includes('timeout')) {
        userMessage = 'Upload timed out. Capture again.';
      } else {
        userMessage = 'Upload failed. Capture the shelf again.';
      }

      // For auth errors, mark as failed immediately without retrying
      if (isAuthError || newRetryCount >= MAX_RETRY_ATTEMPTS) {
        // Mark as failed - don't retry auth errors
        await this.updateUpload(upload.id, {
          status: 'failed',
          error: userMessage,
          retryCount: newRetryCount,
        });

        console.log(`[QUEUE] Upload ${upload.id} marked as FAILED: ${userMessage}`);

        // For auth errors, we should notify the user to re-login
        if (isAuthError) {
          console.log('[AUTH] Authentication error detected - user needs to re-login');
          // Note: We can't directly logout here, but the error will be visible in UI
        }
      } else {
        // Retry for non-auth errors
        await this.updateUpload(upload.id, {
          status: 'queued',
          error: userMessage,
          retryCount: newRetryCount,
        });

        console.log(`[RETRY] Will retry upload ${upload.id} (attempt ${newRetryCount + 1}/${MAX_RETRY_ATTEMPTS})`);
      }
    } finally {
      this.activeUploads.delete(upload.id);

      // Continue processing queue
      setTimeout(() => this.processQueue(), 500);
    }
  }

  /**
   * Retry a failed upload
   */
  async retryUpload(uploadId: string): Promise<void> {
    await this.updateUpload(uploadId, {
      status: 'queued',
      retryCount: 0,
      error: undefined,
    });

    this.processQueue();
  }

  /**
   * Clear completed and failed uploads
   */
  async clearCompleted(): Promise<void> {
    const queue = await this.getQueue();
    const activeQueue = queue.filter(
      (u) => u.status === 'queued' || u.status === 'uploading'
    );
    await this.saveQueue(activeQueue);
    this.notifyListeners(activeQueue);
  }

  /**
   * Clear ALL uploads (for troubleshooting)
   */
  async clearAll(): Promise<void> {
    await this.saveQueue([]);
    this.notifyListeners([]);
    console.log('[QUEUE] Cleared all uploads');
  }

  /**
   * Get queue statistics
   */
  async getStats(): Promise<{
    total: number;
    queued: number;
    uploading: number;
    completed: number;
    failed: number;
  }> {
    const queue = await this.getQueue();

    return {
      total: queue.length,
      queued: queue.filter((u) => u.status === 'queued').length,
      uploading: queue.filter((u) => u.status === 'uploading').length,
      completed: queue.filter((u) => u.status === 'completed').length,
      failed: queue.filter((u) => u.status === 'failed').length,
    };
  }

  /**
   * Subscribe to queue updates
   */
  subscribe(listener: (queue: QueuedUpload[]) => void): () => void {
    this.listeners.push(listener);

    // Return unsubscribe function
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  /**
   * Notify all listeners of queue changes
   */
  private notifyListeners(queue: QueuedUpload[]): void {
    this.listeners.forEach((listener) => listener(queue));
  }

  /**
   * Start auto-sync (call this when app starts)
   */
  startAutoSync(intervalMs: number = 30000): NodeJS.Timeout {
    console.log('[SYNC] Starting auto-sync');

    // Process queue immediately
    this.processQueue();

    // Then every interval
    return setInterval(() => {
      console.log('[SYNC] Auto-sync triggered');
      this.processQueue();
    }, intervalMs);
  }
}

export default new UploadQueueManager();
