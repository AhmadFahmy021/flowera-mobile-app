import { router } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import {
  Card,
  ErrorBanner,
  Field,
  FilledButton,
  ImagePickerField,
  LoadingView,
  PageScroll,
  ScreenHeader,
  SelectField,
  sharedStyles,
} from '@/components/ui/kit';
import { Colors, Fonts } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { createStore, getStore, updateStore, uploadStoreLogo } from '@/data/seller';
import { useAsyncData } from '@/hooks/use-async-data';
import { ApiError } from '@/lib/api-client';
import { useRegionCascade } from '@/hooks/use-region-cascade';
import type { StoreRecord } from '@/types/models';

interface StoreForm {
  name: string;
  address: string;
  type: string;
  description: string;
  city: string;
  phoneNumber: string;
  province_name: string;
  city_name: string;
  district_name: string;
  subdistrict_name: string;
  zip_code: string;
}

const EMPTY: StoreForm = {
  name: '',
  address: '',
  type: 'Toko Bunga',
  description: '',
  city: '',
  phoneNumber: '',
  province_name: '',
  city_name: '',
  district_name: '',
  subdistrict_name: '',
  zip_code: '',
};

export default function StoreFormScreen(): React.JSX.Element {
  const { refreshSession } = useAuth();
  const load = useCallback(async (): Promise<StoreRecord | null> => {
    try {
      return await getStore();
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 404) return null;
      throw caught;
    }
  }, []);
  const { data: store, loading, error, reload } = useAsyncData(load);

  const [draft, setDraft] = useState<Partial<StoreForm>>({});
  const [logoUri, setLogoUri] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const form: StoreForm = {
    ...EMPTY,
    ...(store
      ? {
          name: store.name ?? '',
          address: store.address ?? '',
          type: store.type ?? 'Toko Bunga',
          description: store.description ?? '',
          city: store.city ?? store.city_name ?? '',
          phoneNumber: store.phoneNumber ?? '',
          province_name: store.province_name ?? '',
          city_name: store.city_name ?? '',
          district_name: store.district_name ?? '',
          subdistrict_name: store.subdistrict_name ?? '',
          zip_code: store.zip_code ?? '',
        }
      : null),
    ...draft,
  };

  const set = (key: keyof StoreForm) => (value: string) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const regions = useRegionCascade(form, (patch) =>
    setDraft((current) => ({ ...current, ...patch }))
  );

  const save = async (): Promise<void> => {
    if (!form.name.trim() || !form.address.trim() || !form.city.trim() || !form.phoneNumber.trim()) {
      Alert.alert('Data belum lengkap', 'Nama toko, alamat, kota, dan nomor HP wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        address: form.address.trim(),
        type: form.type.trim() || 'Toko Bunga',
        description: form.description.trim() || 'Toko bunga Flowera.',
        city: form.city.trim(),
        phoneNumber: form.phoneNumber.trim(),
        province_name: form.province_name.trim() || undefined,
        city_name: form.city_name.trim() || undefined,
        district_name: form.district_name.trim() || undefined,
        subdistrict_name: form.subdistrict_name.trim() || undefined,
        subdistrict_id: regions.villageId ?? undefined,
        zip_code: form.zip_code.trim() || undefined,
      };

      if (store) await updateStore(payload);
      else await createStore(payload);
      if (logoUri) await uploadStoreLogo(logoUri);

      if (!store) {
        try {
          await refreshSession();
        } catch {
          // Store creation already succeeded; role claims refresh on next login.
        }
      }
      router.replace('/seller');
    } catch (caught) {
      Alert.alert('Gagal menyimpan toko', caught instanceof Error ? caught.message : 'Coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title={store ? 'Pengaturan Toko' : 'Buat Toko'}
        subtitle={store ? store.name : 'Mulai berjualan di Flowera'}
        onBack={() => router.back()}
      />
      <PageScroll>
        {error ? <ErrorBanner message={error} onRetry={() => void reload()} /> : null}
        {loading && !store ? <LoadingView label="Memuat toko..." /> : null}

        <Card style={sharedStyles.gap}>
          <ImagePickerField label="Logo toko" uri={logoUri} onChange={setLogoUri} />
          <Text style={styles.hint}>
            {store?.logo ? 'Logo baru akan menggantikan logo lama.' : 'Format JPG/PNG, maksimal 2 MB.'}
          </Text>
          <Field label="Nama toko" value={form.name} onChangeText={set('name')} placeholder="Contoh: Bloom & Petals" />
          <Field
            label="Jenis toko"
            value={form.type}
            onChangeText={set('type')}
            placeholder="Toko Bunga"
          />
          <Field
            label="Alamat toko"
            value={form.address}
            onChangeText={set('address')}
            placeholder="Alamat lengkap toko"
            multiline
          />
          <Field
            label="Deskripsi"
            value={form.description}
            onChangeText={set('description')}
            placeholder="Ceritakan keunggulan toko kamu"
            multiline
          />
          <Field
            label="Nomor HP toko"
            value={form.phoneNumber}
            onChangeText={set('phoneNumber')}
            placeholder="08xxxxxxxxxx"
            keyboardType="phone-pad"
          />
          <Field label="Kota" value={form.city} onChangeText={set('city')} placeholder="Bandung" />
        </Card>

        <Card style={sharedStyles.gap}>
          <Text style={sharedStyles.strong}>Wilayah toko (opsional)</Text>
          <Text style={sharedStyles.muted}>
            Pilih wilayah berurutan lalu isi kode pos. Ongkir dihitung dari kode pos toko.
          </Text>
          <SelectField
            label="Provinsi"
            value={form.province_name}
            options={regions.provinces}
            loading={regions.loading.provinces}
            onSelect={regions.selectProvince}
          />
          <SelectField
            label="Kota/Kabupaten"
            value={form.city_name}
            options={regions.cities}
            loading={regions.loading.cities}
            disabled={!form.province_name}
            onSelect={(option) => {
              regions.selectCity(option);
              setDraft((current) => ({ ...current, city: option.name }));
            }}
          />
          <SelectField
            label="Kecamatan"
            value={form.district_name}
            options={regions.districts}
            loading={regions.loading.districts}
            disabled={!form.city_name}
            onSelect={regions.selectDistrict}
          />
          <SelectField
            label="Kelurahan/Desa"
            value={form.subdistrict_name}
            options={regions.villages}
            loading={regions.loading.villages}
            disabled={!form.district_name}
            onSelect={regions.selectVillage}
          />
          {regions.error ? <Text style={sharedStyles.muted}>{regions.error}</Text> : null}
          <Field
            label="Kode pos"
            value={form.zip_code}
            onChangeText={set('zip_code')}
            placeholder="40135"
            keyboardType="number-pad"
          />
        </Card>

        <FilledButton
          label={store ? 'Simpan Perubahan' : 'Buat Toko'}
          icon="storefront"
          loading={saving}
          onPress={() => void save()}
        />
      </PageScroll>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  hint: { fontFamily: Fonts.body, fontSize: 11, color: Colors.onSurfaceVariant },
});
