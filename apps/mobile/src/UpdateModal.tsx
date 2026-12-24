import { useEffect, useState } from 'react';
import { Linking, Modal, Platform, Text, View } from 'react-native';
import * as Updates from 'expo-updates';
import { versionText } from './appVersion';
import { DOWNLOAD_PAGE, findNewVersion } from './newVersion';
import { Button, Skeleton, colors } from './ui';

/** A small line saying which version is running: "Version 1.0.0.1", with the date once it came as an update. */
export function VersionLabel() {
  const when = Updates.createdAt && !Updates.isEmbeddedLaunch ? ` · ${Updates.createdAt.toLocaleDateString()}` : '';
  return (
    <Text style={{ color: colors.muted, fontSize: 12, textAlign: 'center', paddingVertical: 8 }}>
      {`Version ${versionText(Updates.runtimeVersion || '1.0.0')}${when}`}
    </Text>
  );
}

type Phase ='idle' | 'downloading' | 'restarting' | 'failed';

/**
 * Checks for an over-the-air update when the app opens. When one exists it shows a
 * "Updating" window while it downloads, then restarts the app on the new version.
 * When there is none, it asks the download page whether a newer app has to be installed by hand (see NewVersionModal).
 * Does nothing in development, in a browser, or when the app has no update address.
 */
export function UpdateModal() {
  const [phase, setPhase] = useState<Phase>('idle');
  const [newVersion, setNewVersion] = useState<string | null>(null);

  useEffect(() => {
    // Only a release build on a phone takes updates; a browser or the development server has none to take.
    if (!Updates.isEnabled || Platform.OS === 'web' || __DEV__) return;
    let cancelled = false;
    (async () => {
      try {
        const check = await Updates.checkForUpdateAsync();
        if (cancelled) return;
        if (!check.isAvailable) {
          const found = await findNewVersion(Updates.runtimeVersion ?? '');
          if (!cancelled) setNewVersion(found);
          return;
        }
        setPhase('downloading');
        const fetched = await Updates.fetchUpdateAsync();
        if (cancelled) return;
        if (!fetched.isNew) return setPhase('idle');
        setPhase('restarting');
        // A moment on screen so the person sees the update finished before the app restarts.
        await new Promise((resolve) => setTimeout(resolve, 900));
        await Updates.reloadAsync();
      } catch {
        // No connection or a server problem: keep using the current version, try again next launch.
        if (!cancelled) setPhase('failed');
        setTimeout(() => !cancelled && setPhase('idle'), 2500);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (newVersion) return <NewVersionModal version={newVersion} onClose={() => setNewVersion(null)} />;

  const visible = phase !== 'idle';
  const text =
    phase === 'downloading' ? 'Downloading the latest version…' : phase === 'restarting' ? 'Update ready. Restarting…' : 'Could not update. Using the current version.';

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={() => undefined}>
      <View style={{ flex: 1, backgroundColor: 'rgba(5,8,16,0.88)', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <View
          style={{
            width: '100%',
            maxWidth: 340,
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderWidth: 1,
            borderRadius: 16,
            padding: 24,
            alignItems: 'center',
            gap: 14,
          }}
        >
          {phase === 'failed' ? null : <Skeleton height={6} radius={3} style={{ backgroundColor: colors.accent }} />}
          <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800' }}>{phase === 'failed' ? 'Update skipped' : 'Updating NeoFit'}</Text>
          <Text style={{ color: colors.muted, fontSize: 14, textAlign: 'center' }}>{text}</Text>
        </View>
      </View>
    </Modal>
  );
}

/**
 * Tells the person that a newer app is on the download page. An over-the-air update cannot replace the installed app
 * itself, so they download and install it. "Later" closes the window until the app is opened again.
 */
export function NewVersionModal({ version, onClose }: { version: string; onClose: () => void }) {
  const [failed, setFailed] = useState(false);
  const download = () => {
    Linking.openURL(DOWNLOAD_PAGE)
      .then(onClose)
      .catch(() => setFailed(true));
  };

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(5,8,16,0.88)', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <View
          style={{
            width: '100%',
            maxWidth: 340,
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderWidth: 1,
            borderRadius: 16,
            padding: 24,
            gap: 14,
          }}
        >
          <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800', textAlign: 'center' }}>New version available</Text>
          <Text style={{ color: colors.muted, fontSize: 14, textAlign: 'center' }}>
            {`NeoFit ${version} is ready. Download it from our website and install it over this one. Do not uninstall this app first.`}
          </Text>
          {failed ? <Text selectable style={{ color: colors.text, fontSize: 14, textAlign: 'center' }}>{`Open this page in your browser: ${DOWNLOAD_PAGE}`}</Text> : null}
          <Button title="Download" onPress={download} />
          <Button title="Later" kind="secondary" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}
