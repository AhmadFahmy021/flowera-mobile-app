import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import React from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DatePickerSheet } from '@/components/ui/date-picker';
import { keepPickedFile } from '@/lib/picked-files';
import {
  Colors,
  Fonts,
  MarginMobile,
  Radius,
  ShadowSoft,
  StackMd,
  StackSm,
} from '@/constants/theme';
import { formatIsoDate } from '@/utils/date';

export function ScreenHeader({
  title,
  subtitle,
  onBack,
  right,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  right?: React.ReactNode;
}): React.JSX.Element {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
      {onBack ? (
        <TouchableOpacity
          style={styles.iconButton}
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Kembali">
          <MaterialIcons name="arrow-back" size={22} color={Colors.onSurface} />
        </TouchableOpacity>
      ) : (
        <View style={styles.iconButton} />
      )}
      <View style={styles.headerText}>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? <Text style={styles.headerSubtitle}>{subtitle}</Text> : null}
      </View>
      {right ?? <View style={styles.iconButton} />}
    </View>
  );
}

export function PageScroll({
  children,
  refreshControl,
}: {
  children: React.ReactNode;
  refreshControl?: React.ReactElement;
}): React.JSX.Element {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      contentContainerStyle={[styles.page, { paddingBottom: insets.bottom + StackMd }]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={refreshControl}>
      {children}
    </ScrollView>
  );
}

export function Card({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle | ViewStyle[];
}): React.JSX.Element {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionTitle({
  title,
  action,
}: {
  title: string;
  action?: React.ReactNode;
}): React.JSX.Element {
  return (
    <View style={styles.sectionTitleRow}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action}
    </View>
  );
}

export function Field({
  label,
  hint,
  ...props
}: TextInputProps & { label: string; hint?: string }): React.JSX.Element {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        placeholderTextColor={Colors.outline}
        style={[styles.input, props.multiline ? styles.inputMultiline : null]}
        {...props}
      />
      {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
    </View>
  );
}

export interface SelectOption {
  id: string;
  name: string;
  /** Baris kecil di bawah nama. */
  detail?: string;
  /** Teks di sisi kanan, mis. harga. */
  trailing?: string;
}

export function SelectField({
  label,
  hint,
  value,
  selectedId,
  placeholder = 'Pilih',
  options,
  loading = false,
  disabled = false,
  onSelect,
}: {
  label: string;
  hint?: string;
  value?: string | null;
  /** Isi bila nama pilihan bisa kembar; tanpa ini pilihan aktif dicocokkan lewat nama. */
  selectedId?: string;
  placeholder?: string;
  options: SelectOption[];
  loading?: boolean;
  disabled?: boolean;
  onSelect: (option: SelectOption) => void;
}): React.JSX.Element {
  const [open, setOpen] = React.useState(false);
  const enabled = !disabled && !loading && options.length > 0;

  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TouchableOpacity
        style={[styles.input, styles.selectInput, !enabled ? styles.selectDisabled : null]}
        activeOpacity={0.7}
        disabled={!enabled}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value || placeholder}`}
        onPress={() => setOpen(true)}>
        <Text
          style={[styles.selectValue, value ? null : styles.selectPlaceholder]}
          numberOfLines={1}>
          {loading ? 'Memuat...' : value || placeholder}
        </Text>
        <MaterialIcons
          name={loading ? 'hourglass-empty' : 'expand-more'}
          size={20}
          color={Colors.outline}
        />
      </TouchableOpacity>
      {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}>
        <TouchableOpacity
          style={styles.sheetBackdrop}
          activeOpacity={1}
          onPress={() => setOpen(false)}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>{label}</Text>
            <ScrollView style={styles.sheetList}>
              {options.map((option) => (
                <TouchableOpacity
                  key={option.id}
                  style={styles.sheetOption}
                  onPress={() => {
                    setOpen(false);
                    onSelect(option);
                  }}>
                  <View style={styles.sheetOptionBody}>
                    <Text style={styles.sheetOptionText}>{option.name}</Text>
                    {option.detail ? (
                      <Text style={styles.fieldHint}>{option.detail}</Text>
                    ) : null}
                  </View>
                  {option.trailing ? (
                    <Text style={styles.sheetOptionTrailing}>{option.trailing}</Text>
                  ) : null}
                  {(selectedId === undefined ? option.name === value : option.id === selectedId) ? (
                    <MaterialIcons name="check" size={18} color={Colors.primary} />
                  ) : null}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

export function DateField({
  label,
  hint,
  value,
  placeholder = 'Pilih tanggal',
  minimumDate,
  maximumDate,
  onChange,
}: {
  label: string;
  hint?: string;
  /** Tanggal terpilih, format `YYYY-MM-DD`. */
  value?: string | null;
  placeholder?: string;
  minimumDate?: Date;
  maximumDate?: Date;
  onChange: (isoDate: string) => void;
}): React.JSX.Element {
  const [open, setOpen] = React.useState(false);
  const display = formatIsoDate(value);

  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TouchableOpacity
        style={[styles.input, styles.selectInput]}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${display ?? placeholder}`}
        onPress={() => setOpen(true)}>
        <Text style={[styles.selectValue, display ? null : styles.selectPlaceholder]}>
          {display ?? placeholder}
        </Text>
        <MaterialIcons name="calendar-month" size={20} color={Colors.outline} />
      </TouchableOpacity>
      {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}

      <DatePickerSheet
        visible={open}
        value={value}
        minimumDate={minimumDate}
        maximumDate={maximumDate}
        onCancel={() => setOpen(false)}
        onSelect={(isoDate) => {
          setOpen(false);
          onChange(isoDate);
        }}
      />
    </View>
  );
}

