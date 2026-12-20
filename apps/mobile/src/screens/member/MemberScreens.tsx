import { useEffect, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import { MembershipSummary, type ReceiptData } from '@neofit/core';
import { dateOfIso, longDate, pesoText, shortDate, todayText } from '../../format';
import { dateTile, initialsOf } from '../../historyView';
import { currentPaymentId, groupByYear, isOwnRate, periodRemaining, planRate, renewalPrice, splitPlan, type RatePeriod } from '../../memberView';
import type { MemberStackParams } from '../../navigation/types';
import { notify } from '../../platform/confirm';
import { useAvatarUrls } from '../../ProfilePhoto';
import { messageOf, useAsync, useAuthState, useServices } from '../../state';
import { Badge, Body, Button, Card, GroupHeader, Loading, Notice, Row, Screen, statusTone, Title, colors, statusColor } from '../../ui';
import { Bell, GymCard, NewsCard, PaymentRow, PeriodSwitch, RateCard, Ticket, TicketLine } from './parts';
import type { AnnouncementRow } from '../../cloud/types';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { seenKey, unreadCount } from '../../gymInfo';

/** "1 payment" or "3 payments". */
function paymentsText(count: number): string {
  return `${count} ${count === 1 ? 'payment' : 'payments'}`;
}

function useMemberAccountId(): string {
  const state = useAuthState();
  if (state.kind !== 'member') throw new Error('The member screens need a member to be signed in.');
  return state.account.id;
}

/** The member ID card (photo, name, plan and days left), the last payment, and the gym's hours and contact details. The bell holds the plan warning and the announcements. */
export function MemberHomeScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MemberStackParams>>();
  const { members, notifications } = useServices();
  const state = useAuthState();
  const accountId = useMemberAccountId();
  const initial = state.kind === 'member' ? state.account : null;
  const data = useAsync(async () => {
    // The rates are only for the renewal price; if they cannot be loaded, Home simply leaves the price out.
    // The news and the gym details are extras: if they cannot be loaded, Home shows the membership without them.
    const [account, payments, news, gym] = await Promise.all([
      members.accountById(accountId),
      members.payments(accountId),
      members.announcements().catch((): AnnouncementRow[] => []),
      members.gymInfo().catch(() => null),
    ]);
    return { account: account ?? initial, last: payments[0] ?? null, posted: news.map((n) => n.postedAt), gym };
  }, [accountId]);

  // When the member last opened the notifications, read again each time Home comes back into view.
  const focused = useIsFocused();
  const [lastSeen, setLastSeen] = useState<string | null>(null);
  useEffect(() => {
    if (focused) AsyncStorage.getItem(seenKey(accountId)).then(setLastSeen).catch(() => undefined);
  }, [focused, accountId]);

  // Turn on reminders once, quietly: a refusal or an emulator only means the Home notice has to do.
  useEffect(() => {
    notifications.enable(accountId).catch(() => false);
  }, [notifications, accountId]);

  // The signed-in account is refreshed when the photo changes on the Account tab.
  const photoPath = initial?.avatarPath;
  const photoUrl = useAvatarUrls([photoPath]).get(photoPath ?? '');

  const account = data.data?.account ?? initial;
  if (!account) return <Screen><Loading variant="page" /></Screen>;
  const today = todayText();
  const summary = new MembershipSummary(account.joinedDate, account.expiryDate, today);
  const status = summary.status;
  // One colour for the whole countdown, so it never disagrees with the badge: green, amber or red.
  const tone = statusColor(status);
  const plan = splitPlan(account.plan);
  const remaining = periodRemaining(account, data.data?.last ?? null, today);
  const start = data.data?.last?.periodStart ?? account.joinedDate;
  const unread = unreadCount(data.data?.posted ?? [], lastSeen, summary.needsRenewalNotice, today);

  return (
    <Screen brand brandRight={<Bell count={unread} onPress={() => navigation.navigate('Notifications')} />} onRefresh={data.reload} refreshing={data.loading}>
      {data.error ? <Notice kind="error">{data.error}</Notice> : null}

      <Card>
        {/* The member's ID: photo, name and number, to show at the front desk. */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <MemberPhoto name={account.name} url={photoUrl} />
          <View style={{ flex: 1, gap: 4, alignItems: 'flex-start' }}>
            <Text accessibilityRole="header" numberOfLines={2} style={{ color: colors.text, fontSize: 21, fontWeight: '900' }}>{account.name}</Text>
            <Text style={{ color: colors.muted, fontSize: 14, fontWeight: '700' }}>{account.memberId}</Text>
            <Badge tone={statusTone(status)} text={status} />
          </View>
        </View>
        <View style={{ height: 1, backgroundColor: colors.border }} />
        <View style={{ gap: 2 }}>
          <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800' }}>{plan.title}</Text>
          {plan.detail ? <Body muted>{plan.detail}</Body> : null}
        </View>
        <View style={{ alignItems: 'center', paddingVertical: 8 }}>
          <Text accessibilityLabel={`${summary.daysLeft} days left`} style={{ color: tone, fontSize: 64, fontWeight: '800' }}>{summary.daysLeft}</Text>
          <Body muted>{summary.daysLeft === 1 ? 'day left' : 'days left'}</Body>
        </View>
        {/* The bar is the time left in the current period, so it shrinks as the plan runs out. */}
        <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(remaining * 100) }} style={{ height: 8, backgroundColor: colors.surface2, borderRadius: 999, overflow: 'hidden' }}>
          <View style={{ width: `${remaining * 100}%`, height: '100%', backgroundColor: tone }} />
        </View>
        <View style={{ flexDirection: 'row', backgroundColor: colors.surface2, borderRadius: 12, paddingVertical: 12 }}>
          <View style={{ flex: 1, paddingHorizontal: 14, gap: 2 }}>
            <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700' }}>{start && start > today ? 'Starts' : 'Started'}</Text>
            <Text style={{ color: colors.text, fontSize: 15, fontWeight: '800' }}>{shortDate(start)}</Text>
          </View>
          <View style={{ width: 1, backgroundColor: colors.border }} />
          <View style={{ flex: 1, paddingHorizontal: 14, gap: 2, alignItems: 'flex-end' }}>
            <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700' }}>{status === 'Expired' ? 'Plan ended' : 'Plan ends'}</Text>
            <Text style={{ color: colors.text, fontSize: 15, fontWeight: '800' }}>{shortDate(account.expiryDate)}</Text>
          </View>
        </View>
      </Card>

      {data.data?.last ? <LastPaymentCard payment={data.data.last} onPress={(paymentId) => navigation.navigate('Receipt', { paymentId })} /> : null}

      {data.data?.gym ? <GymCard info={data.data.gym} /> : null}
    </Screen>
  );
}

