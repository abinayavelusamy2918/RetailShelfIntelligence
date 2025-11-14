import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import { useStore } from '../context/StoreContext';
import { API_CONFIG } from '../config/api';
import ApiService from '../services/api';

function SettingsScreen() {
  const { storeId, setStoreId, logout } = useStore();
  const [tempStoreId, setTempStoreId] = useState(storeId || '');
  const [apiStatus, setApiStatus] = useState<'checking' | 'online' | 'offline'>('checking');

  useEffect(() => {
    checkApiStatus();
  }, []);

  const checkApiStatus = async () => {
    setApiStatus('checking');
    const isOnline = await ApiService.checkHealth();
    setApiStatus(isOnline ? 'online' : 'offline');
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
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Store Configuration</Text>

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
});

export default SettingsScreen;
