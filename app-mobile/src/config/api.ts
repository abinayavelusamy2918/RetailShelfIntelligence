import Constants from 'expo-constants';

// API Configuration
export const API_CONFIG = {
  BASE_URL: 'http://192.168.18.85:8000',
  TIMEOUT: 180000, // Increased to 180s for VLM debugging with 21 products
  RETRY_ATTEMPTS: 3,
  RETRY_DELAY: 1000,
};

export const API_ENDPOINTS = {
  UPLOAD_IMAGE: '/api/v1/images/upload',
  CHECK_QUALITY: '/api/v1/images/check-quality',
  GET_ANALYTICS: '/api/v1/analytics',
  HEALTH: '/health',
  STATUS: '/api/v1/status',
};
export default API_CONFIG;
