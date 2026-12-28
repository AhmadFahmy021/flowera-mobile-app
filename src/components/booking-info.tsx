import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Card, sharedStyles } from '@/components/ui/kit';
import { Colors, Fonts } from '@/constants/theme';
import type { OrderRecord } from '@/types/models';
import { formatIsoDate } from '@/utils/date';

type BookingOrder = Pick<OrderRecord, 'status' | 'deliveryDate' | 'workStartDate'>;

/** Status sebelum bunga dirangkai; jadwal mulai kerja masih relevan. */
const BEFORE_WORK = ['UNPAID', 'PAID', 'CONFIRM_SELLER'];

/** Penanda satu baris untuk kartu daftar; kosong untuk pesanan biasa. */
export function BookingTag({ order }: { order: BookingOrder }): React.JSX.Element | null {
  const date = formatIsoDate(order.deliveryDate);
  if (!date) return null;
  return (
    <View style={styles.tag}>
      <MaterialIcons name="event" size={15} color={Colors.primary} />
      <Text style={styles.tagText}>Booking untuk {date}</Text>
    </View>
  );
}

/** Kartu jadwal di detail pesanan; kosong untuk pesanan biasa. */
export function BookingCard({ order }: { order: BookingOrder }): React.JSX.Element | null {
  const date = formatIsoDate(order.deliveryDate);
  if (!date) return null;
  const workDate = BEFORE_WORK.includes(order.status) ? formatIsoDate(order.workStartDate) : null;
  return (
    <Card style={styles.card}>
      <MaterialIcons name="event-available" size={24} color={Colors.primary} />
      <View style={styles.cardText}>
        <Text style={sharedStyles.muted}>Booking, target tiba</Text>
        <Text style={styles.date}>{date}</Text>
        {workDate ? (
          <Text style={sharedStyles.muted}>Mulai dirangkai {workDate} supaya bunganya segar.</Text>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  tag: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tagText: { fontFamily: Fonts.bodySemiBold, fontSize: 12, color: Colors.primary },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardText: { flex: 1, gap: 2 },
  date: { fontFamily: Fonts.headlineMedium, fontSize: 17, color: Colors.onSurface },
});
