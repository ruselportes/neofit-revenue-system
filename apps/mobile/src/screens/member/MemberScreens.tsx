import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import { MembershipSummary, type ReceiptData } from '@neofit/core';
import { dateOfIso, longDate, pesoText, shortDate, todayText } from '../../format';
import { currentPaymentId, groupByYear, isOwnRate, periodRemaining, planRate, renewalPrice, splitPlan, type RatePeriod } from '../../memberView';
import type { MemberStackParams } from '../../navigation/types';
import { notify } from '../../platform/confirm';
import { useAvatarUrls } from '../../ProfilePhoto';
import { messageOf, useAsync, useAuthState, useServices } from '../../state';
import { Body, Button, Card, Loading, Notice, Screen, Title, colors, statusColor } from '../../ui';
import { Bell, DaysRing, GymRows, MemberPhoto, NewsCard, PeriodSwitch, PlainRow, RateCard, Ticket, TicketLine } from './parts';
import type { AnnouncementRow } from '../../cloud/types';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { seenKey, unreadCount } from '../../gymInfo';

function useMemberAccountId(): string {
  const state = useAuthState();
  if (state.kind !== 'member') throw new Error('The member screens need a member to be signed in.');
  return state.account.id;
}

/** Who the member is (to show at the front desk), a ring with the days left, the renewal price when the plan is ending, the last payment, and the gym's hours and contact details. */
export function MemberHomeScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MemberStackParams>>();
  const { members, notifications } = useServices();
  const state = useAuthState();
  const accountId = useMemberAccountId();
  const initial = state.kind === 'member' ? state.account : null;
  const data = useAsync(async () => {
    // The rates are only for the renewal price; if they cannot be loaded, Home simply leaves the price out.
    // The news and the gym details are extras: if they cannot be loaded, Home shows the membership without them.
    const [account, payments, news, gym, rates] = await Promise.all([
      members.accountById(accountId),
      members.payments(accountId),
      members.announcements().catch((): AnnouncementRow[] => []),
      members.gymInfo().catch(() => null),
      members.rates().catch(() => []),
    ]);
    return { account: account ?? initial, last: payments[0] ?? null, posted: news.map((n) => n.postedAt), gym, rates };
  }, [accountId]);

  // When the member last opened the notifications, read again each time Home comes back into view.
  const focused = useIsFocused();
  const [lastSeen, setLastSeen] = useState<string | null>(null);
  useEffect(() => {
    if (focused) AsyncStorage.getItem(seenKey(accountId)).then(setLastSeen).catch(() => undefined);
  }, [focused, accountId]);

  // Turn on reminders once, quietly: a refusal or an emulator only means the Home notice has to do.
  useEffect(() => {
    notifications.enable(accountId).catch((err) => console.warn('Reminders could not be turned on:', err));
  }, [notifications, accountId]);

  // The signed-in account is refreshed when the photo changes on the Account tab.
  const photoPath = initial?.avatarPath;
  const photoUrl = useAvatarUrls([photoPath]).get(photoPath ?? '');

  const account = data.data?.account ?? initial;
  if (!account) return <Screen><Loading variant="page" /></Screen>;
  const today = todayText();
  const summary = new MembershipSummary(account.joinedDate, account.expiryDate, today);
  const status = summary.status;
  // One colour for the ring and the status, so they never disagree: green, amber or red.
  const tone = statusColor(status);
  const plan = splitPlan(account.plan);
  const last = data.data?.last ?? null;
  const remaining = periodRemaining(account, last, today);
  const start = last?.periodStart ?? account.joinedDate;
  const daysText = summary.daysLeft === 1 ? 'day left' : 'days left';
  // The price shows only when it is time to renew.
  const price = summary.needsRenewalNotice ? renewalPrice(account.plan, data.data?.rates ?? []) : null;
  const unread = unreadCount(data.data?.posted ?? [], lastSeen, summary.needsRenewalNotice, today);

  return (
    <Screen brand brandRight={<Bell count={unread} onPress={() => navigation.navigate('Notifications')} />} onRefresh={data.reload} refreshing={data.loading}>
      {data.error ? <Notice kind="error">{data.error}</Notice> : null}

      {/* The member's ID: photo, name and number, to show at the front desk. */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <MemberPhoto name={account.name} url={photoUrl} size={60} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text accessibilityRole="header" numberOfLines={2} style={{ color: colors.text, fontSize: 20, fontWeight: '700' }}>{account.name}</Text>
          <Text style={{ color: colors.muted, fontSize: 14 }}>{account.memberId}</Text>
        </View>
      </View>

      <View style={{ gap: 14, paddingVertical: 10 }}>
        <DaysRing share={remaining} tone={tone}>
          <View accessible accessibilityLabel={`${summary.daysLeft} ${daysText}, ${status}`} style={{ alignItems: 'center' }}>
            <Text style={{ color: colors.text, fontSize: 60, lineHeight: 68, fontWeight: '700' }}>{summary.daysLeft}</Text>
            <Text style={{ color: colors.muted, fontSize: 14 }}>{daysText}</Text>
            <Text style={{ color: tone, fontSize: 14, fontWeight: '700', marginTop: 6 }}>{status}</Text>
          </View>
        </DaysRing>
        <View style={{ alignItems: 'center', gap: 2 }}>
          <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700', textAlign: 'center' }}>{plan.title}</Text>
          {plan.detail ? <Body muted>{plan.detail}</Body> : null}
          <Body muted>{status === 'Expired' ? `Ended ${shortDate(account.expiryDate)}` : `${shortDate(start)} to ${shortDate(account.expiryDate)}`}</Body>
        </View>
      </View>

      {price !== null ? (
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ color: colors.text, fontSize: 16, fontWeight: '700' }}>{status === 'Expired' ? 'Renew to continue' : `Renew by ${shortDate(account.expiryDate)}`}</Text>
            <Text style={{ color: colors.muted, fontSize: 13 }}>Pay at the front desk</Text>
          </View>
          <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700' }}>{pesoText(price)}</Text>
        </Card>
      ) : null}

      <View>
        {last ? (
          <PlainRow
            title="Last payment"
            detail={shortDate(dateOfIso(last.paidAt))}
            value={pesoText(last.amount)}
            onPress={() => navigation.navigate('Receipt', { paymentId: last.id })}
            last={!data.data?.gym}
          />
        ) : null}
        {data.data?.gym ? <GymRows info={data.data.gym} /> : null}
      </View>
    </Screen>
  );
}

