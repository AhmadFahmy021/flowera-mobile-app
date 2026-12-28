import type { ImageSource } from 'expo-image';

import { resolveAssetUrl } from '@/constants/api';
import { apiRequest } from '@/lib/api-client';
import type { ProductDetailApi, ProductImageRecord } from '@/types/models';

export interface ProductImage {
  id: number;
  imageUrl: string;
  isDefault: boolean;
  isProductImage: boolean;
}

export interface ProductVariant {
  id: number;
  title: string;
  subTitle?: string;
  price: number;
  imageUrl?: string;
}

export interface ProductAddon {
  id: number;
  title: string;
  price: number;
}

export interface ProductStore {
  id: number;
  name: string;
  city: string;
}

export interface ProductReview {
  id: number;
  author: string;
  rating: number;
  date: string;
  comment: string;
}

export interface ProductRecord {
  id: number;
  name: string;
  slug: string;
  category: string;
  price: number;
  description: string;
  rating: number;
  isLifeFlower: boolean;
  sold: number;
  storeRating: number;
  highlights: string[];
  voucherLabel?: string;
  images: ProductImage[];
  variants: ProductVariant[];
  addons: ProductAddon[];
  reviews: ProductReview[];
  store: ProductStore;
  weight: number;
}

export interface HeroSlide {
  id: number;
  title: string;
  subtitle: string;
  description: string;
  image: ImageSource | number;
}

export const HERO_SLIDES: HeroSlide[] = [
  {
    id: 1,
    title: 'Koleksi Bunga',
    subtitle: 'Musim Ini',
    description: 'Bunga pilihan yang dirangkai segar dan diantar sampai depan rumahmu.',
    image: require('../../../assets/images/banner-musim.jpg'),
  },
  {
    id: 2,
    title: 'Pesona Malam',
    subtitle: 'Edisi Premium',
    description: 'Rangkaian mewah calla lily ungu tua dan mawar merah anggur.',
    image: require('../../../assets/images/banner-malam.jpg'),
  },
  {
    id: 3,
    title: 'Senja Keemasan',
    subtitle: 'Penuh Warna',
    description: 'Cerahkan hari seseorang dengan bunga matahari dan delphinium biru.',
    image: require('../../../assets/images/banner-senja.jpg'),
  },
];

function mapImages(images: ProductImageRecord[] | undefined, variantImage = false): ProductImage[] {
  const seen = new Set<string>();
  return (images ?? [])
    .map((image) => ({
      id: image.id,
      imageUrl: resolveAssetUrl(image.image_url) ?? '',
      isDefault: Boolean(image.isDefault),
      isProductImage: !variantImage,
    }))
    .filter((image) => {
      if (!image.imageUrl || seen.has(image.imageUrl)) return false;
      seen.add(image.imageUrl);
      return true;
    })
    .sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.id - b.id);
}

export function mapProductDetail(payload: ProductDetailApi): ProductRecord {
  const { product, product_variant, addon_product, store } = payload;
  const mainImages = mapImages(product.product_image);
  const gallery = [...mainImages];
  const seen = new Set(gallery.map((image) => image.imageUrl));

  const variants: ProductVariant[] = (product_variant ?? []).map((variant) => {
    const variantImages = mapImages(variant.product_image);
    const imageUrl = variantImages[0]?.imageUrl;
    if (imageUrl && !seen.has(imageUrl)) {
      seen.add(imageUrl);
      gallery.push({ id: variant.id, imageUrl, isDefault: false, isProductImage: false });
    }
    return {
      id: variant.id,
      title: variant.title,
      subTitle: variant.subTitle ?? undefined,
      price: variant.price,
      imageUrl,
    };
  });

  const addons: ProductAddon[] = (addon_product ?? []).map((addon) => ({
    id: addon.id,
    title: addon.title,
    price: addon.price,
  }));

  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    category: product.sub_product_categories?.title ?? 'Bunga',
    price: product.price,
    description: product.description?.trim() || 'Belum ada deskripsi produk.',
    rating: Number(product.rating) || 0,
    isLifeFlower: product.isLifeFlower,
    sold: 0,
    storeRating: Number(store.rating) || 0,
    highlights: [
      product.isLifeFlower ? 'Bunga segar alami' : 'Bunga artifisial premium',
      product.weight ? `Berat ${product.weight} gram` : 'Dikemas aman',
      store.city ? `Dikirim dari ${store.city}` : 'Dikirim dari toko terverifikasi',
    ],
    images: gallery.length > 0
      ? gallery
      : [{ id: 0, imageUrl: '', isDefault: true, isProductImage: false }],
    variants,
    addons,
    reviews: [],
    store: { id: store.id, name: store.name, city: store.city ?? '' },
    weight: product.weight ?? 1000,
  };
}

export async function fetchProductById(id: string): Promise<ProductRecord | null> {
  const productId = Number.parseInt(id, 10);
  if (Number.isNaN(productId)) return null;

  const response = await apiRequest<{ status: string; data: ProductDetailApi }>(
    `/user/product/detail/${productId}`,
    { auth: false }
  );
  return mapProductDetail(response.data);
}
