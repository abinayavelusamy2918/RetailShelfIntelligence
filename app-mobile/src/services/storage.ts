import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYS = {
  STORE_ID: '@store_id',
  PENDING_UPLOADS: '@pending_uploads',
  UPLOAD_HISTORY: '@upload_history',
  USER_SETTINGS: '@user_settings',
};

export interface PendingUpload {
  id: string;
  uri: string;
  storeId: string;
  photos: string;
  timestamp: string;
  metadata?: any;
}

export interface UploadHistory {
  id: string;
  storeId: string;
  photos: string;
  timestamp: string;
  scanId?: string;
  status: 'success' | 'failed' | 'pending';
  imageUri?: string;
}

// Store ID Management
export const getStoreId = async (): Promise<string | null> => {
  try {
    return await AsyncStorage.getItem(KEYS.STORE_ID);
  } catch (error) {
    console.error('Error getting store ID:', error);
    return null;
  }
};

export const setStoreId = async (storeId: string): Promise<void> => {
  try {
    await AsyncStorage.setItem(KEYS.STORE_ID, storeId);
  } catch (error) {
    console.error('Error setting store ID:', error);
  }
};

// Pending Uploads Management
export const getPendingUploads = async (): Promise<PendingUpload[]> => {
  try {
    const data = await AsyncStorage.getItem(KEYS.PENDING_UPLOADS);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Error getting pending uploads:', error);
    return [];
  }
};

export const addPendingUpload = async (upload: PendingUpload): Promise<void> => {
  try {
    const pending = await getPendingUploads();
    pending.push(upload);
    await AsyncStorage.setItem(KEYS.PENDING_UPLOADS, JSON.stringify(pending));
  } catch (error) {
    console.error('Error adding pending upload:', error);
  }
};

export const removePendingUpload = async (id: string): Promise<void> => {
  try {
    const pending = await getPendingUploads();
    const filtered = pending.filter(upload => upload.id !== id);
    await AsyncStorage.setItem(KEYS.PENDING_UPLOADS, JSON.stringify(filtered));
  } catch (error) {
    console.error('Error removing pending upload:', error);
  }
};

// Upload History Management
export const getUploadHistory = async (): Promise<UploadHistory[]> => {
  try {
    const data = await AsyncStorage.getItem(KEYS.UPLOAD_HISTORY);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Error getting upload history:', error);
    return [];
  }
};

export const addToHistory = async (history: UploadHistory): Promise<void> => {
  try {
    const existing = await getUploadHistory();
    existing.unshift(history); // Add to beginning
    // Keep only last 100 items
    const trimmed = existing.slice(0, 100);
    await AsyncStorage.setItem(KEYS.UPLOAD_HISTORY, JSON.stringify(trimmed));
  } catch (error) {
    console.error('Error adding to history:', error);
  }
};

export const clearHistory = async (): Promise<void> => {
  try {
    await AsyncStorage.setItem(KEYS.UPLOAD_HISTORY, JSON.stringify([]));
  } catch (error) {
    console.error('Error clearing history:', error);
  }
};

export const clearFailedUploads = async (): Promise<void> => {
  try {
    const history = await getUploadHistory();
    const filtered = history.filter(item => item.status !== 'failed');
    await AsyncStorage.setItem(KEYS.UPLOAD_HISTORY, JSON.stringify(filtered));
  } catch (error) {
    console.error('Error clearing failed uploads:', error);
  }
};

export const clearAllPendingUploads = async (): Promise<void> => {
  try {
    await AsyncStorage.setItem(KEYS.PENDING_UPLOADS, JSON.stringify([]));
    console.log('[STORAGE] Cleared all pending uploads');
  } catch (error) {
    console.error('Error clearing pending uploads:', error);
  }
};

// User Settings
export const getUserSettings = async (): Promise<any> => {
  try {
    const data = await AsyncStorage.getItem(KEYS.USER_SETTINGS);
    return data ? JSON.parse(data) : {};
  } catch (error) {
    console.error('Error getting user settings:', error);
    return {};
  }
};

export const saveUserSettings = async (settings: any): Promise<void> => {
  try {
    await AsyncStorage.setItem(KEYS.USER_SETTINGS, JSON.stringify(settings));
  } catch (error) {
    console.error('Error saving user settings:', error);
  }
};