const TONES = {
  success: { bg: Colors.secondaryContainer, fg: Colors.secondary },
  warning: { bg: '#fbecc8', fg: '#7a5a00' },
  error: { bg: Colors.errorContainer, fg: Colors.error },
  muted: { bg: Colors.surfaceContainerHigh, fg: Colors.onSurfaceVariant },
  primary: { bg: Colors.primaryFixed, fg: Colors.primary },
} as const;

export function Pill({
  label,
  tone = 'muted',
}: {
  label: string;
  tone?: keyof typeof TONES;
}): React.JSX.Element {
  const colors = TONES[tone];
  return (
    <View style={[styles.pill, { backgroundColor: colors.bg }]}>
      <Text style={[styles.pillText, { color: colors.fg }]}>{label}</Text>
    </View>
  );
}

export function EmptyState({
  icon = 'inbox',
  title,
  message,
  action,
}: {
  icon?: React.ComponentProps<typeof MaterialIcons>['name'];
  title: string;
  message: string;
  action?: React.ReactNode;
}): React.JSX.Element {
  return (
    <View style={styles.empty}>
      <MaterialIcons name={icon} size={52} color={Colors.outline} />
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyText}>{message}</Text>
      {action}
    </View>
  );
}

export function LoadingView({ label = 'Memuat data...' }: { label?: string }): React.JSX.Element {
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={Colors.primary} />
      <Text style={styles.loadingText}>{label}</Text>
    </View>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}): React.JSX.Element {
  return (
    <View style={styles.errorBanner}>
      <MaterialIcons name="error-outline" size={18} color={Colors.error} />
      <Text style={styles.errorText}>{message}</Text>
      {onRetry ? (
        <TouchableOpacity onPress={onRetry}>
          <Text style={styles.retryText}>Coba lagi</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

export function OutlineButton({
  label,
  icon,
  onPress,
  tone = 'primary',
  disabled,
}: {
  label: string;
  icon?: React.ComponentProps<typeof MaterialIcons>['name'];
  onPress: () => void;
  tone?: 'primary' | 'danger';
  disabled?: boolean;
}): React.JSX.Element {
  const color = tone === 'danger' ? Colors.error : Colors.primary;
  return (
    <TouchableOpacity
      style={[styles.outlineButton, { borderColor: color, opacity: disabled ? 0.5 : 1 }]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.8}>
      {icon ? <MaterialIcons name={icon} size={16} color={color} /> : null}
      <Text style={[styles.outlineLabel, { color }]}>{label}</Text>
    </TouchableOpacity>
  );
}

export function FilledButton({
  label,
  icon,
  onPress,
  loading,
  disabled,
}: {
  label: string;
  icon?: React.ComponentProps<typeof MaterialIcons>['name'];
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}): React.JSX.Element {
  return (
    <TouchableOpacity
      style={[styles.filledButton, { opacity: disabled || loading ? 0.6 : 1 }]}
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.85}>
      {loading ? (
        <ActivityIndicator color={Colors.onPrimary} />
      ) : icon ? (
        <MaterialIcons name={icon} size={18} color={Colors.onPrimary} />
      ) : null}
      <Text style={styles.filledLabel}>{loading ? 'Memproses...' : label}</Text>
    </TouchableOpacity>
  );
}

export function ImagePickerField({
  label,
  uri,
  onChange,
}: {
  label: string;
  uri?: string | null;
  onChange: (uri: string) => void;
}): React.JSX.Element {
  const pick = async (): Promise<void> => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
      allowsMultipleSelection: false,
    });
    // Foto baru diunggah saat form dikirim; salin dulu dari cache picker agar
    // tidak hilang bila aplikasi di-reload sebelum itu.
    if (!result.canceled && result.assets[0]) onChange(keepPickedFile(result.assets[0].uri));
  };

  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TouchableOpacity style={styles.imagePicker} onPress={() => void pick()} activeOpacity={0.8}>
        {uri ? (
          <Image source={{ uri }} style={styles.imagePreview} contentFit="cover" />
        ) : (
          <>
            <MaterialIcons name="add-photo-alternate" size={28} color={Colors.outline} />
            <Text style={styles.imagePickerText}>Pilih gambar</Text>
          </>
        )}
      </TouchableOpacity>
    </View>
  );
}

