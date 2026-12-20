/**
 * The building blocks every screen is made of: colours, the page frame, text, buttons, fields, notices, badges,
 * loading placeholders and list rows. Screens import from here so the whole app looks the same.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
  Animated,
  Easing,
  Image,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type DimensionValue,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { initialsOf } from './historyView';

// NeoFit's navy and green.
export const colors = {
  bg: '#0A0E1A',
  surface: '#131A2B',
  surface2: '#1B2438',
  border: '#243049',
  text: '#EAF0FF',
  muted: '#8A97B5',
  accent: '#3DDC97',
  accentText: '#04281A',
  accentSoft: 'rgba(61,220,151,0.14)',
  ok: '#3DDC97',
  danger: '#FF6B7A',
  warn: '#FFC15E',
};

/** The colour with transparency, for soft tinted backgrounds. */
const tint = (hex: string, alpha: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
};

/** A scrolling page with the app's background. Pass `onRefresh` for pull-to-refresh. */
export function Screen({
  children,
  onRefresh,
  refreshing = false,
  scroll = true,
  padded = true,
  brand = false,
  brandRight,
}: {
  children: ReactNode;
  onRefresh?: () => void;
  refreshing?: boolean;
  scroll?: boolean;
  padded?: boolean;
  /** Shows the NeoFit brand bar at the top. Used on the main screen of each tab. */
  brand?: boolean;
  /** Replaces "FITNESS GYM" at the right of the brand bar, for example with the notification bell. */
  brandRight?: ReactNode;
}) {
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      {brand ? <BrandBar right={brandRight} /> : null}
      {scroll ? (
        <ScrollView
          contentContainerStyle={[padded && styles.content, { gap: 14 }]}
          keyboardShouldPersistTaps="handled"
          refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} /> : undefined}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.fill, padded ? styles.content : { gap: 0 }]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

export function Title({ children, sub }: { children: ReactNode; sub?: string }) {
  return (
    <View style={{ gap: 4 }}>
      <Text accessibilityRole="header" style={styles.title}>{children}</Text>
      {sub ? <Text style={styles.muted}>{sub}</Text> : null}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Label({ children }: { children: ReactNode }) {
  return <Text style={styles.label}>{children}</Text>;
}

export function Body({ children, muted, strong }: { children: ReactNode; muted?: boolean; strong?: boolean }) {
  return <Text style={[styles.body, muted && styles.muted, strong && { fontWeight: '700' }]}>{children}</Text>;
}

/** The colour of the busy animation inside each kind of button. */
const BUSY_COLOR = { primary: colors.accentText, secondary: colors.text, danger: colors.danger };

export function Button({
  title,
  onPress,
  kind = 'primary',
  busy = false,
  disabled = false,
  small = false,
  pill = false,
}: {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger';
  busy?: boolean;
  disabled?: boolean;
  small?: boolean;
  /** The member screens' rounded button with a raised lower edge; the label is written as given. */
  pill?: boolean;
}) {
  const off = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: off, busy }}
      onPress={off ? undefined : onPress}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        kind === 'primary' && { backgroundColor: colors.accent },
        kind === 'secondary' && { backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border },
        kind === 'danger' && { backgroundColor: tint(colors.danger, 0.1), borderWidth: 1, borderColor: tint(colors.danger, 0.5) },
        pill && styles.buttonPill,
        pill && kind === 'primary' && { borderBottomColor: '#24A46E' },
        pill && kind === 'secondary' && { borderBottomColor: '#0F1524' },
        off && { opacity: 0.5 },
        pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
      ]}
    >
      {busy ? (
        <BusyBars color={BUSY_COLOR[kind]} />
      ) : (
        <Text
          style={[
            styles.buttonText,
            kind === 'primary' && styles.buttonTextPrimary,
            pill && { letterSpacing: 0, fontWeight: '900' },
            small && { fontSize: 14 },
            kind === 'danger' && { color: colors.danger },
          ]}
        >
          {kind === 'primary' && !pill ? title.toUpperCase() : title}
        </Text>
      )}
    </Pressable>
  );
}

