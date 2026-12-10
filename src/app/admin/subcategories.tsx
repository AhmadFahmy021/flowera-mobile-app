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
import { Colors, Fonts, Radius } from '@/constants/theme';
import {
  createSubCategory,
  deleteSubCategory,
  listCategories,
  listSubCategories,
  updateSubCategory,
} from '@/data/admin';
import { useAsyncData } from '@/hooks/use-async-data';

export default function AdminSubCategoriesScreen(): React.JSX.Element {
  const load = useCallback(async () => {
    const [subs, categories] = await Promise.all([listSubCategories(), listCategories()]);
    return { subs, categories };
  }, []);
  const { data, loading, error, reload } = useAsyncData(load);

  const [title, setTitle] = useState('');
  const [parentId, setParentId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const categories = data?.categories ?? [];
  const subs = data?.subs ?? [];
  const activeParentId = parentId ?? categories[0]?.id ?? null;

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
    if (!title.trim() || !activeParentId) {
      Alert.alert('Data belum lengkap', 'Isi nama sub-kategori dan pilih kategori induk.');
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        await updateSubCategory(editingId, { title: title.trim(), sub_product_categories_id: activeParentId });
      } else {
        await createSubCategory({ title: title.trim(), sub_product_categories_id: activeParentId });
      }
      reset();
      await reload();
    } catch (caught) {
      Alert.alert('Gagal menyimpan', caught instanceof Error ? caught.message : 'Coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  const remove = (id: number): void => {
    Alert.alert('Hapus sub-kategori', 'Produk yang memakai sub-kategori ini bisa terdampak.', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await deleteSubCategory(id);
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
      <ScreenHeader title="Sub-kategori" onBack={() => router.back()} />
      <PageScroll refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void reload()} />}>
        {error ? <ErrorBanner message={error} onRetry={() => void reload()} /> : null}

        <Card style={sharedStyles.gap}>
          <Field
            label={editingId ? 'Ubah nama sub-kategori' : 'Sub-kategori baru'}
            value={title}
            onChangeText={setTitle}
            placeholder="Contoh: Bouquet Mawar"
          />
          <Text style={sharedStyles.strong}>Kategori induk</Text>
          <View style={styles.chips}>
            {categories.map((category) => {
              const active = category.id === activeParentId;
              return (
                <TouchableOpacity
                  key={category.id}
                  style={[styles.chip, active ? styles.chipActive : null]}
                  onPress={() => setParentId(category.id)}
                  activeOpacity={0.8}>
                  <Text style={[styles.chipText, active ? styles.chipTextActive : null]}>
                    {category.title}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <View style={styles.formActions}>
            {editingId ? <OutlineButton label="Batal" onPress={reset} /> : null}
            <FilledButton label={editingId ? 'Perbarui' : 'Tambah'} icon="save" loading={saving} onPress={() => void save()} />
          </View>
        </Card>

        {loading && !data ? <LoadingView label="Memuat sub-kategori..." /> : null}
        {subs.map((sub) => (
          <Card key={sub.id} style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{sub.title}</Text>
              <Text style={sharedStyles.muted}>
                {sub.product_categories?.title ?? 'Tanpa kategori'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => {
                setEditingId(sub.id);
                setTitle(sub.title);
                setParentId(sub.product_categories?.id ?? null);
              }}>
              <Text style={sharedStyles.link}>Ubah</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => remove(sub.id)}>
              <Text style={[sharedStyles.link, { color: Colors.error }]}>Hapus</Text>
            </TouchableOpacity>
          </Card>
        ))}
      </PageScroll>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
  },
  chipActive: { borderColor: Colors.primary, backgroundColor: Colors.primaryFixed },
  chipText: { fontFamily: Fonts.bodyMedium, fontSize: 11, color: Colors.onSurfaceVariant },
  chipTextActive: { color: Colors.primary },
  formActions: { flexDirection: 'row', gap: 8, justifyContent: 'flex-end' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  title: { fontFamily: Fonts.bodySemiBold, fontSize: 13, color: Colors.onSurface },
});
