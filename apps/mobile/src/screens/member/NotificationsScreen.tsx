import { useEffect } from 'react';
import { Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MembershipSummary } from '@neofit/core';
import { dateOfIso, pesoText, shortDate, todayText } from '../../format';
import { seenKey } from '../../gymInfo';
import { renewalPrice } from '../../memberView';
import { useAsync, useAuthState, useServices } from '../../state';
import { Body, Loading, Notice, Screen, colors } from '../../ui';
import { NewsCard } from './parts';

/** The bell's list: the plan warning first, then the gym's announcements, newest first. */
export default function NotificationsScreen() {
  const { members } = useServices();
  const state = useAuthState();
  const account = state.kind === 'member' ? state.account : null;
  const data = useAsync(async () => {
    const [news, rates] = await Promise.all([members.announcements(), members.rates().catch(() => [])]);
    return { news, rates };
  }, []);

  // Opening the list marks everything in it as seen.
  useEffect(() => {
    if (account) AsyncStorage.setItem(seenKey(account.id), new Date().toISOString()).catch(() => undefined);
  }, [account]);

  if (!account) return <Screen><Loading variant="page" /></Screen>;
  const summary = new MembershipSummary(account.joinedDate, account.expiryDate, todayText());
  const price = summary.needsRenewalNotice ? renewalPrice(account.plan, data.data?.rates ?? []) : null;
  const expired = summary.status === 'Expired';

  return (
    <Screen onRefresh={data.reload} refreshing={data.loading}>
      {summary.needsRenewalNotice ? (
        <Notice kind={expired ? 'error' : 'warn'}>
          {expired ? 'Your plan has ended.' : 'Your plan ends soon.'} Please renew at the NeoFit front desk on your next visit
          {price === null ? '.' : `: ${pesoText(price)}.`} Payments are not made in this app.
        </Notice>
      ) : null}
      {data.error ? <Notice kind="error">{data.error}</Notice> : null}
      {data.loading && !data.data ? <Loading /> : null}
      {data.data?.news.length ? <Text style={{ color: colors.accent, fontWeight: '900' }}>Announcements</Text> : null}
      {data.data?.news.map((n) => (
        <NewsCard key={n.id} title={n.title} body={n.body} date={shortDate(dateOfIso(n.postedAt))} />
      ))}
      {data.data && data.data.news.length === 0 && !summary.needsRenewalNotice ? <Body muted>No notifications yet.</Body> : null}
    </Screen>
  );
}
