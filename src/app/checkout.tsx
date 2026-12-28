import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import {
  Card,
  DateField,
  Divider,
  EmptyState,
  ErrorBanner,
  Field,
  FilledButton,
  LoadingView,
  OutlineButton,
  PageScroll,
  Pill,
  ScreenHeader,
  SectionTitle,
  sharedStyles,
} from '@/components/ui/kit';
import { resolveAssetUrl } from '@/constants/api';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { useCart } from '@/contexts/cart-context';
import { listAddresses } from '@/data/account';
import {
  buildCheckoutItem,
  clearCheckoutDraft,
  getCheckoutDraft,
} from '@/data/checkout-draft';
import { placeOrder, previewCheckout } from '@/data/orders';
import { QrisCode } from '@/components/qris-code';
import { useAsyncData } from '@/hooks/use-async-data';
import type {
  Address,
  CheckoutResult,
  CheckoutShippingInput,
  ShippingCost,
} from '@/types/models';
import { addDays, getBookingRange, todayInJakarta } from '@/utils/booking';
import { formatIsoDate, parseIsoDate } from '@/utils/date';
import { formatRupiah } from '@/utils/format';

export default function CheckoutScreen(): React.JSX.Element {
  const [draft] = useState(getCheckoutDraft);
  const { removeItems } = useCart();
  const [selectedAddress, setSelectedAddress] = useState<number | null>(null);
  const [showAddresses, setShowAddresses] = useState(false);
  const [selectedShipping, setSelectedShipping] = useState<Record<string, number>>({});
  const [note, setNote] = useState('');
  const [wantsBooking, setWantsBooking] = useState(false);
  const [bookingDate, setBookingDate] = useState('');
  const [today] = useState(() => todayInJakarta());
  const [placing, setPlacing] = useState(false);
  const [result, setResult] = useState<CheckoutResult | null>(null);

  const addressLoad = useCallback(() => listAddresses(), []);
  const {
    data: addressData,
    error: addressesError,
    reload: reloadAddresses,
  } = useAsyncData(addressLoad);
  const addresses = addressData ?? [];
  const activeAddressId = selectedAddress ?? addresses[0]?.id ?? null;

  useFocusEffect(
    useCallback(() => {
      void reloadAddresses();
    }, [reloadAddresses])
  );

  const orderItems = useMemo(() => draft.map(buildCheckoutItem), [draft]);

  const previewLoad = useCallback(async () => {
    if (!activeAddressId || orderItems.length === 0) return null;
    return previewCheckout(activeAddressId, orderItems);
  }, [activeAddressId, orderItems]);

  const previewState = useAsyncData(previewLoad);
  const preview = previewState.data;


  const shippingRows = useMemo(() => {
    if (!preview) return [] as { cost: ShippingCost; storeId: number; index: number }[];
    return preview.shipping_options.map((option) => {
      const configured = selectedShipping[String(option.store_id)];
      const cheapest = option.shipping.reduce(
        (best, item, index) =>
          Number(item.cost ?? 0) < Number(option.shipping[best]?.cost ?? Number.POSITIVE_INFINITY)
            ? index
            : best,
        0
      );
      const index = configured ?? cheapest;
      return { cost: option.shipping[index], storeId: option.store_id, index };
    });
  }, [preview, selectedShipping]);
  const shippingTotal = shippingRows.reduce((sum, row) => sum + Number(row.cost?.cost ?? 0), 0);
  const grandTotal = (preview?.summary.estimated_total ?? 0) + shippingTotal;

  // Tanggal paling cepat ikut lama kirim kurir yang sedang dipilih.
  const bookingRange = preview?.booking
    ? getBookingRange(
        preview.booking,
        shippingRows.map((row) => row.cost?.etd),
        today
      )
    : null;
  const isBooking = wantsBooking && bookingRange !== null;
  let bookingError: string | null = null;
  if (isBooking && !bookingDate) {
    bookingError = 'Pilih tanggal booking dulu.';
  } else if (isBooking && bookingDate < bookingRange.earliest) {
    bookingError = `Kurir ini paling cepat tiba ${formatIsoDate(bookingRange.earliest)}. Ganti tanggal atau kurirnya.`;
  } else if (isBooking && bookingDate > bookingRange.latest) {
    bookingError = `Tanggal booking paling jauh ${formatIsoDate(bookingRange.latest)}.`;
  }

  const currentAddress = addresses.find((item) => item.id === activeAddressId) ?? null;

  const handlePlaceOrder = async (): Promise<void> => {
    if (!activeAddressId || orderItems.length === 0) return;
    if (shippingRows.some((row) => !row.cost)) {
      Alert.alert('Kurir belum dipilih', 'Pilih layanan pengiriman untuk setiap toko.');
      return;
    }

    if (bookingError) {
      Alert.alert('Periksa tanggal booking', bookingError);
      return;
    }

    const shipping: CheckoutShippingInput[] = shippingRows.map((row) => ({
      store_id: row.storeId,
      courier_name: row.cost.name ?? '',
      courier_service: row.cost.service ?? '',
      courier_code: row.cost.code ?? '',
      shipping_cost: Number(row.cost.cost ?? 0),
      shipping_etd: row.cost.etd ?? undefined,
    }));

    setPlacing(true);
    try {
      const order = await placeOrder({
        addressId: activeAddressId,
        orderItems,
        shipping,
        note: note.trim() || undefined,
        deliveryDate: isBooking ? bookingDate : undefined,
      });
      clearCheckoutDraft();
      // Backend tidak mengosongkan keranjang setelah checkout.
      removeItems(draft.flatMap((item) => item.cartItemId ?? []));
      setResult(order);
    } catch (caught) {
      Alert.alert('Checkout gagal', caught instanceof Error ? caught.message : 'Coba lagi.');
    } finally {
      setPlacing(false);
    }
  };

  if (draft.length === 0) {
    return (
      <View style={styles.screen}>
        <ScreenHeader title="Checkout" onBack={() => router.back()} />
        <PageScroll>
          <EmptyState
            icon="shopping-cart"
            title="Belum ada produk"
            message="Pilih produk dari halaman detail lalu tekan Beli Sekarang."
            action={<OutlineButton label="Kembali ke Beranda" onPress={() => router.replace('/home')} />}
          />
        </PageScroll>
      </View>
    );
  }

  if (result) {
    const qr = resolveAssetUrl(result.payment.qr_url);
    return (
      <View style={styles.screen}>
        <ScreenHeader title="Pembayaran" subtitle={result.order_number} />
        <PageScroll>
          <Card style={styles.successCard}>
            <View style={styles.successIcon}>
              <MaterialIcons name="check" size={30} color={Colors.onPrimary} />
            </View>
            <Text style={styles.successTitle}>Pesanan berhasil dibuat</Text>
            <Text style={sharedStyles.muted}>
              Selesaikan pembayaran QRIS sebelum kedaluwarsa agar pesanan diproses.
            </Text>
            {isBooking ? (
              <Text style={sharedStyles.strong}>Booking untuk {formatIsoDate(bookingDate)}</Text>
            ) : null}
            {qr ? <QrisCode url={qr} orderNumber={result.order_number} size={230} /> : null}
            <Pill label={result.payment.status} tone="warning" />
            <Text style={styles.total}>{formatRupiah(result.summary.total)}</Text>
            <FilledButton
              label="Lihat Pesanan"
              icon="receipt-long"
              onPress={() => router.replace(`/order/${result.order_id}`)}
            />
            <OutlineButton label="Kembali ke Beranda" onPress={() => router.replace('/home')} />
          </Card>
        </PageScroll>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Checkout"
        subtitle="Periksa pesanan sebelum membayar"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/home'))}
      />
      <PageScroll>
        <SectionTitle
          title="Alamat Pengiriman"
          action={
            <TouchableOpacity onPress={() => setShowAddresses((value) => !value)}>
              <Text style={sharedStyles.link}>{showAddresses ? 'Tutup' : 'Ganti'}</Text>
            </TouchableOpacity>
          }
        />

        {addressesError ? (
          <ErrorBanner message={addressesError} onRetry={() => void reloadAddresses()} />
        ) : null}

        {showAddresses ? (
          <View style={styles.addressList}>
            {addresses.map((address) => (
              <AddressOption
                key={address.id}
                address={address}
                selected={address.id === activeAddressId}
                onSelect={() => {
                  setSelectedAddress(address.id);
                  setShowAddresses(false);
                }}
              />
            ))}
            <OutlineButton
              label="Tambah Alamat Baru"
              icon="add"
              onPress={() => router.push('/address/new')}
            />
          </View>
        ) : currentAddress ? (
          <Card style={sharedStyles.gap}>
            <Text style={sharedStyles.strong}>
              {currentAddress.nama_penerima} · {currentAddress.no_hp}
            </Text>
            <Text style={sharedStyles.body}>{addressLine(currentAddress)}</Text>
            <Text style={sharedStyles.muted}>
              {currentAddress.label || 'Alamat utama'}
            </Text>
          </Card>
        ) : (
          <Card style={styles.missingAddress}>
            <Text style={sharedStyles.body}>
              Belum ada alamat pengiriman. Tambahkan alamat dengan kode pos agar ongkir bisa dihitung.
            </Text>
            <OutlineButton
              label="Tambah Alamat"
              icon="add-location"
              onPress={() => router.push('/address/new')}
            />
          </Card>
        )}

        <SectionTitle title="Produk" />
        {draft.map((item, index) => (
          <Card key={item.cartItemId ?? `item-${index}`} style={styles.productCard}>
            {item.imageUrl ? (
              <Image
                source={{ uri: resolveAssetUrl(item.imageUrl) ?? undefined }}
                style={styles.thumb}
                contentFit="cover"
              />
            ) : null}
            <View style={styles.productInfo}>
              <Text style={styles.productName}>{item.productName}</Text>
              {item.variantTitle ? (
                <Text style={sharedStyles.muted}>Varian: {item.variantTitle}</Text>
              ) : null}
              {item.addons.length > 0 ? (
                <Text style={sharedStyles.muted}>
                  Add-on: {item.addons.map((addon) => addon.name).join(', ')}
                </Text>
              ) : null}
              <Text style={sharedStyles.muted}>
                {item.quantity} x {formatRupiah(item.price)}
              </Text>
              <Text style={styles.productSubtotal}>
                {formatRupiah(item.price * item.quantity)}
              </Text>
            </View>
          </Card>
        ))}

        <SectionTitle title="Pengiriman" />
        {previewState.loading ? <LoadingView label="Menghitung ongkir..." /> : null}
        {previewState.error ? (
          <ErrorBanner
            message={previewState.error}
            onRetry={() => void previewState.reload()}
          />
        ) : null}

        {preview?.shipping_options.map((option) => {
          const selected = shippingRows.find((row) => row.storeId === option.store_id)?.index;
          return (
            <Card key={option.store_id} style={sharedStyles.gap}>
              <View style={sharedStyles.between}>
                <Text style={sharedStyles.strong}>
                  {draft.find((item) => item.storeId === option.store_id)?.storeName ??
                    `Toko #${option.store_id}`}
                </Text>
                <Text style={sharedStyles.muted}>{option.weight} gram</Text>
              </View>
              {option.shipping.length === 0 ? (
                <Text style={sharedStyles.muted}>Tidak ada layanan kurir untuk rute ini.</Text>
              ) : null}
              {option.shipping.map((cost, index) => {
                const active = index === selected;
                return (
                  <TouchableOpacity
                    key={`${cost.code}-${cost.service}-${index}`}
                    style={[styles.shippingOption, active ? styles.shippingOptionActive : null]}
                    onPress={() =>
                      setSelectedShipping((current) => ({
                        ...current,
                        [String(option.store_id)]: index,
                      }))
                    }
                    activeOpacity={0.8}>
                    <View style={styles.shippingText}>
                      <Text style={styles.shippingName}>
                        {cost.name} · {cost.service}
                      </Text>
                      <Text style={sharedStyles.muted}>
                        {cost.description || 'Layanan kurir'} · {cost.etd || '-'} hari
                      </Text>
                    </View>
                    <Text style={styles.shippingCost}>{formatRupiah(Number(cost.cost ?? 0))}</Text>
                    <MaterialIcons
                      name={active ? 'radio-button-checked' : 'radio-button-unchecked'}
                      size={18}
                      color={active ? Colors.primary : Colors.outline}
                    />
                  </TouchableOpacity>
                );
              })}
            </Card>
          );
        })}

        {bookingRange ? (
          <>
            <SectionTitle title="Waktu Pengiriman" />
            <Card style={sharedStyles.gap}>
              <ScheduleOption
                title="Kirim secepatnya"
                detail="Dirangkai setelah penjual mengonfirmasi pesanan."
                selected={!isBooking}
                onSelect={() => setWantsBooking(false)}
              />
              <ScheduleOption
                title="Booking tanggal"
                detail={`Untuk acara tertentu, sampai ${formatIsoDate(bookingRange.latest)}.`}
                selected={isBooking}
                onSelect={() => setWantsBooking(true)}
              />
              {isBooking ? (
                <>
                  <DateField
                    label="Target tiba"
                    hint={`Paling cepat ${formatIsoDate(bookingRange.earliest)} dengan kurir ini.`}
                    value={bookingDate}
                    minimumDate={parseIsoDate(bookingRange.earliest) ?? undefined}
                    maximumDate={parseIsoDate(bookingRange.latest) ?? undefined}
                    onChange={setBookingDate}
                  />
                  {bookingError ? (
                    bookingDate ? <Text style={styles.bookingError}>{bookingError}</Text> : null
                  ) : (
                    <Text style={sharedStyles.body}>
                      Mulai dirangkai {formatIsoDate(addDays(bookingDate, -bookingRange.leadDays))}{' '}
                      supaya bunganya segar.
                    </Text>
                  )}
                  <Text style={sharedStyles.muted}>
                    Booking dibayar lunas sekarang dan tidak bisa dibatalkan lewat aplikasi. Tanggal
                    tiba adalah target karena pengiriman memakai kurir.
                  </Text>
                </>
              ) : null}
            </Card>
          </>
        ) : null}

        <Field
          label="Catatan untuk penjual (opsional)"
          value={note}
          onChangeText={setNote}
          placeholder="Contoh: kirim pagi hari, tulis ucapan selamat"
          multiline
        />

        <SectionTitle title="Ringkasan Pembayaran" />
        <Card style={sharedStyles.gap}>
          <SummaryRow label="Total produk" value={preview?.summary.items_total ?? 0} />
          <SummaryRow label="Ongkos kirim" value={shippingTotal} />
          <SummaryRow label="Biaya layanan" value={preview?.summary.service_fee ?? 0} />
          {(preview?.summary.discount ?? 0) > 0 ? (
            <SummaryRow label="Diskon" value={-(preview?.summary.discount ?? 0)} />
          ) : null}
          <Divider />
          <SummaryRow label="Total bayar" value={grandTotal} strong />
          <FilledButton
            label={`Bayar ${formatRupiah(grandTotal)}`}
            icon="qr-code-2"
            loading={placing}
            disabled={!preview || shippingRows.some((row) => !row.cost)}
            onPress={() => void handlePlaceOrder()}
          />
        </Card>
      </PageScroll>
    </View>
  );
}

function ScheduleOption({
  title,
  detail,
  selected,
  onSelect,
}: {
  title: string;
  detail: string;
  selected: boolean;
  onSelect: () => void;
}): React.JSX.Element {
  return (
    <TouchableOpacity
      style={[styles.shippingOption, selected ? styles.shippingOptionActive : null]}
      onPress={onSelect}
      activeOpacity={0.8}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}>
      <View style={styles.shippingText}>
        <Text style={styles.shippingName}>{title}</Text>
        <Text style={sharedStyles.muted}>{detail}</Text>
      </View>
      <MaterialIcons
        name={selected ? 'radio-button-checked' : 'radio-button-unchecked'}
        size={18}
        color={selected ? Colors.primary : Colors.outline}
      />
    </TouchableOpacity>
  );
}

