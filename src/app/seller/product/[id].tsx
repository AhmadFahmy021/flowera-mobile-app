import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Alert, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';

import {
  Card,
  Divider,
  ErrorBanner,
  Field,
  FilledButton,
  ImagePickerField,
  LoadingView,
  OutlineButton,
  PageScroll,
  ScreenHeader,
  SectionTitle,
  sharedStyles,
} from '@/components/ui/kit';
import { resolveAssetUrl } from '@/constants/api';
import { Colors, Fonts, Radius } from '@/constants/theme';
import {
  createAddon,
  createProduct,
  createVariant,
  deleteAddon,
  deleteVariant,
  getSubCategories,
  listAddons,
  listProductVariants,
  listSellerProducts,
  setDefaultProductImage,
  updateProduct,
  uploadProductImages,
} from '@/data/seller';
import { fetchProductById } from '@/data/products/catalog';
import { useAsyncData } from '@/hooks/use-async-data';
import type { SubCategoryRecord } from '@/types/models';

interface ProductForm {
  name: string;
  description: string;
  price: string;
  weight: string;
  isLifeFlower: boolean;
  subCategoryId: number | null;
}

const EMPTY_FORM: ProductForm = {
  name: '',
  description: '',
  price: '',
  weight: '1000',
  isLifeFlower: true,
  subCategoryId: null,
};

