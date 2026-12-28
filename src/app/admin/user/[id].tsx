import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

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
import { createUser, getUser, updateUser } from '@/data/admin';
import { validatePassword } from '@/data/auth/validation';
import { useAsyncData } from '@/hooks/use-async-data';

export default function AdminUserFormScreen(): React.JSX.Element {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';
  const userId = Number(id);

  const load = useCallback(async () => (isNew ? null : getUser(userId)), [isNew, userId]);
  const { data, loading, error, reload } = useAsyncData(load);

  const [draft, setDraft] = useState<{
    name?: string;
    email?: string;
    phone?: string;
    password?: string;
  }>({});
  const [saving, setSaving] = useState(false);
  const name = draft.name ?? data?.name ?? '';
  const email = draft.email ?? data?.email ?? '';
  const phone = draft.phone ?? data?.phone_number ?? '';
  const password = draft.password ?? '';

  const save = async (): Promise<void> => {
    if (!name.trim() || !email.trim() || (isNew && !password.trim())) {
      Alert.alert('Data belum lengkap', 'Nama, email, dan password wajib diisi untuk akun baru.');
      return;
    }
    const passwordError = password.trim() ? validatePassword(password.trim()) : null;
    if (passwordError) {
      Alert.alert('Password terlalu pendek', passwordError);
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone_number: phone.trim() || undefined,
        password: password.trim() || undefined,
      };
      if (isNew) await createUser({ ...payload, password: password.trim() });
      else await updateUser(userId, payload);
      router.back();
    } catch (caught) {
      Alert.alert('Gagal menyimpan', caught instanceof Error ? caught.message : 'Coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader title={isNew ? 'Tambah Pengguna' : 'Edit Pengguna'} onBack={() => router.back()} />
      <PageScroll>
        {error ? <ErrorBanner message={error} onRetry={() => void reload()} /> : null}
        {loading && !isNew ? <LoadingView label="Memuat pengguna..." /> : null}
        <Card style={sharedStyles.gap}>
          <Field label="Nama" value={name} onChangeText={(name) => setDraft((current) => ({ ...current, name }))} placeholder="Nama lengkap" />
          <Field
            label="Email"
            value={email}
            onChangeText={(email) => setDraft((current) => ({ ...current, email }))}
            placeholder="nama@email.com"
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <Field
            label="Nomor HP"
            value={phone}
            onChangeText={(phone) => setDraft((current) => ({ ...current, phone }))}
            placeholder="08xxxxxxxxxx"
            keyboardType="phone-pad"
          />
          <Field
            label={isNew ? 'Password' : 'Password baru (opsional)'}
            value={password}
            onChangeText={(password) => setDraft((current) => ({ ...current, password }))}
            placeholder={isNew ? 'Minimal 8 karakter' : 'Kosongkan jika tidak diubah'}
            secureTextEntry
          />
        </Card>
        <FilledButton label="Simpan" icon="save" loading={saving} onPress={() => void save()} />
      </PageScroll>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
});