/** Inside a busy button: three short pulsing bars instead of a spinner. */
function BusyBars({ color }: { color: string }) {
  const pulse = usePulse();
  return (
    <Animated.View accessibilityLabel="Working" style={{ flexDirection: 'row', gap: 6, opacity: pulse }}>
      {[22, 34, 22].map((w, i) => (
        <View key={i} style={{ width: w, height: 6, borderRadius: 3, backgroundColor: color }} />
      ))}
    </Animated.View>
  );
}

/** A labelled text input. A password field (secureTextEntry) gets a show/hide button. */
export function Field({ label, error, secureTextEntry, ...input }: { label: string; error?: string } & TextInputProps) {
  const [shown, setShown] = useState(false);
  const border = error ? { borderColor: colors.danger } : null;
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      {secureTextEntry ? (
        <View style={[styles.input, styles.inputRow, border]}>
          <TextInput
            accessibilityLabel={label}
            placeholderTextColor={colors.muted}
            style={styles.inputBare}
            secureTextEntry={!shown}
            autoCapitalize="none"
            autoCorrect={false}
            {...input}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={shown ? 'Hide password' : 'Show password'}
            onPress={() => setShown((s) => !s)}
            hitSlop={10}
            style={{ paddingLeft: 10, paddingVertical: 8 }}
          >
            <Ionicons name={shown ? 'eye-off-outline' : 'eye-outline'} size={22} color={colors.muted} />
          </Pressable>
        </View>
      ) : (
        <TextInput accessibilityLabel={label} placeholderTextColor={colors.muted} style={[styles.input, border]} {...input} />
      )}
      {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
    </View>
  );
}

const NOTICE_COLOR = { error: colors.danger, warn: colors.warn, ok: colors.ok, info: colors.muted };

export function Notice({ kind = 'info', children }: { kind?: 'info' | 'error' | 'warn' | 'ok'; children: ReactNode }) {
  const color = NOTICE_COLOR[kind];
  return (
    <View
      accessibilityRole={kind === 'error' ? 'alert' : undefined}
      style={[styles.notice, { borderLeftColor: color, backgroundColor: kind === 'info' ? colors.surface : tint(color, 0.1) }]}
    >
      <Text style={{ color: kind === 'info' ? colors.text : color, fontSize: 14, lineHeight: 20 }}>{children}</Text>
    </View>
  );
}

const BADGE_COLOR = { ok: colors.ok, warn: colors.warn, bad: colors.danger, info: colors.muted };

export function Badge({ text, tone = 'info' }: { text: string; tone?: 'ok' | 'warn' | 'bad' | 'info' }) {
  const color = BADGE_COLOR[tone];
  return (
    <View style={[styles.badge, { backgroundColor: tint(color, 0.15) }]}>
      <Text style={{ color, fontSize: 11, fontWeight: '800', letterSpacing: 0.4, textTransform: 'uppercase' }}>{text}</Text>
    </View>
  );
}

/** A slim bar with the NF mark and the NEOFIT name, at the top of the main screens. */
export function BrandBar({ right }: { right?: ReactNode } = {}) {
  return (
    <View style={styles.brandBar} accessibilityRole="header" accessibilityLabel="NeoFit">
      <Image source={require('../assets/logo-mark.png')} style={{ width: 40, height: 18 }} resizeMode="contain" />
      <Text style={styles.brandText}>NEOFIT</Text>
      <View style={{ flex: 1 }} />
      {right ?? <Text style={styles.brandSub}>FITNESS GYM</Text>}
    </View>
  );
}

/** The white NeoFit logo, for the sign-in screens. */
export function Logo({ width = 200 }: { width?: number }) {
  return (
    <Image
      source={require('../assets/logo.png')}
      accessibilityLabel="NeoFit Fitness Gym"
      style={{ width, height: width * (348 / 600), alignSelf: 'center' }}
      resizeMode="contain"
    />
  );
}

