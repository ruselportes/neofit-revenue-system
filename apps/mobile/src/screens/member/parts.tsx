import { useState, type ReactNode } from 'react';
import { Image, Linking, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { RatePeriod } from '../../memberView';
import { DAY_NAMES, dayHoursText, openStatus, type GymInfo, type OpenStatus } from '../../gymInfo';
import { initialsOf } from '../../historyView';
import { Card, colors } from '../../ui';

/** The member's photo in a circle, or their initials when there is no photo. */
export function MemberPhoto({ name, url, size }: { name: string; url: string | undefined; size: number }) {
  const circle = { width: size, height: size, borderRadius: size / 2 };
  if (url) return <Image source={{ uri: url }} accessibilityLabel={`Photo of ${name}`} style={circle} />;
  return (
    <View style={[circle, { backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' }]}>
      <Text style={{ color: colors.text, fontSize: size * 0.34, fontWeight: '700' }}>{initialsOf(name)}</Text>
    </View>
  );
}

const RING = 208;
const RING_LINE = 11;

/**
 * A ring that empties as the plan runs out, with `children` in the middle. `share` is the part that is left, 0 to 1.
 * It is drawn with plain views: a half circle of colour is turned behind two windows, one for each side of the ring.
 */
export function DaysRing({ share, tone, children }: { share: number; tone: string; children: ReactNode }) {
  const left = Math.min(1, Math.max(0, share));
  const half = (side: 'right' | 'left', part: number) => (
    <View style={{ position: 'absolute', top: 0, [side]: 0, width: RING / 2, height: RING, overflow: 'hidden' }}>
      <View
        style={{
          position: 'absolute',
          top: 0,
          [side]: 0,
          width: RING,
          height: RING,
          borderRadius: RING / 2,
          borderWidth: RING_LINE,
          borderColor: 'transparent',
          borderTopColor: tone,
          borderRightColor: tone,
          // At 45 degrees the coloured half covers the right side exactly.
          transform: [{ rotate: `${45 + part * 360 - 180}deg` }],
        }}
      />
    </View>
  );
  return (
    <View style={{ width: RING, height: RING, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', width: RING, height: RING, borderRadius: RING / 2, borderWidth: RING_LINE, borderColor: colors.surface2 }} />
      {left > 0 ? half('right', Math.min(left, 0.5)) : null}
      {left > 0.5 ? half('left', left) : null}
      {children}
    </View>
  );
}

/**
 * A plain line of a member screen: a title, a muted line and something at the right, with a thin line under it.
 * With `children` it opens in place.
 */
export function PlainRow({
  title,
  detail,
  value,
  tone = colors.text,
  open,
  onPress,
  chevron = true,
  last = false,
  children,
}: {
  title: string;
  detail?: string;
  value?: string;
  /** The colour of the title. */
  tone?: string;
  open?: boolean;
  onPress?: () => void;
  chevron?: boolean;
  last?: boolean;
  children?: ReactNode;
}) {
  const content = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 12 }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: tone, fontSize: 16, fontWeight: '600' }}>{title}</Text>
        {detail ? <Text style={{ color: colors.muted, fontSize: 13 }}>{detail}</Text> : null}
      </View>
      {value ? <Text style={{ color: colors.text, fontSize: 16 }}>{value}</Text> : null}
      {onPress && chevron ? (
        <Ionicons name={open === undefined ? 'chevron-forward' : open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
      ) : null}
    </View>
  );
  return (
    <View style={!last && { borderBottomWidth: 1, borderBottomColor: colors.border }}>
      {onPress ? (
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={onPress} style={({ pressed }) => pressed && { opacity: 0.6 }}>
          {content}
        </Pressable>
      ) : (
        content
      )}
      {open && children ? <View style={{ paddingBottom: 16, gap: 10 }}>{children}</View> : null}
    </View>
  );
}

/** The receipt as a ticket: gym name, amount and PAID stamp, a tear line, then the details. */
export function Ticket({ amount, receiptNo, children }: { amount: string; receiptNo: string; children: ReactNode }) {
  const notch = { position: 'absolute' as const, top: 0, width: 20, height: 20, borderRadius: 10, backgroundColor: colors.bg };
  return (
    <View style={{ backgroundColor: colors.surface, borderRadius: 14, overflow: 'hidden' }}>
      <View style={{ alignItems: 'center', gap: 4, padding: 20, paddingTop: 44 }}>
        <Text style={{ color: colors.muted, fontSize: 13, fontWeight: '800' }}>NeoFit Fitness Gym</Text>
        <Text style={{ color: colors.accent, fontSize: 40, fontWeight: '900' }}>{amount}</Text>
        <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700' }}>Receipt no. {receiptNo}</Text>
        <View style={{ position: 'absolute', right: 14, top: 14, borderWidth: 2, borderColor: colors.accent, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 3, transform: [{ rotate: '8deg' }] }}>
          <Text style={{ color: colors.accent, fontSize: 12, fontWeight: '900', letterSpacing: 2 }}>PAID</Text>
        </View>
      </View>
      <View style={{ height: 20, justifyContent: 'center' }}>
        <View style={{ marginHorizontal: 18, borderTopWidth: 2, borderStyle: 'dashed', borderColor: colors.border }} />
        <View style={[notch, { left: -10 }]} />
        <View style={[notch, { right: -10 }]} />
      </View>
      <View style={{ paddingHorizontal: 18, paddingBottom: 10 }}>{children}</View>
    </View>
  );
}

export function TicketLine({ label, value, detail, first = false }: { label: string; value: string; detail?: string; first?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingVertical: 11, borderTopWidth: first ? 0 : 1, borderTopColor: colors.border }}>
      <Text style={{ color: colors.muted, fontSize: 14, fontWeight: '700' }}>{label}</Text>
      <View style={{ flex: 1, alignItems: 'flex-end', gap: 2 }}>
        <Text style={{ color: colors.text, fontSize: 14, fontWeight: '800', textAlign: 'right' }}>{value}</Text>
        {detail ? <Text style={{ color: colors.muted, fontSize: 12, textAlign: 'right' }}>{detail}</Text> : null}
      </View>
    </View>
  );
}

const PERIODS: Array<{ value: RatePeriod; label: string }> = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'semi', label: 'Semi-monthly' },
  { value: 'daily', label: 'Daily' },
];