/** The member's photo in a green ring, or their initials when there is no photo. */
function MemberPhoto({ name, url }: { name: string; url: string | undefined }) {
  return (
    <View style={{ width: 84, height: 84, borderRadius: 42, borderWidth: 2, borderColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
      {url ? (
        <Image source={{ uri: url }} accessibilityLabel={`Photo of ${name}`} style={{ width: 74, height: 74, borderRadius: 37 }} />
      ) : (
        <View style={{ width: 74, height: 74, borderRadius: 37, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: colors.accent, fontSize: 26, fontWeight: '900' }}>{initialsOf(name)}</Text>
        </View>
      )}
    </View>
  );
}

/** The newest payment on Home; tapping it opens the receipt. */
function LastPaymentCard({ payment, onPress }: { payment: { id: string; paidAt: string; amount: number }; onPress: (paymentId: string) => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={() => onPress(payment.id)}>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '800' }}>Last payment · {shortDate(dateOfIso(payment.paidAt))}</Text>
          <Text style={{ color: colors.text, fontSize: 18, fontWeight: '900' }}>{pesoText(payment.amount)}</Text>
        </View>
        <Text style={{ color: colors.accent, fontWeight: '800' }}>Receipt ›</Text>
      </Card>
    </Pressable>
  );
}

export function MemberPaymentsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MemberStackParams>>();
  const { members } = useServices();
  const accountId = useMemberAccountId();
  const payments = useAsync(() => members.payments(accountId), [accountId]);
  const year = todayText().slice(0, 4);
  const thisYear = (payments.data ?? []).filter((p) => dateOfIso(p.paidAt).startsWith(year));
  const paidThisYear = thisYear.reduce((sum, p) => sum + p.amount, 0);
  const groups = groupByYear(payments.data ?? []);
  const currentId = currentPaymentId(payments.data ?? [], todayText());

  return (
    <Screen brand onRefresh={payments.reload} refreshing={payments.loading}>
      <Title sub={`${paymentsText(thisYear.length)} in ${year}`}>My Payments</Title>
      {payments.error ? <Notice kind="error">{payments.error}</Notice> : null}
      {payments.loading && !payments.data ? <Loading /> : null}
      {payments.data ? (
        <Card style={{ backgroundColor: colors.accentSoft, borderColor: 'transparent' }}>
          <Row><Body strong>Paid this year</Body><Text style={{ color: colors.accent, fontSize: 24, fontWeight: '900' }}>{pesoText(paidThisYear)}</Text></Row>
        </Card>
      ) : null}
      {payments.data?.length === 0 ? <Body muted>No payments yet.</Body> : null}
      {groups.map((g) => (
        <View key={g.year} style={{ gap: 10 }}>
          {/* A year heading only helps once there is more than one year. */}
          {groups.length > 1 ? <GroupHeader title={g.year} detail={paymentsText(g.items.length)} total={pesoText(g.total)} /> : null}
          {g.items.map((p) => (
            <PaymentRow
              key={p.id}
              date={dateTile(dateOfIso(p.paidAt))}
              amount={pesoText(p.amount)}
              period={`${shortDate(p.periodStart)} – ${shortDate(p.periodEnd)}`}
              receiptNo={p.receiptNo}
              current={p.id === currentId}
              onPress={() => navigation.navigate('Receipt', { paymentId: p.id })}
            />
          ))}
        </View>
      ))}
    </Screen>
  );
}