/** A gentle fade in and out, shared by every skeleton block. */
function usePulse() {
  const value = useRef(new Animated.Value(0.45)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(value, { toValue: 1, duration: 650, easing: Easing.inOut(Easing.ease), useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(value, { toValue: 0.45, duration: 650, easing: Easing.inOut(Easing.ease), useNativeDriver: Platform.OS !== 'web' }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [value]);
  return value;
}

/** One grey placeholder block. */
export function Skeleton({ width = '100%', height = 14, radius = 8, style }: { width?: DimensionValue; height?: number; radius?: number; style?: StyleProp<ViewStyle> }) {
  const pulse = usePulse();
  return <Animated.View style={[{ width, height, borderRadius: radius, backgroundColor: colors.surface2, opacity: pulse }, style]} />;
}

/** A skeleton card shaped like a list item: a title line, a shorter line and an amount. */
function SkeletonItem() {
  return (
    <View style={[styles.card, { gap: 10 }]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
        <Skeleton width="55%" height={16} />
        <Skeleton width={70} height={16} />
      </View>
      <Skeleton width="35%" height={12} />
    </View>
  );
}

/**
 * Placeholder while something loads: grey blocks in the shape of what is coming instead of a spinner.
 * `list` for lists of cards, `dashboard` for the stat tiles and chart, `rows` for a table, `page` for a whole screen.
 */
export function Loading({ text = 'Loading…', variant = 'list', caption }: { text?: string; variant?: 'list' | 'dashboard' | 'rows' | 'page'; caption?: string }) {
  let body: ReactNode;
  if (variant === 'dashboard') body = <DashboardSkeleton />;
  else if (variant === 'rows') body = <RowsSkeleton />;
  else if (variant === 'page') body = <PageSkeleton />;
  else body = <ListSkeleton />;
  return (
    <View style={{ gap: 12 }} accessible accessibilityRole="progressbar" accessibilityLabel={text}>
      {caption ? <Text style={[styles.muted, { textAlign: 'center' }]}>{caption}</Text> : null}
      {body}
    </View>
  );
}

/** Four stat tiles in two rows, then a chart card: the shape of the owner's Dashboard. */
function DashboardSkeleton() {
  return (
    <>
      {[0, 1].map((r) => (
        <View key={r} style={{ flexDirection: 'row', gap: 12 }}>
          {[0, 1].map((c) => (
            <View key={c} style={[styles.card, { flex: 1, gap: 10 }]}>
              <Skeleton width="50%" height={11} />
              <Skeleton width="80%" height={22} />
            </View>
          ))}
        </View>
      ))}
      <View style={[styles.card, { gap: 12 }]}>
        <Skeleton width="35%" height={11} />
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 120 }}>
          {[40, 90, 20, 55, 70, 30, 100].map((h, i) => (
            <Skeleton key={i} height={h} radius={4} style={{ flex: 1 }} width={undefined} />
          ))}
        </View>
      </View>
    </>
  );
}

/** Seven table rows: a row number, a wide name box and an amount box. */
function RowsSkeleton() {
  return (
    <View style={[styles.card, { gap: 10, padding: 12 }]}>
      {Array.from({ length: 7 }, (_, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Skeleton width={18} height={12} />
          <Skeleton height={30} style={{ flex: 1 }} width={undefined} />
          <Skeleton width={80} height={30} />
        </View>
      ))}
    </View>
  );
}

/** A page title, a line under it and three list cards. */
function PageSkeleton() {
  return (
    <>
      <Skeleton width="45%" height={28} />
      <Skeleton width="65%" height={14} />
      <SkeletonItem />
      <SkeletonItem />
      <SkeletonItem />
    </>
  );
}

/** Four list cards. */
function ListSkeleton() {
  return (
    <>
      <SkeletonItem />
      <SkeletonItem />
      <SkeletonItem />
      <SkeletonItem />
    </>
  );
}

/** A row of summary tiles (label over a figure), in the same style as the owner's Dashboard tiles. */
export function SummaryTiles({ tiles }: { tiles: Array<{ label: string; value: string; accent?: boolean }> }) {
  const { width } = useWindowDimensions();
  // Three across fit on a normal phone. On a narrow one the labels wrap ("ENTRIE / S"), so the money tile gets its own
  // row and the counts share the row under it.
  const narrow = width < 380;
  const tile = (t: { label: string; value: string; accent?: boolean }) => (
    // The money tile is wider so a figure like ₱12,345.00 fits; the counts only need a little room.
    <View key={t.label} style={[styles.card, { flex: narrow || !t.accent ? 1 : 2.3, gap: 6, padding: 14 }]}>
      <Text numberOfLines={1} style={styles.label}>{t.label}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ color: t.accent ? colors.accent : colors.text, fontSize: 22, fontWeight: '900' }}>
        {t.value}
      </Text>
    </View>
  );
  if (!narrow) return <View style={{ flexDirection: 'row', gap: 10 }}>{tiles.map(tile)}</View>;
  const money = tiles.filter((t) => t.accent);
  const counts = tiles.filter((t) => !t.accent);
  return (
    <View style={{ gap: 10 }}>
      {money.length > 0 ? <View style={{ flexDirection: 'row' }}>{money.map(tile)}</View> : null}
      {counts.length > 0 ? <View style={{ flexDirection: 'row', gap: 10 }}>{counts.map(tile)}</View> : null}
    </View>
  );
}