/** Monthly, Semi-monthly or Daily: which price the rate cards show. */
export function PeriodSwitch({ value, onChange }: { value: RatePeriod; onChange: (next: RatePeriod) => void }) {
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 999, padding: 4 }}>
      {PERIODS.map((p) => {
        const on = p.value === value;
        return (
          <Pressable
            key={p.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(p.value)}
            style={{ flex: 1, minHeight: 40, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.accent : 'transparent' }}
          >
            <Text style={{ color: on ? colors.accentText : colors.muted, fontSize: 13, fontWeight: '900' }}>{p.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function RateCard({ name, detail, price, mine }: { name: string; detail: string; price: string; mine: boolean }) {
  return (
    <Card style={[{ flexDirection: 'row', alignItems: 'center', gap: 12 }, mine && { borderColor: colors.accent, borderWidth: 2, backgroundColor: colors.accentSoft }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <Text style={{ color: colors.text, fontSize: 16, fontWeight: '900' }}>{name}</Text>
          {mine ? (
            <View style={{ backgroundColor: colors.accent, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
              <Text style={{ color: colors.accentText, fontSize: 11, fontWeight: '900' }}>Your plan</Text>
            </View>
          ) : null}
        </View>
        <Text style={{ color: colors.muted, fontSize: 13 }}>{detail}</Text>
      </View>
      <Text style={{ color: colors.text, fontSize: 20, fontWeight: '900' }}>{price}</Text>
    </Card>
  );
}

export function NewsCard({ label, title, body, date }: { label?: string; title: string; body: string; date: string }) {
  return (
    <Card style={{ gap: 6 }}>
      {label ? <Text style={{ color: colors.accent, fontSize: 12, fontWeight: '800' }}>{label}</Text> : null}
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
        <Text style={{ flex: 1, color: colors.text, fontSize: 16, fontWeight: '900' }}>{title}</Text>
        <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700' }}>{date}</Text>
      </View>
      <Text style={{ color: colors.text, fontSize: 13, lineHeight: 19 }}>{body}</Text>
    </Card>
  );
}

/** The bell on Home, with a red count of unread notifications. */
export function Bell({ count, onPress }: { count: number; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={count > 0 ? `Notifications, ${count} new` : 'Notifications'}
      onPress={onPress}
      hitSlop={8}
      style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}
    >
      <Ionicons name={count > 0 ? 'notifications' : 'notifications-outline'} size={24} color={count > 0 ? colors.warn : colors.text} />
      {count > 0 ? (
        <View style={{ position: 'absolute', top: -2, right: -2, minWidth: 20, height: 20, paddingHorizontal: 5, borderRadius: 10, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#fff', fontSize: 11, fontWeight: '900' }}>{count > 9 ? '9+' : count}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

function ContactRow({ icon, label, value, url }: { icon: 'location-outline' | 'call-outline' | 'mail-outline' | 'logo-facebook'; label: string; value: string; url?: string }) {
  const content = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}>
      <Ionicons name={icon} size={20} color={colors.accent} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.muted, fontSize: 12 }}>{label}</Text>
        <Text style={{ color: url ? colors.accent : colors.text, fontSize: 14, fontWeight: '600' }}>{value}</Text>
      </View>
    </View>
  );
  if (!url) return content;
  return (
    <Pressable accessibilityRole="link" onPress={() => Linking.openURL(url).catch(() => undefined)}>
      {content}
    </Pressable>
  );
}

/** The colour and label for each opening state. Any other state means the hours are not set yet. */
const OPEN_STATE_LOOK: Record<string, { tone: string; label: string }> = {
  open: { tone: colors.ok, label: 'Open now' },
  closed: { tone: colors.danger, label: 'Closed now' },
};

/** The line beside the Open now / Closed now label: until when it is open, or when it opens next. */
function openDetail(status: OpenStatus): string {
  if (status.state === 'open') return `Until ${status.until}`;
  if (status.state === 'closed') return status.next ? `Opens ${status.next}` : '';
  return 'Ask at the front desk.';
}

/** Two lines on Home: the gym's hours with Open now or Closed now, and its contact details. Each opens in place. */
export function GymRows({ info, now = new Date() }: { info: GymInfo; now?: Date }) {
  const [open, setOpen] = useState<'hours' | 'contact'>();
  const toggle = (row: 'hours' | 'contact') => setOpen(open === row ? undefined : row);
  const status = openStatus(info.hours, now);
  const { tone, label } = OPEN_STATE_LOOK[status.state] ?? { tone: colors.text, label: 'Hours coming soon' };
  const hasFacebook = /^https:\/\//i.test(info.facebookUrl);
  const contacts = [info.address && 'address', info.phone && 'phone', info.email && 'email', hasFacebook && 'Facebook'].filter(Boolean).join(', ');
  const hasMore = status.state !== 'unset' || !!info.note;

  return (
    <>
      <PlainRow
        title={label}
        tone={tone}
        detail={openDetail(status)}
        open={hasMore ? open === 'hours' : undefined}
        onPress={hasMore ? () => toggle('hours') : undefined}
        last={!contacts}
      >
        {status.state !== 'unset'
          ? [1, 2, 3, 4, 5, 6, 0].map((d) => {
              const today = d === now.getDay();
              return (
                <View key={d} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ color: today ? colors.text : colors.muted, fontWeight: today ? '700' : '400' }}>{DAY_NAMES[d]}</Text>
                  <Text style={{ color: colors.text, fontWeight: today ? '700' : '400' }}>{dayHoursText(info.hours.find((h) => h.day === d))}</Text>
                </View>
              );
            })
          : null}
        {info.note ? <Text style={{ color: colors.muted, fontSize: 13 }}>{info.note}</Text> : null}
      </PlainRow>
      {contacts ? (
        <PlainRow title="Contact the gym" detail={contacts.replace(/^./, (l) => l.toUpperCase())} open={open === 'contact'} onPress={() => toggle('contact')} last>
          {info.address ? <ContactRow icon="location-outline" label="Address" value={info.address} /> : null}
          {info.phone ? <ContactRow icon="call-outline" label="Call" value={info.phone} url={`tel:${info.phone.replace(/[^\d+]/g, '')}`} /> : null}
          {info.email ? <ContactRow icon="mail-outline" label="Email" value={info.email} url={`mailto:${info.email}`} /> : null}
          {hasFacebook ? <ContactRow icon="logo-facebook" label="Facebook" value="Neofit Fitness Gym" url={info.facebookUrl} /> : null}
        </PlainRow>
      ) : null}
    </>
  );
}
