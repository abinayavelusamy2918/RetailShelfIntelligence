import axios, { AxiosInstance } from 'axios';
import { API_CONFIG, API_ENDPOINTS } from '../config/api';

class ApiService {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: API_CONFIG.BASE_URL,
      timeout: API_CONFIG.TIMEOUT,
      headers: {
        'Content-Type': 'application/json',
      },
    });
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
    storeId: string,
    aisle: string,
    timestamp: string
  ): Promise<{ success: boolean; scanId?: string; message?: string }> {
    try {
      // Create form data
      const formData = new FormData();

      // Prepare file for upload - React Native handles the file reading
      const file = {
        uri: uri,
        type: 'image/jpeg',
        name: `shelf_${storeId}_${Date.now()}.jpg`,
      } as any;

      formData.append('file', file);
      formData.append('store_id', storeId);
      formData.append('aisle', aisle);
      formData.append('timestamp', timestamp);

      console.log('📤 Uploading to:', API_CONFIG.BASE_URL + API_ENDPOINTS.UPLOAD_IMAGE);
      console.log('📦 FormData:', { storeId, aisle, timestamp, uri: uri.substring(0, 50) + '...' });

      const response = await this.client.post(
        API_ENDPOINTS.UPLOAD_IMAGE,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        }
      );

      console.log('✅ Upload response status:', response.status);
      console.log('✅ Upload response data:', response.data);

      return {
        success: true,
        scanId: response.data.scan_id || response.data.id,
        message: response.data.message || 'Upload successful',
      };
    } catch (error: any) {
      console.error('❌ Upload failed - Error details:', {
        message: error.message,
        status: error.response?.status,
        statusText: error.response?.statusText,
        data: error.response?.data,
        url: error.config?.url,
      });
      return {
        success: false,
        message: error.response?.data?.detail || error.message || 'Upload failed',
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
          timeout: 5000, // Short timeout for real-time checks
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
}

export default new ApiService();
