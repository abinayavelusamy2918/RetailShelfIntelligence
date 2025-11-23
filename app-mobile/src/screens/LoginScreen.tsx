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
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '../context/StoreContext';
import Colors from '../constants/colors';
import Spacing from '../constants/spacing';
import Typography from '../constants/typography';
import { Shadows } from '../constants/theme';
import ResiLogo from '../components/ResiLogo';

interface LoginScreenProps {
  onLoginSuccess: () => void;
}

function LoginScreen({ onLoginSuccess }: LoginScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Error', 'Please enter both Email and Password');
      return;
    }

    setIsLoading(true);

    try {
      // Clear any existing invalid tokens and upload queue first
      await import('@react-native-async-storage/async-storage').then(({ default: AsyncStorage }) =>
        AsyncStorage.multiRemove(['@access_token', '@refresh_token', '@user_data', '@upload_queue'])
      );

      await login(email.trim().toLowerCase(), password);
      setIsLoading(false);
      Alert.alert('Login Successful', 'Welcome!', [
        { text: 'OK', onPress: onLoginSuccess },
      ]);
    } catch (error: any) {
      setIsLoading(false);
      Alert.alert('Login Failed', error.message || 'Invalid email or password');
    }
  };

  return (
    <LinearGradient
      colors={Colors.gradient.banner}
      style={styles.gradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 0 }}
    >
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.content}>
          <View style={styles.header}>
            <View style={styles.logoContainer}>
              <ResiLogo width={70} height={70} color="#ffffff" />
            </View>
            <Text style={styles.title}>ReSI</Text>
            <Text style={styles.subtitle}>Retail Shelf Intelligence</Text>
            <Text style={styles.loginLabel}>Staff Login</Text>
          </View>

          <View style={styles.form}>
            <View style={styles.inputContainer}>
              <Text style={styles.label}>Email Address</Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="Enter your email"
                placeholderTextColor={Colors.gray400}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                editable={!isLoading}
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Password</Text>
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                placeholder="Enter your password"
                placeholderTextColor={Colors.gray400}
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
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={isLoading ? [Colors.gray400, Colors.gray500] : Colors.gradient.primary}
                style={styles.loginButtonGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                {isLoading ? (
                  <ActivityIndicator color={Colors.textInverse} />
                ) : (
                  <Text style={styles.loginButtonText}>Sign In</Text>
                )}
              </LinearGradient>
            </TouchableOpacity>

            <View style={styles.demoCredentials}>
              <View style={styles.demoHeader}>
                <View style={styles.demoBadge}>
                  <Text style={styles.demoBadgeText}>DEMO</Text>
                </View>
                <Text style={styles.demoTitle}>Test Credentials</Text>
              </View>
              <View style={styles.demoRow}>
                <Text style={styles.demoLabel}>Store SG001:</Text>
                <Text style={styles.demoText}>staff.sg001@retail.com</Text>
              </View>
              <View style={styles.demoRow}>
                <Text style={styles.demoLabel}>Store SG002:</Text>
                <Text style={styles.demoText}>staff.sg002@retail.com</Text>
              </View>
              <View style={styles.demoRow}>
                <Text style={styles.demoLabel}>Store SG003:</Text>
                <Text style={styles.demoText}>staff.sg003@retail.com</Text>
              </View>
              <View style={styles.demoPasswordRow}>
                <Text style={styles.demoPasswordText}>Password: password123</Text>
              </View>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
  },
  header: {
    alignItems: 'center',
    marginBottom: Spacing.huge,
  },
  logoContainer: {
    width: 100,
    height: 100,
    marginBottom: Spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  title: {
    fontSize: 56,
    fontWeight: Typography.fontWeight.extrabold,
    color: Colors.textInverse,
    textAlign: 'center',
    letterSpacing: 2,
    textShadowColor: 'rgba(0, 0, 0, 0.4)',
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 6,
  },
  subtitle: {
    fontSize: Typography.fontSize.base,
    color: Colors.textInverse,
    fontWeight: Typography.fontWeight.medium,
    marginTop: Spacing.xs,
    opacity: 0.9,
    textAlign: 'center',
  },
  loginLabel: {
    fontSize: Typography.fontSize.md,
    color: Colors.textInverse,
    fontWeight: Typography.fontWeight.semibold,
    marginTop: Spacing.sm,
    opacity: 0.85,
    textAlign: 'center',
  },
  form: {
    backgroundColor: Colors.bgPrimary,
    borderRadius: Spacing.radiusXl,
    padding: Spacing.xl,
    ...Shadows.xl,
  },
  inputContainer: {
    marginBottom: Spacing.lg,
  },
  label: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.semibold,
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Spacing.radiusMd,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    fontSize: Typography.fontSize.base,
    backgroundColor: Colors.bgSecondary,
    color: Colors.textPrimary,
    height: Spacing.inputHeight,
  },
  loginButton: {
    marginTop: Spacing.base,
    borderRadius: Spacing.radiusMd,
    overflow: 'hidden',
  },
  loginButtonDisabled: {
    opacity: 0.6,
  },
  loginButtonGradient: {
    paddingVertical: Spacing.base,
    alignItems: 'center',
    justifyContent: 'center',
    height: Spacing.buttonHeight,
  },
  loginButtonText: {
    color: Colors.textInverse,
    fontSize: Typography.fontSize.md,
    fontWeight: Typography.fontWeight.bold,
    letterSpacing: Typography.letterSpacing.wide,
  },
  demoCredentials: {
    marginTop: Spacing.sectionSpacing,
    padding: Spacing.base,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: Spacing.radiusMd,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  demoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  demoBadge: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: Spacing.radiusSm,
    marginRight: Spacing.sm,
  },
  demoBadgeText: {
    fontSize: Typography.fontSize.xs,
    fontWeight: Typography.fontWeight.bold,
    color: Colors.textInverse,
    letterSpacing: Typography.letterSpacing.wider,
  },
  demoTitle: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.semibold,
    color: Colors.primary,
  },
  demoRow: {
    flexDirection: 'row',
    marginBottom: Spacing.xs,
  },
  demoLabel: {
    fontSize: Typography.fontSize.xs,
    fontWeight: Typography.fontWeight.semibold,
    color: Colors.textSecondary,
    width: 70,
  },
  demoText: {
    fontSize: Typography.fontSize.xs,
    color: Colors.textSecondary,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    flex: 1,
  },
  demoPasswordRow: {
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.primary,
  },
  demoPasswordText: {
    fontSize: Typography.fontSize.xs,
    fontWeight: Typography.fontWeight.medium,
    color: Colors.textSecondary,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    textAlign: 'center',
  },
});

export default LoginScreen;