export function ReceiptScreen({ route }: NativeStackScreenProps<MemberStackParams, 'Receipt'>) {
  const { members, documents } = useServices();
  const state = useAuthState();
  const accountId = useMemberAccountId();
  const payments = useAsync(() => members.payments(accountId), [accountId]);
  const [busy, setBusy] = useState<'pdf' | 'share'>();

  const payment = payments.data?.find((p) => p.id === route.params.paymentId);
  if (payments.error) return <Screen><Notice kind="error">{payments.error}</Notice></Screen>;
  if (!payment || state.kind !== 'member') return <Screen><Loading variant="page" /></Screen>;

  const receipt: ReceiptData = {
    receiptNo: payment.receiptNo,
    amount: payment.amount,
    memberName: state.account.name,
    memberId: state.account.memberId,
    plan: payment.plan,
    paidOn: dateOfIso(payment.paidAt),
    periodStart: payment.periodStart,
    periodEnd: payment.periodEnd,
  };

  const run = async (kind: 'pdf' | 'share') => {
    setBusy(kind);
    try {
      if (kind === 'pdf') await documents.saveReceiptAsPdf(receipt);
      else await documents.shareReceipt(receipt);
    } catch (err) {
      notify('Could not make the receipt', messageOf(err));
    } finally {
      setBusy(undefined);
    }
  };

  const plan = splitPlan(receipt.plan);

  return (
    <Screen>
      {/* The title is the top bar's; the ticket starts with the gym's name. */}
      <Ticket amount={pesoText(receipt.amount)} receiptNo={receipt.receiptNo}>
        <TicketLine label="Date paid" value={longDate(receipt.paidOn)} first />
        <TicketLine label="Member" value={receipt.memberName} />
        <TicketLine label="Plan" value={plan.title} detail={plan.detail} />
        <TicketLine label="Period" value={`${shortDate(receipt.periodStart)} – ${shortDate(receipt.periodEnd)}`} />
        <TicketLine label="Paid at" value="NeoFit front desk" />
      </Ticket>
      <Body muted>This is a payment acknowledgment, not an official receipt of the Bureau of Internal Revenue.</Body>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}><Button pill title="Save as PDF" onPress={() => run('pdf')} busy={busy === 'pdf'} /></View>
        <View style={{ flex: 1 }}><Button pill title="Share" kind="secondary" onPress={() => run('share')} busy={busy === 'share'} /></View>
      </View>
    </Screen>
  );
}

const PERIOD_NOUN: Record<RatePeriod, string> = { monthly: 'month', semi: 'half month', daily: 'day' };

/** One price per plan for the chosen period, with the member's own plan marked, then the announcements. */
export function MemberRatesScreen() {
  const { members } = useServices();
  const state = useAuthState();
  const plan = state.kind === 'member' ? state.account.plan : undefined;
  const [chosen, setChosen] = useState<RatePeriod>();
  const period = chosen ?? (plan ? planRate(plan).period : 'monthly');
  const data = useAsync(async () => {
    const [rates, news] = await Promise.all([members.rates(), members.announcements()]);
    return { rates, news };
  }, []);

  return (
    <Screen brand onRefresh={data.reload} refreshing={data.loading}>
      <Title sub="Official prices and announcements">Rates & News</Title>
      {data.error ? <Notice kind="error">{data.error}</Notice> : null}
      {data.loading && !data.data ? <Loading /> : null}
      {data.data ? <PeriodSwitch value={period} onChange={setChosen} /> : null}
      {data.data?.rates.map((r) => (
        <RateCard
          key={`${r.category}|${r.type}`}
          name={r.category}
          detail={r.type}
          price={pesoText(r[period])}
          mine={plan !== undefined && isOwnRate(plan, r, period)}
        />
      ))}
      {data.data ? <Body muted>Prices per {PERIOD_NOUN[period]}. Pay at the front desk.</Body> : null}
      {data.data?.news.length ? <Text style={{ color: colors.accent, fontWeight: '900', marginTop: 6 }}>News</Text> : null}
      {data.data?.news.map((n) => (
        <NewsCard key={n.id} title={n.title} body={n.body} date={shortDate(dateOfIso(n.postedAt))} />
      ))}
    </Screen>
  );
}
