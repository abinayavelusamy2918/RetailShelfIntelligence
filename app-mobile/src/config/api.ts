import Constants from 'expo-constants';

// API Configuration
export const API_CONFIG = {
  BASE_URL: 'http://192.168.18.131:8000',
  // METADATA_URL removed - all endpoints now in BASE_URL (svc-meta merged into svc-api)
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
  GET_SCANS: '/scans',
  GET_STORES: '/api/stores',
  GET_CATEGORIES: '/meta/store-categories',
  // Dashboard endpoints
  GET_ACTIONS: '/actions',
  GET_ACTIONS_BY_DAY: '/actions/daily',
  GET_ACTIONS_BY_TYPE: '/actions/by-type',
  GET_COMPLIANCE: '/actions/compliance',
  UPDATE_ACTION: '/actions',
};
export default API_CONFIG;
