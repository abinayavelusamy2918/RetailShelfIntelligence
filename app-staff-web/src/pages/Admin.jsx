import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Users, Store, Shield, AlertCircle } from 'lucide-react';
import './Dashboard.css';

export default function Admin() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('users');

  // Redirect if not regional manager
  if (user?.role !== 'regional_manager') {
    return (
      <div className="container">
        <div className="card" style={{ padding: '3rem', textAlign: 'center' }}>
          <Shield size={64} style={{ margin: '0 auto', color: '#ef4444', marginBottom: '1.5rem' }} />
          <h2 style={{ fontSize: '24px', fontWeight: '600', color: '#374151', marginBottom: '1rem' }}>
            Access Denied
          </h2>
          <p style={{ fontSize: '16px', color: '#6b7280' }}>
            This page is only accessible to Regional Managers.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <Users size={32} style={{ marginRight: '12px', display: 'inline-block', verticalAlign: 'middle' }} />
            Administration
          </h1>
          <p className="page-subtitle">
            Manage users and stores across all regions
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="dashboard-tabs" style={{ marginTop: '1.5rem' }}>
        <button
          className={`tab ${activeTab === 'users' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('users')}
        >
          <Users size={18} />
          User Management
        </button>
        <button
          className={`tab ${activeTab === 'stores' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('stores')}
        >
          <Store size={18} />
          Store Management
        </button>
      </div>

      {/* Content */}
      <div className="dashboard-content">
        <div className="card" style={{ padding: '3rem', textAlign: 'center' }}>
          <AlertCircle size={64} style={{ margin: '0 auto', color: '#f59e0b', marginBottom: '1.5rem' }} />
          <h2 style={{ fontSize: '24px', fontWeight: '600', color: '#374151', marginBottom: '1rem' }}>
            {activeTab === 'users' ? 'User Management' : 'Store Management'}
          </h2>
          <p style={{ fontSize: '16px', color: '#6b7280', marginBottom: '1.5rem', maxWidth: '600px', margin: '0 auto 1.5rem' }}>
            This feature is coming soon. You'll be able to {activeTab === 'users' ? 'create, edit, and delete users' : 'create, edit, and delete stores'} here.
          </p>
          <div style={{
            backgroundColor: '#dbeafe',
            border: '1px solid #3b82f6',
            borderRadius: '8px',
            padding: '1rem',
            maxWidth: '600px',
            margin: '0 auto'
          }}>
            <p style={{ fontSize: '14px', color: '#1e40af', margin: 0 }}>
              <strong>Regional Manager Note:</strong> You have full access to {activeTab === 'users' ? 'manage all users in the system' : 'create and manage all stores across all regions'}.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
