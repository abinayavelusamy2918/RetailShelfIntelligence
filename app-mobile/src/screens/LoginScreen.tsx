import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useStore } from '../context/StoreContext';

interface LoginScreenProps {
  onLoginSuccess: () => void;
}

// Store credentials (in production, this would be validated against a backend API)
const VALID_STORES = {
  'SG001': { password: 'sg001pass', name: 'Singapore Store 1' },
  'SG002': { password: 'sg002pass', name: 'Singapore Store 2' },
  'MY001': { password: 'my001pass', name: 'Malaysia Store 1' },
  'US001': { password: 'us001pass', name: 'USA Store 1' },
};

function LoginScreen({ onLoginSuccess }: LoginScreenProps) {
  const [storeIdInput, setStoreIdInput] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { setStoreId } = useStore();

  const handleLogin = async () => {
    if (!storeIdInput.trim() || !password.trim()) {
      Alert.alert('Error', 'Please enter both Store ID and Password');
      return;
    }

    setIsLoading(true);

    // Simulate API call delay
    await new Promise(resolve => setTimeout(resolve, 500));

    const storeCredentials = VALID_STORES[storeIdInput.toUpperCase() as keyof typeof VALID_STORES];

    if (!storeCredentials) {
      setIsLoading(false);
      Alert.alert('Login Failed', 'Invalid Store ID');
      return;
    }

    if (storeCredentials.password !== password) {
      setIsLoading(false);
      Alert.alert('Login Failed', 'Invalid Password');
      return;
    }

    // Login successful
    await setStoreId(storeIdInput.toUpperCase());
    setIsLoading(false);
    Alert.alert('Login Successful', `Welcome to ${storeCredentials.name}`, [
      { text: 'OK', onPress: onLoginSuccess },
    ]);
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title}>Retail Shelf Intelligence</Text>
          <Text style={styles.subtitle}>Store Login</Text>
        </View>

        <View style={styles.form}>
          <View style={styles.inputContainer}>
            <Text style={styles.label}>Store ID</Text>
            <TextInput
              style={styles.input}
              value={storeIdInput}
              onChangeText={setStoreIdInput}
              placeholder="Enter Store ID (e.g., SG001)"
              autoCapitalize="characters"
              autoCorrect={false}
              editable={!isLoading}
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Password</Text>
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              placeholder="Enter Password"
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              editable={!isLoading}
            />
          </View>

          <TouchableOpacity
            style={[styles.loginButton, isLoading && styles.loginButtonDisabled]}
            onPress={handleLogin}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.loginButtonText}>Login</Text>
            )}
          </TouchableOpacity>

          <View style={styles.demoCredentials}>
            <Text style={styles.demoTitle}>Demo Credentials:</Text>
            <Text style={styles.demoText}>Store ID: SG001 | Password: sg001pass</Text>
            <Text style={styles.demoText}>Store ID: SG002 | Password: sg002pass</Text>
            <Text style={styles.demoText}>Store ID: MY001 | Password: my001pass</Text>
            <Text style={styles.demoText}>Store ID: US001 | Password: us001pass</Text>
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 30,
  },
  header: {
    alignItems: 'center',
    marginBottom: 50,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#007AFF',
    marginBottom: 10,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 18,
    color: '#666',
    fontWeight: '600',
  },
  form: {
    backgroundColor: '#fff',
    borderRadius: 15,
    padding: 25,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
  },
  inputContainer: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 15,
    fontSize: 16,
    backgroundColor: '#f9f9f9',
  },
  loginButton: {
    backgroundColor: '#007AFF',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 10,
  },
  loginButtonDisabled: {
    backgroundColor: '#999',
  },
  loginButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  demoCredentials: {
    marginTop: 25,
    padding: 15,
    backgroundColor: '#f0f8ff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#007AFF',
  },
  demoTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#007AFF',
    marginBottom: 8,
  },
  demoText: {
    fontSize: 11,
    color: '#666',
    marginBottom: 4,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
});

export default LoginScreen;
