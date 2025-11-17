import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';
const METADATA_URL = import.meta.env.VITE_METADATA_URL || 'http://localhost:8001';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Token refresh state
let isRefreshing = false;
let refreshSubscribers = [];

// Add request interceptor for authentication and logging
api.interceptors.request.use(
  (config) => {
    console.log(`API Request: ${config.method?.toUpperCase()} ${config.url}`);

    // Add JWT token to Authorization header
    const token = localStorage.getItem('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Add response interceptor for token refresh and error handling
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Handle 401 Unauthorized - token expired
    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        // If already refreshing, queue this request
        return new Promise((resolve) => {
          refreshSubscribers.push((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            resolve(api(originalRequest));
          });
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const refreshToken = localStorage.getItem('refresh_token');

        if (!refreshToken) {
          throw new Error('No refresh token available');
        }

        // Call refresh endpoint
        const response = await axios.post(
          `${METADATA_URL}/auth/refresh`,
          {},
          {
            headers: {
              Authorization: `Bearer ${refreshToken}`,
            },
          }
        );

        const { access_token } = response.data;

        // Store new access token
        localStorage.setItem('access_token', access_token);

        // Update all queued requests with new token
        refreshSubscribers.forEach((callback) => callback(access_token));
        refreshSubscribers = [];

        // Retry original request with new token
        originalRequest.headers.Authorization = `Bearer ${access_token}`;
        return api(originalRequest);
      } catch (refreshError) {
        // Refresh failed - clear tokens and redirect to login
        localStorage.removeItem('retail_shelf_user');
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');

        // Redirect to login
        window.location.href = '/login';

        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    console.error('API Error:', error.response?.data || error.message);
    return Promise.reject(error);
  }
);

// Scans API - uses metadata service
export const scansAPI = {
  // GET /scans?store_id=...&from=...&to=...&category=...
  getScans: async (params) => {
    const response = await metadataAPI.get('/scans', { params });
    return response.data;
  },

  // GET /scans/{scan_id}
  getScanDetail: async (scanId) => {
    const response = await metadataAPI.get(`/scans/${scanId}`);
    return response.data;
  },
};

// Actions API - uses metadata service
export const actionsAPI = {
  // GET /actions?store_id=...&status=...
  getActions: async (params) => {
    const response = await metadataAPI.get('/actions', { params });
    return response.data;
  },

  // GET /actions/daily?store_id=...&from_date=...&to_date=...&status=...
  getActionsByDay: async (params) => {
    const response = await metadataAPI.get('/actions/daily', { params });
    return response.data;
  },

  // PATCH /actions/{action_id}
  updateAction: async (actionId, data) => {
    const response = await metadataAPI.patch(`/actions/${actionId}`, data);
    return response.data;
  },

  // Bulk update actions
  bulkUpdateActions: async (actionIds, data) => {
    // Note: This needs to be implemented in svc-meta or called per action
    const promises = actionIds.map(id =>
      metadataAPI.patch(`/actions/${id}`, data)
    );
    await Promise.all(promises);
    return { updated: actionIds.length };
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

// Analytics API - uses metadata service
const metadataAPI = axios.create({
  baseURL: METADATA_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add request interceptor for metadata API
metadataAPI.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

export const analyticsAPI = {
  // GET /analytics/kpis?store_id=...&from_date=...&to_date=...
  getKPIs: async (params) => {
    const response = await metadataAPI.get('/analytics/kpis', { params });
    return response.data;
  },

  // GET /analytics/trends?store_id=...&days=...
  getTrends: async (params) => {
    const response = await metadataAPI.get('/analytics/trends', { params });
    return response.data;
  },

  // GET /analytics/actions-by-type?store_id=...&from_date=...&to_date=...
  getActionsByType: async (params) => {
    const response = await metadataAPI.get('/analytics/actions-by-type', { params });
    return response.data;
  },

  // GET /analytics/compliance?store_id=...&from_date=...&to_date=...
  getCompliance: async (params) => {
    const response = await metadataAPI.get('/analytics/compliance', { params });
    return response.data;
  },

  // GET /analytics/store-performance?from_date=...&to_date=...
  getStorePerformance: async (params) => {
    const response = await metadataAPI.get('/analytics/store-performance', { params });
    return response.data;
  },
};

// Categories API
export const categoriesAPI = {
  // GET /meta/store-categories?store_id=...
  getStoreCategories: async (storeId) => {
    const response = await metadataAPI.get('/meta/store-categories', {
      params: { store_id: storeId }
    });
    return response.data;
  },
};

export default api;
