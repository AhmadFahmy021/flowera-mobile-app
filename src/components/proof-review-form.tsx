import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Divider, Field, FilledButton, OutlineButton, sharedStyles } from '@/components/ui/kit';
import { Colors, Fonts } from '@/constants/theme';
import { confirmOrderImage } from '@/data/orders';

/** Batas kolom `REPLY_NOTE` di backend. */
const MAX_NOTE_LENGTH = 500;

/** Tanggapan pembeli atas foto hasil: setujui, atau minta revisi beserta catatannya. */
export function ProofReviewForm({
  imageId,
  onDone,
}: {
  imageId: number;
  onDone: () => Promise<unknown>;
}): React.JSX.Element {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (decision: 'CONFIRMED' | 'REJECTED'): Promise<void> => {
    const reply = note.trim();
    if (decision === 'REJECTED' && !reply) {
      setError('Tulis dulu bagian yang perlu diperbaiki.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await confirmOrderImage(imageId, decision, reply || undefined);
      await onDone();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Gagal mengirim tanggapan. Coba lagi.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={sharedStyles.gap}>
      <Divider />
      <Text style={sharedStyles.strong}>Apakah hasilnya sudah sesuai?</Text>
      <Field
        label="Catatan untuk penjual"
        hint="Wajib diisi kalau minta revisi."
        value={note}
        onChangeText={(value) => {
          setNote(value);
          setError(null);
        }}
        placeholder="Contoh: pitanya diganti warna putih"
        maxLength={MAX_NOTE_LENGTH}
        editable={!busy}
        multiline
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <FilledButton
        label="Sudah Sesuai"
        icon="check"
        loading={busy}
        onPress={() => void submit('CONFIRMED')}
      />
      <OutlineButton
        label="Minta Revisi"
        icon="edit"
        tone="danger"
        disabled={busy}
        onPress={() => void submit('REJECTED')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  error: { fontFamily: Fonts.bodyMedium, fontSize: 12, color: Colors.error },
});
