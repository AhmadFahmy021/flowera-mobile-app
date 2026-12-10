import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Alert, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import {
  Card,
  ErrorBanner,
  Field,
  FilledButton,
  LoadingView,
  OutlineButton,
  PageScroll,
  ScreenHeader,
  sharedStyles,
} from '@/components/ui/kit';
import { Colors, Fonts } from '@/constants/theme';
import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
} from '@/data/admin';
import { useAsyncData } from '@/hooks/use-async-data';

export default function AdminCategoriesScreen(): React.JSX.Element {
  const load = useCallback(() => listCategories(), []);
  const { data, loading, error, reload } = useAsyncData(load);
  const categories = data ?? [];

  const [title, setTitle] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload])
  );

  const reset = (): void => {
    setTitle('');
    setEditingId(null);
  };

  const save = async (): Promise<void> => {
    if (!title.trim()) {
      Alert.alert('Nama kategori', 'Isi nama kategori terlebih dahulu.');
      return;
    }
    setSaving(true);
    try {
      if (editingId) await updateCategory(editingId, title.trim());
      else await createCategory(title.trim());
      reset();
      await reload();
    } catch (caught) {
      Alert.alert('Gagal menyimpan', caught instanceof Error ? caught.message : 'Coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  const remove = (id: number): void => {
    Alert.alert('Hapus kategori', 'Kategori yang masih memiliki sub-kategori bisa gagal dihapus.', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await deleteCategory(id);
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
      <ScreenHeader title="Kategori Produk" onBack={() => router.back()} />
      <PageScroll refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void reload()} />}>
        {error ? <ErrorBanner message={error} onRetry={() => void reload()} /> : null}

        <Card style={sharedStyles.gap}>
          <Field
            label={editingId ? 'Ubah nama kategori' : 'Kategori baru'}
            value={title}
            onChangeText={setTitle}
            placeholder="Contoh: Bouquet Bunga"
          />
          <View style={styles.formActions}>
            {editingId ? <OutlineButton label="Batal" onPress={reset} /> : null}
            <FilledButton label={editingId ? 'Perbarui' : 'Tambah'} icon="save" loading={saving} onPress={() => void save()} />
          </View>
        </Card>

        {loading && !data ? <LoadingView label="Memuat kategori..." /> : null}
        {categories.map((category) => (
          <Card key={category.id} style={styles.row}>
            <MaterialIcons name="category" size={20} color={Colors.primary} />
            <Text style={styles.title}>{category.title}</Text>
            <TouchableOpacity
              onPress={() => {
                setEditingId(category.id);
                setTitle(category.title);
              }}>
              <MaterialIcons name="edit" size={19} color={Colors.primary} />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => remove(category.id)}>
              <MaterialIcons name="delete-outline" size={19} color={Colors.error} />
            </TouchableOpacity>
          </Card>
        ))}
      </PageScroll>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  formActions: { flexDirection: 'row', gap: 8, justifyContent: 'flex-end' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
  title: { flex: 1, fontFamily: Fonts.bodySemiBold, fontSize: 13, color: Colors.onSurface },
});