export function Divider(): React.JSX.Element {
  return <View style={styles.divider} />;
}

export const sharedStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  muted: { fontFamily: Fonts.body, fontSize: 12, color: Colors.onSurfaceVariant },
  body: { fontFamily: Fonts.body, fontSize: 13, color: Colors.onSurface },
  strong: { fontFamily: Fonts.bodySemiBold, fontSize: 13, color: Colors.onSurface },
  link: { fontFamily: Fonts.bodySemiBold, fontSize: 12, color: Colors.primary },
  gap: { gap: StackSm },
  mt: { marginTop: MarginMobile },
});

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: MarginMobile,
    paddingBottom: 12,
    backgroundColor: Colors.background,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: { flex: 1, alignItems: 'center' },
  headerTitle: { fontFamily: Fonts.headline, fontSize: 20, color: Colors.onSurface },
  headerSubtitle: {
    fontFamily: Fonts.body,
    fontSize: 11,
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
    marginTop: 2,
  },
  page: { paddingHorizontal: MarginMobile, paddingTop: StackSm, gap: StackSm },
  card: {
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    padding: 16,
    ...ShadowSoft,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  sectionTitle: { fontFamily: Fonts.headlineMedium, fontSize: 18, color: Colors.onSurface },
  field: { gap: 6 },
  fieldLabel: { fontFamily: Fonts.bodySemiBold, fontSize: 12, color: Colors.onSurface },
  input: {
    fontFamily: Fonts.body,
    fontSize: 13,
    color: Colors.onSurface,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    backgroundColor: Colors.surfaceContainerLow,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  inputMultiline: { minHeight: 84, textAlignVertical: 'top' },
  fieldHint: { fontFamily: Fonts.body, fontSize: 11, color: Colors.outline },
  pill: { borderRadius: Radius.full, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' },
  pillText: { fontFamily: Fonts.bodySemiBold, fontSize: 10 },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 36, paddingHorizontal: 16 },
  emptyTitle: { fontFamily: Fonts.headlineMedium, fontSize: 18, color: Colors.onSurface },
  selectInput: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  selectValue: { flex: 1, fontFamily: Fonts.body, fontSize: 13, color: Colors.onSurface },
  selectPlaceholder: { color: Colors.outline },
  selectDisabled: { opacity: 0.6 },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(32, 26, 27, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.surfaceContainerLowest,
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 24,
    gap: 8,
  },
  sheetTitle: { fontFamily: Fonts.headlineMedium, fontSize: 16, color: Colors.onSurface },
  sheetList: { maxHeight: 360 },
  sheetOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.outlineVariant,
  },
  sheetOptionBody: { flex: 1, gap: 2 },
  sheetOptionText: { fontFamily: Fonts.body, fontSize: 13, color: Colors.onSurface },
  sheetOptionTrailing: { fontFamily: Fonts.bodySemiBold, fontSize: 12, color: Colors.primary },
  emptyText: {
    fontFamily: Fonts.body,
    fontSize: 12,
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
    lineHeight: 18,
  },
  loading: { alignItems: 'center', gap: 10, paddingVertical: 40 },
  loadingText: { fontFamily: Fonts.body, fontSize: 12, color: Colors.onSurfaceVariant },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: Radius.md,
    backgroundColor: Colors.errorContainer,
  },
  errorText: { flex: 1, fontFamily: Fonts.body, fontSize: 12, color: Colors.error },
  retryText: { fontFamily: Fonts.bodySemiBold, fontSize: 12, color: Colors.error },
  outlineButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  outlineLabel: { fontFamily: Fonts.bodySemiBold, fontSize: 12 },
  filledButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    paddingVertical: 14,
    paddingHorizontal: 20,
    ...ShadowSoft,
  },
  filledLabel: { fontFamily: Fonts.bodySemiBold, fontSize: 13, color: Colors.onPrimary },
  imagePicker: {
    height: 128,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.outlineVariant,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: Colors.surfaceContainerLow,
  },
  imagePreview: { width: '100%', height: '100%' },
  imagePickerText: { fontFamily: Fonts.body, fontSize: 12, color: Colors.outline, marginTop: 4 },
  divider: { height: 1, backgroundColor: Colors.outlineVariant, marginVertical: 12 },
});
