import axios, { AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_CONFIG, API_ENDPOINTS } from '../config/api';

const AUTH_KEYS = {
  ACCESS_TOKEN: '@access_token',
  REFRESH_TOKEN: '@refresh_token',
};

// Callback for handling logout when token expires
type LogoutCallback = () => void;
let logoutCallback: LogoutCallback | null = null;

export const setLogoutCallback = (callback: LogoutCallback) => {
  logoutCallback = callback;
};

class ApiService {
  private client: AxiosInstance;
  private isRefreshing = false;
  private refreshSubscribers: ((token: string) => void)[] = [];

  constructor() {
    this.client = axios.create({
      baseURL: API_CONFIG.BASE_URL,
      timeout: API_CONFIG.TIMEOUT,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Request interceptor to add Authorization header
    this.client.interceptors.request.use(
      async (config: InternalAxiosRequestConfig) => {
        const token = await AsyncStorage.getItem(AUTH_KEYS.ACCESS_TOKEN);
        console.log('[API] Request interceptor:', {
          url: config.url,
          hasToken: !!token,
          tokenPreview: token ? token.substring(0, 20) + '...' : 'none'
        });
        if (token && config.headers) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => {
        return Promise.reject(error);
      }
    );

    // Response interceptor to handle 401 errors and refresh tokens
    this.client.interceptors.response.use(
      (response) => {
        // Log successful responses
        console.log('[API] Response received:', {
          url: response.config.url,
          status: response.status,
          data: response.data,
          params: response.config.params,
        });
        return response;
      },
      async (error) => {
        const originalRequest = error.config;

        // If error is 401 and we haven't tried to refresh yet
        if (error.response?.status === 401 && !originalRequest._retry) {
          if (this.isRefreshing) {
            // If already refreshing, queue this request
            return new Promise((resolve) => {
              this.refreshSubscribers.push((token: string) => {
                originalRequest.headers.Authorization = `Bearer ${token}`;
                resolve(this.client(originalRequest));
              });
            });
          }

          originalRequest._retry = true;
          this.isRefreshing = true;

          try {
            const refreshToken = await AsyncStorage.getItem(AUTH_KEYS.REFRESH_TOKEN);

            if (!refreshToken) {
              throw new Error('Session expired. Please recapture the shelf image.');
            }

            // Call refresh endpoint
            const response = await axios.post(
              `${API_CONFIG.BASE_URL}/auth/refresh`,
              {},
              {
                headers: {
                  Authorization: `Bearer ${refreshToken}`,
                },
              }
            );

            const { access_token } = response.data;

            // Store new access token
            await AsyncStorage.setItem(AUTH_KEYS.ACCESS_TOKEN, access_token);

            // Update all queued requests with new token
            this.refreshSubscribers.forEach((callback) => callback(access_token));
            this.refreshSubscribers = [];

            // Retry original request with new token
            originalRequest.headers.Authorization = `Bearer ${access_token}`;
            return this.client(originalRequest);
          } catch (refreshError: any) {
            // Refresh failed - clear tokens and trigger logout
            console.log('[AUTH] Token refresh failed - triggering logout');
            await AsyncStorage.multiRemove([
              AUTH_KEYS.ACCESS_TOKEN,
              AUTH_KEYS.REFRESH_TOKEN,
              '@user_data',
            ]);

            // Trigger logout callback to redirect user to login screen
            if (logoutCallback) {
              console.log('[AUTH] Calling logout callback');
              logoutCallback();
            }

            // Return user-friendly error message
            const userFriendlyError = new Error('Session expired. Please log in again.');
            return Promise.reject(userFriendlyError);
          } finally {
            this.isRefreshing = false;
          }
        }

        return Promise.reject(error);
      }
    );
  }

  async checkHealth(): Promise<boolean> {
    try {
      const response = await this.client.get(API_ENDPOINTS.HEALTH);
      return response.status === 200;
    } catch (error) {
      console.error('Health check failed:', error);
      return false;
    }
  }

  async uploadImage(
    uri: string,
    photos: string,
    timestamp: string,
    shelf_id?: string
  ): Promise<{ success: boolean; scanId?: string; message?: string }> {
    try {
      // Create form data
      const formData = new FormData();

      // Prepare file for upload - React Native handles the file reading
      const file = {
        uri: uri,
        type: 'image/jpeg',
        name: `shelf_${Date.now()}.jpg`,
      } as any;

      formData.append('file', file);
      formData.append('photos', photos);  // Category name (backward compatibility)
      formData.append('timestamp', timestamp);
      if (shelf_id) {
        formData.append('shelf_id', shelf_id);  // Shelf ID (new)
      }

      console.log('[UPLOAD] Uploading to:', API_CONFIG.BASE_URL + API_ENDPOINTS.UPLOAD_IMAGE);
      console.log('[UPLOAD] FormData params (NOT including file):', { photos, timestamp });
      console.log('[UPLOAD] Image URI:', uri.substring(0, 50) + '...');

      // Get token manually - interceptor doesn't work with FormData in React Native
      const token = await AsyncStorage.getItem(AUTH_KEYS.ACCESS_TOKEN);
      console.log('[UPLOAD] Token available:', !!token, token ? token.substring(0, 20) + '...' : 'none');

      const response = await this.client.post(
        API_ENDPOINTS.UPLOAD_IMAGE,
        formData,
        {
          headers: {
            // Don't set Content-Type - let Axios set it with the boundary
            Authorization: token ? `Bearer ${token}` : '',
          },
          transformRequest: (data, headers) => {
            // Let the browser/React Native handle FormData encoding
            return data;
          },
        }
      );

      console.log('[SUCCESS] Upload response status:', response.status);
      console.log('[SUCCESS] Upload response data:', JSON.stringify(response.data, null, 2));

      return {
        success: true,
        scanId: response.data.scan_id || response.data.scanId || response.data.id,
        scan_id: response.data.scan_id || response.data.scanId || response.data.id,
        message: response.data.message || 'Upload successful',
      };
    } catch (error: any) {
      // Enhanced error logging for debugging 401 errors
      console.error('[ERROR] Upload failed - Full error details:', {
        message: error.message,
        status: error.response?.status,
        statusText: error.response?.statusText,
        responseData: error.response?.data,
        url: error.config?.url,
        hasAuthHeader: !!error.config?.headers?.Authorization,
        authHeaderPreview: error.config?.headers?.Authorization?.substring(0, 20) + '...',
      });

      // Extract error message
      let errorMessage = 'Upload failed';

      if (error.response?.status === 401) {
        errorMessage = error.response?.data?.detail || 'Unauthorized - Login expired';
        console.error('[AUTH ERROR] 401 Unauthorized:', errorMessage);
      } else if (error.response?.status === 422) {
        // Validation error - detail is an array of error objects
        const detail = error.response?.data?.detail;
        if (Array.isArray(detail)) {
          console.error('[VALIDATION ERROR] 422 Validation errors:', JSON.stringify(detail, null, 2));
          errorMessage = `Validation error: ${detail.map((e: any) => `${e.loc?.join('.')} - ${e.msg}`).join(', ')}`;
        } else {
          errorMessage = typeof detail === 'string' ? detail : JSON.stringify(detail);
        }
      } else if (error.response?.data?.detail) {
        errorMessage = error.response.data.detail;
      } else if (error.message) {
        errorMessage = error.message;
      }

      return {
        success: false,
        message: errorMessage,
      };
    }
  }

  async uploadVideo(
    uri: string,
    photos: string,
    timestamp: string,
    shelf_id?: string
  ): Promise<{ success: boolean; scanId?: string; message?: string }> {
    try {
      // Create form data
      const formData = new FormData();

      // Prepare video file for upload
      const file = {
        uri: uri,
        type: 'video/mp4',
        name: `shelf_video_${Date.now()}.mp4`,
      } as any;

      formData.append('file', file);
      formData.append('photos', photos);  // Category name
      formData.append('timestamp', timestamp);
      if (shelf_id) {
        formData.append('shelf_id', shelf_id);
      }

      console.log('[VIDEO UPLOAD] Uploading to:', API_CONFIG.BASE_URL + '/api/v1/videos/upload');
      console.log('[VIDEO UPLOAD] FormData params:', { photos, timestamp, shelf_id });
      console.log('[VIDEO UPLOAD] Video URI:', uri.substring(0, 50) + '...');

      // Get token manually
      const token = await AsyncStorage.getItem(AUTH_KEYS.ACCESS_TOKEN);
      console.log('[VIDEO UPLOAD] Token available:', !!token);

      const response = await this.client.post(
        '/api/v1/videos/upload',
        formData,
        {
          headers: {
            Authorization: token ? `Bearer ${token}` : '',
          },
          transformRequest: (data, headers) => {
            return data;
          },
          timeout: 180000, // 3 minutes for video processing
        }
      );

      console.log('[SUCCESS] Video upload response:', response.status);
      console.log('[SUCCESS] Video processed:', JSON.stringify(response.data, null, 2));

      return {
        success: true,
        scanId: response.data.scan_id || response.data.scanId || response.data.id,
        scan_id: response.data.scan_id || response.data.scanId || response.data.id,
        message: response.data.message || 'Video processed successfully',
      };
    } catch (error: any) {
      console.error('[ERROR] Video upload failed:', {
        message: error.message,
        status: error.response?.status,
        responseData: error.response?.data,
      });

      let errorMessage = 'Video upload failed';

      if (error.response?.status === 401) {
        errorMessage = error.response?.data?.detail || 'Unauthorized - Login expired';
      } else if (error.response?.status === 422) {
        const detail = error.response?.data?.detail;
        if (Array.isArray(detail)) {
          errorMessage = `Validation error: ${detail.map((e: any) => `${e.loc?.join('.')} - ${e.msg}`).join(', ')}`;
        } else {
          errorMessage = typeof detail === 'string' ? detail : JSON.stringify(detail);
        }
      } else if (error.response?.data?.detail) {
        errorMessage = error.response.data.detail;
      } else if (error.message) {
        errorMessage = error.message;
      }

      return {
        success: false,
        message: errorMessage,
      };
    }
  }

  async getAnalytics(): Promise<any> {
    try {
      const response = await this.client.get(API_ENDPOINTS.GET_ANALYTICS);
      return response.data;
    } catch (error) {
      console.error('Failed to get analytics:', error);
      throw error;
    }
  }

  async getStatus(): Promise<any> {
    try {
      const response = await this.client.get(API_ENDPOINTS.STATUS);
      return response.data;
    } catch (error) {
      console.error('Failed to get status:', error);
      throw error;
    }
  }

  async checkImageQuality(uri: string): Promise<{
    success: boolean;
    quality?: {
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
    };
    message?: string;
  }> {
    try {
      const formData = new FormData();

      const file = {
        uri: uri,
        type: 'image/jpeg',
        name: `preview_${Date.now()}.jpg`,
      } as any;

      formData.append('file', file);

      const response = await this.client.post(
        API_ENDPOINTS.CHECK_QUALITY,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
          timeout: 30000, // Increased timeout for quality checks
        }
      );

      return {
        success: true,
        quality: response.data.quality,
      };
    } catch (error: any) {
      console.error('Quality check failed:', error.message);
      return {
        success: false,
        message: error.message || 'Quality check failed',
      };
    }
  }

  async getStores(): Promise<any> {
    try {
      const response = await axios.get(
        `${API_CONFIG.BASE_URL}${API_ENDPOINTS.GET_STORES}`
      );
      return response.data;
    } catch (error) {
      console.error('Failed to get stores:', error);
      throw error;
    }
  }

  async getScans(params?: {
    store_id?: string;
    from?: string;
    to?: string;
    category?: string;
  }): Promise<any> {
    try {
      console.log('[API] getScans called with params:', params);
      const response = await this.client.get(API_ENDPOINTS.GET_SCANS, { params });
      console.log('[API] getScans response:', response.data);
      return response.data;
    } catch (error: any) {
      console.error('[API] Failed to get scans:', error.message, error.response?.status);
      throw error;
    }
  }

  async getScanStatus(scanId: string): Promise<any> {
    try {
      const response = await axios.get(
        `${API_CONFIG.BASE_URL}/api/scans/${scanId}`
      );
      return response.data;
    } catch (error) {
      console.error('Failed to get scan status:', error);
      throw error;
    }
  }

  async getCategories(storeId: string): Promise<string[]> {
    try {
      const response = await axios.get(
        `${API_CONFIG.BASE_URL}${API_ENDPOINTS.GET_CATEGORIES}`,
        {
          params: { store_id: storeId },
        }
      );
      return response.data;
    } catch (error) {
      console.error('Failed to get categories:', error);
      // Return default categories if API fails
      return ['Cereals', 'Snacks', 'Beverages', 'Dairy', 'Eggs'];
    }
  }

  async getShelves(storeId: string, category?: string): Promise<any> {
    try {
      const response = await axios.get(
        `${API_CONFIG.BASE_URL}/meta/store-shelves`,
        {
          params: {
            store_id: storeId,
            ...(category && { category }),
          },
        }
      );
      return response.data;
    } catch (error) {
      console.error('Failed to get shelves:', error);
      throw error;
    }
  }

  // Dashboard methods
  async getActions(params?: {
    store_id?: string;
    from_date?: string;
    to_date?: string;
    status?: string;
    action_type?: string;
    priority?: string;
  }): Promise<any> {
    try {
      const response = await this.client.get(API_ENDPOINTS.GET_ACTIONS, { params });
      return response.data;
    } catch (error) {
      console.error('Failed to get actions:', error);
      throw error;
    }
  }

  async getActionsByDay(params?: {
    store_id?: string;
    from_date?: string;
    to_date?: string;
    status?: string;
    action_type?: string;
    priority?: string;
  }): Promise<any> {
    try {
      const response = await this.client.get(API_ENDPOINTS.GET_ACTIONS_BY_DAY, { params });
      return response.data;
    } catch (error) {
      console.error('Failed to get actions by day:', error);
      throw error;
    }
  }

  async getActionsByType(params?: {
    store_id?: string;
    from_date?: string;
    to_date?: string;
    status?: string;
  }): Promise<any> {
    try {
      const response = await this.client.get(API_ENDPOINTS.GET_ACTIONS_BY_TYPE, { params });
      return response.data;
    } catch (error) {
      console.error('Failed to get actions by type:', error);
      throw error;
    }
  }

  async getCompliance(params?: {
    store_id?: string;
    from_date?: string;
    to_date?: string;
  }): Promise<any> {
    try {
      const response = await this.client.get('/analytics/compliance', { params });
      return response.data;
    } catch (error) {
      console.error('Failed to get compliance:', error);
      throw error;
    }
  }

  async getKPIs(params?: {
    store_id?: string;
    from_date?: string;
    to_date?: string;
  }): Promise<any> {
    try {
      const response = await this.client.get('/analytics/kpis', { params });
      return response.data;
    } catch (error) {
      console.error('Failed to get KPIs:', error);
      throw error;
    }
  }

  async getAnalyticsActionsByType(params?: {
    store_id?: string;
    from_date?: string;
    to_date?: string;
  }): Promise<any> {
    try {
      const response = await this.client.get('/analytics/actions-by-type', { params });
      return response.data;
    } catch (error) {
      console.error('Failed to get analytics actions by type:', error);
      throw error;
    }
  }

  async getAnalyticsCompliance(params?: {
    store_id?: string;
    from_date?: string;
    to_date?: string;
  }): Promise<any> {
    try {
      const response = await this.client.get('/analytics/compliance', { params });
      return response.data;
    } catch (error) {
      console.error('Failed to get analytics compliance:', error);
      throw error;
    }
  }

  async getAnalyticsTrends(params?: {
    days?: number;
    store_id?: string;
  }): Promise<any> {
    try {
      const response = await this.client.get('/analytics/trends', { params });
      return response.data;
    } catch (error) {
      console.error('Failed to get analytics trends:', error);
      throw error;
    }
  }

  async getAnalyticsStorePerformance(params?: {
    from_date?: string;
    to_date?: string;
  }): Promise<any> {
    try {
      const response = await this.client.get('/analytics/store-performance', { params });
      return response.data;
    } catch (error) {
      console.error('Failed to get analytics store performance:', error);
      throw error;
    }
  }

  async updateAction(
    actionId: string,
    updates: { status?: string; completed_at?: string }
  ): Promise<any> {
    try {
      const response = await this.client.patch(
        `${API_ENDPOINTS.UPDATE_ACTION}/${actionId}`,
        updates
      );
      return response.data;
    } catch (error) {
      console.error('Failed to update action:', error);
      throw error;
    }
  }
}

export default new ApiService();
