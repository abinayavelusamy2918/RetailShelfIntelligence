import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';
console.log('[API CONFIG] VITE_API_URL:', import.meta.env.VITE_API_URL);
console.log('[API CONFIG] Using API_BASE_URL:', API_BASE_URL);
// METADATA_URL removed - all endpoints now in API_BASE_URL (svc-meta merged into svc-api)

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

        // Call refresh endpoint with refresh token in body
        const response = await axios.post(
          `${API_BASE_URL}/auth/refresh`,
          {
            refresh_token: refreshToken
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
        console.log('🔒 Session expired. Logging out...');
        localStorage.removeItem('retail_shelf_user');
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');

        // Store a message for the login page
        sessionStorage.setItem('session_expired', 'true');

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

  // GET /actions/daily?store_id=...&from_date=...&to_date=...&status=...
  getActionsByDay: async (params) => {
    const response = await api.get('/actions/daily', { params });
    return response.data;
  },

  // PATCH /actions/{action_id}
  updateAction: async (actionId, data) => {
    const response = await api.patch(`/actions/${actionId}`, data);
    return response.data;
  },

  // Bulk update actions
  bulkUpdateActions: async (actionIds, data) => {
    const promises = actionIds.map(id =>
      api.patch(`/actions/${id}`, data)
    );
    await Promise.all(promises);
    return { updated: actionIds.length };
  },
};

// Store API
export const storeAPI = {
  // GET /api/stores
  getStores: async () => {
    const response = await api.get('/api/stores');
    return response.data;
  },
};

// Analytics API
export const analyticsAPI = {
  // GET /analytics/kpis?store_id=...&from_date=...&to_date=...
  getKPIs: async (params) => {
    const response = await api.get('/analytics/kpis', { params });
    return response.data;
  },

  // GET /analytics/trends?store_id=...&days=...
  getTrends: async (params) => {
    const response = await api.get('/analytics/trends', { params });
    return response.data;
  },

  // GET /analytics/actions-by-type?store_id=...&from_date=...&to_date=...
  getActionsByType: async (params) => {
    const response = await api.get('/analytics/actions-by-type', { params });
    return response.data;
  },

  // GET /analytics/compliance?store_id=...&from_date=...&to_date=...
  getCompliance: async (params) => {
    const response = await api.get('/analytics/compliance', { params });
    return response.data;
  },

  // GET /analytics/store-performance?from_date=...&to_date=...
  getStorePerformance: async (params) => {
    const response = await api.get('/analytics/store-performance', { params });
    return response.data;
  },

  // GET /analytics/action-completion-rate?store_id=...&from_date=...&to_date=...
  getActionCompletionRate: async (params) => {
    const response = await api.get('/analytics/action-completion-rate', { params });
    return response.data;
  },

  // GET /analytics/action-completion-rate-trends?store_id=...&days=...
  getActionCompletionRateTrends: async (params) => {
    const response = await api.get('/analytics/action-completion-rate-trends', { params });
    return response.data;
  },

  // GET /analytics/average-resolution-time?store_id=...&from_date=...&to_date=...&group_by=...
  getAverageResolutionTime: async (params) => {
    const response = await api.get('/analytics/average-resolution-time', { params });
    return response.data;
  },

  // GET /analytics/category-performance?store_id=...&from_date=...&to_date=...
  getCategoryPerformance: async (params) => {
    const response = await api.get('/analytics/category-performance', { params });
    return response.data;
  },

  // GET /analytics/aisle-performance?store_id=...&from_date=...&to_date=...
  getAislePerformance: async (params) => {
    const response = await api.get('/analytics/aisle-performance', { params });
    return response.data;
  },

  // GET /analytics/scan-quality-trends?store_id=...&days=...
  getScanQualityTrends: async (params) => {
    const response = await api.get('/analytics/scan-quality-trends', { params });
    return response.data;
  },

  // GET /analytics/violation-breakdown?store_id=...&from_date=...&to_date=...&group_by=...
  getViolationBreakdown: async (params) => {
    const response = await api.get('/analytics/violation-breakdown', { params });
    return response.data;
  },

  // GET /analytics/time-comparison?store_id=...&metric=...
  getTimeComparison: async (params) => {
    const response = await api.get('/analytics/time-comparison', { params });
    return response.data;
  },

  // GET /analytics/staff-productivity?store_id=...&from_date=...&to_date=...
  getStaffProductivity: async (params) => {
    const response = await api.get('/analytics/staff-productivity', { params });
    return response.data;
  },

  // GET /analytics/inventory-efficiency?store_id=...&from_date=...&to_date=...
  getInventoryEfficiency: async (params) => {
    const response = await api.get('/analytics/inventory-efficiency', { params });
    return response.data;
  },

  // GET /analytics/regional-benchmarks?store_id=...&from_date=...&to_date=...
  getRegionalBenchmarks: async (params) => {
    const response = await api.get('/analytics/regional-benchmarks', { params });
    return response.data;
  },
};

// Sales Analytics API
export const salesAnalyticsAPI = {
  // GET /sales/kpis?store_ids=...&start_date=...&end_date=...
  getKPIs: async (params) => {
    const response = await api.get('/sales/kpis', { params });
    return response.data;
  },

  // GET /sales/revenue-trends?store_ids=...&days=...
  getRevenueTrends: async (params) => {
    const response = await api.get('/sales/revenue-trends', { params });
    return response.data;
  },

  // GET /sales/product-performance?store_ids=...&start_date=...&end_date=...&limit=...&sort_by=...
  getProductPerformance: async (params) => {
    const response = await api.get('/sales/product-performance', { params });
    return response.data;
  },

  // GET /sales/revenue-by-store?store_ids=...&start_date=...&end_date=...
  getRevenueByStore: async (params) => {
    const response = await api.get('/sales/revenue-by-store', { params });
    return response.data;
  },

  // GET /sales/hourly-patterns?store_ids=...&days=...
  getHourlyPatterns: async (params) => {
    const response = await api.get('/sales/hourly-patterns', { params });
    return response.data;
  },

  // GET /sales/payment-methods?store_ids=...&start_date=...&end_date=...
  getPaymentMethods: async (params) => {
    const response = await api.get('/sales/payment-methods', { params });
    return response.data;
  },

  // GET /sales/promotion-effectiveness?store_ids=...&start_date=...&end_date=...
  getPromotionEffectiveness: async (params) => {
    const response = await api.get('/sales/promotion-effectiveness', { params });
    return response.data;
  },

  // GET /sales/regional-benchmarks?store_id=...&start_date=...&end_date=...
  getRegionalBenchmarks: async (params) => {
    const response = await api.get('/sales/regional-benchmarks', { params });
    return response.data;
  },
};

// Categories API
export const categoriesAPI = {
  // GET /meta/store-categories?store_id=...
  getStoreCategories: async (storeId) => {
    const response = await api.get('/meta/store-categories', {
      params: { store_id: storeId }
    });
    return response.data;
  },
};

export default api;
