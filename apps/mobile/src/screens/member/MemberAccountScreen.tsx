import { useState } from 'react';
import { Text, View } from 'react-native';
import { passwordProblem } from '../../passwordRules';
import { contactProblem } from '../../profileRules';
import { Avatar, PhotoCard, useAvatarUrls } from '../../ProfilePhoto';
import { confirmAsync, notify } from '../../platform/confirm';
import { messageOf, useAuthState, useServices } from '../../state';
import { VersionLabel } from '../../UpdateModal';
import { Body, Button, Card, Field, Label, Notice, Screen, colors } from '../../ui';

/** A member's own page: who they are, their photo and contact number, Change password, the app version and Sign Out. */
export default function MemberAccountScreen() {
  const { auth, members } = useServices();
  const state = useAuthState();
  const account = state.kind === 'member' ? state.account : null;
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string }>();
  const [busy, setBusy] = useState(false);
  const photoUrl = useAvatarUrls([account?.avatarPath]).get(account?.avatarPath ?? '');
  const [contact, setContact] = useState(account?.contact ?? '');
  const [contactMessage, setContactMessage] = useState<{ kind: 'ok' | 'error'; text: string }>();
  const [savingContact, setSavingContact] = useState(false);

  const saveContact = async () => {
    if (!account) return;
    const problem = contactProblem(contact);
    if (problem) return setContactMessage({ kind: 'error', text: problem });
    setSavingContact(true);
    setContactMessage(undefined);
    try {
      await members.setContact(account.id, contact.trim());
      await auth.refresh();
      setContactMessage({ kind: 'ok', text: 'Saved. The front desk gets your new number within a few minutes.' });
    } catch (err) {
      setContactMessage({ kind: 'error', text: messageOf(err) });
    } finally {
      setSavingContact(false);
    }
  };

  const change = async () => {
    const problem = passwordProblem(password, again);
    if (problem) return setMessage({ kind: 'error', text: problem });
    setBusy(true);
    setMessage(undefined);
    try {
      await auth.changeMemberPassword(current, password);
      setCurrent('');
      setPassword('');
      setAgain('');
      setMessage({ kind: 'ok', text: 'Your password was changed.' });
    } catch (err) {
      setMessage({ kind: 'error', text: messageOf(err) });
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    if (!(await confirmAsync('Sign out?', 'You can sign in again with your email and password.', 'Sign out', true))) return;
    try {
      await auth.signOut();
    } catch (err) {
      notify('Could not sign out', messageOf(err));
    }
  };

  return (
    <Screen brand>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 }}>
        <Avatar name={account?.name ?? ''} url={photoUrl} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text numberOfLines={1} style={{ color: colors.text, fontSize: 20, fontWeight: '800' }}>{account?.name ?? ''}</Text>
          <Body muted>{account?.email ?? ''}</Body>
          <Body muted>{account?.memberId ?? ''}</Body>
        </View>
      </Card>
      <Body muted>To change your name or email, ask at the front desk.</Body>

      {account ? (
        <PhotoCard
          name={account.name}
          path={account.avatarPath}
          save={(path) => members.setAvatar(account.id, path)}
          note="The front desk sees your new photo within a few minutes."
        />
      ) : null}

      <Card>
        <Label>Contact number</Label>
        {contactMessage ? <Notice kind={contactMessage.kind}>{contactMessage.text}</Notice> : null}
        <Field label="Mobile number" value={contact} onChangeText={setContact} keyboardType="phone-pad" autoComplete="tel" placeholder="09171234567" />
        <Button
          pill
          small
          kind="secondary"
          title="Save number"
          onPress={saveContact}
          busy={savingContact}
          disabled={!account || contact.trim() === (account.contact ?? '').trim()}
        />
      </Card>

      <Card>
        <Label>Change password</Label>
        {message ? <Notice kind={message.kind}>{message.text}</Notice> : null}
        <Field label="Current password" value={current} onChangeText={setCurrent} secureTextEntry autoComplete="password" />
        <Field label="New password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" />
        <Field label="Type the new one again" value={again} onChangeText={setAgain} secureTextEntry autoComplete="new-password" />
        <Button pill small kind="secondary" title="Change password" onPress={change} busy={busy} disabled={!current || !password || !again} />
      </Card>

      <Button pill title="Sign Out" kind="danger" onPress={signOut} />
      <VersionLabel />
    </Screen>
  );
}
