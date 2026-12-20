import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { passwordProblem } from '../../passwordRules';
import { messageOf, useAuthState, useServices } from '../../state';
import { Button, Field, Logo, Notice, Screen, Title, colors } from '../../ui';

/**
 * Shown after someone signs in with an email code (a member or a new staff member the first time, or anyone who forgot
 * the password). It cannot be skipped: from then on they sign in with email and password.
 */
export default function SetPasswordScreen() {
  const { auth } = useServices();
  const state = useAuthState();
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  // The name shown under the title, when we know it.
  let signedInName: string | undefined;
  if (state.kind === 'member') signedInName = state.account.name;
  else if (state.kind === 'staff') signedInName = state.profile.fullName;

  const save = async () => {
    const problem = passwordProblem(password, again);
    if (problem) return setError(problem);
    setBusy(true);
    setError(undefined);
    try {
      await auth.setNewPassword(password);
      // The app switches to the member or staff screens by itself.
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={{ alignItems: 'center', paddingTop: 36, paddingBottom: 12 }}>
        <Logo width={170} />
      </View>
      <Title sub={signedInName}>Create your password</Title>
      <Notice>You will use your email and this password to sign in next time. Use at least 8 characters.</Notice>
      {error ? <Notice kind="error">{error}</Notice> : null}
      <Field label="New password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" textContentType="newPassword" />
      <Field label="Type it again" value={again} onChangeText={setAgain} secureTextEntry autoComplete="new-password" textContentType="newPassword" onSubmitEditing={save} />
      <Button pill title="Save Password" onPress={save} busy={busy} />
      <Pressable accessibilityRole="link" onPress={() => auth.signOut()} style={{ alignItems: 'center', padding: 12 }}>
        <Text style={{ color: colors.muted, fontWeight: '600' }}>Sign out</Text>
      </Pressable>
    </Screen>
  );
}
