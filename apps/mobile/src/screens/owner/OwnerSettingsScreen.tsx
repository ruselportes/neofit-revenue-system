import { useState } from 'react';
import { confirmAsync, notify } from '../../platform/confirm';
import { nameProblem } from '../../profileRules';
import { useAvatarUrls, usePhotoActions } from '../../ProfilePhoto';
import { Group, PhotoChoices, ProfileHeader, SettingRow } from '../../settingsParts';
import { useSyncStatus } from '../../SyncCard';
import { messageOf, useAuthState, useServices } from '../../state';
import { VersionLabel } from '../../UpdateModal';
import { Button, Field, Notice, Screen } from '../../ui';

type Panel = 'photo' | 'name' | 'password';

export default function OwnerSettingsScreen() {
  const { auth, profiles, uploads, documents } = useServices();
  const state = useAuthState();
  const profile = state.kind === 'staff' ? state.profile : null;

  const [open, setOpen] = useState<Panel>();
  const [name, setName] = useState(profile?.fullName ?? '');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string }>();
  const [busy, setBusy] = useState<string>();

  const photoUrl = useAvatarUrls([profile?.avatarPath]).get(profile?.avatarPath ?? '');
  const photo = usePhotoActions(profile?.avatarPath, async (path) => {
    if (profile) await profiles.setAvatar(profile.id, path);
  });
  const sync = useSyncStatus();

  const toggle = (panel: Panel) => {
    setMessage(undefined);
    setOpen((current) => (current === panel ? undefined : panel));
  };

  const run = async (key: string, work: () => Promise<string>) => {
    setBusy(key);
    setMessage(undefined);
    try {
      setMessage({ kind: 'ok', text: await work() });
      setOpen(undefined);
    } catch (err) {
      setMessage({ kind: 'error', text: messageOf(err) });
    } finally {
      setBusy(undefined);
    }
  };

  const signOut = async () => {
    if (!(await confirmAsync('Sign out?', 'Pages waiting to upload stay on this phone.', 'Sign out', true))) return;
    try {
      await auth.signOut();
    } catch (err) {
      notify('Could not sign out', messageOf(err));
    }
  };

  const shown = message ?? photo.message ?? sync.message;

  return (
    <Screen brand>
      <ProfileHeader name={profile?.fullName ?? ''} email={profile?.email ?? ''} tag="Owner" photoUrl={photoUrl} onPhoto={() => toggle('photo')} />

      {shown ? <Notice kind={shown.kind}>{shown.text}</Notice> : null}

      {open === 'photo' ? <PhotoChoices photo={photo} hasPhoto={!!profile?.avatarPath} /> : null}

      <Group title="Account">
        <SettingRow icon="person-outline" title="Name" detail={profile?.fullName} open={open === 'name'} onPress={() => toggle('name')}>
          <Field label="Your name" value={name} onChangeText={setName} autoCapitalize="words" />
          <Button
            pill
            small
            title="Save name"
            busy={busy === 'name'}
            disabled={!profile || name.trim() === '' || name.trim() === profile.fullName}
            onPress={() =>
              run('name', async () => {
                const problem = nameProblem(name);
                if (problem) throw new Error(problem);
                await profiles.rename(profile!.id, name.trim().replace(/\s+/g, ' '));
                await auth.refresh();
                return 'Your name was saved.';
              })
            }
          />
        </SettingRow>
        <SettingRow icon="lock-closed-outline" title="Password" detail="Change your password" open={open === 'password'} onPress={() => toggle('password')} last>
          <Field label="New password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" />
          <Button
            pill
            small
            title="Change password"
            busy={busy === 'password'}
            disabled={password.length === 0}
            onPress={() =>
              run('password', async () => {
                await auth.changePassword(password);
                setPassword('');
                return 'Your password was changed.';
              })
            }
          />
        </SettingRow>
      </Group>

      <Group title="Data">
        <SettingRow
          icon="cloud-upload-outline"
          title="Upload waiting pages"
          detail={sync.waiting ? `${sync.waiting} waiting · last upload ${sync.last}` : `All uploaded · last ${sync.last}`}
          warn={!!sync.waiting}
          busy={sync.busy}
          action="sync"
          onPress={sync.upload}
        />
        <SettingRow
          icon="document-text-outline"
          title="Export reports"
          detail="Latest 100 uploads as a CSV file"
          busy={busy === 'csv'}
          action="share-outline"
          onPress={() =>
            run('csv', async () => {
              await documents.exportUploads(await uploads.all(100));
              return 'The report is ready to share.';
            })
          }
          last
        />
      </Group>

      <Button pill title="Sign Out" kind="danger" onPress={signOut} />
      <VersionLabel />
    </Screen>
  );
}
