import React, { useContext } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { AuthContext } from '@/context/AuthContext';
import { GymContext } from '@/context/GymContext';
import { Accent, Ground } from '@/constants/design';

/**
 * Covers the app while the saved session (token, current gym) is still being
 * read from storage.
 *
 * Without it, every screen renders first with no user and no gym, and shows its
 * guard message ("Access denied", "select a gym") before the real screen
 * appears. An overlay rather than a swap, so the navigator stays mounted and
 * routing is untouched.
 */
export function SessionGate() {
  const auth = useContext(AuthContext);
  const gym = useContext(GymContext);
  if (!auth?.isLoading && !gym?.isLoading) return null;

  return (
    <View testID="session-gate" style={styles.cover}>
      <ActivityIndicator size="large" color={Accent.base} />
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1000,
    backgroundColor: Ground.base,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
