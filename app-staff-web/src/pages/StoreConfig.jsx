import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Settings, Package, MapPin, DollarSign, Plus, Trash2, Search, AlertCircle, Loader, Edit2, Grid, X } from 'lucide-react';
import storeConfigAPI from '../services/storeConfigAPI';
import './Dashboard.css';
import './StoreConfig.css';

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
  const [editingShelf, setEditingShelf] = useState(null);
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
      const shelfPayload = {
        ...formData,
        rows: parseInt(formData.rows),
        columns: parseInt(formData.columns),
        width_cm: formData.width_cm ? parseInt(formData.width_cm) : null,
        height_cm: formData.height_cm ? parseInt(formData.height_cm) : null
      };

      if (editingShelf) {
        await storeConfigAPI.updateShelf(storeId, editingShelf.shelf_id, shelfPayload);
      } else {
        await storeConfigAPI.createShelf(storeId, shelfPayload);
      }

      setShowForm(false);
      setEditingShelf(null);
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
      setError(err.response?.data?.detail || `Failed to ${editingShelf ? 'update' : 'create'} shelf`);
    }
  };

  const handleEdit = (shelf) => {
    setEditingShelf(shelf);
    setFormData({
      shelf_id: shelf.shelf_id,
      category: shelf.category,
      aisle: shelf.aisle || '',
      rows: shelf.rows.toString(),
      columns: shelf.columns.toString(),
      width_cm: shelf.width_cm ? shelf.width_cm.toString() : '',
      height_cm: shelf.height_cm ? shelf.height_cm.toString() : ''
    });
    setShowForm(true);
  };

  const handleCancelEdit = () => {
    setShowForm(false);
    setEditingShelf(null);
    setFormData({
      shelf_id: '',
      category: '',
      aisle: '',
      rows: '',
      columns: '',
      width_cm: '',
      height_cm: ''
    });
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
      <div className="config-card">
        <div className="config-loading">
          <Loader size={48} className="config-loading-spinner" />
          <p className="config-loading-text">Loading shelves...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="config-card">
      {/* Header */}
      <div className="config-card-header">
        <h2 className="config-card-title">Shelves Configuration</h2>
        <button
          className="config-btn config-btn-primary"
          onClick={() => {
            if (showForm && !editingShelf) {
              setShowForm(false);
            } else {
              handleCancelEdit();
              setShowForm(true);
            }
          }}
        >
          <Plus size={18} />
          Add Shelf
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="config-error">
          <div className="config-error-content">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        </div>
      )}

      {/* Form */}
      {showForm && (
        <form onSubmit={handleSubmit} className="config-form-section">
          <h3 className="config-form-title">
            {editingShelf ? 'Edit Shelf' : 'Add New Shelf'}
          </h3>
          <div className="config-form-grid">
            <div className="config-form-group">
              <label className="config-form-label">Shelf ID *</label>
              <input
                type="text"
                required
                value={formData.shelf_id}
                onChange={(e) => setFormData({ ...formData, shelf_id: e.target.value })}
                className="config-form-input"
                placeholder="e.g., SH001"
                disabled={!!editingShelf}
              />
            </div>
            <div className="config-form-group">
              <label className="config-form-label">Category *</label>
              <input
                type="text"
                required
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="config-form-input"
                placeholder="e.g., Dairy"
              />
            </div>
            <div className="config-form-group">
              <label className="config-form-label">Aisle</label>
              <input
                type="text"
                value={formData.aisle}
                onChange={(e) => setFormData({ ...formData, aisle: e.target.value })}
                className="config-form-input"
                placeholder="e.g., A1"
              />
            </div>
            <div className="config-form-group">
              <label className="config-form-label">Rows *</label>
              <input
                type="number"
                required
                min="1"
                value={formData.rows}
                onChange={(e) => setFormData({ ...formData, rows: e.target.value })}
                className="config-form-input"
              />
            </div>
            <div className="config-form-group">
              <label className="config-form-label">Columns *</label>
              <input
                type="number"
                required
                min="1"
                value={formData.columns}
                onChange={(e) => setFormData({ ...formData, columns: e.target.value })}
                className="config-form-input"
              />
            </div>
            <div className="config-form-group">
              <label className="config-form-label">Width (cm)</label>
              <input
                type="number"
                min="1"
                value={formData.width_cm}
                onChange={(e) => setFormData({ ...formData, width_cm: e.target.value })}
                className="config-form-input"
              />
            </div>
            <div className="config-form-group">
              <label className="config-form-label">Height (cm)</label>
              <input
                type="number"
                min="1"
                value={formData.height_cm}
                onChange={(e) => setFormData({ ...formData, height_cm: e.target.value })}
                className="config-form-input"
              />
            </div>
          </div>
          <div className="config-form-actions">
            <button type="submit" className="config-btn config-btn-primary">
              {editingShelf ? 'Update Shelf' : 'Create Shelf'}
            </button>
            <button type="button" className="config-btn config-btn-secondary" onClick={handleCancelEdit}>Cancel</button>
          </div>
        </form>
      )}

      {/* Table */}
      <div className="config-table-section">
        {shelves.length === 0 ? (
          <div className="config-empty-state">
            <p className="config-empty-text">
              No shelves configured yet. Click "Add Shelf" to get started.
            </p>
          </div>
        ) : (
          <div className="config-table-wrapper">
            <table className="config-table">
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
                    <td className="config-table-cell-bold">{shelf.shelf_id}</td>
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
                      <div className="config-table-actions">
                        <button
                          className="config-btn config-btn-sm config-btn-secondary"
                          onClick={() => handleEdit(shelf)}
                        >
                          <Edit2 size={14} />
                          Edit
                        </button>
                        <button
                          className="config-btn config-btn-sm config-btn-secondary config-btn-danger"
                          onClick={() => handleDelete(shelf.shelf_id)}
                        >
                          <Trash2 size={14} />
                          Delete
                        </button>
                      </div>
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
  const [shelves, setShelves] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editingPlanogram, setEditingPlanogram] = useState(null);
  const [formData, setFormData] = useState({
    planogram_id: '',
    name: '',
    description: '',
    shelf_id: '',
    category: '',
    slots: '[]',
    effective_from: '',
    effective_to: ''
  });

  // Slot editor state
  const [slots, setSlots] = useState([]);
  const [showSlotEditor, setShowSlotEditor] = useState(false);
  const [editingSlot, setEditingSlot] = useState(null);
  const [slotFormData, setSlotFormData] = useState({
    row: 1,
    col: 1,
    expected_sku: '',
    x: '',
    y: '',
    w: '',
    h: '',
    facings: 1
  });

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

  const loadShelves = async () => {
    try {
      const response = await storeConfigAPI.getShelves(storeId);
      setShelves(response.shelves || []);
    } catch (err) {
      console.error('Failed to load shelves:', err);
    }
  };

  const loadProducts = async () => {
    try {
      const response = await storeConfigAPI.getProducts(storeId);
      setProducts(response.products || []);
    } catch (err) {
      console.error('Failed to load products:', err);
    }
  };

  useEffect(() => {
    loadPlanograms();
    loadShelves();
    loadProducts();
  }, [storeId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setError(null);

      // Convert slots array to JSON string
      const planogramData = {
        ...formData,
        slots: JSON.stringify(slots)
      };

      if (editingPlanogram) {
        await storeConfigAPI.updatePlanogram(storeId, editingPlanogram.planogram_id, planogramData);
      } else {
        await storeConfigAPI.createPlanogram(storeId, planogramData);
      }

      setShowForm(false);
      setEditingPlanogram(null);
      setFormData({
        planogram_id: '',
        name: '',
        description: '',
        shelf_id: '',
        category: '',
        slots: '[]',
        effective_from: '',
        effective_to: ''
      });
      setSlots([]);
      loadPlanograms();
    } catch (err) {
      setError(err.response?.data?.detail || `Failed to ${editingPlanogram ? 'update' : 'create'} planogram`);
    }
  };

  // Get selected shelf details
  const getSelectedShelf = () => {
    return shelves.find(s => s.shelf_id === formData.shelf_id);
  };

  // Initialize empty slots grid based on shelf
  const initializeSlots = () => {
    const shelf = getSelectedShelf();
    if (!shelf) return;

    const newSlots = [];
    for (let row = 1; row <= shelf.rows; row++) {
      for (let col = 1; col <= shelf.columns; col++) {
        newSlots.push({
          slot_id: `ROW${row}_COL${col}`,
          row,
          col,
          expected_sku: '',
          position: { x: 0, y: 0, w: 0, h: 0 },
          x_range: [0, 0],
          y_range: [0, 0],
          facings: 1
        });
      }
    }
    setSlots(newSlots);
  };

  // Handle adding/editing a slot
  const handleSlotSubmit = () => {
    const shelf = getSelectedShelf();
    if (!shelf) return;

    const slotId = `ROW${slotFormData.row}_COL${slotFormData.col}`;
    const x = parseFloat(slotFormData.x) || 0;
    const y = parseFloat(slotFormData.y) || 0;
    const w = parseFloat(slotFormData.w) || 0;
    const h = parseFloat(slotFormData.h) || 0;

    const newSlot = {
      slot_id: slotId,
      row: slotFormData.row,
      col: slotFormData.col,
      expected_sku: slotFormData.expected_sku,
      position: { x, y, w, h },
      x_range: [x, x + w],
      y_range: [y, y + h],
      facings: slotFormData.facings || 1
    };

    setSlots(prevSlots => {
      const existingIndex = prevSlots.findIndex(
        s => s.row === slotFormData.row && s.col === slotFormData.col
      );

      if (existingIndex >= 0) {
        const updated = [...prevSlots];
        updated[existingIndex] = newSlot;
        return updated;
      } else {
        return [...prevSlots, newSlot];
      }
    });

    setShowSlotEditor(false);
    setEditingSlot(null);
    setSlotFormData({
      row: 1,
      col: 1,
      expected_sku: '',
      x: '',
      y: '',
      w: '',
      h: '',
      facings: 1
    });
  };

  // Handle editing an existing slot
  const handleEditSlot = (slot) => {
    setEditingSlot(slot);
    setSlotFormData({
      row: slot.row,
      col: slot.col,
      expected_sku: slot.expected_sku,
      x: slot.position.x.toString(),
      y: slot.position.y.toString(),
      w: slot.position.w.toString(),
      h: slot.position.h.toString(),
      facings: slot.facings || 1
    });
    setShowSlotEditor(true);
  };

  // Handle deleting a slot
  const handleDeleteSlot = (row, col) => {
    setSlots(prevSlots => prevSlots.filter(s => !(s.row === row && s.col === col)));
  };

  const handleEdit = (planogram) => {
    setEditingPlanogram(planogram);
    setFormData({
      planogram_id: planogram.planogram_id,
      name: planogram.name || '',
      description: planogram.description || '',
      shelf_id: planogram.shelf_id,
      category: planogram.category,
      slots: planogram.slots || '[]',
      effective_from: planogram.effective_from,
      effective_to: planogram.effective_to || ''
    });

    // Load existing slots if available, otherwise initialize empty grid
    try {
      const existingSlots = planogram.slots ? JSON.parse(planogram.slots) : [];
      if (existingSlots.length > 0) {
        setSlots(existingSlots);
      } else {
        // Auto-initialize empty grid based on shelf
        const shelf = shelves.find(s => s.shelf_id === planogram.shelf_id);
        if (shelf) {
          const newSlots = [];
          for (let row = 1; row <= shelf.rows; row++) {
            for (let col = 1; col <= shelf.columns; col++) {
              newSlots.push({
                slot_id: `ROW${row}_COL${col}`,
                row,
                col,
                expected_sku: '',
                position: { x: 0, y: 0, w: 0, h: 0 },
                x_range: [0, 0],
                y_range: [0, 0],
                facings: 1
              });
            }
          }
          setSlots(newSlots);
        }
      }
    } catch (err) {
      console.error('Failed to parse slots:', err);
      setSlots([]);
    }

    setShowForm(true);
  };

  const handleCancelEdit = () => {
    setShowForm(false);
    setEditingPlanogram(null);
    setFormData({
      planogram_id: '',
      name: '',
      description: '',
      shelf_id: '',
      category: '',
      slots: '[]',
      effective_from: '',
      effective_to: ''
    });
    setSlots([]);
  };

  const handleDelete = async (planogramId) => {
    if (!confirm(`Delete planogram ${planogramId}?`)) return;
    try {
      setError(null);
      await storeConfigAPI.deletePlanogram(storeId, planogramId);
      loadPlanograms();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to delete planogram');
    }
  };

  if (loading) {
    return (
      <div className="config-card">
        <div className="config-loading">
          <Loader size={48} className="config-loading-spinner" />
          <p className="config-loading-text">Loading planograms...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="config-card">
      {/* Header */}
      <div className="config-card-header">
        <h2 className="config-card-title">Planograms Configuration</h2>
        <button
          className="config-btn config-btn-primary"
          onClick={() => {
            if (showForm && !editingPlanogram) {
              setShowForm(false);
            } else {
              handleCancelEdit();
              setShowForm(true);
            }
          }}
        >
          <Plus size={18} />
          Add Planogram
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="config-error">
          <div className="config-error-content">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        </div>
      )}

      {/* Form */}
      {showForm && (
        <form onSubmit={handleSubmit} className="config-form-section">
          <h3 className="config-form-title">
            {editingPlanogram ? 'Edit Planogram' : 'Add New Planogram'}
          </h3>
          <div className="config-form-grid">
            <div className="config-form-group">
              <label className="config-form-label">Planogram ID *</label>
              <input
                type="text"
                required
                value={formData.planogram_id}
                onChange={(e) => setFormData({ ...formData, planogram_id: e.target.value })}
                className="config-form-input"
                placeholder="e.g., POG001"
                disabled={!!editingPlanogram}
              />
            </div>
            <div className="config-form-group">
              <label className="config-form-label">Name *</label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="config-form-input"
                placeholder="e.g., Dairy Planogram"
              />
            </div>
            <div className="config-form-group">
              <label className="config-form-label">Shelf *</label>
              <select
                required
                value={formData.shelf_id}
                onChange={(e) => setFormData({ ...formData, shelf_id: e.target.value })}
                className="config-form-select"
              >
                <option value="">Select a shelf</option>
                {shelves.map((shelf) => (
                  <option key={shelf.shelf_id} value={shelf.shelf_id}>
                    {shelf.shelf_id} - {shelf.category}
                  </option>
                ))}
              </select>
            </div>
            <div className="config-form-group">
              <label className="config-form-label">Category *</label>
              <input
                type="text"
                required
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="config-form-input"
                placeholder="e.g., Dairy"
              />
            </div>
            <div className="config-form-group">
              <label className="config-form-label">Effective From *</label>
              <input
                type="date"
                required
                value={formData.effective_from}
                onChange={(e) => setFormData({ ...formData, effective_from: e.target.value })}
                className="config-form-input"
              />
            </div>
            <div className="config-form-group">
              <label className="config-form-label">Effective To</label>
              <input
                type="date"
                value={formData.effective_to}
                onChange={(e) => setFormData({ ...formData, effective_to: e.target.value })}
                className="config-form-input"
              />
            </div>
            <div className="config-form-group" style={{ gridColumn: '1 / -1' }}>
              <label className="config-form-label">Description</label>
              <input
                type="text"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="config-form-input"
                placeholder="Optional description"
              />
            </div>
          </div>

          {/* Slot Configuration Section */}
          {formData.shelf_id && (
            <div style={{ marginTop: '1.5rem', paddingTop: '1.5rem', borderTop: '1px solid rgba(255, 255, 255, 0.15)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h4 className="config-form-title" style={{ margin: 0 }}>
                  Slot Configuration ({slots.filter(s => s.expected_sku).length} slots configured)
                </h4>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button
                    type="button"
                    className="config-btn config-btn-sm config-btn-secondary"
                    onClick={initializeSlots}
                  >
                    <Grid size={16} />
                    Initialize Grid
                  </button>
                  <button
                    type="button"
                    className="config-btn config-btn-sm config-btn-primary"
                    onClick={() => {
                      const shelf = getSelectedShelf();
                      if (shelf) {
                        setSlotFormData({
                          row: 1,
                          col: 1,
                          expected_sku: '',
                          x: '',
                          y: '',
                          w: '',
                          h: '',
                          facings: 1
                        });
                        setShowSlotEditor(true);
                      }
                    }}
                  >
                    <Plus size={16} />
                    Add Slot
                  </button>
                </div>
              </div>

              {/* Slot Grid Display */}
              {slots.length > 0 && (
                <div className="slot-grid-container">
                  <div className="slot-grid-table-wrapper">
                    <table className="slot-grid-table">
                      <thead>
                        <tr>
                          <th>Slot ID</th>
                          <th>Row</th>
                          <th>Col</th>
                          <th>SKU</th>
                          <th>Position (x, y, w, h)</th>
                          <th>Facings</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {slots.filter(s => s.expected_sku).map((slot) => (
                          <tr key={slot.slot_id}>
                            <td className="config-table-cell-code">{slot.slot_id}</td>
                            <td>{slot.row}</td>
                            <td>{slot.col}</td>
                            <td>
                              <span className="config-badge config-badge-success">
                                {slot.expected_sku}
                              </span>
                            </td>
                            <td style={{ fontFamily: 'monospace', fontSize: '12px' }}>
                              {slot.position.x.toFixed(2)}, {slot.position.y.toFixed(2)}, {slot.position.w.toFixed(2)}, {slot.position.h.toFixed(2)}
                            </td>
                            <td>{slot.facings || 1}</td>
                            <td>
                              <div className="config-table-actions">
                                <button
                                  type="button"
                                  className="config-btn config-btn-sm config-btn-secondary"
                                  onClick={() => handleEditSlot(slot)}
                                >
                                  <Edit2 size={12} />
                                </button>
                                <button
                                  type="button"
                                  className="config-btn config-btn-sm config-btn-secondary config-btn-danger"
                                  onClick={() => handleDeleteSlot(slot.row, slot.col)}
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Slot Editor Modal */}
              {showSlotEditor && (
                <div className="slot-editor-modal">
                  <div className="slot-editor-content">
                    <div className="slot-editor-header">
                      <h4>{editingSlot ? 'Edit Slot' : 'Add Slot'}</h4>
                      <button
                        type="button"
                        onClick={() => {
                          setShowSlotEditor(false);
                          setEditingSlot(null);
                        }}
                        className="slot-editor-close"
                      >
                        <X size={20} />
                      </button>
                    </div>

                    <div className="slot-editor-body">
                      <div className="config-form-grid">
                        <div className="config-form-group">
                          <label className="config-form-label">Row *</label>
                          <input
                            type="number"
                            required
                            min="1"
                            max={getSelectedShelf()?.rows || 10}
                            value={slotFormData.row}
                            onChange={(e) => setSlotFormData({ ...slotFormData, row: parseInt(e.target.value) })}
                            className="config-form-input"
                          />
                        </div>
                        <div className="config-form-group">
                          <label className="config-form-label">Column *</label>
                          <input
                            type="number"
                            required
                            min="1"
                            max={getSelectedShelf()?.columns || 10}
                            value={slotFormData.col}
                            onChange={(e) => setSlotFormData({ ...slotFormData, col: parseInt(e.target.value) })}
                            className="config-form-input"
                          />
                        </div>
                        <div className="config-form-group" style={{ gridColumn: '1 / -1' }}>
                          <label className="config-form-label">Product SKU *</label>
                          <select
                            required
                            value={slotFormData.expected_sku}
                            onChange={(e) => setSlotFormData({ ...slotFormData, expected_sku: e.target.value })}
                            className="config-form-select"
                          >
                            <option value="">Select a product</option>
                            {products.map((product) => (
                              <option key={product.sku_id} value={product.sku_id}>
                                {product.sku_id} - {product.name} ({product.brand})
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="config-form-group">
                          <label className="config-form-label">Position X *</label>
                          <input
                            type="number"
                            required
                            step="0.01"
                            min="0"
                            max="2"
                            value={slotFormData.x}
                            onChange={(e) => setSlotFormData({ ...slotFormData, x: e.target.value })}
                            className="config-form-input"
                            placeholder="e.g., 0.08"
                          />
                        </div>
                        <div className="config-form-group">
                          <label className="config-form-label">Position Y *</label>
                          <input
                            type="number"
                            required
                            step="0.01"
                            min="0"
                            max="2"
                            value={slotFormData.y}
                            onChange={(e) => setSlotFormData({ ...slotFormData, y: e.target.value })}
                            className="config-form-input"
                            placeholder="e.g., 0.33"
                          />
                        </div>
                        <div className="config-form-group">
                          <label className="config-form-label">Width (w) *</label>
                          <input
                            type="number"
                            required
                            step="0.01"
                            min="0"
                            max="2"
                            value={slotFormData.w}
                            onChange={(e) => setSlotFormData({ ...slotFormData, w: e.target.value })}
                            className="config-form-input"
                            placeholder="e.g., 0.19"
                          />
                        </div>
                        <div className="config-form-group">
                          <label className="config-form-label">Height (h) *</label>
                          <input
                            type="number"
                            required
                            step="0.01"
                            min="0"
                            max="2"
                            value={slotFormData.h}
                            onChange={(e) => setSlotFormData({ ...slotFormData, h: e.target.value })}
                            className="config-form-input"
                            placeholder="e.g., 0.31"
                          />
                        </div>
                        <div className="config-form-group">
                          <label className="config-form-label">Facings</label>
                          <input
                            type="number"
                            min="1"
                            value={slotFormData.facings}
                            onChange={(e) => setSlotFormData({ ...slotFormData, facings: parseInt(e.target.value) || 1 })}
                            className="config-form-input"
                          />
                        </div>
                      </div>

                      <div className="slot-editor-footer">
                        <button
                          type="button"
                          className="config-btn config-btn-primary"
                          onClick={handleSlotSubmit}
                        >
                          {editingSlot ? 'Update Slot' : 'Add Slot'}
                        </button>
                        <button
                          type="button"
                          className="config-btn config-btn-secondary"
                          onClick={() => {
                            setShowSlotEditor(false);
                            setEditingSlot(null);
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="config-form-actions">
            <button type="submit" className="config-btn config-btn-primary">
              {editingPlanogram ? 'Update Planogram' : 'Create Planogram'}
            </button>
            <button type="button" className="config-btn config-btn-secondary" onClick={handleCancelEdit}>Cancel</button>
          </div>
        </form>
      )}

      {/* Table */}
      <div className="config-table-section">
        {planograms.length === 0 ? (
          <div className="config-empty-state">
            <p className="config-empty-text">
              No planograms configured yet. Click "Add Planogram" to get started.
            </p>
          </div>
        ) : (
          <div className="config-table-wrapper">
            <table className="config-table">
              <thead>
                <tr>
                  <th>Planogram ID</th>
                  <th>Shelf ID</th>
                  <th>Category</th>
                  <th>Grid Size</th>
                  <th>Effective From</th>
                  <th>Effective To</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {planograms.map((pog) => (
                  <tr key={pog.planogram_id}>
                    <td className="config-table-cell-bold">{pog.planogram_id}</td>
                    <td>{pog.shelf_id}</td>
                    <td>{pog.category}</td>
                    <td>{pog.rows} × {pog.columns}</td>
                    <td>{pog.effective_from}</td>
                    <td>{pog.effective_to || 'Ongoing'}</td>
                    <td>
                      <div className="config-table-actions">
                        <button
                          className="config-btn config-btn-sm config-btn-secondary"
                          onClick={() => handleEdit(pog)}
                        >
                          <Edit2 size={14} />
                          Edit
                        </button>
                        <button
                          className="config-btn config-btn-sm config-btn-secondary config-btn-danger"
                          onClick={() => handleDelete(pog.planogram_id)}
                        >
                          <Trash2 size={14} />
                          Delete
                        </button>
                      </div>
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
// PRODUCTS TAB
// ============================================================================
function ProductsTab({ storeId }) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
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
      if (editingProduct) {
        await storeConfigAPI.updateProduct(storeId, editingProduct.sku_id, formData);
      } else {
        await storeConfigAPI.createProduct(storeId, formData);
      }
      setShowForm(false);
      setEditingProduct(null);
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
      setError(err.response?.data?.detail || `Failed to ${editingProduct ? 'update' : 'create'} product`);
    }
  };

  const handleEdit = (product) => {
    setEditingProduct(product);
    setFormData({
      sku_id: product.sku_id,
      name: product.name,
      brand: product.brand,
      category: product.category,
      pack_size: product.pack_size || '',
      barcode: product.barcode || '',
      is_top_sku: product.is_top_sku
    });
    setShowForm(true);
  };

  const handleCancelEdit = () => {
    setShowForm(false);
    setEditingProduct(null);
    setFormData({
      sku_id: '',
      name: '',
      brand: '',
      category: '',
      pack_size: '',
      barcode: '',
      is_top_sku: false
    });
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
      <div className="config-card">
        <div className="config-loading">
          <Loader size={48} className="config-loading-spinner" />
          <p className="config-loading-text">Loading products...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="config-card">
      {/* Header */}
      <div className="config-card-header">
        <div className="config-header-left">
          <h2 className="config-card-title">Products Configuration</h2>
          <div className="config-search-wrapper-inline">
            <Search size={18} className="config-search-icon" />
            <input
              type="text"
              placeholder="Search by name, brand, or SKU..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="config-search-input"
            />
          </div>
        </div>
        <button
          className="config-btn config-btn-primary"
          onClick={() => {
            if (showForm && !editingProduct) {
              setShowForm(false);
            } else {
              handleCancelEdit();
              setShowForm(true);
            }
          }}
        >
          <Plus size={18} />
          Add Product
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="config-error">
          <div className="config-error-content">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        </div>
      )}

      {/* Form */}
      {showForm && (
        <form onSubmit={handleSubmit} className="config-form-section">
          <h3 className="config-form-title">
            {editingProduct ? 'Edit Product' : 'Add New Product'}
          </h3>
          <div className="config-form-grid">
            <div className="config-form-group">
              <label className="config-form-label">SKU ID *</label>
              <input
                type="text"
                required
                value={formData.sku_id}
                onChange={(e) => setFormData({ ...formData, sku_id: e.target.value })}
                className="config-form-input"
                placeholder="e.g., SKU001"
                disabled={!!editingProduct}
              />
            </div>
            <div className="config-form-group">
              <label className="config-form-label">Product Name *</label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="config-form-input"
                placeholder="e.g., Whole Milk"
              />
            </div>
            <div className="config-form-group">
              <label className="config-form-label">Brand *</label>
              <input
                type="text"
                required
                value={formData.brand}
                onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                className="config-form-input"
                placeholder="e.g., Meiji"
              />
            </div>
            <div className="config-form-group">
              <label className="config-form-label">Category *</label>
              <input
                type="text"
                required
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="config-form-input"
                placeholder="e.g., Dairy"
              />
            </div>
            <div className="config-form-group">
              <label className="config-form-label">Pack Size</label>
              <input
                type="text"
                value={formData.pack_size}
                onChange={(e) => setFormData({ ...formData, pack_size: e.target.value })}
                className="config-form-input"
                placeholder="e.g., 1L"
              />
            </div>
            <div className="config-form-group">
              <label className="config-form-label">Barcode</label>
              <input
                type="text"
                value={formData.barcode}
                onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                className="config-form-input"
                placeholder="e.g., 1234567890"
              />
            </div>
          </div>
          <div className="config-form-checkbox-wrapper">
            <input
              type="checkbox"
              id="is_top_sku"
              checked={formData.is_top_sku}
              onChange={(e) => setFormData({ ...formData, is_top_sku: e.target.checked })}
              className="config-form-checkbox"
            />
            <label htmlFor="is_top_sku" className="config-form-checkbox-label">
              Mark as Top SKU
            </label>
          </div>
          <div className="config-form-actions">
            <button type="submit" className="config-btn config-btn-primary">
              {editingProduct ? 'Update Product' : 'Create Product'}
            </button>
            <button type="button" className="config-btn config-btn-secondary" onClick={handleCancelEdit}>Cancel</button>
          </div>
        </form>
      )}

      {/* Table */}
      <div className="config-table-section">
        {products.length === 0 ? (
          <div className="config-empty-state">
            <p className="config-empty-text">
              {searchTerm ? 'No products found matching your search.' : 'No products configured yet. Click "Add Product" to get started.'}
            </p>
          </div>
        ) : (
          <div className="config-table-wrapper">
            <table className="config-table">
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
                    <td className="config-table-cell-bold">{product.sku_id}</td>
                    <td>{product.name}</td>
                    <td>{product.brand}</td>
                    <td>{product.category}</td>
                    <td>{product.pack_size || '-'}</td>
                    <td>
                      {product.is_top_sku ? (
                        <span className="config-badge config-badge-primary">
                          Yes
                        </span>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td>
                      <div className="config-table-actions">
                        <button
                          className="config-btn config-btn-sm config-btn-secondary"
                          onClick={() => handleEdit(product)}
                        >
                          <Edit2 size={14} />
                          Edit
                        </button>
                        <button
                          className="config-btn config-btn-sm config-btn-secondary config-btn-danger"
                          onClick={() => handleDelete(product.sku_id)}
                        >
                          <Trash2 size={14} />
                          Delete
                        </button>
                      </div>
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
  const [editingPricing, setEditingPricing] = useState(null);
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
      const pricingPayload = {
        ...formData,
        price: parseFloat(formData.price),
        effective_to: formData.effective_to || null
      };

      if (editingPricing) {
        await storeConfigAPI.updatePricing(
          storeId,
          editingPricing.sku_id,
          editingPricing.effective_from,
          pricingPayload
        );
      } else {
        await storeConfigAPI.createPricing(storeId, pricingPayload);
      }

      setShowForm(false);
      setEditingPricing(null);
      setFormData({
        sku_id: '',
        price: '',
        currency: 'SGD',
        effective_from: '',
        effective_to: ''
      });
      loadPricing();
    } catch (err) {
      setError(err.response?.data?.detail || `Failed to ${editingPricing ? 'update' : 'create'} pricing`);
    }
  };

  const handleEdit = (pricingItem) => {
    setEditingPricing(pricingItem);
    setFormData({
      sku_id: pricingItem.sku_id,
      price: pricingItem.price.toString(),
      currency: pricingItem.currency,
      effective_from: pricingItem.effective_from,
      effective_to: pricingItem.effective_to || ''
    });
    setShowForm(true);
  };

  const handleCancelEdit = () => {
    setShowForm(false);
    setEditingPricing(null);
    setFormData({
      sku_id: '',
      price: '',
      currency: 'SGD',
      effective_from: '',
      effective_to: ''
    });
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
      <div className="config-card">
        <div className="config-loading">
          <Loader size={48} className="config-loading-spinner" />
          <p className="config-loading-text">Loading pricing...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="config-card">
      {/* Header */}
      <div className="config-card-header">
        <h2 className="config-card-title">Pricing Configuration</h2>
        <button
          className="config-btn config-btn-primary"
          onClick={() => {
            if (showForm && !editingPricing) {
              setShowForm(false);
            } else {
              handleCancelEdit();
              setShowForm(true);
            }
          }}
        >
          <Plus size={18} />
          Add Pricing
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="config-error">
          <div className="config-error-content">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        </div>
      )}

      {/* Form */}
      {showForm && (
        <form onSubmit={handleSubmit} className="config-form-section">
          <h3 className="config-form-title">
            {editingPricing ? 'Edit Pricing' : 'Add New Pricing'}
          </h3>
          <div className="config-form-grid">
            <div className="config-form-group">
              <label className="config-form-label">SKU ID *</label>
              <input
                type="text"
                required
                value={formData.sku_id}
                onChange={(e) => setFormData({ ...formData, sku_id: e.target.value })}
                className="config-form-input"
                placeholder="e.g., SKU001"
                disabled={!!editingPricing}
              />
            </div>
            <div className="config-form-group">
              <label className="config-form-label">Price *</label>
              <input
                type="number"
                required
                min="0"
                step="0.01"
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                className="config-form-input"
                placeholder="e.g., 5.50"
              />
            </div>
            <div className="config-form-group">
              <label className="config-form-label">Currency</label>
              <select
                value={formData.currency}
                onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                className="config-form-select"
              >
                <option value="SGD">SGD</option>
                <option value="USD">USD</option>
                <option value="MYR">MYR</option>
              </select>
            </div>
            <div className="config-form-group">
              <label className="config-form-label">Effective From *</label>
              <input
                type="date"
                required
                value={formData.effective_from}
                onChange={(e) => setFormData({ ...formData, effective_from: e.target.value })}
                className="config-form-input"
                disabled={!!editingPricing}
              />
            </div>
            <div className="config-form-group">
              <label className="config-form-label">Effective To</label>
              <input
                type="date"
                value={formData.effective_to}
                onChange={(e) => setFormData({ ...formData, effective_to: e.target.value })}
                className="config-form-input"
              />
            </div>
          </div>
          <div className="config-form-actions">
            <button type="submit" className="config-btn config-btn-primary">
              {editingPricing ? 'Update Pricing' : 'Create Pricing'}
            </button>
            <button type="button" className="config-btn config-btn-secondary" onClick={handleCancelEdit}>Cancel</button>
          </div>
        </form>
      )}

      {/* Table */}
      <div className="config-table-section">
        {pricing.length === 0 ? (
          <div className="config-empty-state">
            <p className="config-empty-text">
              No pricing configured yet. Click "Add Pricing" to get started.
            </p>
          </div>
        ) : (
          <div className="config-table-wrapper">
            <table className="config-table">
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
                    <td className="config-table-cell-bold">{item.sku_id}</td>
                    <td>{item.product_name}</td>
                    <td>{item.brand}</td>
                    <td>{item.category}</td>
                    <td className="config-table-cell-price">
                      {item.currency} {parseFloat(item.price).toFixed(2)}
                    </td>
                    <td>{item.effective_from}</td>
                    <td>{item.effective_to || 'Ongoing'}</td>
                    <td>
                      <div className="config-table-actions">
                        <button
                          className="config-btn config-btn-sm config-btn-secondary"
                          onClick={() => handleEdit(item)}
                        >
                          <Edit2 size={14} />
                          Edit
                        </button>
                        <button
                          className="config-btn config-btn-sm config-btn-secondary config-btn-danger"
                          onClick={() => handleDelete(item.sku_id, item.effective_from)}
                        >
                          <Trash2 size={14} />
                          Delete
                        </button>
                      </div>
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
