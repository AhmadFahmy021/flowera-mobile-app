import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import {
  Card,
  Divider,
  ErrorBanner,
  Field,
  FilledButton,
  LoadingView,
  OutlineButton,
  PageScroll,
  ScreenHeader,
  SelectField,
  sharedStyles,
} from '@/components/ui/kit';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { createAddress, getAddress, searchDestinations, updateAddress } from '@/data/account';
import { useRegionCascade } from '@/hooks/use-region-cascade';
import { useAsyncData } from '@/hooks/use-async-data';
import type { AddressInput, ShippingDestination } from '@/types/models';

const EMPTY: AddressInput = {
  nama_penerima: '',
  no_hp: '',
  address: '',
  note: '',
  province_name: '',
  city_name: '',
  district_name: '',
  subdistrict_name: '',
  zip_code: '',
  subdistrict_id: '',
};

export default function AddressFormScreen(): React.JSX.Element {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new' || !id;
  const addressId = Number(id);

  const load = useCallback(async () => (isNew ? null : getAddress(addressId)), [isNew, addressId]);
  const { data, loading, error, reload } = useAsyncData(load);

  const [draft, setDraft] = useState<Partial<AddressInput>>({});
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ShippingDestination[]>([]);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);

  const form: AddressInput = {
    ...EMPTY,
    ...(data
      ? {
          nama_penerima: data.nama_penerima ?? '',
          no_hp: data.no_hp ?? '',
          address: data.address ?? '',
          note: data.note ?? '',
          province_name: data.province_name ?? '',
          city_name: data.city_name ?? '',
          district_name: data.district_name ?? '',
          subdistrict_name: data.subdistrict_name ?? '',
          zip_code: data.zip_code ?? '',
          subdistrict_id: data.subdistrict_id ?? '',
        }
      : null),
    ...draft,
  };

  const regions = useRegionCascade(form, (patch) =>
    setDraft((current) => ({ ...current, ...patch }))
  );

  const set = (key: keyof AddressInput) => (value: string) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const runSearch = async (): Promise<void> => {
    if (query.trim().length < 3) {
      Alert.alert('Cari lokasi', 'Masukkan minimal 3 karakter nama kecamatan atau kota.');
      return;
    }
    setSearching(true);
    try {
      setResults(await searchDestinations(query.trim()));
    } catch (caught) {
      Alert.alert('Gagal mencari', caught instanceof Error ? caught.message : 'Coba lagi.');
    } finally {
      setSearching(false);
    }
  };

  const chooseDestination = (destination: ShippingDestination): void => {
    setDraft((current) => ({
      ...current,
      province_name: destination.province_name,
      city_name: destination.city_name,
      district_name: destination.district_name,
      subdistrict_name: destination.subdistrict_name,
      zip_code: destination.zip_code,
      subdistrict_id: String(destination.id),
    }));
    setResults([]);
    setQuery('');
  };

  const save = async (): Promise<void> => {
    if (!form.nama_penerima.trim() || !form.no_hp.trim() || !form.address.trim()) {
      Alert.alert('Data belum lengkap', 'Nama penerima, nomor HP, dan alamat wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      const payload: AddressInput = {
        ...form,
        note: form.note?.trim() || undefined,
      };
      if (isNew) await createAddress(payload);
      else await updateAddress(addressId, payload);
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
        title={isNew ? 'Tambah Alamat' : 'Ubah Alamat'}
        subtitle="Lengkapi detail penerima dan wilayah"
        onBack={() => router.back()}
      />
      <PageScroll>
        {error ? <ErrorBanner message={error} onRetry={() => void reload()} /> : null}
        {loading && !isNew ? <LoadingView label="Memuat alamat..." /> : null}

        <Card style={sharedStyles.gap}>
          <Field
            label="Nama penerima"
            value={form.nama_penerima}
            onChangeText={set('nama_penerima')}
            placeholder="Nama lengkap penerima"
          />
          <Field
            label="Nomor HP"
            value={form.no_hp}
            onChangeText={set('no_hp')}
            placeholder="08xxxxxxxxxx"
            keyboardType="phone-pad"
          />
          <Field
            label="Alamat lengkap"
            value={form.address}
            onChangeText={set('address')}
            placeholder="Nama jalan, nomor rumah, RT/RW, patokan"
            multiline
          />
          <Field
            label="Catatan kurir (opsional)"
            value={form.note ?? ''}
            onChangeText={set('note')}
            placeholder="Contoh: titip ke pos keamanan"
          />
        </Card>

        <Card style={sharedStyles.gap}>
          <Text style={sharedStyles.strong}>Wilayah pengiriman</Text>
          <Text style={sharedStyles.muted}>
            Pilih wilayah berurutan lalu isi kode pos. Ongkir dihitung dari kode pos.
          </Text>
          <View style={styles.searchRow}>
            <View style={{ flex: 1 }}>
              <Field
                label="Cari kecamatan/kota"
                value={query}
                onChangeText={setQuery}
                placeholder="Contoh: Coblong, Bandung"
                onSubmitEditing={() => void runSearch()}
              />
            </View>
            <TouchableOpacity
              style={styles.searchButton}
              onPress={() => void runSearch()}
              disabled={searching}>
              <MaterialIcons name="search" size={20} color={Colors.onPrimary} />
            </TouchableOpacity>
          </View>

          {searching ? <LoadingView label="Mencari wilayah..." /> : null}
          {results.map((destination) => (
            <TouchableOpacity
              key={destination.id}
              style={styles.result}
              onPress={() => chooseDestination(destination)}
              activeOpacity={0.8}>
              <MaterialIcons name="place" size={18} color={Colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.resultLabel}>{destination.label}</Text>
                <Text style={sharedStyles.muted}>Kode pos {destination.zip_code}</Text>
              </View>
            </TouchableOpacity>
          ))}

          <Divider />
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
            onSelect={regions.selectCity}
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
            onSelect={(option) => {
              regions.selectVillage(option);
              setDraft((current) => ({
                ...current,
                subdistrict_name: option.name,
                subdistrict_id: option.id,
              }));
            }}
          />
          {regions.error ? <Text style={sharedStyles.muted}>{regions.error}</Text> : null}
          <Field
            label="Kode pos"
            value={form.zip_code ?? ''}
            onChangeText={set('zip_code')}
            placeholder="40132"
            keyboardType="number-pad"
          />
        </Card>

        <FilledButton label="Simpan Alamat" icon="save" loading={saving} onPress={() => void save()} />
        {!isNew ? (
          <OutlineButton
            label="Batal"
            onPress={() => router.back()}
          />
        ) : null}
      </PageScroll>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  searchRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  searchButton: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    borderRadius: Radius.md,
  },
  resultLabel: { fontFamily: Fonts.bodyMedium, fontSize: 12, color: Colors.onSurface },
});
