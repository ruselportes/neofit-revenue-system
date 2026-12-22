import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { passwordProblem } from '../../passwordRules';
import { confirmAsync, notify } from '../../platform/confirm';
import { contactProblem } from '../../profileRules';
import { useAvatarUrls, usePhotoActions } from '../../ProfilePhoto';
import { PhotoChoices } from '../../settingsParts';
import { messageOf, useAuthState, useServices } from '../../state';
import { VersionLabel } from '../../UpdateModal';
import { Body, Button, Field, Notice, Screen, colors } from '../../ui';
import { MemberPhoto, PlainRow } from './parts';

type Panel = 'photo' | 'contact' | 'email' | 'password';

/** A member's own page: photo, contact number, email, password, the app version and Sign Out. */
export default function MemberAccountScreen() {
  const { auth, members } = useServices();
  const state = useAuthState();
  const account = state.kind === 'member' ? state.account : null;

  const [open, setOpen] = useState<Panel>();
  const [contact, setContact] = useState(account?.contact ?? '');
  const [newEmail, setNewEmail] = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  /** Set once the codes are on their way: the address they were asked for. */
  const [sentTo, setSentTo] = useState<string>();
  const [newCode, setNewCode] = useState('');
  const [oldCode, setOldCode] = useState('');
  /** A code that was accepted while the other one is still needed. */
  const [accepted, setAccepted] = useState<'new' | 'current'>();
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string }>();
  const [busy, setBusy] = useState(false);

  const photoUrl = useAvatarUrls([account?.avatarPath]).get(account?.avatarPath ?? '');
  const photo = usePhotoActions(account?.avatarPath, async (path) => {
    if (account) await members.setAvatar(account.id, path);
  });

  const toggle = (panel: Panel) => {
    setMessage(undefined);
    setOpen((now) => (now === panel ? undefined : panel));
  };

  /** Saves, then closes the open row. A problem keeps it open so it can be corrected. */
  const run = async (work: () => Promise<string>) => {
    setBusy(true);
    setMessage(undefined);
    try {
      setMessage({ kind: 'ok', text: await work() });
      setOpen(undefined);
    } catch (err) {
      setMessage({ kind: 'error', text: messageOf(err) });
    } finally {
      setBusy(false);
    }
  };

  const saveContact = () =>
    run(async () => {
      const problem = contactProblem(contact);
      if (problem) throw new Error(problem);
      await members.setContact(account!.id, contact.trim());
      await auth.refresh();
      return 'Saved. The front desk gets your new number within a few minutes.';
    });

  const sendEmailCode = async () => {
    setBusy(true);
    setMessage(undefined);
    try {
      await auth.requestEmailChange(emailPassword, newEmail);
      setSentTo(newEmail.trim().toLowerCase());
      setEmailPassword('');
      setMessage({ kind: 'ok', text: 'Check your email for the code. Look in your new inbox and in your current one.' });
    } catch (err) {
      setMessage({ kind: 'error', text: messageOf(err) });
    } finally {
      setBusy(false);
    }
  };

  const confirmEmail = async () => {
    setBusy(true);
    setMessage(undefined);
    try {
      const result = await auth.confirmEmailChange(sentTo!, accepted === 'new' ? '' : newCode, accepted === 'current' ? '' : oldCode);
      if (result !== 'changed') {
        setAccepted(result === 'need-current' ? 'new' : 'current');
        setMessage({ kind: 'ok', text: `That code was accepted. Now enter the code from your ${result === 'need-current' ? 'current' : 'new'} email.` });
        return;
      }
      setMessage({ kind: 'ok', text: `Your email is now ${sentTo}. Use it the next time you sign in.` });
      cancelEmail();
      setOpen(undefined);
    } catch (err) {
      setMessage({ kind: 'error', text: messageOf(err) });
    } finally {
      setBusy(false);
    }
  };

  const cancelEmail = () => {
    setSentTo(undefined);
    setNewEmail('');
    setNewCode('');
    setOldCode('');
    setAccepted(undefined);
  };

  const changePassword = () =>
    run(async () => {
      const problem = passwordProblem(password, again);
      if (problem) throw new Error(problem);
      await auth.changeMemberPassword(current, password);
      setCurrent('');
      setPassword('');
      setAgain('');
      return 'Your password was changed.';
    });

  const signOut = async () => {
    if (!(await confirmAsync('Sign out?', 'You can sign in again with your email and password.', 'Sign out', true))) return;
    try {
      await auth.signOut();
    } catch (err) {
      notify('Could not sign out', messageOf(err));
    }
  };

  const shown = message ?? photo.message;

  return (
    <Screen brand>
      <Pressable accessibilityRole="button" accessibilityLabel="Change profile photo" accessibilityState={{ expanded: open === 'photo' }} onPress={() => toggle('photo')} style={{ alignItems: 'center', gap: 4, paddingVertical: 6 }}>
        <MemberPhoto name={account?.name ?? ''} url={photoUrl} size={96} />
        <Text style={{ color: colors.text, fontSize: 21, fontWeight: '700', marginTop: 8, textAlign: 'center' }}>{account?.name ?? ''}</Text>
        <Text style={{ color: colors.muted, fontSize: 14 }}>{account?.memberId ?? ''}</Text>
        <Text style={{ color: colors.accent, fontSize: 14, fontWeight: '600', marginTop: 2 }}>Change photo</Text>
      </Pressable>

      {shown ? <Notice kind={shown.kind}>{shown.text}</Notice> : null}

      {open === 'photo' ? <PhotoChoices photo={photo} hasPhoto={!!account?.avatarPath} /> : null}

      <View>
        <PlainRow title="Contact number" detail={account?.contact || 'Add your number'} open={open === 'contact'} onPress={() => toggle('contact')}>
          <Field label="Mobile number" value={contact} onChangeText={setContact} keyboardType="phone-pad" autoComplete="tel" placeholder="09171234567" />
          <Button pill small title="Save number" onPress={saveContact} busy={busy} disabled={!account || contact.trim() === (account.contact ?? '').trim()} />
        </PlainRow>
        <PlainRow title="Email" detail={account?.email || ''} open={open === 'email'} onPress={() => toggle('email')}>
          {sentTo ? (
            <>
              <Body muted>{`Codes for changing to ${sentTo}.`}</Body>
              {accepted === 'new' ? null : <Field label="Code from your new email" value={newCode} onChangeText={setNewCode} keyboardType="number-pad" autoComplete="one-time-code" />}
              {accepted === 'current' ? null : <Field label="Code from your current email" value={oldCode} onChangeText={setOldCode} keyboardType="number-pad" />}
              <Button pill small title="Confirm new email" onPress={confirmEmail} busy={busy} disabled={(accepted === 'new' || !newCode) && (accepted === 'current' || !oldCode)} />
              <Button pill small kind="secondary" title="Start again" onPress={cancelEmail} disabled={busy} />
            </>
          ) : (
            <>
              <Field label="New email" value={newEmail} onChangeText={setNewEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
              <Field label="Current password" value={emailPassword} onChangeText={setEmailPassword} secureTextEntry autoComplete="password" />
              <Button pill small title="Send code" onPress={sendEmailCode} busy={busy} disabled={!newEmail || !emailPassword} />
            </>
          )}
        </PlainRow>
        <PlainRow title="Password" detail="Change your password" open={open === 'password'} onPress={() => toggle('password')}>
          <Field label="Current password" value={current} onChangeText={setCurrent} secureTextEntry autoComplete="password" />
          <Field label="New password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" />
          <Field label="Type the new one again" value={again} onChangeText={setAgain} secureTextEntry autoComplete="new-password" />
          <Button pill small title="Change password" onPress={changePassword} busy={busy} disabled={!current || !password || !again} />
        </PlainRow>
        <PlainRow title="Sign out" tone={colors.danger} onPress={signOut} chevron={false} last />
      </View>
      <Body muted>To change your name or plan, ask at the front desk.</Body>
      <VersionLabel />
    </Screen>
  );
}
