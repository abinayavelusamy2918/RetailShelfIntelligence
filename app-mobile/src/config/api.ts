import Constants from 'expo-constants';

// API Configuration
export const API_CONFIG = {
  // Production: GCP Cloud Run with Cloud SQL PostgreSQL
  BASE_URL: 'https://retailshelf-api-660611018126.asia-southeast1.run.app',

  // Old URL (deprecated):
  //BASE_URL: 'https://retailshelf-api-ndve7dgc4a-as.a.run.app',

  // Local development (commented out):
  //BASE_URL: 'http://192.168.18.85:8000',  // Local network IP

  // Other local IPs (commented out):
  //BASE_URL: 'http://172.20.10.13:8000',  // Old IP
  //BASE_URL: 'http://172.20.10.11:8000',  // Hotspot IP
  //BASE_URL: "http://111.65.50.96:8000",
  //BASE_URL: 'http://192.168.15.64:8000',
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
