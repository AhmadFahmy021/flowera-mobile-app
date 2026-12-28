import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback } from 'react';
import { Alert, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import {
  Card,
  EmptyState,
  ErrorBanner,
  LoadingView,
  PageScroll,
  Pill,
  ScreenHeader,
  sharedStyles,
} from '@/components/ui/kit';
import { Colors } from '@/constants/theme';
import { deleteUser, listUsers } from '@/data/admin';
import { useAsyncData } from '@/hooks/use-async-data';
import type { AdminUserRecord } from '@/types/models';

export default function AdminUsersScreen(): React.JSX.Element {
  const load = useCallback(() => listUsers(), []);
  const { data, loading, error, reload } = useAsyncData(load);
  const users = data ?? [];

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload])
  );

  const handleDelete = (user: AdminUserRecord): void => {
    Alert.alert('Hapus pengguna', `Hapus akun ${user.email}?`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await deleteUser(user.id);
              await reload();
            } catch (caught) {
              Alert.alert('Gagal menghapus', caught instanceof Error ? caught.message : 'Coba lagi.');
            }
          })();
        },
      },
    ]);
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Pengguna"
        subtitle={`${users.length} akun`}
        onBack={() => router.back()}
        right={
          <TouchableOpacity style={styles.addIcon} onPress={() => router.push('/admin/user/new')}>
            <MaterialIcons name="person-add" size={19} color={Colors.onPrimary} />
          </TouchableOpacity>
        }
      />
      <PageScroll refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void reload()} />}>
        {error ? <ErrorBanner message={error} onRetry={() => void reload()} /> : null}
        {loading && !data ? <LoadingView label="Memuat pengguna..." /> : null}
        {!loading && users.length === 0 ? (
          <EmptyState icon="people" title="Belum ada pengguna" message="Tambahkan akun pengguna pertama." />
        ) : null}

        {users.map((user) => (
          <Card key={user.id} style={styles.card}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={sharedStyles.strong}>{user.name}</Text>
              <Text style={sharedStyles.muted}>{user.email}</Text>
              <Text style={sharedStyles.muted}>{user.phone_number ?? 'Nomor HP belum diisi'}</Text>
              <View style={styles.badges}>
                <Pill label={user.admin ? 'Admin' : user.seller ? 'Penjual' : 'Pelanggan'} tone={user.admin ? 'primary' : user.seller ? 'success' : 'muted'} />
              </View>
            </View>
            <View style={styles.actions}>
              <TouchableOpacity onPress={() => router.push(`/admin/user/${user.id}`)}>
                <MaterialIcons name="edit" size={19} color={Colors.primary} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => handleDelete(user)}>
                <MaterialIcons name="delete-outline" size={19} color={Colors.error} />
              </TouchableOpacity>
            </View>
          </Card>
        ))}
      </PageScroll>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  addIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  badges: { flexDirection: 'row', gap: 6, marginTop: 4 },
  actions: { gap: 12, paddingHorizontal: 4 },
});