function AddressOption({
  address,
  selected,
  onSelect,
}: {
  address: Address;
  selected: boolean;
  onSelect: () => void;
}): React.JSX.Element {
  return (
    <TouchableOpacity
      style={[styles.addressOption, selected ? styles.shippingOptionActive : null]}
      onPress={onSelect}
      activeOpacity={0.8}>
      <MaterialIcons
        name={selected ? 'radio-button-checked' : 'radio-button-unchecked'}
        size={18}
        color={selected ? Colors.primary : Colors.outline}
      />
      <View style={styles.shippingText}>
        <Text style={styles.shippingName}>
          {address.nama_penerima} · {address.no_hp}
        </Text>
        <Text style={sharedStyles.muted}>{addressLine(address)}</Text>
      </View>
    </TouchableOpacity>
  );
}

function addressLine(address: Address): string {
  return [
    address.address,
    address.subdistrict_name,
    address.district_name,
    address.city_name,
    address.province_name,
    address.zip_code,
  ]
    .filter(Boolean)
    .join(', ');
}

function SummaryRow({
  label,
  value,
  strong,
}: {
  label: string;
  value: number;
  strong?: boolean;
}): React.JSX.Element {
  return (
    <View style={sharedStyles.between}>
      <Text style={strong ? sharedStyles.strong : sharedStyles.body}>{label}</Text>
      <Text style={strong ? styles.summaryStrong : styles.summaryValue}>{formatRupiah(value)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  addressList: { gap: 8 },
  bookingError: { fontFamily: Fonts.bodyMedium, fontSize: 12, color: Colors.error },
  addressOption: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    borderRadius: Radius.md,
    backgroundColor: Colors.surfaceContainerLowest,
  },
  missingAddress: { gap: 10 },
  productCard: { flexDirection: 'row', gap: 12 },
  thumb: { width: 74, height: 74, borderRadius: Radius.md, backgroundColor: Colors.surfaceContainerHigh },
  productInfo: { flex: 1, gap: 3 },
  productName: { fontFamily: Fonts.bodySemiBold, fontSize: 14, color: Colors.onSurface },
  productSubtotal: { fontFamily: Fonts.bodySemiBold, fontSize: 13, color: Colors.primary },
  shippingOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    borderRadius: Radius.md,
  },
  shippingOptionActive: { borderColor: Colors.primary, backgroundColor: Colors.primaryFixed },
  shippingText: { flex: 1, gap: 2 },
  shippingName: { fontFamily: Fonts.bodySemiBold, fontSize: 12, color: Colors.onSurface },
  shippingCost: { fontFamily: Fonts.bodySemiBold, fontSize: 12, color: Colors.primary },
  successCard: { alignItems: 'center', gap: 12 },
  successIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successTitle: { fontFamily: Fonts.headlineMedium, fontSize: 20, color: Colors.onSurface },
  total: { fontFamily: Fonts.headlineMedium, fontSize: 22, color: Colors.primary },
  summaryValue: { fontFamily: Fonts.bodyMedium, fontSize: 12, color: Colors.onSurface },
  summaryStrong: { fontFamily: Fonts.bodyBold, fontSize: 14, color: Colors.primary },
});
