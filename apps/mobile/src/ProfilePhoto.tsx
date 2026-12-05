import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { confirmAsync } from './platform/confirm';
import { messageOf, useServices } from './state';
import { Button, Card, InitialsTile, Label, Notice } from './ui';

/** A round profile photo, or the person's initials when there is none (or it cannot be shown). */
export function Avatar({ name, url, size = 52 }: { name: string; url?: string | null; size?: number }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [url]);
  if (!url || failed) return <InitialsTile name={name} />;
  return (
    <Image
      source={{ uri: url }}
      onError={() => setFailed(true)}
      accessibilityLabel={`Photo of ${name}`}
      style={{ width: size, height: size, borderRadius: size / 2 }}
    />
  );
}

/** Temporary addresses for the given photo paths (the bucket is private). Reloads when the paths change. */
export function useAvatarUrls(paths: Array<string | null | undefined>): Map<string, string> {
  const { avatars } = useServices();
  const [urls, setUrls] = useState(new Map<string, string>());
  const key = paths.filter(Boolean).join('|');
  useEffect(() => {
    let live = true;
    if (!key) return setUrls(new Map());
    avatars
      .urls(key.split('|'))
      .then((m) => live && setUrls(m))
      .catch(() => live && setUrls(new Map()));
    return () => {
      live = false;
    };
  }, [avatars, key]);
  return urls;
}

/** Lets the person pick or take a picture, cropped square and made small (512 pixels, JPEG). Null if cancelled. */
async function pickPhoto(source: 'library' | 'camera'): Promise<string | null> {
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 };
  let result: ImagePicker.ImagePickerResult;
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new Error('Allow camera access for NeoFit in your phone settings to take a photo.');
    result = await ImagePicker.launchCameraAsync(options);
  } else {
    result = await ImagePicker.launchImageLibraryAsync(options);
  }
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;

  const context = ImageManipulator.manipulate(asset.uri);
  // allowsEditing crops square on most phones; crop the middle in case it did not.
  const side = Math.min(asset.width, asset.height);
  if (side > 0 && asset.width !== asset.height) {
    context.crop({ originX: Math.floor((asset.width - side) / 2), originY: Math.floor((asset.height - side) / 2), width: side, height: side });
  }
  context.resize({ width: 512, height: 512 });
  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({ compress: 0.8, format: SaveFormat.JPEG, base64: true });
  if (!saved.base64) throw new Error('The photo could not be read. Try another one.');
  return saved.base64;
}

/**
 * The "Profile photo" card: shows the photo and lets the person choose, take or remove one.
 * `save` stores the new path (or null) on the person's row; the old file is deleted afterwards.
 */
export function PhotoCard({
  name,
  path,
  save,
  note,
}: {
  name: string;
  path: string | null | undefined;
  save: (path: string | null) => Promise<void>;
  note?: string;
}) {
  const { avatars, auth } = useServices();
  const url = useAvatarUrls([path]).get(path ?? '');
  const [busy, setBusy] = useState<'library' | 'camera' | 'remove'>();
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string }>();

  const change = async (source: 'library' | 'camera') => {
    setMessage(undefined);
    setBusy(source);
    try {
      const base64 = await pickPhoto(source);
      if (!base64) return;
      const newPath = await avatars.upload(base64);
      try {
        await save(newPath);
      } catch (err) {
        await avatars.remove(newPath);
        throw err;
      }
      await avatars.remove(path);
      await auth.refresh();
      setMessage({ kind: 'ok', text: 'Your photo was saved.' });
    } catch (err) {
      setMessage({ kind: 'error', text: messageOf(err) });
    } finally {
      setBusy(undefined);
    }
  };

  const remove = async () => {
    if (!(await confirmAsync('Remove your photo?', 'Your initials are shown instead.', 'Remove', true))) return;
    setMessage(undefined);
    setBusy('remove');
    try {
      await save(null);
      await avatars.remove(path);
      await auth.refresh();
      setMessage({ kind: 'ok', text: 'Your photo was removed.' });
    } catch (err) {
      setMessage({ kind: 'error', text: messageOf(err) });
    } finally {
      setBusy(undefined);
    }
  };

  return (
    <Card>
      <Label>Profile photo</Label>
      {message ? <Notice kind={message.kind}>{message.text}</Notice> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Avatar name={name} url={url} size={72} />
        <View style={{ flex: 1, gap: 8 }}>
          <Button pill small kind="secondary" title="Choose photo" onPress={() => change('library')} busy={busy === 'library'} disabled={!!busy} />
          <Button pill small kind="secondary" title="Take photo" onPress={() => change('camera')} busy={busy === 'camera'} disabled={!!busy} />
          {path ? <Button pill small kind="danger" title="Remove photo" onPress={remove} busy={busy === 'remove'} disabled={!!busy} /> : null}
        </View>
      </View>
      {note ? <Notice kind="info">{note}</Notice> : null}
    </Card>
  );
}
