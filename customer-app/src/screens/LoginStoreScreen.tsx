import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { loginCustomer, resolveNearestStore } from '../api/customerApi';
import type { CustomerSession, Store } from '../types/customer';

interface LoginStoreScreenProps {
  onStoreAssigned: (store: Store) => void;
  onLoginSuccess: (session: CustomerSession) => void;
  onContinueAsGuest: () => void;
}

const LOCATION_PRESETS = [
  { label: 'Koramangala 4th Block', lat: 12.9345, lng: 77.6265 },
  { label: 'Indiranagar 100ft Rd', lat: 12.9718, lng: 77.6411 },
];

export function LoginStoreScreen({
  onStoreAssigned,
  onLoginSuccess,
  onContinueAsGuest,
}: LoginStoreScreenProps) {
  const [selectedLoc, setSelectedLoc] = useState(LOCATION_PRESETS[0]);
  const [resolving, setResolving] = useState(false);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const assignStoreAndProceed = async (nextAction: () => void) => {
    setError(null);
    setResolving(true);
    try {
      const store = await resolveNearestStore(selectedLoc.lat, selectedLoc.lng);
      onStoreAssigned(store);
      nextAction();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not resolve serviceable store');
    } finally {
      setResolving(false);
    }
  };

  const handleLogin = async () => {
    setError(null);
    setLoggingIn(true);
    try {
      const session = await loginCustomer(identifier.trim(), password);
      await assignStoreAndProceed(() => onLoginSuccess(session));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoggingIn(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.brandBanner}>
        <Text style={styles.brandTitle}>QuickKart</Text>
        <Text style={styles.brandSub}>Groceries in 10 minutes</Text>
      </View>

      <Text style={styles.sectionTitle}>1. Your Delivery Location</Text>
      <View style={styles.locList}>
        {LOCATION_PRESETS.map((loc) => (
          <Pressable
            key={loc.label}
            style={[styles.locCard, selectedLoc.label === loc.label && styles.locCardActive]}
            onPress={() => setSelectedLoc(loc)}
          >
            <Text style={styles.locText}>{loc.label}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.sectionTitle}>2. Sign In or Browse as Guest</Text>
      {error && <Text style={styles.error}>{error}</Text>}

      <TextInput
        style={styles.input}
        placeholder="Phone or Email"
        placeholderTextColor="#64748b"
        value={identifier}
        onChangeText={setIdentifier}
        autoCapitalize="none"
      />
      <TextInput
        style={styles.input}
        placeholder="Password"
        placeholderTextColor="#64748b"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />

      <Pressable style={styles.primaryBtn} onPress={handleLogin} disabled={loggingIn || resolving}>
        {loggingIn || resolving ? (
          <ActivityIndicator color="#ffffff" />
        ) : (
          <Text style={styles.primaryBtnText}>Sign In & Continue</Text>
        )}
      </Pressable>

      <Pressable
        style={styles.secondaryBtn}
        onPress={() => void assignStoreAndProceed(onContinueAsGuest)}
        disabled={resolving}
      >
        <Text style={styles.secondaryBtnText}>Browse as Guest</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 20, paddingTop: 52, backgroundColor: '#ffffff' },
  brandBanner: { backgroundColor: '#F8CB46', borderRadius: 16, padding: 18, marginBottom: 20 },
  brandTitle: { fontSize: 28, fontWeight: '900', color: '#000000' },
  brandSub: { fontSize: 13, fontWeight: '700', color: '#1e293b', marginTop: 2 },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: '#0f172a', marginTop: 8, marginBottom: 8 },
  locList: { gap: 8, marginBottom: 14 },
  locCard: { backgroundColor: '#f8fafc', borderRadius: 10, padding: 12, borderWidth: 1.5, borderColor: '#cbd5e1' },
  locCardActive: { borderColor: '#0C831F', backgroundColor: '#f0fdf4' },
  locText: { fontSize: 14, fontWeight: '700', color: '#0f172a' },
  error: { backgroundColor: '#ffe4e6', color: '#9f1239', padding: 10, borderRadius: 8, marginBottom: 10 },
  input: { backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, padding: 12, marginBottom: 10, color: '#0f172a' },
  primaryBtn: { backgroundColor: '#0C831F', borderRadius: 10, padding: 14, alignItems: 'center', marginTop: 4 },
  primaryBtnText: { color: '#ffffff', fontWeight: '800', fontSize: 15 },
  secondaryBtn: { backgroundColor: '#1e293b', borderRadius: 10, padding: 14, alignItems: 'center', marginTop: 10 },
  secondaryBtnText: { color: '#ffffff', fontWeight: '800', fontSize: 14 },
});
