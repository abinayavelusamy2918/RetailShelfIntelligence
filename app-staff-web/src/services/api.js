import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add request interceptor for logging
api.interceptors.request.use(
  (config) => {
    console.log(`API Request: ${config.method?.toUpperCase()} ${config.url}`);
    return config;
  },
  (error) => Promise.reject(error)
);

// Add response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    console.error('API Error:', error.response?.data || error.message);
    return Promise.reject(error);
  }
);

// Scans API
export const scansAPI = {
  // GET /scans?store_id=...&from=...&to=...&category=...
  getScans: async (params) => {
    const response = await api.get('/scans', { params });
    return response.data;
  },

  // GET /scans/{scan_id}
  getScanDetail: async (scanId) => {
    const response = await api.get(`/scans/${scanId}`);
    return response.data;
  },
};

// Actions API
export const actionsAPI = {
  // GET /actions?store_id=...&status=...
  getActions: async (params) => {
    const response = await api.get('/actions', { params });
    return response.data;
  },

  // PATCH /actions/{action_id}
  updateAction: async (actionId, data) => {
    const response = await api.patch(`/actions/${actionId}`, data);
    return response.data;
  },

  // Bulk update actions
  bulkUpdateActions: async (actionIds, data) => {
    const response = await api.post('/actions/bulk-update', {
      action_ids: actionIds,
      ...data,
    });
    return response.data;
  },
};

// Store API
export const storeAPI = {
  // GET /stores
  getStores: async () => {
    const response = await api.get('/stores');
    return response.data;
  },
};

export default api;
