import { router } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import {
  Card,
  DateField,
  ErrorBanner,
  Field,
  FilledButton,
  LoadingView,
  PageScroll,
  ScreenHeader,
  sharedStyles,
} from '@/components/ui/kit';
import { useAuth } from '@/contexts/auth-context';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { getProfile } from '@/data/account';
import { updateProfile } from '@/data/auth';
import { useAsyncData } from '@/hooks/use-async-data';
import { normalizeIsoDate } from '@/utils/date';

const GENDERS = ['Laki-laki', 'Perempuan', 'Lainnya'];

/** Batas atas tanggal lahir: hari ini (tidak ada tanggal lahir di masa depan). */
const TODAY = new Date();

export default function ProfileEditScreen(): React.JSX.Element {
  const { refreshProfile } = useAuth();
  const load = useCallback(() => getProfile(), []);
  const { data, loading, error, reload } = useAsyncData(load);

  const [draft, setDraft] = useState<{
    birthPlace?: string;
    birthDate?: string;
    gender?: string;
    phone?: string;
  }>({});
  const [saving, setSaving] = useState(false);
  const birthPlace = draft.birthPlace ?? data?.birth_place ?? '';
  const birthDate = draft.birthDate ?? normalizeIsoDate(data?.birth_date);
  const gender = draft.gender ?? data?.gender ?? '';
  const phone = draft.phone ?? data?.no_hp ?? '';

  const save = async (): Promise<void> => {
    setSaving(true);
    try {
      await updateProfile({
        birth_place: birthPlace.trim() || undefined,
        // `birthDate` sudah `YYYY-MM-DD`; melewati `new Date()` akan menggeser
        // hari di zona waktu barat karena string tanpa zona dibaca sebagai UTC.
        birth_date: birthDate || undefined,
        no_hp: phone.trim() || undefined,
      });
      await refreshProfile();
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
        title="Edit Profil"
        subtitle="Data diri untuk kebutuhan pengiriman"
        onBack={() => router.back()}
      />
      <PageScroll>
        {error ? <ErrorBanner message={error} onRetry={() => void reload()} /> : null}
        {loading && !data ? <LoadingView label="Memuat profil..." /> : null}

        <Card style={sharedStyles.gap}>
          <Field
            label="Tempat lahir"
            value={birthPlace}
            onChangeText={(birthPlace) => setDraft((current) => ({ ...current, birthPlace }))}
            placeholder="Contoh: Bandung"
          />
          <DateField
            label="Tanggal lahir"
            value={birthDate}
            maximumDate={TODAY}
            hint={birthDate ? 'Ketuk untuk mengubah tanggal' : 'Ketuk untuk memilih tanggal'}
            onChange={(birthDate) => setDraft((current) => ({ ...current, birthDate }))}
          />
          <Field
            label="Nomor HP"
            value={phone}
            onChangeText={(phone) => setDraft((current) => ({ ...current, phone }))}
            placeholder="08xxxxxxxxxx"
            keyboardType="phone-pad"
            hint="Nomor ini tampil di halaman profil kamu"
          />

          <Text style={sharedStyles.strong}>Jenis kelamin</Text>
          <View style={styles.genderRow}>
            {GENDERS.map((option) => {
              const active = option === gender;
              return (
                <TouchableOpacity
                  key={option}
                  style={[styles.gender, active ? styles.genderActive : null]}
                  onPress={() =>
                    setDraft((current) => ({ ...current, gender: active ? '' : option }))
                  }
                  activeOpacity={0.8}>
                  <Text style={[styles.genderText, active ? styles.genderTextActive : null]}>
                    {option}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Card>

        <FilledButton label="Simpan Perubahan" icon="save" loading={saving} onPress={() => void save()} />
      </PageScroll>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  genderRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  gender: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
  },
  genderActive: { borderColor: Colors.primary, backgroundColor: Colors.primaryFixed },
  genderText: { fontFamily: Fonts.bodyMedium, fontSize: 12, color: Colors.onSurfaceVariant },
  genderTextActive: { color: Colors.primary },
});