/** A row of pill buttons that narrows a list (Today, Week, Month, All). */
export function FilterChips<T extends string>({ options, value, onChange }: { options: Array<{ key: T; label: string }>; value: T; onChange: (key: T) => void }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map((o) => (
        <Pressable
          key={o.key}
          accessibilityRole="tab"
          accessibilityState={{ selected: value === o.key }}
          onPress={() => onChange(o.key)}
          style={{ paddingVertical: 8, paddingHorizontal: 16, borderRadius: 999, backgroundColor: value === o.key ? colors.accent : colors.surface2 }}
        >
          <Text style={{ color: value === o.key ? colors.accentText : colors.text, fontWeight: '700' }}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** What a list shows when it has nothing yet: an icon, a short title, one line of help and, optionally, the next step. */
export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  text: string;
  action?: { title: string; onPress: () => void };
}) {
  return (
    <View style={[styles.card, { alignItems: 'center', gap: 10, paddingVertical: 32 }]}>
      <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={30} color={colors.accent} />
      </View>
      <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800', textAlign: 'center' }}>{title}</Text>
      <Text style={[styles.muted, { textAlign: 'center' }]}>{text}</Text>
      {action ? (
        <View style={{ alignSelf: 'stretch', marginTop: 6 }}>
          <Button title={action.title} onPress={action.onPress} />
        </View>
      ) : null}
    </View>
  );
}

/** A small calendar tile ("19" over "NOV") that gives a row something to find it by. */
export function DateTile({ day, month, muted }: { day: string; month: string; muted?: boolean }) {
  return (
    <View style={[styles.dateTile, muted && { backgroundColor: colors.surface2 }]} accessible={false}>
      <Text style={{ color: muted ? colors.muted : colors.accent, fontSize: 20, fontWeight: '900', lineHeight: 22 }}>{day}</Text>
      <Text style={{ color: colors.muted, fontSize: 10, fontWeight: '800', letterSpacing: 1 }}>{month}</Text>
    </View>
  );
}

/** A person's tile: their initials on the same rounded block as the History date tiles. Grey when the account is disabled. */
export function InitialsTile({ name, muted }: { name: string; muted?: boolean }) {
  return (
    <View style={[styles.dateTile, muted && { backgroundColor: colors.surface2 }]} accessible={false}>
      <Text style={{ color: muted ? colors.muted : colors.accent, fontSize: 20, fontWeight: '900' }}>{initialsOf(name)}</Text>
    </View>
  );
}

/** The heading above a group of rows, with the group's total. */
export function GroupHeader({ title, detail, total }: { title: string; detail: string; total: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, marginTop: 6 }} accessibilityRole="header">
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, flexShrink: 1 }}>
        <Text style={styles.label}>{title}</Text>
        <Text style={{ color: colors.muted, fontSize: 12 }}>{detail}</Text>
      </View>
      <Text style={{ color: colors.text, fontSize: 14, fontWeight: '800' }}>{total}</Text>
    </View>
  );
}

/**
 * One page in a History list: a date tile, the amount as the strongest text, a muted line under it, and on the right
 * either "Waiting to upload" (only when it matters) or a chevron when the row opens something.
 */
