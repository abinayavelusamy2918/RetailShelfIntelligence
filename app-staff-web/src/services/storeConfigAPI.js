import api from './api';

const storeConfigAPI = {
  // ============================================================================
  // SHELVES
  // ============================================================================
  getShelves: async (storeId, category = null) => {
    const params = {};
    if (category) params.category = category;
    const response = await api.get(`/api/store-config/${storeId}/shelves`, { params });
    return response.data;
  },

  createShelf: async (storeId, shelfData) => {
    const response = await api.post(`/api/store-config/${storeId}/shelves`, shelfData);
    return response.data;
  },

  updateShelf: async (storeId, shelfId, shelfData) => {
    const response = await api.put(`/api/store-config/${storeId}/shelves/${shelfId}`, shelfData);
    return response.data;
  },

  deleteShelf: async (storeId, shelfId) => {
    const response = await api.delete(`/api/store-config/${storeId}/shelves/${shelfId}`);
    return response.data;
  },

  // ============================================================================
  // PLANOGRAMS
  // ============================================================================
  getPlanograms: async (storeId, category = null) => {
    const params = {};
    if (category) params.category = category;
    const response = await api.get(`/api/store-config/${storeId}/planograms`, { params });
    return response.data;
  },

  createPlanogram: async (storeId, planogramData) => {
    const response = await api.post(`/api/store-config/${storeId}/planograms`, planogramData);
    return response.data;
  },

  updatePlanogram: async (storeId, planogramId, planogramData) => {
    const response = await api.put(`/api/store-config/${storeId}/planograms/${planogramId}`, planogramData);
    return response.data;
  },

  deletePlanogram: async (storeId, planogramId) => {
    const response = await api.delete(`/api/store-config/${storeId}/planograms/${planogramId}`);
    return response.data;
  },

  // ============================================================================
  // PRODUCTS
  // ============================================================================
  getProducts: async (storeId, category = null, search = null) => {
    const params = {};
    if (category) params.category = category;
    if (search) params.search = search;
    const response = await api.get(`/api/store-config/${storeId}/products`, { params });
    return response.data;
  },

  createProduct: async (storeId, productData) => {
    const response = await api.post(`/api/store-config/${storeId}/products`, productData);
    return response.data;
  },

  updateProduct: async (storeId, skuId, productData) => {
    const response = await api.put(`/api/store-config/${storeId}/products/${skuId}`, productData);
    return response.data;
  },

  deleteProduct: async (storeId, skuId) => {
    const response = await api.delete(`/api/store-config/${storeId}/products/${skuId}`);
    return response.data;
  },

  // ============================================================================
  // PRICING
  // ============================================================================
  getPricing: async (storeId, skuId = null, category = null) => {
    const params = {};
    if (skuId) params.sku_id = skuId;
    if (category) params.category = category;
    const response = await api.get(`/api/store-config/${storeId}/pricing`, { params });
    return response.data;
  },

  createPricing: async (storeId, pricingData) => {
    const response = await api.post(`/api/store-config/${storeId}/pricing`, pricingData);
    return response.data;
  },

  updatePricing: async (storeId, skuId, effectiveFrom, pricingData) => {
    const response = await api.put(`/api/store-config/${storeId}/pricing/${skuId}/${effectiveFrom}`, pricingData);
    return response.data;
  },

  deletePricing: async (storeId, skuId, effectiveFrom) => {
    const response = await api.delete(`/api/store-config/${storeId}/pricing/${skuId}/${effectiveFrom}`);
    return response.data;
  },
};

export default storeConfigAPI;
