import { useState } from 'react';
import { Text, View } from 'react-native';
import type { Profile } from '../../cloud/types';
import { todayText } from '../../format';
import { activityText, staffActivity } from '../../historyView';
import { confirmAsync, notify } from '../../platform/confirm';
import { Avatar, useAvatarUrls } from '../../ProfilePhoto';
import { messageOf, useAsync, useServices } from '../../state';
import { Body, Button, Card, Field, InitialsTile, Label, Loading, Notice, Screen, SummaryTiles, Title, colors } from '../../ui';

export default function StaffManagementScreen() {
  const { profiles, uploads } = useServices();
  const staff = useAsync(() => profiles.staff(), []);
  // What each person has uploaded. If it cannot be loaded the people still show, just without the muted line.
  const activity = useAsync(async () => staffActivity(await uploads.all(), todayText()), []);
  const [busyId, setBusyId] = useState<string>();
  const [sendingId, setSendingId] = useState<string>();
  // The Add staff form: closed until the owner opens it.
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [addError, setAddError] = useState<string>();
  const [addBusy, setAddBusy] = useState(false);
  const [added, setAdded] = useState<string>();

  const add = async () => {
    const fullName = name.trim().replace(/\s+/g, ' ');
    const address = email.trim().toLowerCase();
    if (!fullName) return setAddError('Enter the staff member’s full name.');
    if (fullName.length < 2) return setAddError('The name must have at least 2 characters.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return setAddError('Enter a valid email address.');
    setAddBusy(true);
    setAddError(undefined);
    try {
      const { codeSent } = await profiles.addStaff(fullName, address);
      setAdded(
        codeSent
          ? `${fullName} was added. A sign-in code was sent to ${address}. On the sign-in screen they tap "Get an email code", enter their email, tap "I already have a code", type the code, then create their password.`
          : `${fullName} was added, but the email could not be sent. Tap Send code on their account to try again.`,
      );
      setName('');
      setEmail('');
      setAdding(false);
      await staff.reload();
    } catch (err) {
      setAddError(messageOf(err));
    } finally {
      setAddBusy(false);
    }
  };

  const resend = async (p: Profile) => {
    const ok = await confirmAsync('Send a new sign-in code?', `A code will be emailed to ${p.email}. They use it to sign in and create a new password.`, 'Send code', false);
    if (!ok) return;
    setSendingId(p.id);
    try {
      await profiles.resendStaffCode(p.id);
      notify('Code sent', `A sign-in code was sent to ${p.email}.`);
    } catch (err) {
      notify('Could not send the code', messageOf(err));
    } finally {
      setSendingId(undefined);
    }
  };

  const toggle = async (p: Profile) => {
    const disabling = p.isActive;
    const ok = await confirmAsync(
      disabling ? 'Disable this account?' : 'Enable this account?',
      disabling
        ? `${p.fullName} will not be able to sign in. Pages they already uploaded stay in the records.`
        : `${p.fullName} will be able to sign in again.`,
      disabling ? 'Disable' : 'Enable',
      disabling,
    );
    if (!ok) return;
    setBusyId(p.id);
    try {
      await profiles.setActive(p.id, !p.isActive);
      await staff.reload();
    } catch (err) {
      notify('Could not change the account', messageOf(err));
    } finally {
      setBusyId(undefined);
    }
  };

  const people = staff.data ?? [];
  // One request signs every photo on the list.
  const photos = useAvatarUrls(people.map((p) => p.avatarPath));
  const active = people.filter((p) => p.isActive);
  const disabled = people.filter((p) => !p.isActive);
  const today = todayText();

  const row = (p: Profile) => (
    <Card key={p.id} style={{ padding: 14, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        {p.avatarPath && photos.get(p.avatarPath) ? <Avatar name={p.fullName} url={photos.get(p.avatarPath)} /> : <InitialsTile name={p.fullName} muted={!p.isActive} />}
        <View style={{ flex: 1, gap: 2 }}>
          {/* No "Disabled" badge: the group heading, the grey tile and the Enable button already say it. */}
          <Text numberOfLines={1} style={{ color: p.isActive ? colors.text : colors.muted, fontSize: 17, fontWeight: '800' }}>{p.fullName}</Text>
          <Text numberOfLines={1} style={{ color: colors.muted, fontSize: 14 }}>{p.email}</Text>
          {activity.data ? <Text numberOfLines={1} style={{ color: colors.muted, fontSize: 12 }}>{activityText(activity.data.get(p.id), today)}</Text> : null}
        </View>
      </View>
      {/* Small and to the side: disabling is rare, so it should not be the loudest thing on the screen. */}
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
        {/* A new code is for a lost first code or a forgotten password; a disabled account cannot sign in anyway. */}
        {p.isActive ? <Button small kind="secondary" title="Send code" busy={sendingId === p.id} onPress={() => resend(p)} /> : null}
        <Button small kind={p.isActive ? 'danger' : 'secondary'} title={p.isActive ? 'Disable account' : 'Enable account'} busy={busyId === p.id} onPress={() => toggle(p)} />
      </View>
    </Card>
  );

  return (
    <Screen brand onRefresh={staff.reload} refreshing={staff.loading}>
      <Title sub="Add staff accounts, or turn one off to stop someone signing in.">Staff</Title>
      {staff.error ? <Notice kind="error">{staff.error}</Notice> : null}
      {added ? <Notice kind="ok">{added}</Notice> : null}
      {adding ? (
        <Card style={{ padding: 14, gap: 10 }}>
          <Label>Add staff</Label>
          {addError ? <Notice kind="error">{addError}</Notice> : null}
          <Field label="Full name" value={name} onChangeText={setName} autoCapitalize="words" autoComplete="name" />
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" onSubmitEditing={add} />
          <Body muted>They get an emailed code, sign in with it, and create their own password.</Body>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
            <Button small kind="secondary" title="Cancel" onPress={() => { setAdding(false); setAddError(undefined); }} />
            <Button small title="Add and send code" busy={addBusy} onPress={add} />
          </View>
        </Card>
      ) : (
        <Button title="Add staff" onPress={() => { setAdding(true); setAdded(undefined); }} />
      )}
      {staff.loading && !staff.data ? <Loading /> : null}
      {staff.data ? (
        <SummaryTiles
          tiles={[
            { label: 'Active', value: String(active.length) },
            { label: 'Disabled', value: String(disabled.length) },
            { label: 'Total', value: String(people.length) },
          ]}
        />
      ) : null}
      {active.map(row)}
      {disabled.length > 0 ? (
        <View style={{ gap: 10 }}>
          <Label>Disabled</Label>
          {disabled.map(row)}
        </View>
      ) : null}
      {staff.data && people.length === 0 ? <Body muted>No staff accounts yet.</Body> : null}
    </Screen>
  );
}