export default function SellerProductFormScreen(): React.JSX.Element {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';
  const initialId = Number(id);
  const [savedId, setSavedId] = useState<number | null>(isNew || !Number.isFinite(initialId) ? null : initialId);

  const load = useCallback(async () => {
    const [categories, product, variants, addons, ownProducts] = await Promise.all([
      getSubCategories(),
      savedId ? fetchProductById(String(savedId)) : Promise.resolve(null),
      savedId ? listProductVariants(savedId) : Promise.resolve([]),
      savedId ? listAddons(savedId) : Promise.resolve([]),
      savedId ? listSellerProducts() : Promise.resolve([]),
    ]);
    // Detail produk publik tidak memuat sub-kategori; daftar produk seller memuatnya.
    const subCategoryId =
      ownProducts.find((item) => item.id === savedId)?.sub_product_categories?.id ?? null;
    return { categories, product, variants, addons, subCategoryId };
  }, [savedId]);
  const { data, loading, error, reload } = useAsyncData(load);

  const [draft, setDraft] = useState<Partial<ProductForm>>({});
  const [pendingImages, setPendingImages] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const [variantOpen, setVariantOpen] = useState(false);
  const [variantTitle, setVariantTitle] = useState('');
  const [variantSubTitle, setVariantSubTitle] = useState('');
  const [variantPrice, setVariantPrice] = useState('');
  const [variantImage, setVariantImage] = useState<string | null>(null);

  const [addonOpen, setAddonOpen] = useState(false);
  const [addonTitle, setAddonTitle] = useState('');
  const [addonPrice, setAddonPrice] = useState('');
  const [addonImage, setAddonImage] = useState<string | null>(null);

  const record = data?.product ?? null;
  const categories = data?.categories ?? [];
  const variants = data?.variants ?? [];
  const addons = data?.addons ?? [];
  const serverForm: ProductForm = record
    ? {
        name: record.name,
        description:
          record.description === 'Belum ada deskripsi produk.' ? '' : record.description,
        price: String(record.price),
        weight: String(record.weight ?? 1000),
        isLifeFlower: record.isLifeFlower,
        subCategoryId: data?.subCategoryId ?? null,
      }
    : EMPTY_FORM;
  const form: ProductForm = { ...serverForm, ...draft };
  const productImages = record?.images.filter((image) => image.isProductImage) ?? [];

  const refreshRecord = async (): Promise<void> => {
    await reload();
  };

  const saveBasic = async (): Promise<void> => {
    if (!form.name.trim() || !form.price.trim() || !form.subCategoryId) {
      Alert.alert('Data belum lengkap', 'Nama, harga, dan sub-kategori wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        price: Number(form.price) || 0,
        weight: Number(form.weight) || 1000,
        isLifeFlower: form.isLifeFlower,
        sub_product_categories_id: form.subCategoryId,
      };

      let targetId = savedId;
      if (targetId) await updateProduct(targetId, payload);
      else targetId = await createProduct(payload);

      if (pendingImages.length > 0) {
        await uploadProductImages(targetId, pendingImages, 0);
        setPendingImages([]);
      }

      setSavedId(targetId);
      if (isNew) {
        router.replace(`/seller/product/${targetId}`);
      } else {
        setDraft({});
        await refreshRecord();
        Alert.alert('Tersimpan', 'Detail produk sudah diperbarui.');
      }
    } catch (caught) {
      Alert.alert('Gagal menyimpan', caught instanceof Error ? caught.message : 'Coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  const addVariant = async (): Promise<void> => {
    if (!savedId || !variantTitle.trim() || !variantPrice.trim()) {
      Alert.alert('Data belum lengkap', 'Judul dan harga varian wajib diisi.');
      return;
    }
    try {
      await createVariant({
        title: variantTitle.trim(),
        sub_title: variantSubTitle.trim(),
        price: Number(variantPrice) || 0,
        product_id: savedId,
        imageUri: variantImage,
      });
      resetVariantForm();
      await refreshRecord();
    } catch (caught) {
      Alert.alert('Gagal menambah varian', caught instanceof Error ? caught.message : 'Coba lagi.');
    }
  };

  const resetVariantForm = (): void => {
    setVariantTitle('');
    setVariantSubTitle('');
    setVariantPrice('');
    setVariantImage(null);
    setVariantOpen(false);
  };

  const removeVariant = (variantId: number): void => {
    Alert.alert('Hapus varian', 'Varian ini akan dihapus dari produk.', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await deleteVariant(variantId);
              await refreshRecord();
            } catch (caught) {
              Alert.alert('Gagal menghapus', caught instanceof Error ? caught.message : 'Coba lagi.');
            }
          })();
        },
      },
    ]);
  };

  const addAddon = async (): Promise<void> => {
    if (!savedId || !addonTitle.trim() || !addonPrice.trim()) {
      Alert.alert('Data belum lengkap', 'Judul dan harga add-on wajib diisi.');
      return;
    }
    try {
      await createAddon({
        title: addonTitle.trim(),
        price: Number(addonPrice) || 0,
        product_id: savedId,
        imageUri: addonImage,
      });
      setAddonTitle('');
      setAddonPrice('');
      setAddonImage(null);
      setAddonOpen(false);
      await refreshRecord();
    } catch (caught) {
      Alert.alert('Gagal menambah add-on', caught instanceof Error ? caught.message : 'Coba lagi.');
    }
  };

  const removeAddon = (addonId: number): void => {
    Alert.alert('Hapus add-on', 'Add-on ini akan dihapus dari produk.', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await deleteAddon(addonId);
              await refreshRecord();
            } catch (caught) {
              Alert.alert('Gagal menghapus', caught instanceof Error ? caught.message : 'Coba lagi.');
            }
          })();
        },
      },
    ]);
  };

  const makeDefault = async (imageId: number): Promise<void> => {
    if (!savedId) return;
    try {
      await setDefaultProductImage(savedId, imageId);
      await refreshRecord();
    } catch (caught) {
      Alert.alert('Gagal', caught instanceof Error ? caught.message : 'Coba lagi.');
    }
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title={savedId ? 'Edit Produk' : 'Tambah Produk'}
        subtitle={savedId ? 'Kelola detail, gambar, varian, dan add-on' : 'Simpan detail dasar terlebih dahulu'}
        onBack={() => router.back()}
      />
      <PageScroll>
        {error ? <ErrorBanner message={error} onRetry={() => void reload()} /> : null}
        {loading && !data ? <LoadingView label="Memuat produk..." /> : null}

        <Card style={sharedStyles.gap}>
          <Field
            label="Nama produk"
            value={form.name}
            onChangeText={(name) => setDraft((current) => ({ ...current, name }))}
            placeholder="Contoh: Buket Peony Pink"
          />
          <Field
            label="Deskripsi"
            value={form.description}
            onChangeText={(description) => setDraft((current) => ({ ...current, description }))}
            placeholder="Jelaskan isi, ukuran, dan keunikan produk"
            multiline
          />
          <Field
            label="Harga"
            value={form.price}
            onChangeText={(price) => setDraft((current) => ({ ...current, price }))}
            placeholder="150000"
            keyboardType="number-pad"
          />
          <Field
            label="Berat (gram)"
            value={form.weight}
            onChangeText={(weight) => setDraft((current) => ({ ...current, weight }))}
            placeholder="1000"
            keyboardType="number-pad"
          />
          <View style={sharedStyles.between}>
            <Text style={sharedStyles.strong}>Bunga segar</Text>
            <Switch
              value={form.isLifeFlower}
              onValueChange={(isLifeFlower) => setDraft((current) => ({ ...current, isLifeFlower }))}
              trackColor={{ true: Colors.primary, false: Colors.surfaceContainerHigh }}
              thumbColor={Colors.onPrimary}
            />
          </View>
        </Card>

        <SectionTitle title="Sub-kategori" />
        <View style={styles.chips}>
          {categories.map((category: SubCategoryRecord) => {
            const active = category.id === form.subCategoryId;
            return (
              <TouchableOpacity
                key={category.id}
                style={[styles.chip, active ? styles.chipActive : null]}
                onPress={() => setDraft((current) => ({ ...current, subCategoryId: category.id }))}
                activeOpacity={0.8}>
                <Text style={[styles.chipText, active ? styles.chipTextActive : null]}>
                  {category.title}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <SectionTitle title="Gambar Produk" />
        <Card style={sharedStyles.gap}>
          <View style={styles.imageGrid}>
            {productImages.map((image) => (
              <TouchableOpacity
                key={image.id}
                style={styles.imageItem}
                onPress={() => void makeDefault(image.id)}
                activeOpacity={0.8}>
                <Image source={{ uri: resolveAssetUrl(image.imageUrl) ?? image.imageUrl }} style={styles.image} contentFit="cover" />
                {image.isDefault ? (
                  <View style={styles.defaultBadge}>
                    <Text style={styles.defaultText}>Utama</Text>
                  </View>
                ) : null}
              </TouchableOpacity>
            ))}
            {pendingImages.map((uri) => (
              <Image key={uri} source={{ uri }} style={styles.image} contentFit="cover" />
            ))}
          </View>
          <ImagePickerField
            label="Tambah gambar"
            onChange={(uri) => setPendingImages((current) => [...current, uri])}
          />
          <Text style={sharedStyles.muted}>
            Ketuk gambar yang sudah tersimpan untuk menjadikannya gambar utama.
          </Text>
        </Card>

        <FilledButton
          label={savedId ? 'Simpan Produk' : 'Simpan & Lanjutkan'}
          icon="save"
          loading={saving}
          onPress={() => void saveBasic()}
        />

        {savedId ? (
          <>
            <SectionTitle
              title="Varian"
              action={
                <TouchableOpacity onPress={() => setVariantOpen((open) => !open)}>
                  <Text style={sharedStyles.link}>{variantOpen ? 'Tutup' : '+ Tambah'}</Text>
                </TouchableOpacity>
              }
            />
            <Card style={sharedStyles.gap}>
              {variants.map((variant) => (
                <View key={variant.id} style={styles.listRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={sharedStyles.strong}>{variant.title}</Text>
                    {variant.subTitle ? <Text style={sharedStyles.muted}>{variant.subTitle}</Text> : null}
                    <Text style={styles.price}>Rp {variant.price.toLocaleString('id-ID')}</Text>
                  </View>
                  <TouchableOpacity onPress={() => removeVariant(variant.id)}>
                    <MaterialIcons name="delete-outline" size={18} color={Colors.error} />
                  </TouchableOpacity>
                </View>
              ))}
              {variants.length === 0 && !variantOpen ? (
                <Text style={sharedStyles.muted}>Belum ada varian. Ketuk “+ Tambah” untuk menambahkannya.</Text>
              ) : null}
              {variantOpen ? (
                <>
                  {variants.length > 0 ? <Divider /> : null}
                  <Field label="Judul varian" value={variantTitle} onChangeText={setVariantTitle} placeholder="Contoh: Ukuran L" />
                  <Field label="Sub judul" value={variantSubTitle} onChangeText={setVariantSubTitle} placeholder="Opsional" />
                  <Field label="Harga varian" value={variantPrice} onChangeText={setVariantPrice} placeholder="175000" keyboardType="number-pad" />
                  <ImagePickerField label="Foto varian" uri={variantImage} onChange={setVariantImage} />
                  <View style={styles.inlineActions}>
                    <OutlineButton label="Batal" onPress={resetVariantForm} />
                    <OutlineButton label="Tambah Varian" onPress={() => void addVariant()} />
                  </View>
                </>
              ) : null}
            </Card>

            <SectionTitle
              title="Add-on"
              action={
                <TouchableOpacity onPress={() => setAddonOpen((open) => !open)}>
                  <Text style={sharedStyles.link}>{addonOpen ? 'Tutup' : '+ Tambah'}</Text>
                </TouchableOpacity>
              }
            />
            <Card style={sharedStyles.gap}>
              {addons.map((addon) => (
                <View key={addon.id} style={styles.listRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={sharedStyles.strong}>{addon.title}</Text>
                    <Text style={styles.price}>Rp {addon.price.toLocaleString('id-ID')}</Text>
                  </View>
                  <TouchableOpacity onPress={() => removeAddon(addon.id)}>
                    <MaterialIcons name="delete-outline" size={18} color={Colors.error} />
                  </TouchableOpacity>
                </View>
              ))}
              {addons.length === 0 && !addonOpen ? (
                <Text style={sharedStyles.muted}>Belum ada add-on. Ketuk “+ Tambah” untuk menambahkannya.</Text>
              ) : null}
              {addonOpen ? (
                <>
                  {addons.length > 0 ? <Divider /> : null}
                  <Field label="Judul add-on" value={addonTitle} onChangeText={setAddonTitle} placeholder="Contoh: Kartu Ucapan" />
                  <Field label="Harga add-on" value={addonPrice} onChangeText={setAddonPrice} placeholder="15000" keyboardType="number-pad" />
                  <ImagePickerField label="Foto add-on" uri={addonImage} onChange={setAddonImage} />
                  <View style={styles.inlineActions}>
                    <OutlineButton label="Batal" onPress={() => { setAddonOpen(false); setAddonImage(null); }} />
                    <OutlineButton label="Tambah Add-on" onPress={() => void addAddon()} />
                  </View>
                </>
              ) : null}
            </Card>
          </>
        ) : (
          <Text style={sharedStyles.muted}>
            Simpan detail produk terlebih dahulu untuk mengunggah gambar, varian, dan add-on.
          </Text>
        )}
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
  imageGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  imageItem: { position: 'relative' },
  image: { width: 76, height: 76, borderRadius: Radius.md, backgroundColor: Colors.surfaceContainerHigh },
  defaultBadge: {
    position: 'absolute',
    bottom: 4,
    left: 4,
    backgroundColor: Colors.primary,
    borderRadius: Radius.full,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  defaultText: { fontFamily: Fonts.bodySemiBold, fontSize: 8, color: Colors.onPrimary },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  price: { fontFamily: Fonts.bodySemiBold, fontSize: 12, color: Colors.primary },
  inlineActions: { flexDirection: 'row', gap: 8, justifyContent: 'flex-end' },
});
