import React, { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DeliveryDetailScreen } from './src/screens/DeliveryDetailScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import type { RiderAssignment, RiderSession } from './src/types/rider';

const SESSION_KEY = 'quickkart_rider_session';

export default function App() {
  const [session, setSession] = useState<RiderSession | null>(null);
  const [selectedAssignment, setSelectedAssignment] = useState<RiderAssignment | null>(null);
  const [showProfile, setShowProfile] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(SESSION_KEY)
      .then((raw) => {
        if (raw) setSession(JSON.parse(raw) as RiderSession);
      })
      .catch(() => {});
  }, []);

  const handleLoginSuccess = async (nextSession: RiderSession) => {
    setSession(nextSession);
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(nextSession)).catch(() => {});
  };

  const handleLogout = async () => {
    setSelectedAssignment(null);
    setSession(null);
    await AsyncStorage.removeItem(SESSION_KEY).catch(() => {});
  };

  if (!session) {
    return <LoginScreen onLoginSuccess={handleLoginSuccess} />;
  }

  if (selectedAssignment) {
    return (
      <DeliveryDetailScreen
        session={session}
        assignment={selectedAssignment}
        onBack={() => setSelectedAssignment(null)}
        onUpdated={(updated) => setSelectedAssignment(updated)}
      />
    );
  }

  if (showProfile) {
    return <ProfileScreen token={session.accessToken} onBack={() => setShowProfile(false)} />;
  }

  return (
    <HomeScreen
      session={session}
      onSelectAssignment={setSelectedAssignment}
      onOpenProfile={() => setShowProfile(true)}
      onLogout={handleLogout}
    />
  );
}
