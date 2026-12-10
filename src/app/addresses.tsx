import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback } from 'react';
import { Alert, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import {
  Card,
  EmptyState,
  ErrorBanner,
  LoadingView,
  OutlineButton,
  PageScroll,
  ScreenHeader,
  sharedStyles,
} from '@/components/ui/kit';
import { Colors, Fonts } from '@/constants/theme';
import { deleteAddress, listAddresses } from '@/data/account';
import { useAsyncData } from '@/hooks/use-async-data';
import type { Address } from '@/types/models';

export default function AddressesScreen(): React.JSX.Element {
  const load = useCallback(() => listAddresses(), []);
  const { data, loading, error, reload } = useAsyncData(load);
  const addresses = data ?? [];

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload])
  );

  const handleDelete = (address: Address): void => {
    Alert.alert('Hapus alamat', `Hapus alamat untuk ${address.nama_penerima}?`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await deleteAddress(address.id);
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
        title="Alamat Pengiriman"
        subtitle={`${addresses.length} alamat tersimpan`}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/profile'))}
      />
      <PageScroll refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void reload()} />}>
        {error ? <ErrorBanner message={error} onRetry={() => void reload()} /> : null}
        {loading && !data ? <LoadingView label="Memuat alamat..." /> : null}

        {!loading && addresses.length === 0 ? (
          <EmptyState
            icon="location-on"
            title="Belum ada alamat"
            message="Tambahkan alamat pengiriman agar kamu bisa checkout dan menghitung ongkos kirim."
          />
        ) : null}

        {addresses.map((address) => (
          <Card key={address.id} style={sharedStyles.gap}>
            <View style={sharedStyles.between}>
              <Text style={styles.name}>{address.nama_penerima}</Text>
              <Text style={sharedStyles.muted}>{address.no_hp}</Text>
            </View>
            <Text style={sharedStyles.body}>{addressLine(address)}</Text>
            {address.label ? <Text style={styles.label}>{address.label}</Text> : null}
            {address.note ? <Text style={sharedStyles.muted}>Catatan: {address.note}</Text> : null}
            <View style={styles.actions}>
              <TouchableOpacity
                style={styles.action}
                onPress={() => router.push(`/address/${address.id}`)}>
                <MaterialIcons name="edit" size={16} color={Colors.primary} />
                <Text style={sharedStyles.link}>Ubah</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.action} onPress={() => handleDelete(address)}>
                <MaterialIcons name="delete-outline" size={16} color={Colors.error} />
                <Text style={[sharedStyles.link, { color: Colors.error }]}>Hapus</Text>
              </TouchableOpacity>
            </View>
          </Card>
        ))}

        <OutlineButton
          label="Tambah Alamat"
          icon="add-location"
          onPress={() => router.push('/address/new')}
        />
      </PageScroll>
    </View>
  );
}

function addressLine(address: Address): string {
  return [
    address.address,
    address.subdistrict_name,
    address.district_name,
    address.city_name,
    address.province_name,
    address.zip_code,
  ]
    .filter(Boolean)
    .join(', ');
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  name: { fontFamily: Fonts.bodySemiBold, fontSize: 14, color: Colors.onSurface },
  label: {
    alignSelf: 'flex-start',
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10,
    color: Colors.primary,
    backgroundColor: Colors.primaryFixed,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  actions: { flexDirection: 'row', gap: 18, marginTop: 2 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
