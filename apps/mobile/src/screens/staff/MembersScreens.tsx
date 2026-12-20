import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useFocusEffect, useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { joinTerms, renewTerms, type Terms } from '@neofit/core';
import type { DeskMember } from '../../cloud/types';
import {
  CATEGORY_CHOICES,
  PERIOD_CHOICES,
  TREADMILL_CHOICES,
  choicesOf,
  filterMembers,
  inviteAction,
  planTextOf,
  shownStatus,
  type MemberFilter,
  type PeriodChoice,
  type PlanCategoryChoice,
  type TreadmillChoice,
} from '../../deskView';
import { pesoText, shortDate, todayText } from '../../format';
import type { StaffMembersParams } from '../../navigation/types';
import { confirmAsync } from '../../platform/confirm';
import { contactProblem } from '../../profileRules';
import { messageOf, useAsync, useServices } from '../../state';
import { splitPlan } from '../../memberView';
import { Avatar, useAvatarUrls } from '../../ProfilePhoto';
import { Badge, Body, Button, Card, EmptyState, Field, FilterChips, Label, Loading, Notice, Row, Screen, statusTone, Title, colors } from '../../ui';

type Nav = NativeStackNavigationProp<StaffMembersParams>;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const FILTER_OPTIONS: Array<{ key: MemberFilter; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'Active', label: 'Active' },
  { key: 'Expiring Soon', label: 'Expiring' },
  { key: 'Expired', label: 'Expired' },
];

/** What the list says when it is empty: there are no members at all, or none match the search. */
const NO_MEMBERS = { title: 'No members yet', text: 'Add the first member with the button above.' };
const NO_MATCH = { title: 'No member found', text: 'Try another name, or clear the filter.' };

/** The days a plan covers: one date for a single day, or "from – to". */
function coversText(terms: Terms): string {
  if (terms.start === terms.end) return shortDate(terms.start);
  return `${shortDate(terms.start)} – ${shortDate(terms.end)}`;
}

/** Whether the member uses the member app yet. */
function memberAppText(member: DeskMember): string {
  if (member.hasSignedIn) return 'Signed in';
  if (member.invitedAt) return 'Invited';
  return 'Not invited';
}

/** What is wrong with a new member's details, or null when they can be saved. */
function newMemberProblem(name: string, contact: string, address: string): string | null {
  if (name.length < 2) return 'Enter the member’s full name.';
  const contactError = contactProblem(contact);
  if (contactError !== null) return contactError;
  if (address !== '' && !EMAIL.test(address)) return 'Enter a valid email address, or leave it empty.';
  return null;
}

/** Choose a plan with three small groups of buttons, and show what it costs and which days it covers. */
function PlanPicker({ plan, onChange, preview }: { plan: string; onChange: (plan: string) => void; preview: Terms | undefined }) {
  const chosen = choicesOf(plan);
  // Change one of the three choices and keep the other two.
  const choose = (change: Partial<typeof chosen>) =>
    onChange(planTextOf(change.category ?? chosen.category, change.period ?? chosen.period, change.treadmill ?? chosen.treadmill));
  return (
    <View style={{ gap: 10 }}>
      <Label>Plan</Label>
      <FilterChips<PlanCategoryChoice> options={CATEGORY_CHOICES} value={chosen.category} onChange={(category) => choose({ category })} />
      <FilterChips<PeriodChoice> options={PERIOD_CHOICES} value={chosen.period} onChange={(period) => choose({ period })} />
      <FilterChips<TreadmillChoice> options={TREADMILL_CHOICES} value={chosen.treadmill} onChange={(treadmill) => choose({ treadmill })} />
      <Card>
        {preview ? (
          <>
            <Row><Body muted>Price</Body><Body strong>{pesoText(preview.amount)}</Body></Row>
            <Row><Body muted>Covers</Body><Body strong>{coversText(preview)}</Body></Row>
          </>
        ) : (
          <Body muted>There is no rate for this plan. Ask the owner to check the rates.</Body>
        )}
      </Card>
    </View>
  );
}

