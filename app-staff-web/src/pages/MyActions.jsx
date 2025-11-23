import { useState, useEffect } from 'react';
import { actionsAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  Circle,
  Package,
  ArrowLeftRight,
  Trash2,
  PlusCircle,
  Tag,
  Check,
  CheckCircle,
  Calendar
} from 'lucide-react';
import './MyActions.css';

export default function MyActions() {
  const { user } = useAuth();
  const [actions, setActions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);

  // Filters - use user's store_id from auth context
  const [storeId, setStoreId] = useState(user?.store_id || null);
  const [priorityFilter, setPriorityFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('OPEN');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // Update storeId when user changes
  useEffect(() => {
    if (user?.store_id) {
      setStoreId(user.store_id);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      fetchActions();

      // Auto-refresh every 30 seconds
      const interval = setInterval(fetchActions, 30000);
      return () => clearInterval(interval);
    }
  }, [storeId, statusFilter, fromDate, toDate, user]);

  const fetchActions = async () => {
    try {
      setLoading(true);
      setError(null);

      const params = {
        store_id: storeId,
        status: statusFilter,
      };

      // Add date filters if set
      if (fromDate) {
        params.from_date = fromDate;
      }
      if (toDate) {
        params.to_date = toDate;
      }

      const data = await actionsAPI.getActions(params);
      setActions(data.actions || []);
    } catch (err) {
      console.error('Error fetching actions:', err);
      setError('Failed to load actions. Please try again.');
      // Use mock data for demo
      setActions(generateMockActions());
    } finally {
      setLoading(false);
    }
  };

  const handleMarkComplete = async (actionId) => {
    try {
      await actionsAPI.updateAction(actionId, {
        status: 'DONE',
        completed_by: 'current_user',
        completed_at: new Date().toISOString(),
      });

      // Optimistic update
      setActions((prev) => prev.filter((a) => a.action_id !== actionId));

      // Refresh after 3 seconds
      setTimeout(fetchActions, 3000);
    } catch (err) {
      console.error('Error completing action:', err);
      alert('Failed to complete action. Please try again.');
    }
  };

  const handleBulkComplete = async () => {
    if (selectedIds.length === 0) return;

    try {
      await actionsAPI.bulkUpdateActions(selectedIds, {
        status: 'DONE',
        completed_by: 'current_user',
        completed_at: new Date().toISOString(),
      });

      // Optimistic update
      setActions((prev) => prev.filter((a) => !selectedIds.includes(a.action_id)));
      setSelectedIds([]);

      // Refresh after 3 seconds
      setTimeout(fetchActions, 3000);
    } catch (err) {
      console.error('Error bulk completing:', err);
      alert('Failed to complete actions. Please try again.');
    }
  };

  const toggleSelect = (actionId) => {
    setSelectedIds((prev) =>
      prev.includes(actionId)
        ? prev.filter((id) => id !== actionId)
        : [...prev, actionId]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredActions.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredActions.map((a) => a.action_id));
    }
  };

  const clearDateFilters = () => {
    setFromDate('');
    setToDate('');
  };

  // Apply filters
  const filteredActions = actions.filter((action) => {
    if (priorityFilter && action.priority !== priorityFilter) return false;
    if (typeFilter && action.type !== typeFilter) return false;
    return true;
  });

  const getPriorityBadge = (priority) => {
    const badges = {
      High: { icon: <Circle size={12} fill="currentColor" />, class: 'badge-high' },
      Medium: { icon: <Circle size={12} fill="currentColor" />, class: 'badge-medium' },
      Low: { icon: <Circle size={12} fill="currentColor" />, class: 'badge-low' },
    };
    const badge = badges[priority] || badges.Medium;
    return (
      <span className={`badge ${badge.class}`}>
        {badge.icon} {priority}
      </span>
    );
  };

  const getActionTypeLabel = (type) => {
    const labels = {
      RESTOCK: { icon: <Package size={16} />, text: 'Restock' },
      MOVE: { icon: <ArrowLeftRight size={16} />, text: 'Move' },
      REMOVE_OR_RELOCATE: { icon: <Trash2 size={16} />, text: 'Remove/Relocate' },
      ADD_FACINGS: { icon: <PlusCircle size={16} />, text: 'Add Facings' },
      REPRINT_LABEL: { icon: <Tag size={16} />, text: 'Reprint Label' },
    };
    const label = labels[type] || { icon: null, text: type };
    return (
      <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        {label.icon}
        {label.text}
      </span>
    );
  };

  const getDueStatus = (dueBy) => {
    const now = new Date();
    const due = new Date(dueBy);
    const hoursLeft = (due - now) / (1000 * 60 * 60);

    if (hoursLeft < 0) {
      return <span className="due-overdue">Overdue</span>;
    } else if (hoursLeft < 4) {
      return <span className="due-urgent">Due soon</span>;
    }
    return <span className="due-normal">Due {formatDueDate(dueBy)}</span>;
  };

  const formatDueDate = (dueBy) => {
    const date = new Date(dueBy);
    const now = new Date();
    const diffHours = (date - now) / (1000 * 60 * 60);

    if (diffHours < 24) {
      return `in ${Math.floor(diffHours)}h`;
    }
    return `in ${Math.floor(diffHours / 24)}d`;
  };

  return (
    <div className="container">
      <div className="page-header">
        <h1 className="page-title">My Actions</h1>
        <p className="page-subtitle">
          Complete tasks to maintain shelf compliance
        </p>
      </div>

      {/* Filters */}
      <div className="card filters-card">
        <div className="filters-grid">
          <div className="filter-group">
            <label htmlFor="priority">Priority</label>
            <select
              id="priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="filter-input"
            >
              <option value="">All Priorities</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>

          <div className="filter-group">
            <label htmlFor="type">Action Type</label>
            <select
              id="type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="filter-input"
            >
              <option value="">All Types</option>
              <option value="RESTOCK">Restock</option>
              <option value="MOVE">Move</option>
              <option value="REMOVE_OR_RELOCATE">Remove/Relocate</option>
              <option value="ADD_FACINGS">Add Facings</option>
              <option value="REPRINT_LABEL">Reprint Label</option>
            </select>
          </div>

          <div className="filter-group">
            <label htmlFor="status">Status</label>
            <select
              id="status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="filter-input"
            >
              <option value="OPEN">Open</option>
              <option value="DONE">Completed</option>
            </select>
          </div>

          <div className="filter-group">
            <label htmlFor="fromDate">
              <Calendar size={14} style={{ marginRight: '4px', display: 'inline' }} />
              From Date
            </label>
            <input
              type="date"
              id="fromDate"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="filter-input"
            />
          </div>

          <div className="filter-group">
            <label htmlFor="toDate">
              <Calendar size={14} style={{ marginRight: '4px', display: 'inline' }} />
              To Date
            </label>
            <input
              type="date"
              id="toDate"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="filter-input"
            />
          </div>

          {(fromDate || toDate) && (
            <div className="filter-group">
              <label>&nbsp;</label>
              <button onClick={clearDateFilters} className="btn btn-secondary">
                Clear Dates
              </button>
            </div>
          )}

          {selectedIds.length > 0 && (
            <div className="filter-group bulk-actions">
              <button onClick={handleBulkComplete} className="btn btn-success">
                <Check size={16} style={{ marginRight: '4px' }} />
                Complete {selectedIds.length} Selected
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="loading">
          <div className="spinner"></div>
        </div>
      ) : error ? (
        <div className="card">
          <div className="error-message">{error}</div>
        </div>
      ) : filteredActions.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <CheckCircle size={48} className="empty-state-icon" />
            <div className="empty-state-title">No actions right now</div>
            <div className="empty-state-description">
              Scan a shelf to get recommendations.
            </div>
          </div>
        </div>
      ) : (
        <div className="actions-container">
          <div className="actions-header">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={selectedIds.length === filteredActions.length}
                onChange={toggleSelectAll}
              />
              <span>Select All ({filteredActions.length})</span>
            </label>
          </div>

          <div className="actions-grid">
            {filteredActions.map((action) => (
              <div key={action.action_id} className="action-card card">
                <div className="action-header">
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(action.action_id)}
                      onChange={() => toggleSelect(action.action_id)}
                    />
                  </label>
                  {getPriorityBadge(action.priority)}
                  {getDueStatus(action.due_by)}
                </div>

                <div className="action-body">
                  <div className="action-type">
                    {getActionTypeLabel(action.type)}
                  </div>

                  <div className="action-details">
                    <div className="action-detail">
                      <span className="detail-label">SKU:</span>
                      <code>{action.sku}</code>
                    </div>

                    {action.slot_id && (
                      <div className="action-detail">
                        <span className="detail-label">Slot:</span>
                        <span>{action.slot_id}</span>
                      </div>
                    )}

                    {action.qty_estimate && (
                      <div className="action-detail">
                        <span className="detail-label">Quantity:</span>
                        <span>{action.qty_estimate}</span>
                      </div>
                    )}

                    {action.needed && (
                      <div className="action-detail">
                        <span className="detail-label">Needed:</span>
                        <span>{action.needed} facings</span>
                      </div>
                    )}

                    {action.from_slot && action.to_slot && (
                      <div className="action-detail">
                        <span className="detail-label">Move:</span>
                        <span>{action.from_slot} → {action.to_slot}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="action-footer">
                  <button
                    onClick={() => handleMarkComplete(action.action_id)}
                    className="btn btn-success btn-sm"
                  >
                    <Check size={16} style={{ marginRight: '4px' }} />
                    Mark as Done
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// Mock data generator
function generateMockActions() {
  const actions = [];
  const types = ['RESTOCK', 'MOVE', 'ADD_FACINGS', 'REMOVE_OR_RELOCATE'];
  const priorities = ['High', 'Medium', 'Low'];
  const skus = ['SKU_SN_001', 'SKU_SN_002', 'SKU_DA_001', 'SKU_BV_001'];

  for (let i = 0; i < 10; i++) {
    const type = types[i % types.length];
    const action = {
      action_id: `ACT-${String(i + 1).padStart(3, '0')}`,
      type,
      priority: priorities[i % priorities.length],
      sku: skus[i % skus.length],
      slot_id: `row${Math.floor(i / 3) + 1}-col${(i % 3) + 1}`,
      due_by: new Date(Date.now() + (i + 1) * 3600000 * 8).toISOString(),
      status: 'OPEN',
    };

    if (type === 'RESTOCK') {
      action.qty_estimate = Math.floor(Math.random() * 5) + 1;
    } else if (type === 'ADD_FACINGS') {
      action.needed = Math.floor(Math.random() * 3) + 1;
    } else if (type === 'MOVE') {
      action.from_slot = `row1-col${i % 3 + 1}`;
      action.to_slot = `row2-col${i % 3 + 1}`;
    }

    actions.push(action);
  }

  return actions;
}