export function PageRow({
  date,
  amount,
  detail,
  extra,
  badge,
  waiting,
  onPress,
}: {
  date: { day: string; month: string };
  amount: string;
  detail: string;
  /** A second muted line, for a row that has more to say (a payment's receipt number). */
  extra?: string;
  /** A small label under the text, for the one row that is different (for example "Current"). */
  badge?: { text: string; tone?: 'ok' | 'warn' | 'info' };
  waiting?: boolean;
  onPress?: () => void;
}) {
  const label = badge ?? (waiting ? { text: 'Waiting to upload', tone: 'warn' as const } : undefined);
  const content = (
    <View style={[styles.card, { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 }, waiting && { borderColor: tint(colors.warn, 0.55) }]}>
      <DateTile day={date.day} month={date.month} muted={waiting} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text numberOfLines={1} style={{ color: colors.accent, fontSize: 20, fontWeight: '900' }}>{amount}</Text>
        <Text numberOfLines={1} style={styles.muted}>{detail}</Text>
        {extra ? <Text numberOfLines={1} style={[styles.muted, { fontSize: 13 }]}>{extra}</Text> : null}
        {/* Under the text, not beside it, so the amount and the name keep their room. */}
        {label ? (
          <View style={{ marginTop: 4 }}>
            <Badge tone={label.tone ?? 'info'} text={label.text} />
          </View>
        ) : null}
      </View>
      {onPress ? <Ionicons name="chevron-forward" size={20} color={colors.muted} /> : null}
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable accessibilityRole="button" onPress={onPress}>
      {content}
    </Pressable>
  );
}

export function Row({ children, between = true }: { children: ReactNode; between?: boolean }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: between ? 'space-between' : 'flex-start', gap: 10 }}>{children}</View>;
}

/** The badge tone that goes with a membership status. */
export function statusTone(status: string): 'ok' | 'warn' | 'bad' | 'info' {
  if (status === 'Active') return 'ok';
  if (status === 'Expiring Soon') return 'warn';
  if (status === 'Expired') return 'bad';
  return 'info';
}

/** The colour that goes with a membership status: green when active, amber when expiring, red when expired. */
export function statusColor(status: string): string {
  if (status === 'Active') return colors.accent;
  if (status === 'Expiring Soon') return colors.warn;
  if (status === 'Expired') return colors.danger;
  return colors.muted;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  fill: { flex: 1, gap: 14 },
  brandBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.bg,
  },
  brandText: { color: colors.text, fontSize: 17, fontWeight: '900', fontStyle: 'italic', letterSpacing: 1.5 },
  brandSub: { color: colors.muted, fontSize: 10, fontWeight: '800', letterSpacing: 2 },
  content: { padding: 18, paddingBottom: 40 },
  title: { color: colors.text, fontSize: 30, fontWeight: '900', letterSpacing: -0.5 },
  muted: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  card: { backgroundColor: colors.surface, borderRadius: 20, borderWidth: 1, borderColor: colors.border, padding: 18, gap: 12 },
  label: { color: colors.muted, fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1.2 },
  body: { color: colors.text, fontSize: 16, lineHeight: 22 },
  button: { minHeight: 54, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  buttonSmall: { minHeight: 42, borderRadius: 12, paddingHorizontal: 14 },
  buttonPill: { borderRadius: 999, borderBottomWidth: 4 },
  buttonText: { color: colors.text, fontSize: 16, fontWeight: '700' },
  buttonTextPrimary: { color: colors.accentText, fontWeight: '900', letterSpacing: 1.2 },
  input: { minHeight: 54, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface2, color: colors.text, paddingHorizontal: 16, fontSize: 16 },
  inputRow: { flexDirection: 'row', alignItems: 'center' },
  inputBare: { flex: 1, minHeight: 52, color: colors.text, fontSize: 16, padding: 0 },
  notice: { borderLeftWidth: 4, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14 },
  badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' },
  dateTile: { width: 52, height: 56, borderRadius: 14, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center', gap: 1 },
  loading: { alignItems: 'center', justifyContent: 'center', gap: 12, padding: 40 },
});
