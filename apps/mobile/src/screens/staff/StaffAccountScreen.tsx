import { useState } from 'react';
import { Text, View } from 'react-native';
import { confirmAsync, notify } from '../../platform/confirm';
import { nameProblem } from '../../profileRules';
import { Avatar, PhotoCard, useAvatarUrls } from '../../ProfilePhoto';
import { SyncCard } from '../../SyncCard';
import { messageOf, useAuthState, useServices } from '../../state';
import { VersionLabel } from '../../UpdateModal';
import { Badge, Body, Button, Card, Field, Label, Notice, Screen, colors } from '../../ui';

/** A staff member's own page: who they are, their photo and name, whether their pages have uploaded, the app version and Sign Out. */
export default function StaffAccountScreen() {
  const { auth, queue, profiles } = useServices();
  const state = useAuthState();
  const profile = state.kind === 'staff' ? state.profile : null;
  const photoUrl = useAvatarUrls([profile?.avatarPath]).get(profile?.avatarPath ?? '');
  const [name, setName] = useState(profile?.fullName ?? '');
  const [nameMessage, setNameMessage] = useState<{ kind: 'ok' | 'error'; text: string }>();
  const [savingName, setSavingName] = useState(false);

  const saveName = async () => {
    if (!profile) return;
    const problem = nameProblem(name);
    if (problem) return setNameMessage({ kind: 'error', text: problem });
    setSavingName(true);
    setNameMessage(undefined);
    try {
      await profiles.rename(profile.id, name.trim().replace(/\s+/g, ' '));
      await auth.refresh();
      setNameMessage({ kind: 'ok', text: 'Your name was saved.' });
    } catch (err) {
      setNameMessage({ kind: 'error', text: messageOf(err) });
    } finally {
      setSavingName(false);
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

  return (
    <Screen brand>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 }}>
        <Avatar name={profile?.fullName ?? ''} url={photoUrl} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text numberOfLines={1} style={{ color: colors.text, fontSize: 20, fontWeight: '800' }}>{profile?.fullName ?? ''}</Text>
          <Body muted>{profile?.email ?? ''}</Body>
        </View>
        <Badge tone="info" text="Staff" />
      </Card>
      {profile ? <PhotoCard name={profile.fullName} path={profile.avatarPath} save={(path) => profiles.setAvatar(profile.id, path)} /> : null}
      <Card>
        <Label>Your name</Label>
        {nameMessage ? <Notice kind={nameMessage.kind}>{nameMessage.text}</Notice> : null}
        <Field label="Full name" value={name} onChangeText={setName} autoCapitalize="words" autoComplete="name" />
        <Button
          pill
          small
          kind="secondary"
          title="Save name"
          onPress={saveName}
          busy={savingName}
          disabled={!profile || name.trim() === '' || name.trim() === profile.fullName}
        />
        <Body muted>To change your email, ask the owner.</Body>
      </Card>
      <SyncCard />
      <Button title="Sign Out" kind="danger" onPress={signOut} />
      <VersionLabel />
    </Screen>
  );
}
