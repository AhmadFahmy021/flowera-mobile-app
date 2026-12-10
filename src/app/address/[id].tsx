import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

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
import { MapPicker } from '@/components/ui/map-picker';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { createAddress, getAddress, searchDestinations, updateAddress } from '@/data/account';
import {
  currentPointOrNull,
  locatedAddressPatch,
  locateAddress,
  LocationError,
  resolveCoordinates,
  type Coordinates,
} from '@/data/location';
import { resolveRegions } from '@/data/regions';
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
  /** Label proses yang sedang berjalan; `null` berarti tombol bisa ditekan. */
  const [busy, setBusy] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  /** Titik awal peta; dibekukan saat peta dibuka supaya dokumen tidak dimuat ulang. */
  const [mapCenter, setMapCenter] = useState<Coordinates | null>(null);
  /** Titik yang terakhir dipakai, untuk membuka peta kembali di tempat yang sama. */
  const [lastPoint, setLastPoint] = useState<Coordinates | null>(null);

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

  /**
   * Memakai satu hasil pencarian kurir.
   *
   * Data kurir dan daftar wilayah memakai ejaan berbeda ("BANDUNG" vs "Kota
   * Bandung"), jadi nama kurir ditulis dulu supaya form langsung berubah, lalu
   * diselaraskan ke nama kanonik daftar wilayah. Tanpa penyelarasan, dropdown
   * tidak punya opsi yang cocok dan tampak kosong walaupun form sudah terisi.
   * Id kelurahan selalu diambil dari daftar wilayah, sama seperti pilihan manual.
   */
  const chooseDestination = async (destination: ShippingDestination): Promise<void> => {
    setResults([]);
    setQuery('');
    setDraft((current) => ({
      ...current,
      province_name: destination.province_name,
      city_name: destination.city_name,
      district_name: destination.district_name,
      subdistrict_name: destination.subdistrict_name,
      zip_code: destination.zip_code,
      subdistrict_id: '',
    }));

    setBusy('Menyelaraskan wilayah...');
    try {
      const resolved = await resolveRegions({
        province: destination.province_name,
        city: destination.city_name,
        district: destination.district_name,
        village: destination.subdistrict_name,
      });
      setDraft((current) => ({ ...current, ...resolved }));
    } catch {
      // Nama kurir tetap dipakai; pengguna bisa memilih ulang dari dropdown.
    } finally {
      setBusy(null);
    }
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

  /**
   * Menulis satu titik hasil geocode ke form.
   *
   * Semua field wilayah ditulis sekaligus dari satu hasil, supaya dropdown
   * tidak pernah menampilkan campuran dua sumber (mis. kota dari peta dan
   * kelurahan dari pencarian lama).
   */
  const applyPoint = async (point: Coordinates): Promise<void> => {
    const located = await resolveCoordinates(point);
    setDraft((current) => ({ ...current, ...locatedAddressPatch(located) }));
    setLastPoint(point);
    setResults([]);
    setQuery('');

    const { regions } = located;
    const filled = [
      regions.province_name,
      regions.city_name,
      regions.district_name,
      regions.subdistrict_name,
    ].filter(Boolean);

    Alert.alert(
      'Alamat terisi',
      filled.length > 0
        ? [located.address, filled.join(' / '), located.zipCode ? `Kode pos ${located.zipCode}` : null]
            .filter(Boolean)
            .join('\n')
        : `${located.address}\nWilayah tidak dikenali. Pilih provinsi sampai kelurahan secara manual.`
    );
  };

  /** Alamat dari posisi sekarang. */
  const fillFromCurrentLocation = async (): Promise<void> => {
    setBusy('Mengambil lokasi...');
    try {
      const located = await locateAddress();
      setDraft((current) => ({ ...current, ...locatedAddressPatch(located) }));
      setLastPoint(located.coordinates);
      setResults([]);
      setQuery('');

      const { regions } = located;
      const filled = [
        regions.province_name,
        regions.city_name,
        regions.district_name,
        regions.subdistrict_name,
      ].filter(Boolean);

      Alert.alert(
        'Alamat terisi',
        filled.length > 0
          ? [located.address, filled.join(' / '), located.zipCode ? `Kode pos ${located.zipCode}` : null]
              .filter(Boolean)
              .join('\n')
          : `${located.address}\nWilayah tidak dikenali. Pilih provinsi sampai kelurahan secara manual.`
      );
    } catch (caught) {
      Alert.alert(
        'Lokasi gagal dipakai',
        caught instanceof LocationError || caught instanceof Error
          ? caught.message
          : 'Coba lagi.'
      );
    } finally {
      setBusy(null);
    }
  };

  /**
   * Membuka peta di titik terakhir, atau di sekitar pengguna.
   *
   * Titik pusat dibekukan selama peta tampil: dokumen peta dimuat ulang setiap
   * `center` berubah, dan pusat yang bergerak sendiri akan menghapus titik yang
   * sedang dipilih pengguna.
   */
  const openMap = async (): Promise<void> => {
    if (lastPoint) {
      setMapCenter(lastPoint);
      setMapOpen(true);
      return;
    }

    setBusy('Menyiapkan peta...');
    try {
      setMapCenter(await currentPointOrNull());
      setMapOpen(true);
    } finally {
      setBusy(null);
    }
  };

  const pickOnMap = async (point: Coordinates): Promise<void> => {
    setMapOpen(false);
    setBusy('Mengisi alamat...');
    try {
      await applyPoint(point);
    } catch (caught) {
      Alert.alert(
        'Alamat gagal diisi',
        caught instanceof Error ? caught.message : 'Coba lagi.'
      );
    } finally {
      setBusy(null);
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
          {/*
            Dua cara mengisi wilayah: dari posisi sekarang, atau dengan menunjuk
            titik di peta. Keduanya melewati reverse geocode yang sama, jadi hasil
            yang masuk ke form selalu berbentuk sama.
          */}
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[styles.actionButton, busy ? styles.actionBusy : null]}
              onPress={() => void fillFromCurrentLocation()}
              disabled={Boolean(busy)}
              activeOpacity={0.8}>
              {busy === 'Mengambil lokasi...' ? (
                <ActivityIndicator size="small" color={Colors.primary} />
              ) : (
                <MaterialIcons name="my-location" size={18} color={Colors.primary} />
              )}
              <Text style={styles.actionLabel}>Lokasi saat ini</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionButton, busy ? styles.actionBusy : null]}
              onPress={() => void openMap()}
              disabled={Boolean(busy)}
              activeOpacity={0.8}>
              <MaterialIcons name="map" size={18} color={Colors.primary} />
              <Text style={styles.actionLabel}>Pilih lewat peta</Text>
            </TouchableOpacity>
          </View>
          {busy ? <LoadingView label={busy} /> : null}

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
              onPress={() => void chooseDestination(destination)}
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

      <MapPicker
        visible={mapOpen}
        center={mapCenter}
        confirmLabel="Pakai titik ini"
        hint="Geser pin atau ketuk peta untuk menandai alamat pengiriman."
        onCancel={() => setMapOpen(false)}
        onConfirm={(point) => void pickOnMap(point)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  actionRow: { flexDirection: 'row', gap: 8 },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryContainer,
  },
  actionBusy: { opacity: 0.6 },
  actionLabel: { fontFamily: Fonts.bodySemiBold, fontSize: 12, color: Colors.primary },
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
