import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import FormField from '@/components/auth/form-field';
import { Card, FilledButton, PageScroll, ScreenHeader, sharedStyles } from '@/components/ui/kit';
import { Colors, Fonts } from '@/constants/theme';
import { validatePassword } from '@/data/auth/validation';
import { useAuth } from '@/contexts/auth-context';

export default function PasswordScreen(): React.JSX.Element {
  const { changeUserPassword } = useAuth();
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (): Promise<void> => {
    if (!oldPassword || !newPassword) {
      Alert.alert('Data belum lengkap', 'Isi password lama dan password baru.');
      return;
    }
    const passwordError = validatePassword(newPassword);
    if (passwordError) {
      Alert.alert('Password terlalu pendek', passwordError);
      return;
    }
    if (newPassword !== confirm) {
      Alert.alert('Konfirmasi tidak cocok', 'Ulangi password baru dengan benar.');
      return;
    }

    setSaving(true);
    try {
      await changeUserPassword(oldPassword, newPassword);
      Alert.alert('Berhasil', 'Password kamu sudah diperbarui.');
      router.back();
    } catch (caught) {
      Alert.alert('Gagal', caught instanceof Error ? caught.message : 'Coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Ubah Password"
        subtitle="Gunakan kombinasi yang mudah kamu ingat"
        onBack={() => router.back()}
      />
      <PageScroll>
        <Card style={sharedStyles.gap}>
          <FormField
            label="Password lama"
            value={oldPassword}
            onChangeText={setOldPassword}
            placeholder="Masukkan password lama"
            icon="lock-outline"
            secureTextEntry
          />
          <FormField
            label="Password baru"
            value={newPassword}
            onChangeText={setNewPassword}
            placeholder="Minimal 6 karakter"
            icon="lock"
            secureTextEntry
          />
          <FormField
            label="Ulangi password baru"
            value={confirm}
            onChangeText={setConfirm}
            placeholder="Ulangi password baru"
            icon="lock"
            secureTextEntry
            match={confirm.length > 0 && confirm === newPassword}
          />
          <Text style={styles.hint}>
            Setelah password berubah, sesi lain mungkin perlu masuk ulang.
          </Text>
        </Card>
        <FilledButton label="Perbarui Password" icon="lock-reset" loading={saving} onPress={() => void submit()} />
      </PageScroll>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  hint: { fontFamily: Fonts.body, fontSize: 11, color: Colors.onSurfaceVariant },
});
