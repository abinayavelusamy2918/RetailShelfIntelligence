import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Settings, Package, MapPin, DollarSign, Plus, Trash2, Search, AlertCircle, Loader } from 'lucide-react';
import storeConfigAPI from '../services/storeConfigAPI';
import './Dashboard.css';

export default function StoreConfig() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('shelves');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Get user's primary store
  const storeId = user?.store_ids?.[0] || 'Unknown';
  const storeName = user?.store_name || 'Unknown Store';

  return (
    <div className="container">
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <Settings size={32} style={{ marginRight: '12px', display: 'inline-block', verticalAlign: 'middle' }} />
            Store Configuration
          </h1>
          <p className="page-subtitle">
            Configure shelves, planograms, products, and pricing for {storeName} ({storeId})
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="dashboard-tabs" style={{ marginTop: '1.5rem' }}>
        <button
          className={`tab ${activeTab === 'shelves' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('shelves')}
        >
          <MapPin size={18} />
          Shelves
        </button>
        <button
          className={`tab ${activeTab === 'planograms' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('planograms')}
        >
          <Package size={18} />
          Planograms
        </button>
        <button
          className={`tab ${activeTab === 'products' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('products')}
        >
          <Package size={18} />
          Products
        </button>
        <button
          className={`tab ${activeTab === 'pricing' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('pricing')}
        >
          <DollarSign size={18} />
          Pricing
        </button>
      </div>

      {/* Content */}
      <div className="dashboard-content">
        {activeTab === 'shelves' && <ShelvesTab storeId={storeId} />}
        {activeTab === 'planograms' && <PlanogramsTab storeId={storeId} />}
        {activeTab === 'products' && <ProductsTab storeId={storeId} />}
        {activeTab === 'pricing' && <PricingTab storeId={storeId} />}
      </div>
    </div>
  );
}

// ============================================================================
// SHELVES TAB
// ============================================================================
function ShelvesTab({ storeId }) {
  const [shelves, setShelves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    shelf_id: '',
    category: '',
    aisle: '',
    rows: '',
    columns: '',
    width_cm: '',
    height_cm: ''
  });

  const loadShelves = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await storeConfigAPI.getShelves(storeId);
      setShelves(response.shelves || []);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load shelves');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadShelves();
  }, [storeId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setError(null);
      await storeConfigAPI.createShelf(storeId, {
        ...formData,
        rows: parseInt(formData.rows),
        columns: parseInt(formData.columns),
        width_cm: formData.width_cm ? parseInt(formData.width_cm) : null,
        height_cm: formData.height_cm ? parseInt(formData.height_cm) : null
      });
      setShowForm(false);
      setFormData({
        shelf_id: '',
        category: '',
        aisle: '',
        rows: '',
        columns: '',
        width_cm: '',
        height_cm: ''
      });
      loadShelves();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to create shelf');
    }
  };

  const handleDelete = async (shelfId) => {
    if (!confirm(`Delete shelf ${shelfId}?`)) return;
    try {
      setError(null);
      await storeConfigAPI.deleteShelf(storeId, shelfId);
      loadShelves();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to delete shelf');
    }
  };

  if (loading) {
    return (
      <div className="card" style={{ padding: '3rem', textAlign: 'center' }}>
        <Loader size={48} style={{ margin: '0 auto', animation: 'spin 1s linear infinite' }} />
        <p style={{ marginTop: '1rem', color: '#6b7280' }}>Loading shelves...</p>
      </div>
    );
  }

  return (
    <div className="card">
      {/* Header */}
      <div style={{ padding: '1.5rem', borderBottom: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ fontSize: '20px', fontWeight: '600', color: '#111827', margin: 0 }}>
          Shelves Configuration
        </h2>
        <button
          className="btn btn-primary"
          onClick={() => setShowForm(!showForm)}
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
        >
          <Plus size={18} />
          Add Shelf
        </button>
      </div>

      {/* Error */}
      {error && (
        <div style={{ padding: '1rem 1.5rem', backgroundColor: '#fef2f2', borderBottom: '1px solid #fecaca' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#dc2626' }}>
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        </div>
      )}

      {/* Form */}
      {showForm && (
        <form onSubmit={handleSubmit} style={{ padding: '1.5rem', borderBottom: '1px solid #e5e7eb', backgroundColor: '#f9fafb' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#374151', marginBottom: '0.5rem' }}>
                Shelf ID *
              </label>
              <input
                type="text"
                required
                value={formData.shelf_id}
                onChange={(e) => setFormData({ ...formData, shelf_id: e.target.value })}
                className="input"
                placeholder="e.g., SH001"
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#374151', marginBottom: '0.5rem' }}>
                Category *
              </label>
              <input
                type="text"
                required
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="input"
                placeholder="e.g., Dairy"
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#374151', marginBottom: '0.5rem' }}>
                Aisle
              </label>
              <input
                type="text"
                value={formData.aisle}
                onChange={(e) => setFormData({ ...formData, aisle: e.target.value })}
                className="input"
                placeholder="e.g., A1"
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#374151', marginBottom: '0.5rem' }}>
                Rows *
              </label>
              <input
                type="number"
                required
                min="1"
                value={formData.rows}
                onChange={(e) => setFormData({ ...formData, rows: e.target.value })}
                className="input"
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#374151', marginBottom: '0.5rem' }}>
                Columns *
              </label>
              <input
                type="number"
                required
                min="1"
                value={formData.columns}
                onChange={(e) => setFormData({ ...formData, columns: e.target.value })}
                className="input"
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#374151', marginBottom: '0.5rem' }}>
                Width (cm)
              </label>
              <input
                type="number"
                min="1"
                value={formData.width_cm}
                onChange={(e) => setFormData({ ...formData, width_cm: e.target.value })}
                className="input"
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#374151', marginBottom: '0.5rem' }}>
                Height (cm)
              </label>
              <input
                type="number"
                min="1"
                value={formData.height_cm}
                onChange={(e) => setFormData({ ...formData, height_cm: e.target.value })}
                className="input"
              />
            </div>
          </div>
          <div style={{ marginTop: '1rem', display: 'flex', gap: '0.5rem' }}>
            <button type="submit" className="btn btn-primary">Create Shelf</button>
            <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
          </div>
        </form>
      )}

      {/* Table */}
      <div style={{ padding: '1.5rem' }}>
        {shelves.length === 0 ? (
          <p style={{ textAlign: 'center', color: '#6b7280', padding: '2rem' }}>
            No shelves configured yet. Click "Add Shelf" to get started.
          </p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Shelf ID</th>
                  <th>Category</th>
                  <th>Aisle</th>
                  <th>Rows</th>
                  <th>Columns</th>
                  <th>Dimensions</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {shelves.map((shelf) => (
                  <tr key={shelf.shelf_id}>
                    <td style={{ fontWeight: '500' }}>{shelf.shelf_id}</td>
                    <td>{shelf.category}</td>
                    <td>{shelf.aisle || '-'}</td>
                    <td>{shelf.rows}</td>
                    <td>{shelf.columns}</td>
                    <td>
                      {shelf.width_cm && shelf.height_cm
                        ? `${shelf.width_cm} × ${shelf.height_cm} cm`
                        : '-'}
                    </td>
                    <td>
                      <button
                        className="btn btn-sm btn-secondary"
                        onClick={() => handleDelete(shelf.shelf_id)}
                        style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: '#dc2626' }}
                      >
                        <Trash2 size={14} />
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// PLANOGRAMS TAB
// ============================================================================
function PlanogramsTab({ storeId }) {
  const [planograms, setPlanograms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadPlanograms = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await storeConfigAPI.getPlanograms(storeId);
      setPlanograms(response.planograms || []);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load planograms');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPlanograms();
  }, [storeId]);

  if (loading) {
    return (
      <div className="card" style={{ padding: '3rem', textAlign: 'center' }}>
        <Loader size={48} style={{ margin: '0 auto', animation: 'spin 1s linear infinite' }} />
        <p style={{ marginTop: '1rem', color: '#6b7280' }}>Loading planograms...</p>
      </div>
    );
  }

  return (
    <div className="card">
      {/* Header */}
      <div style={{ padding: '1.5rem', borderBottom: '1px solid #e5e7eb' }}>
        <h2 style={{ fontSize: '20px', fontWeight: '600', color: '#111827', margin: 0 }}>
          Assigned Planograms
        </h2>
        <p style={{ fontSize: '14px', color: '#6b7280', marginTop: '0.5rem' }}>
          View planograms currently assigned to this store
        </p>
      </div>

      {/* Error */}
      {error && (
        <div style={{ padding: '1rem 1.5rem', backgroundColor: '#fef2f2', borderBottom: '1px solid #fecaca' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#dc2626' }}>
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        </div>
      )}

      {/* Table */}
      <div style={{ padding: '1.5rem' }}>
        {planograms.length === 0 ? (
          <p style={{ textAlign: 'center', color: '#6b7280', padding: '2rem' }}>
            No planograms assigned to this store yet.
          </p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Planogram ID</th>
                  <th>Shelf ID</th>
                  <th>Category</th>
                  <th>Grid Size</th>
                  <th>Effective From</th>
                  <th>Effective To</th>
                </tr>
              </thead>
              <tbody>
                {planograms.map((pog) => (
                  <tr key={pog.planogram_id}>
                    <td style={{ fontWeight: '500' }}>{pog.planogram_id}</td>
                    <td>{pog.shelf_id}</td>
                    <td>{pog.category}</td>
                    <td>{pog.rows} × {pog.columns}</td>
                    <td>{pog.effective_from}</td>
                    <td>{pog.effective_to || 'Ongoing'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// PRODUCTS TAB
// ============================================================================
function ProductsTab({ storeId }) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [formData, setFormData] = useState({
    sku_id: '',
    name: '',
    brand: '',
    category: '',
    pack_size: '',
    barcode: '',
    is_top_sku: false
  });

  const loadProducts = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await storeConfigAPI.getProducts(storeId, null, searchTerm || null);
      setProducts(response.products || []);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load products');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, [storeId, searchTerm]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setError(null);
      await storeConfigAPI.createProduct(storeId, formData);
      setShowForm(false);
      setFormData({
        sku_id: '',
        name: '',
        brand: '',
        category: '',
        pack_size: '',
        barcode: '',
        is_top_sku: false
      });
      loadProducts();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to create product');
    }
  };

  const handleDelete = async (skuId) => {
    if (!confirm(`Delete product ${skuId}?`)) return;
    try {
      setError(null);
      await storeConfigAPI.deleteProduct(storeId, skuId);
      loadProducts();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to delete product');
    }
  };

  if (loading && !searchTerm) {
    return (
      <div className="card" style={{ padding: '3rem', textAlign: 'center' }}>
        <Loader size={48} style={{ margin: '0 auto', animation: 'spin 1s linear infinite' }} />
        <p style={{ marginTop: '1rem', color: '#6b7280' }}>Loading products...</p>
      </div>
    );
  }

  return (
    <div className="card">
      {/* Header */}
      <div style={{ padding: '1.5rem', borderBottom: '1px solid #e5e7eb' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h2 style={{ fontSize: '20px', fontWeight: '600', color: '#111827', margin: 0 }}>
            Products Configuration
          </h2>
          <button
            className="btn btn-primary"
            onClick={() => setShowForm(!showForm)}
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
          >
            <Plus size={18} />
            Add Product
          </button>
        </div>
        {/* Search */}
        <div style={{ position: 'relative' }}>
          <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#9ca3af' }} />
          <input
            type="text"
            placeholder="Search by name, brand, or SKU..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="input"
            style={{ paddingLeft: '40px' }}
          />
        </div>
      </div>

      {/* Error */}
      {error && (
        <div style={{ padding: '1rem 1.5rem', backgroundColor: '#fef2f2', borderBottom: '1px solid #fecaca' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#dc2626' }}>
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        </div>
      )}

      {/* Form */}
      {showForm && (
        <form onSubmit={handleSubmit} style={{ padding: '1.5rem', borderBottom: '1px solid #e5e7eb', backgroundColor: '#f9fafb' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#374151', marginBottom: '0.5rem' }}>
                SKU ID *
              </label>
              <input
                type="text"
                required
                value={formData.sku_id}
                onChange={(e) => setFormData({ ...formData, sku_id: e.target.value })}
                className="input"
                placeholder="e.g., SKU001"
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#374151', marginBottom: '0.5rem' }}>
                Product Name *
              </label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="input"
                placeholder="e.g., Whole Milk"
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#374151', marginBottom: '0.5rem' }}>
                Brand *
              </label>
              <input
                type="text"
                required
                value={formData.brand}
                onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                className="input"
                placeholder="e.g., Meiji"
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#374151', marginBottom: '0.5rem' }}>
                Category *
              </label>
              <input
                type="text"
                required
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="input"
                placeholder="e.g., Dairy"
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#374151', marginBottom: '0.5rem' }}>
                Pack Size
              </label>
              <input
                type="text"
                value={formData.pack_size}
                onChange={(e) => setFormData({ ...formData, pack_size: e.target.value })}
                className="input"
                placeholder="e.g., 1L"
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#374151', marginBottom: '0.5rem' }}>
                Barcode
              </label>
              <input
                type="text"
                value={formData.barcode}
                onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                className="input"
                placeholder="e.g., 1234567890"
              />
            </div>
          </div>
          <div style={{ marginTop: '1rem' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '14px', fontWeight: '500', color: '#374151' }}>
              <input
                type="checkbox"
                checked={formData.is_top_sku}
                onChange={(e) => setFormData({ ...formData, is_top_sku: e.target.checked })}
              />
              Mark as Top SKU
            </label>
          </div>
          <div style={{ marginTop: '1rem', display: 'flex', gap: '0.5rem' }}>
            <button type="submit" className="btn btn-primary">Create Product</button>
            <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
          </div>
        </form>
      )}

      {/* Table */}
      <div style={{ padding: '1.5rem' }}>
        {products.length === 0 ? (
          <p style={{ textAlign: 'center', color: '#6b7280', padding: '2rem' }}>
            {searchTerm ? 'No products found matching your search.' : 'No products configured yet. Click "Add Product" to get started.'}
          </p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>SKU ID</th>
                  <th>Name</th>
                  <th>Brand</th>
                  <th>Category</th>
                  <th>Pack Size</th>
                  <th>Top SKU</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product.sku_id}>
                    <td style={{ fontWeight: '500' }}>{product.sku_id}</td>
                    <td>{product.name}</td>
                    <td>{product.brand}</td>
                    <td>{product.category}</td>
                    <td>{product.pack_size || '-'}</td>
                    <td>
                      {product.is_top_sku ? (
                        <span style={{ backgroundColor: '#dbeafe', color: '#1e40af', padding: '0.25rem 0.5rem', borderRadius: '4px', fontSize: '12px', fontWeight: '500' }}>
                          Yes
                        </span>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td>
                      <button
                        className="btn btn-sm btn-secondary"
                        onClick={() => handleDelete(product.sku_id)}
                        style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: '#dc2626' }}
                      >
                        <Trash2 size={14} />
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// PRICING TAB
// ============================================================================
function PricingTab({ storeId }) {
  const [pricing, setPricing] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    sku_id: '',
    price: '',
    currency: 'SGD',
    effective_from: '',
    effective_to: ''
  });

  const loadPricing = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await storeConfigAPI.getPricing(storeId);
      setPricing(response.pricing || []);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load pricing');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPricing();
  }, [storeId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setError(null);
      await storeConfigAPI.createPricing(storeId, {
        ...formData,
        price: parseFloat(formData.price),
        effective_to: formData.effective_to || null
      });
      setShowForm(false);
      setFormData({
        sku_id: '',
        price: '',
        currency: 'SGD',
        effective_from: '',
        effective_to: ''
      });
      loadPricing();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to create pricing');
    }
  };

  const handleDelete = async (skuId, effectiveFrom) => {
    if (!confirm(`Delete pricing for ${skuId}?`)) return;
    try {
      setError(null);
      await storeConfigAPI.deletePricing(storeId, skuId, effectiveFrom);
      loadPricing();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to delete pricing');
    }
  };

  if (loading) {
    return (
      <div className="card" style={{ padding: '3rem', textAlign: 'center' }}>
        <Loader size={48} style={{ margin: '0 auto', animation: 'spin 1s linear infinite' }} />
        <p style={{ marginTop: '1rem', color: '#6b7280' }}>Loading pricing...</p>
      </div>
    );
  }

  return (
    <div className="card">
      {/* Header */}
      <div style={{ padding: '1.5rem', borderBottom: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ fontSize: '20px', fontWeight: '600', color: '#111827', margin: 0 }}>
          Pricing Configuration
        </h2>
        <button
          className="btn btn-primary"
          onClick={() => setShowForm(!showForm)}
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
        >
          <Plus size={18} />
          Add Pricing
        </button>
      </div>

      {/* Error */}
      {error && (
        <div style={{ padding: '1rem 1.5rem', backgroundColor: '#fef2f2', borderBottom: '1px solid #fecaca' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#dc2626' }}>
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        </div>
      )}

      {/* Form */}
      {showForm && (
        <form onSubmit={handleSubmit} style={{ padding: '1.5rem', borderBottom: '1px solid #e5e7eb', backgroundColor: '#f9fafb' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#374151', marginBottom: '0.5rem' }}>
                SKU ID *
              </label>
              <input
                type="text"
                required
                value={formData.sku_id}
                onChange={(e) => setFormData({ ...formData, sku_id: e.target.value })}
                className="input"
                placeholder="e.g., SKU001"
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#374151', marginBottom: '0.5rem' }}>
                Price *
              </label>
              <input
                type="number"
                required
                min="0"
                step="0.01"
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                className="input"
                placeholder="e.g., 5.50"
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#374151', marginBottom: '0.5rem' }}>
                Currency
              </label>
              <select
                value={formData.currency}
                onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                className="input"
              >
                <option value="SGD">SGD</option>
                <option value="USD">USD</option>
                <option value="MYR">MYR</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#374151', marginBottom: '0.5rem' }}>
                Effective From *
              </label>
              <input
                type="date"
                required
                value={formData.effective_from}
                onChange={(e) => setFormData({ ...formData, effective_from: e.target.value })}
                className="input"
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#374151', marginBottom: '0.5rem' }}>
                Effective To
              </label>
              <input
                type="date"
                value={formData.effective_to}
                onChange={(e) => setFormData({ ...formData, effective_to: e.target.value })}
                className="input"
              />
            </div>
          </div>
          <div style={{ marginTop: '1rem', display: 'flex', gap: '0.5rem' }}>
            <button type="submit" className="btn btn-primary">Create Pricing</button>
            <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
          </div>
        </form>
      )}

      {/* Table */}
      <div style={{ padding: '1.5rem' }}>
        {pricing.length === 0 ? (
          <p style={{ textAlign: 'center', color: '#6b7280', padding: '2rem' }}>
            No pricing configured yet. Click "Add Pricing" to get started.
          </p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>SKU ID</th>
                  <th>Product Name</th>
                  <th>Brand</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Effective From</th>
                  <th>Effective To</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {pricing.map((item) => (
                  <tr key={`${item.sku_id}-${item.effective_from}`}>
                    <td style={{ fontWeight: '500' }}>{item.sku_id}</td>
                    <td>{item.product_name}</td>
                    <td>{item.brand}</td>
                    <td>{item.category}</td>
                    <td style={{ fontWeight: '600' }}>
                      {item.currency} {parseFloat(item.price).toFixed(2)}
                    </td>
                    <td>{item.effective_from}</td>
                    <td>{item.effective_to || 'Ongoing'}</td>
                    <td>
                      <button
                        className="btn btn-sm btn-secondary"
                        onClick={() => handleDelete(item.sku_id, item.effective_from)}
                        style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: '#dc2626' }}
                      >
                        <Trash2 size={14} />
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
