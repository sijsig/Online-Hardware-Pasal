import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius, spacing } from '@/src/theme';

export function Screen({ children, scroll = true, style, refreshControl }: { children: ReactNode; scroll?: boolean; style?: StyleProp<ViewStyle>; refreshControl?: React.ReactElement<import('react-native').RefreshControlProps> }) {
  return <SafeAreaView style={styles.safe} edges={['top']}>
    {scroll ? <ScrollView contentContainerStyle={[styles.content, style]} keyboardShouldPersistTaps="handled" refreshControl={refreshControl}>{children}</ScrollView> : <View style={[styles.content, style]}>{children}</View>}
  </SafeAreaView>;
}

export function PageHeader({ eyebrow, title, subtitle }: { eyebrow?: string; title: string; subtitle?: string }) {
  return <View style={styles.pageHeader}>{eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}<Text style={styles.pageTitle}>{title}</Text>{subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}</View>;
}

export function SectionTitle({ title, action }: { title: string; action?: ReactNode }) {
  return <View style={styles.sectionTitle}><Text style={styles.sectionHeading}>{title}</Text>{action}</View>;
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function AppButton({ title, onPress, variant = 'primary', disabled, loading, style }: { title: string; onPress: () => void; variant?: 'primary' | 'secondary' | 'quiet' | 'danger'; disabled?: boolean; loading?: boolean; style?: StyleProp<ViewStyle> }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled: Boolean(disabled || loading), busy: Boolean(loading) }} disabled={disabled || loading} onPress={onPress} style={({ pressed }) => [styles.button, styles[`button_${variant}`], style, pressed && styles.buttonPressed, (disabled || loading) && styles.buttonDim]}>
    {loading ? <ActivityIndicator color={variant === 'primary' ? colors.white : colors.green} /> : <Text style={[styles.buttonText, styles[`buttonText_${variant}`]]}>{title}</Text>}
  </Pressable>;
}

export function Field({ label, onFocus, onBlur, accessibilityLabel, ...props }: TextInputProps & { label: string }) {
  const [focused, setFocused] = useState(false);
  return <View style={styles.field}>
    <Text style={styles.fieldLabel}>{label}</Text>
    <TextInput
      accessibilityLabel={accessibilityLabel ?? label}
      placeholderTextColor={colors.muted}
      {...props}
      onFocus={(event) => { setFocused(true); onFocus?.(event); }}
      onBlur={(event) => { setFocused(false); onBlur?.(event); }}
      style={[styles.input, focused && styles.inputFocused, props.multiline && styles.multiline, props.style]}
    />
  </View>;
}

export function Notice({ children, tone = 'info', style }: { children: ReactNode; tone?: 'info' | 'error' | 'success'; style?: StyleProp<ViewStyle> }) {
  return <View accessibilityRole={tone === 'error' ? 'alert' : undefined} accessibilityLiveRegion={tone === 'error' ? 'polite' : undefined} style={[styles.notice, tone === 'error' ? styles.noticeError : tone === 'success' ? styles.noticeSuccess : null, style]}><Text style={styles.noticeText}>{children}</Text></View>;
}

export function EmptyState({ title, detail, action }: { title: string; detail: string; action?: ReactNode }) {
  return <Card style={styles.empty}><Text style={styles.emptyIcon}>⌕</Text><Text style={styles.emptyTitle}>{title}</Text><Text style={styles.subtitle}>{detail}</Text>{action}</Card>;
}

export const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas },
  content: { width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: spacing.md, paddingTop: spacing.md, paddingBottom: spacing.xxl, gap: spacing.md },
  pageHeader: { gap: spacing.xs, paddingTop: spacing.xs, paddingBottom: spacing.sm },
  eyebrow: { color: colors.green, fontSize: 10, fontWeight: '800', letterSpacing: 1.35, textTransform: 'uppercase' },
  pageTitle: { color: colors.ink, fontSize: 32, lineHeight: 38, fontWeight: '800', letterSpacing: -1 },
  subtitle: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  sectionTitle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, marginTop: spacing.xs },
  sectionHeading: { color: colors.ink, fontSize: 18, fontWeight: '800', letterSpacing: -0.25 },
  card: { padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, gap: spacing.sm, shadowColor: '#1c3825', shadowOpacity: 0.035, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 1 },
  button: { minHeight: 49, borderRadius: radius.sm, paddingHorizontal: spacing.md, alignItems: 'center', justifyContent: 'center' },
  button_primary: { backgroundColor: colors.green },
  button_secondary: { backgroundColor: colors.greenSoft },
  button_quiet: { backgroundColor: colors.white, borderColor: colors.line, borderWidth: 1 },
  button_danger: { backgroundColor: colors.redSoft },
  buttonPressed: { transform: [{ scale: 0.985 }], opacity: 0.9 },
  buttonDim: { opacity: 0.55 },
  buttonText: { fontSize: 14, fontWeight: '700' },
  buttonText_primary: { color: colors.white },
  buttonText_secondary: { color: colors.green },
  buttonText_quiet: { color: colors.ink },
  buttonText_danger: { color: colors.red },
  field: { gap: 6 },
  fieldLabel: { color: colors.ink, fontSize: 13, fontWeight: '700' },
  input: { minHeight: 49, paddingHorizontal: 13, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, color: colors.ink, fontSize: 15 },
  inputFocused: { borderColor: colors.green, borderWidth: 1.5 },
  multiline: { minHeight: 96, paddingVertical: 12, textAlignVertical: 'top' },
  notice: { padding: 14, borderWidth: 1, borderColor: '#f0e3be', borderRadius: radius.sm, backgroundColor: colors.amberSoft },
  noticeError: { borderColor: '#f0d4cd', backgroundColor: colors.redSoft },
  noticeSuccess: { borderColor: '#d8e8d5', backgroundColor: colors.greenSoft },
  noticeText: { color: colors.ink, fontSize: 13, lineHeight: 19 },
  empty: { alignItems: 'center', paddingVertical: 32, textAlign: 'center' },
  emptyIcon: { color: colors.green, fontSize: 34, fontWeight: '800' },
  emptyTitle: { color: colors.ink, fontSize: 16, fontWeight: '800', textAlign: 'center' },
});