/** Every member, searchable, with the next step for each. */
export function MemberListScreen() {
  const { desk } = useServices();
  const navigation = useNavigation<Nav>();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<MemberFilter>('all');
  const today = todayText();

  const list = useAsync(() => desk.members(), []);
  // Back from adding or renewing: show the new state.
  useFocusEffect(useCallback(() => void list.reload(), [list.reload])); // eslint-disable-line react-hooks/exhaustive-deps

  const photos = useAvatarUrls((list.data ?? []).map((m) => m.avatarPath));
  const shown = useMemo(() => filterMembers(list.data ?? [], query, filter, today), [list.data, query, filter, today]);
  const empty = list.data?.length === 0 ? NO_MEMBERS : NO_MATCH;

  return (
    <Screen brand onRefresh={list.reload} refreshing={list.loading}>
      <Title sub="Find a member to renew, or add a new one.">Members</Title>
      <Button pill title="Add member" onPress={() => navigation.navigate('AddMember')} />
      <Field label="Search" value={query} onChangeText={setQuery} placeholder="Name, number or phone" autoCapitalize="none" />
      <FilterChips<MemberFilter> options={FILTER_OPTIONS} value={filter} onChange={setFilter} />
      {list.error ? <Notice kind="error">{list.error}</Notice> : null}
      {!list.data && !list.error ? <Loading variant="rows" /> : null}
      {list.data && shown.length === 0 ? <EmptyState icon="people-outline" title={empty.title} text={empty.text} /> : null}
      {shown.map((m) => (
        <MemberCard
          key={m.id}
          member={m}
          status={shownStatus(m, today)}
          photoUrl={m.avatarPath ? photos.get(m.avatarPath) : null}
          onPress={() => navigation.navigate('MemberDetail', { member: m })}
        />
      ))}
    </Screen>
  );
}

