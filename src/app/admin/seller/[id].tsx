import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import {
  Card,
  ErrorBanner,
  Field,
  FilledButton,
  LoadingView,
  PageScroll,
  ScreenHeader,
  sharedStyles,
} from '@/components/ui/kit';
import { Colors } from '@/constants/theme';
import { createSeller, getSeller, updateSeller } from '@/data/admin';
import { validatePassword } from '@/data/auth/validation';
import { useAsyncData } from '@/hooks/use-async-data';
import type { SellerRecord } from '@/types/models';

interface SellerForm {
  name: string;
  email: string;
  password: string;
  phone: string;
  storeName: string;
  storeAddress: string;
  storeType: string;
  storeDescription: string;
  city: string;
  province: string;
  cityName: string;
  district: string;
  subdistrict: string;
  zip: string;
}

const EMPTY: SellerForm = {
  name: '',
  email: '',
  password: '',
  phone: '',
  storeName: '',
  storeAddress: '',
  storeType: 'Toko Bunga',
  storeDescription: '',
  city: '',
  province: '',
  cityName: '',
  district: '',
  subdistrict: '',
  zip: '',
};

export default function AdminSellerFormScreen(): React.JSX.Element {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';
  const sellerId = Number(id);

  const load = useCallback(async (): Promise<SellerRecord | null> => {
    if (isNew) return null;
    return getSeller(sellerId);
  }, [isNew, sellerId]);
  const { data, loading, error, reload } = useAsyncData(load);
  const [draft, setDraft] = useState<Partial<SellerForm>>({});
  const [saving, setSaving] = useState(false);

  const form: SellerForm = {
    ...EMPTY,
    ...(data
      ? {
          name: data.user?.name ?? '',
          email: data.user?.email ?? '',
          phone: data.user?.phone_number ?? '',
          storeName: data.store?.name ?? '',
          storeAddress: data.store?.address ?? '',
          storeType: data.store?.type ?? 'Toko Bunga',
          storeDescription: data.store?.description ?? '',
          city: data.store?.city ?? '',
          province: data.store?.province_name ?? '',
          cityName: data.store?.city_name ?? '',
          district: data.store?.district_name ?? '',
          subdistrict: data.store?.subdistrict_name ?? '',
          zip: data.store?.zip_code ?? '',
        }
      : null),
    ...draft,
  };

  const set = (key: keyof SellerForm) => (value: string) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const save = async (): Promise<void> => {
    if (!form.name.trim() || !form.email.trim() || (isNew && !form.password.trim())) {
      Alert.alert('Data belum lengkap', 'Nama, email, dan password wajib diisi untuk seller baru.');
      return;
    }
    const passwordError = form.password.trim() ? validatePassword(form.password.trim()) : null;
    if (passwordError) {
      Alert.alert('Password terlalu pendek', passwordError);
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password.trim() || undefined,
        phone_number: form.phone.trim() || undefined,
        store_name: form.storeName.trim() || undefined,
        store_address: form.storeAddress.trim() || undefined,
        store_type: form.storeType.trim() || undefined,
        store_description: form.storeDescription.trim() || undefined,
        city: form.city.trim() || undefined,
        province_name: form.province.trim() || undefined,
        city_name: form.cityName.trim() || undefined,
        district_name: form.district.trim() || undefined,
        subdistrict_name: form.subdistrict.trim() || undefined,
        zip_code: form.zip.trim() || undefined,
      };
      if (isNew) await createSeller({ ...payload, password: form.password.trim() });
      else await updateSeller(sellerId, payload);
      router.back();
    } catch (caught) {
      Alert.alert('Gagal menyimpan', caught instanceof Error ? caught.message : 'Coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title={isNew ? 'Tambah Penjual' : 'Edit Penjual'}
        subtitle="Akun penjual dan detail toko"
        onBack={() => router.back()}
      />
      <PageScroll>
        {error ? <ErrorBanner message={error} onRetry={() => void reload()} /> : null}
        {loading && !isNew ? <LoadingView label="Memuat penjual..." /> : null}

        <Card style={sharedStyles.gap}>
          <Text style={sharedStyles.strong}>Akun penjual</Text>
          <Field label="Nama" value={form.name} onChangeText={set('name')} placeholder="Nama lengkap" />
          <Field label="Email" value={form.email} onChangeText={set('email')} placeholder="penjual@email.com" keyboardType="email-address" autoCapitalize="none" />
          <Field label="Nomor HP" value={form.phone} onChangeText={set('phone')} placeholder="08xxxxxxxxxx" keyboardType="phone-pad" />
          <Field
            label={isNew ? 'Password' : 'Password baru (opsional)'}
            value={form.password}
            onChangeText={set('password')}
            placeholder={isNew ? 'Minimal 8 karakter' : 'Kosongkan jika tidak diubah'}
            secureTextEntry
          />
        </Card>

        <Card style={sharedStyles.gap}>
          <Text style={sharedStyles.strong}>Toko</Text>
          <Field label="Nama toko" value={form.storeName} onChangeText={set('storeName')} placeholder="Bloom & Petals" />
          <Field label="Alamat toko" value={form.storeAddress} onChangeText={set('storeAddress')} placeholder="Alamat lengkap" multiline />
          <Field label="Jenis toko" value={form.storeType} onChangeText={set('storeType')} placeholder="Toko Bunga" />
          <Field label="Deskripsi toko" value={form.storeDescription} onChangeText={set('storeDescription')} placeholder="Deskripsi singkat" multiline />
          <Field label="Kota" value={form.city} onChangeText={set('city')} placeholder="Bandung" />
          <Field label="Provinsi" value={form.province} onChangeText={set('province')} placeholder="Jawa Barat" />
          <Field label="Kota/Kabupaten" value={form.cityName} onChangeText={set('cityName')} placeholder="Kota Bandung" />
          <Field label="Kecamatan" value={form.district} onChangeText={set('district')} placeholder="Coblong" />
          <Field label="Kelurahan/Desa" value={form.subdistrict} onChangeText={set('subdistrict')} placeholder="Dago" />
          <Field label="Kode pos" value={form.zip} onChangeText={set('zip')} placeholder="40135" keyboardType="number-pad" />
        </Card>

        <FilledButton label="Simpan" icon="save" loading={saving} onPress={() => void save()} />
      </PageScroll>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
});