export function MemberPaymentsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MemberStackParams>>();
  const { members } = useServices();
  const accountId = useMemberAccountId();
  const payments = useAsync(() => members.payments(accountId), [accountId]);
  const all = payments.data ?? [];
  const year = todayText().slice(0, 4);
  const paidThisYear = all.filter((p) => dateOfIso(p.paidAt).startsWith(year)).reduce((sum, p) => sum + p.amount, 0);
  const currentId = currentPaymentId(all, todayText());
  const current = all.find((p) => p.id === currentId);
  const earlier = groupByYear(all.filter((p) => p.id !== currentId));
  const openReceipt = (paymentId: string) => navigation.navigate('Receipt', { paymentId });

  return (
    <Screen brand onRefresh={payments.reload} refreshing={payments.loading}>
      <Title sub={payments.data ? `${pesoText(paidThisYear)} paid in ${year}` : undefined}>My Payments</Title>
      {payments.error ? <Notice kind="error">{payments.error}</Notice> : null}
      {payments.loading && !payments.data ? <Loading /> : null}
      {payments.data?.length === 0 ? <Body muted>No payments yet.</Body> : null}
      {current ? (
        <Pressable accessibilityRole="button" onPress={() => openReceipt(current.id)}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ color: colors.muted, fontSize: 13 }}>Current payment</Text>
              <Text style={{ color: colors.text, fontSize: 26, fontWeight: '700' }}>{pesoText(current.amount)}</Text>
              <Text style={{ color: colors.muted, fontSize: 13 }}>{`Covers ${shortDate(current.periodStart)} to ${shortDate(current.periodEnd)}`}</Text>
            </View>
            <Text style={{ color: colors.accent, fontSize: 15, fontWeight: '700' }}>Receipt</Text>
          </Card>
        </Pressable>
      ) : null}
      {earlier.map((g) => (
        <View key={g.year} style={{ marginTop: 4 }}>
          {/* This year's total is already under the title. */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Body muted>{current && g.year === year ? `Earlier in ${g.year}` : g.year}</Body>
            {g.year !== year ? <Body muted>{pesoText(g.total)}</Body> : null}
          </View>
          {g.items.map((p, i) => (
            <PlainRow
              key={p.id}
              title={shortDate(dateOfIso(p.paidAt))}
              detail={`Receipt ${p.receiptNo}`}
              value={pesoText(p.amount)}
              onPress={() => openReceipt(p.id)}
              last={i === g.items.length - 1}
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
