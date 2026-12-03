import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  getActiveStores,
  googleSignIn,
  loginCustomer,
  registerCustomer,
  resolveNearestStore,
} from '../api/customerApi';
import type { CustomerSession, Store } from '../types/customer';

interface LoginStoreScreenProps {
  onStoreAssigned: (store: Store) => void;
  onLoginSuccess: (session: CustomerSession) => void;
}

export function LoginStoreScreen({
  onStoreAssigned,
  onLoginSuccess,
}: LoginStoreScreenProps) {
  const [pendingSession, setPendingSession] = useState<CustomerSession | null>(null);
  const [stores, setStores] = useState<Store[]>([]);
  const [loadingStores, setLoadingStores] = useState(false);

  const [mode, setMode] = useState<'LOGIN' | 'REGISTER'>('LOGIN');
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!pendingSession) return;
    setLoadingStores(true);
    getActiveStores()
      .then(setStores)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Failed to load locations'))
      .finally(() => setLoadingStores(false));
  }, [pendingSession]);

  const handleAuth = async () => {
    setError(null);
    setLoggingIn(true);
    try {
      const session =
        mode === 'LOGIN'
          ? await loginCustomer(identifier.trim(), password)
          : await registerCustomer(fullName.trim(), phoneNumber.trim(), email.trim(), password);
      setPendingSession(session);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoggingIn(true);
    try {
      const googleEmail = email.trim() || identifier.trim() || 'google.user@quickkart.internal';
      const session = await googleSignIn(googleEmail, fullName.trim() || 'Google User');
      setPendingSession(session);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleSelectLocation = async (store: Store) => {
    if (!pendingSession) return;
    setError(null);
    setResolving(true);
    try {
      const assigned = await resolveNearestStore(
        (store as Store & { latitude?: number }).latitude ?? 12.9345,
        (store as Store & { longitude?: number }).longitude ?? 77.6265
      );
      onStoreAssigned(assigned.id ? assigned : store);
      onLoginSuccess(pendingSession);
    } catch {
      onStoreAssigned(store);
      onLoginSuccess(pendingSession);
    } finally {
      setResolving(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.brandBanner}>
        <Text style={styles.brandTitle}>QuickKart</Text>
        <Text style={styles.brandSub}>Groceries in 10 minutes</Text>
      </View>

      {error && <Text style={styles.error}>{error}</Text>}

      {pendingSession ? (
        <>
          <Text style={styles.sectionTitle}>
            Welcome, {pendingSession.fullName}! Select Your Delivery Location
          </Text>
          {loadingStores || resolving ? (
            <ActivityIndicator color="#0C831F" style={{ marginTop: 20 }} />
          ) : (
            <View style={styles.locList}>
              {stores.map((store) => (
                <Pressable
                  key={store.id}
                  style={styles.locCard}
                  onPress={() => void handleSelectLocation(store)}
                >
                  <Text style={styles.locText}>{store.city} — {store.name}</Text>
                  <Text style={styles.locSub}>{store.addressLine} ({store.pincode})</Text>
                </Pressable>
              ))}
            </View>
          )}
        </>
      ) : (
        <>
          <Text style={styles.sectionTitle}>
            {mode === 'LOGIN' ? 'Sign In to QuickKart' : 'Create Your Profile'}
          </Text>

          {mode === 'REGISTER' ? (
            <>
              <TextInput
                style={styles.input}
                placeholder="Full Name"
                placeholderTextColor="#64748b"
                value={fullName}
                onChangeText={setFullName}
              />
              <TextInput
                style={styles.input}
                placeholder="Phone Number (e.g. +919876543299)"
                placeholderTextColor="#64748b"
                value={phoneNumber}
                onChangeText={setPhoneNumber}
              />
              <TextInput
                style={styles.input}
                placeholder="Email (optional)"
                placeholderTextColor="#64748b"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
              />
            </>
          ) : (
            <TextInput
              style={styles.input}
              placeholder="Phone or Email"
              placeholderTextColor="#64748b"
              value={identifier}
              onChangeText={setIdentifier}
              autoCapitalize="none"
            />
          )}

          <TextInput
            style={styles.input}
            placeholder="Password"
            placeholderTextColor="#64748b"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />

          <Pressable style={styles.primaryBtn} onPress={handleAuth} disabled={loggingIn}>
            {loggingIn ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.primaryBtnText}>
                {mode === 'LOGIN' ? 'Sign In' : 'Create Profile'}
              </Text>
            )}
          </Pressable>

          <Pressable style={styles.googleBtn} onPress={handleGoogleSignIn} disabled={loggingIn}>
            <Text style={styles.googleBtnText}>Continue with Google</Text>
          </Pressable>

          <Pressable
            style={{ marginTop: 12, alignItems: 'center' }}
            onPress={() => setMode(mode === 'LOGIN' ? 'REGISTER' : 'LOGIN')}
          >
            <Text style={{ color: '#0C831F', fontWeight: '700', fontSize: 13 }}>
              {mode === 'LOGIN' ? 'New user? Create Profile' : 'Already have an account? Sign In'}
            </Text>
          </Pressable>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 20, paddingTop: 52, backgroundColor: '#ffffff' },
  brandBanner: { backgroundColor: '#F8CB46', borderRadius: 16, padding: 18, marginBottom: 20 },
  brandTitle: { fontSize: 28, fontWeight: '900', color: '#000000' },
  brandSub: { fontSize: 13, fontWeight: '700', color: '#1e293b', marginTop: 2 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a', marginBottom: 10 },
  locList: { gap: 10 },
  locCard: { backgroundColor: '#f0fdf4', borderRadius: 12, padding: 14, borderWidth: 1.5, borderColor: '#0C831F' },
  locText: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  locSub: { fontSize: 12, color: '#475569', marginTop: 2 },
  error: { backgroundColor: '#ffe4e6', color: '#9f1239', padding: 10, borderRadius: 8, marginBottom: 10 },
  input: { backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, padding: 12, marginBottom: 10, color: '#0f172a' },
  primaryBtn: { backgroundColor: '#0C831F', borderRadius: 10, padding: 14, alignItems: 'center', marginTop: 4 },
  primaryBtnText: { color: '#ffffff', fontWeight: '800', fontSize: 15 },
  googleBtn: { backgroundColor: '#1e293b', borderRadius: 10, padding: 14, alignItems: 'center', marginTop: 10 },
  googleBtnText: { color: '#ffffff', fontWeight: '800', fontSize: 14 },
});