/** One member in the list: photo, name, status, member number, plan and end date. */
function MemberCard({ member, status, photoUrl, onPress }: { member: DeskMember; status: string; photoUrl: string | null | undefined; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${member.name}, ${member.memberId}, ${status}`} onPress={onPress}>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Avatar name={member.name} url={photoUrl} />
          <View style={{ flex: 1, gap: 3 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <Text style={{ color: colors.text, fontSize: 16, fontWeight: '800', flexShrink: 1 }} numberOfLines={1}>{member.name}</Text>
              <Badge text={status} tone={statusTone(status)} />
            </View>
            <Text style={{ color: colors.muted, fontSize: 13 }}>{member.memberId} · {splitPlan(member.plan).title}</Text>
            <Text style={{ color: colors.muted, fontSize: 13 }}>Ends {shortDate(member.expiryDate)}</Text>
          </View>
        </View>
      </Card>
    </Pressable>
  );
}

/** One member: renew, and send or resend the member-app invite. */
export function MemberDetailScreen() {
  const { desk, members: cloudMembers } = useServices();
  const route = useRoute<RouteProp<StaffMembersParams, 'MemberDetail'>>();
  const [member, setMember] = useState<DeskMember>(route.params.member);
  const [plan, setPlan] = useState(member.plan);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState<'renew' | 'invite' | 'email'>();
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string; where: 'renew' | 'invite' }>();
  const today = todayText();
  const photo = useAvatarUrls([member.avatarPath]);

  const rates = useAsync(() => cloudMembers.rates(), []);
  const preview = rates.data ? renewTerms(rates.data, plan, { expiryDate: member.expiryDate, joinedDate: member.joinedDate }, today) : undefined;
  const status = shownStatus(member, today);
  const invite = inviteAction(member);

  const run = async (kind: 'renew' | 'invite' | 'email', work: () => Promise<string>) => {
    // The renew message shows under the renew button; both invite actions show theirs under the invite button.
    const where = kind === 'renew' ? 'renew' : 'invite';
    setBusy(kind);
    setMessage(undefined);
    try {
      setMessage({ kind: 'ok', text: await work(), where });
    } catch (err) {
      setMessage({ kind: 'error', text: messageOf(err), where });
    } finally {
      setBusy(undefined);
    }
  };

  const renew = async () => {
    if (!preview) return;
    const ok = await confirmAsync(`Renew ${member.name}?`, `${pesoText(preview.amount)} · covers ${shortDate(preview.start)} – ${shortDate(preview.end)}. This records a payment.`, 'Renew');
    if (!ok) return;
    await run('renew', async () => {
      const res = await desk.renewMember(member.id, plan);
      setMember(res.account);
      setPlan(res.account.plan);
      return `Renewed. Receipt ${res.receiptNo}, ${pesoText(res.terms.amount)}. Now ends ${shortDate(res.terms.end)}.`;
    });
  };

  const sendInvite = () =>
    run('invite', async () => {
      const res = await desk.invite(member.id);
      setMember({ ...member, invitedAt: new Date().toISOString() });
      return res.status === 'invited' ? `Invite sent to ${member.email}.` : `A new sign-in code was sent to ${member.email}.`;
    });

  const saveEmail = () => {
    const address = email.trim().toLowerCase();
    if (!EMAIL.test(address)) return setMessage({ kind: 'error', text: 'Enter a valid email address.', where: 'invite' });
    return run('email', async () => {
      await desk.setEmail(member.id, address);
      const added = { ...member, email: address };
      setMember(added);
      await desk.invite(member.id);
      setMember({ ...added, invitedAt: new Date().toISOString() });
      setEmail('');
      return `Email saved and invite sent to ${address}.`;
    });
  };

  // The member-app part of the page: send the invite, nothing left to do, or add an email address first.
  let appSection: ReactNode;
  if (invite) {
    appSection = (
      <>
        <Body muted>{invite.note}</Body>
        <Button pill kind="secondary" title={invite.title} onPress={sendInvite} busy={busy === 'invite'} disabled={!!busy} />
      </>
    );
  } else if (member.hasSignedIn) {
    appSection = <Body muted>This member already uses the member app.</Body>;
  } else {
    appSection = (
      <>
        <Body muted>Add an email address to send the invite.</Body>
        <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
        <Button pill kind="secondary" title="Save email and send invite" onPress={saveEmail} busy={busy === 'email'} disabled={!!busy || email.trim() === ''} />
      </>
    );
  }

  return (
    <Screen>
      <View style={{ alignItems: 'center', gap: 6 }}>
        <Avatar name={member.name} size={84} url={member.avatarPath ? photo.get(member.avatarPath) : null} />
        <Text accessibilityRole="header" style={{ color: colors.text, fontSize: 22, fontWeight: '900', textAlign: 'center' }}>{member.name}</Text>
        <Text style={{ color: colors.muted }}>{member.memberId}</Text>
        <Badge text={status} tone={statusTone(status)} />
      </View>

      <Card>
        <Row><Body muted>Plan</Body><Body strong>{splitPlan(member.plan).title}</Body></Row>
        <Row><Body muted>Billing</Body><Body strong>{splitPlan(member.plan).detail}</Body></Row>
        <Row><Body muted>Started</Body><Body strong>{shortDate(member.joinedDate)}</Body></Row>
        <Row><Body muted>Ends</Body><Body strong>{shortDate(member.expiryDate)}</Body></Row>
        <Row><Body muted>Phone</Body><Body strong>{member.contact || '—'}</Body></Row>
        <Row><Body muted>Email</Body><Body strong>{member.email ?? '—'}</Body></Row>
        <Row><Body muted>Member app</Body><Body strong>{memberAppText(member)}</Body></Row>
      </Card>

      <Label>Renew</Label>
      <PlanPicker plan={plan} onChange={setPlan} preview={preview} />
      <Button pill title="Renew membership" onPress={renew} busy={busy === 'renew'} disabled={!preview || !!busy} />
      {message?.where === 'renew' ? <Notice kind={message.kind}>{message.text}</Notice> : null}

      <Label>Member app</Label>
      {appSection}
      {message?.where === 'invite' ? <Notice kind={message.kind}>{message.text}</Notice> : null}
    </Screen>
  );
}

/** A new member with the first payment. An email address sends the member-app invite at once. */
export function AddMemberScreen() {
  const { desk, members: cloudMembers } = useServices();
  const navigation = useNavigation<Nav>();
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [email, setEmail] = useState('');
  const [plan, setPlan] = useState(planTextOf('Regular Plan', 'Monthly', 'No Treadmill'));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [done, setDone] = useState<{ member: DeskMember; terms: Terms; receiptNo: string; invite: string }>();
  const today = todayText();

  const rates = useAsync(() => cloudMembers.rates(), []);
  const preview = rates.data ? joinTerms(rates.data, plan, today, today) : undefined;

  const save = async () => {
    const trimmed = name.trim().replace(/\s+/g, ' ');
    const address = email.trim().toLowerCase();
    const problem = newMemberProblem(trimmed, contact, address);
    if (problem) return setError(problem);
    if (!preview) return setError('There is no rate for this plan. Ask the owner to check the rates.');
    const ok = await confirmAsync(`Add ${trimmed}?`, `${pesoText(preview.amount)} · covers ${shortDate(preview.start)} – ${shortDate(preview.end)}. This records the first payment.`, 'Add member');
    if (!ok) return;
    setBusy(true);
    setError(undefined);
    try {
      const res = await desk.addMember({ name: trimmed, contact: contact.trim(), email: address, plan });
      let invite: string;
      if (address === '') {
        invite = 'No email address, so no invite was sent. Add one from the member’s page to invite them.';
      } else {
        try {
          await desk.invite(res.account.id);
          invite = `Invite sent to ${address}.`;
        } catch (err) {
          invite = `The member was saved, but the invite could not be sent (${messageOf(err)}). Open the member and tap Resend invite.`;
        }
      }
      setDone({ member: res.account, terms: res.terms, receiptNo: res.receiptNo, invite });
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  };

  const startAnother = () => {
    setDone(undefined);
    setName('');
    setContact('');
    setEmail('');
  };

  if (done) {
    return (
      <Screen>
        <Title sub="The front desk computer gets it within a few minutes.">{`${done.member.name} added`}</Title>
        <Card>
          <Row><Body muted>Member number</Body><Body strong>{done.member.memberId}</Body></Row>
          <Row><Body muted>Receipt</Body><Body strong>{done.receiptNo}</Body></Row>
          <Row><Body muted>Paid</Body><Body strong>{pesoText(done.terms.amount)}</Body></Row>
          <Row><Body muted>Covers</Body><Body strong>{`${shortDate(done.terms.start)} – ${shortDate(done.terms.end)}`}</Body></Row>
        </Card>
        <Notice kind={done.invite.startsWith('Invite sent') ? 'ok' : 'warn'}>{done.invite}</Notice>
        <Button pill title="Done" onPress={() => navigation.popToTop()} />
        <Button pill kind="secondary" title="Add another member" onPress={startAnother} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Title sub="Records the member and the first payment.">New member</Title>
      {error ? <Notice kind="error">{error}</Notice> : null}
      <Field label="Full name" value={name} onChangeText={setName} autoCapitalize="words" autoComplete="name" />
      <Field label="Mobile number" value={contact} onChangeText={setContact} keyboardType="phone-pad" autoComplete="tel" placeholder="09171234567" />
      <Field label="Email (optional)" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      <Body muted>With an email address the member gets an invite for the member app straight away.</Body>
      <PlanPicker plan={plan} onChange={setPlan} preview={preview} />
      <Button pill title="Add member" onPress={save} busy={busy} disabled={!preview || name.trim() === ''} />
    </Screen>
  );
}
