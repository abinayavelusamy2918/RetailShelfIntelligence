import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useStore, Store } from '../context/StoreContext';
import { API_CONFIG } from '../config/api';
import ApiService from '../services/api';

function SettingsScreen() {
  const { storeId, setStoreId, logout, user, selectedStore, setSelectedStore } = useStore();
  const [tempStoreId, setTempStoreId] = useState(storeId || '');
  const [apiStatus, setApiStatus] = useState<'checking' | 'online' | 'offline'>('checking');
  const [stores, setStores] = useState<Store[]>([]);
  const [loadingStores, setLoadingStores] = useState(false);

  useEffect(() => {
    checkApiStatus();
    loadStores();
  }, []);

  const checkApiStatus = async () => {
    setApiStatus('checking');
    const isOnline = await ApiService.checkHealth();
    setApiStatus(isOnline ? 'online' : 'offline');
  };

  const loadStores = async () => {
    try {
      setLoadingStores(true);
      const response = await ApiService.getStores();
      const storeList = response.stores || [];
      setStores(storeList);

      // Auto-select first store if none selected
      if (!selectedStore && storeList.length > 0) {
        setSelectedStore(storeList[0]);
      }
    } catch (error) {
      console.error('Failed to load stores:', error);
    } finally {
      setLoadingStores(false);
    }
  };

  const handleSaveStoreId = async () => {
    if (!tempStoreId.trim()) {
      Alert.alert('Error', 'Please enter a valid Store ID');
      return;
    }

    await setStoreId(tempStoreId.trim().toUpperCase());
    Alert.alert('Success', 'Store ID saved successfully');
  };

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            await logout();
            Alert.alert('Logged Out', 'You have been logged out successfully');
          },
        },
      ]
    );
  };

  return (
    <ScrollView style={styles.container}>
      {/* User Info */}
      {user && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>User Information</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Name:</Text>
            <Text style={styles.infoValue}>{user.name}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Email:</Text>
            <Text style={styles.infoValue}>{user.email}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Role:</Text>
            <Text style={styles.infoValue}>{user.role.replace('_', ' ').toUpperCase()}</Text>
          </View>
        </View>
      )}

      {/* Store Selection */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Store Selection</Text>

        {loadingStores ? (
          <ActivityIndicator size="small" color="#007AFF" />
        ) : (
          <>
            {stores.length > 0 ? (
              <>
                <Text style={styles.label}>Select Active Store:</Text>
                {stores.map((store) => (
                  <TouchableOpacity
                    key={store.id}
                    style={[
                      styles.storeOption,
                      selectedStore?.id === store.id && styles.storeOptionSelected,
                    ]}
                    onPress={() => setSelectedStore(store)}
                  >
                    <View>
                      <Text style={styles.storeName}>{store.name}</Text>
                      {store.location && (
                        <Text style={styles.storeLocation}>{store.location}</Text>
                      )}
                    </View>
                    {selectedStore?.id === store.id && (
                      <Text style={styles.checkmark}>✓</Text>
                    )}
                  </TouchableOpacity>
                ))}
              </>
            ) : (
              <Text style={styles.noStoresText}>No stores available</Text>
            )}
          </>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Legacy Store Configuration</Text>

        <Text style={styles.label}>Store ID</Text>
        <TextInput
          style={styles.input}
          value={tempStoreId}
          onChangeText={setTempStoreId}
          placeholder="e.g., SG001, NY042"
          autoCapitalize="characters"
          autoCorrect={false}
        />

        <TouchableOpacity style={styles.button} onPress={handleSaveStoreId}>
          <Text style={styles.buttonText}>Save Store ID</Text>
        </TouchableOpacity>

        {storeId && (
          <View style={styles.currentInfo}>
            <Text style={styles.currentLabel}>Current Store: </Text>
            <Text style={styles.currentValue}>{storeId}</Text>
          </View>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>API Configuration</Text>

        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>API URL:</Text>
          <Text style={styles.infoValue}>{API_CONFIG.BASE_URL}</Text>
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Status:</Text>
          <View
            style={[
              styles.statusBadge,
              apiStatus === 'online' && styles.statusOnline,
              apiStatus === 'offline' && styles.statusOffline,
            ]}
          >
            <Text style={styles.statusText}>
              {apiStatus === 'checking'
                ? 'Checking...'
                : apiStatus === 'online'
                ? '🟢 Online'
                : '🔴 Offline'}
            </Text>
          </View>
        </View>

        <TouchableOpacity style={styles.secondaryButton} onPress={checkApiStatus}>
          <Text style={styles.secondaryButtonText}>Test Connection</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>About</Text>
        <Text style={styles.aboutText}>Retail Shelf Intelligence</Text>
        <Text style={styles.aboutText}>Version 0.1.0</Text>
        <Text style={styles.aboutText}>
          Capture shelf images for AI-powered analysis and compliance checking.
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Help</Text>
        <Text style={styles.helpText}>
          1. Set your Store ID in the configuration above{'\n'}
          2. Use the Camera tab to capture shelf images{'\n'}
          3. Images are automatically tagged with store, aisle, and time{'\n'}
          4. Offline images will sync when connection is restored
        </Text>
      </View>

      <View style={styles.section}>
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Text style={styles.logoutButtonText}>Logout</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  section: {
    backgroundColor: '#fff',
    padding: 20,
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 15,
    color: '#333',
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
    color: '#555',
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    padding: 15,
    borderRadius: 10,
    fontSize: 16,
    marginBottom: 15,
  },
  button: {
    backgroundColor: '#007AFF',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  secondaryButton: {
    backgroundColor: '#f0f0f0',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 10,
  },
  secondaryButtonText: {
    color: '#007AFF',
    fontSize: 16,
    fontWeight: '600',
  },
  currentInfo: {
    flexDirection: 'row',
    marginTop: 15,
    padding: 15,
    backgroundColor: '#f0f0f0',
    borderRadius: 10,
  },
  currentLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#555',
  },
  currentValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#007AFF',
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  infoLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#555',
  },
  infoValue: {
    fontSize: 14,
    color: '#777',
    flex: 1,
    textAlign: 'right',
    marginLeft: 10,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 5,
  },
  statusOnline: {
    backgroundColor: '#E8F5E9',
  },
  statusOffline: {
    backgroundColor: '#FFEBEE',
  },
  statusText: {
    fontSize: 14,
    fontWeight: '600',
  },
  aboutText: {
    fontSize: 14,
    color: '#777',
    marginBottom: 5,
  },
  helpText: {
    fontSize: 14,
    color: '#555',
    lineHeight: 22,
  },
  logoutButton: {
    backgroundColor: '#FF3B30',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  logoutButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  storeOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: '#ddd',
    borderRadius: 10,
    backgroundColor: '#fff',
  },
  storeOptionSelected: {
    borderColor: '#007AFF',
    backgroundColor: '#f0f8ff',
  },
  storeName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  storeLocation: {
    fontSize: 14,
    color: '#777',
    marginTop: 4,
  },
  checkmark: {
    fontSize: 20,
    color: '#007AFF',
    fontWeight: 'bold',
  },
  noStoresText: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
    padding: 20,
  },
});

export default SettingsScreen;
