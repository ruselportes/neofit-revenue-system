import { useState } from 'react';
import { passwordProblem } from '../../passwordRules';
import { confirmAsync, notify } from '../../platform/confirm';
import { contactProblem } from '../../profileRules';
import { useAvatarUrls, usePhotoActions } from '../../ProfilePhoto';
import { Group, PhotoChoices, ProfileHeader, SettingRow } from '../../settingsParts';
import { messageOf, useAuthState, useServices } from '../../state';
import { VersionLabel } from '../../UpdateModal';
import { Body, Button, Field, Notice, Screen } from '../../ui';

type Panel = 'photo' | 'contact' | 'password';

/** A member's own page: photo, contact number, password, the app version and Sign Out. */
export default function MemberAccountScreen() {
  const { auth, members } = useServices();
  const state = useAuthState();
  const account = state.kind === 'member' ? state.account : null;

  const [open, setOpen] = useState<Panel>();
  const [contact, setContact] = useState(account?.contact ?? '');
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
      <ProfileHeader name={account?.name ?? ''} email={account?.email ?? ''} tag={account?.memberId ?? ''} photoUrl={photoUrl} onPhoto={() => toggle('photo')} />

      {shown ? <Notice kind={shown.kind}>{shown.text}</Notice> : null}

      {open === 'photo' ? <PhotoChoices photo={photo} hasPhoto={!!account?.avatarPath} /> : null}

      <Group title="My details">
        <SettingRow icon="call-outline" title="Contact number" detail={account?.contact || 'Add your number'} open={open === 'contact'} onPress={() => toggle('contact')} last>
          <Field label="Mobile number" value={contact} onChangeText={setContact} keyboardType="phone-pad" autoComplete="tel" placeholder="09171234567" />
          <Button pill small title="Save number" onPress={saveContact} busy={busy} disabled={!account || contact.trim() === (account.contact ?? '').trim()} />
        </SettingRow>
      </Group>
      <Body muted>To change your name or email, ask at the front desk.</Body>

      <Group title="Security">
        <SettingRow icon="lock-closed-outline" title="Password" detail="Change your password" open={open === 'password'} onPress={() => toggle('password')} last>
          <Field label="Current password" value={current} onChangeText={setCurrent} secureTextEntry autoComplete="password" />
          <Field label="New password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" />
          <Field label="Type the new one again" value={again} onChangeText={setAgain} secureTextEntry autoComplete="new-password" />
          <Button pill small title="Change password" onPress={changePassword} busy={busy} disabled={!current || !password || !again} />
        </SettingRow>
      </Group>

      <Button pill title="Sign Out" kind="danger" onPress={signOut} />
      <VersionLabel />
    </Screen>
  );
}
