import { useState } from 'react';
import { confirmAsync, notify } from '../../platform/confirm';
import { nameProblem } from '../../profileRules';
import { useAvatarUrls, usePhotoActions } from '../../ProfilePhoto';
import { Group, PhotoChoices, ProfileHeader, SettingRow } from '../../settingsParts';
import { useSyncStatus } from '../../SyncCard';
import { messageOf, useAuthState, useServices } from '../../state';
import { VersionLabel } from '../../UpdateModal';
import { Body, Button, Field, Notice, Screen } from '../../ui';

type Panel = 'photo' | 'name';

/** A staff member's own page: photo, name, whether their pages have uploaded, the app version and Sign Out. */
export default function StaffAccountScreen() {
  const { auth, queue, profiles } = useServices();
  const state = useAuthState();
  const profile = state.kind === 'staff' ? state.profile : null;

  const [open, setOpen] = useState<Panel>();
  const [name, setName] = useState(profile?.fullName ?? '');
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string }>();
  const [busy, setBusy] = useState(false);

  const photoUrl = useAvatarUrls([profile?.avatarPath]).get(profile?.avatarPath ?? '');
  const photo = usePhotoActions(profile?.avatarPath, async (path) => {
    if (profile) await profiles.setAvatar(profile.id, path);
  });
  const sync = useSyncStatus();

  const toggle = (panel: Panel) => {
    setMessage(undefined);
    setOpen((now) => (now === panel ? undefined : panel));
  };

  /** A problem keeps the row open so it can be corrected. */
  const saveName = async () => {
    if (!profile) return;
    const problem = nameProblem(name);
    if (problem) return setMessage({ kind: 'error', text: problem });
    setBusy(true);
    setMessage(undefined);
    try {
      await profiles.rename(profile.id, name.trim().replace(/\s+/g, ' '));
      await auth.refresh();
      setMessage({ kind: 'ok', text: 'Your name was saved.' });
      setOpen(undefined);
    } catch (err) {
      setMessage({ kind: 'error', text: messageOf(err) });
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    const waiting = await queue.pendingCount().catch(() => 0);
    const ok = await confirmAsync(
      'Sign out?',
      waiting > 0
        ? `${waiting} ${waiting === 1 ? 'page has' : 'pages have'} not uploaded yet. They stay on this phone and upload once someone signs in with a connection.`
        : 'You will need to sign in again to scan.',
      'Sign out',
      true,
    );
    if (!ok) return;
    try {
      await auth.signOut();
    } catch (err) {
      notify('Could not sign out', messageOf(err));
    }
  };

  const shown = message ?? photo.message ?? sync.message;

  return (
    <Screen brand>
      <ProfileHeader name={profile?.fullName ?? ''} email={profile?.email ?? ''} tag="Staff" photoUrl={photoUrl} onPhoto={() => toggle('photo')} />

      {shown ? <Notice kind={shown.kind}>{shown.text}</Notice> : null}

      {open === 'photo' ? <PhotoChoices photo={photo} hasPhoto={!!profile?.avatarPath} /> : null}

      <Group title="My details">
        <SettingRow icon="person-outline" title="Name" detail={profile?.fullName} open={open === 'name'} onPress={() => toggle('name')} last>
          <Field label="Full name" value={name} onChangeText={setName} autoCapitalize="words" autoComplete="name" />
          <Button pill small title="Save name" onPress={saveName} busy={busy} disabled={!profile || name.trim() === '' || name.trim() === profile.fullName} />
        </SettingRow>
      </Group>
      <Body muted>To change your email, ask the owner.</Body>

      <Group title="Data">
        <SettingRow
          icon="cloud-upload-outline"
          title="Upload waiting pages"
          detail={sync.waiting ? `${sync.waiting} waiting · last upload ${sync.last}` : `All uploaded · last ${sync.last}`}
          warn={!!sync.waiting}
          busy={sync.busy}
          action="sync"
          onPress={sync.upload}
          last
        />
      </Group>

      <Button pill title="Sign Out" kind="danger" onPress={signOut} />
      <VersionLabel />
    </Screen>
  );
}
