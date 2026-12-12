import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { initialsOf } from './historyView';
import type { usePhotoActions } from './ProfilePhoto';
import { Button, Card, Label, colors } from './ui';

// The pieces of the settings screens (owner Settings and member Account).

type IconName = ComponentProps<typeof Ionicons>['name'];

/** Who is signed in: a large photo with a camera button, the name, the email and a small tag. */
export function ProfileHeader({ name, email, tag, photoUrl, onPhoto }: { name: string; email: string; tag: string; photoUrl?: string; onPhoto: () => void }) {
  return (
    <View style={{ alignItems: 'center', gap: 6, paddingVertical: 6 }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Change profile photo" onPress={onPhoto}>
        <View style={{ width: 104, height: 104, borderRadius: 52, borderWidth: 2, borderColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
          {photoUrl ? (
            <Image source={{ uri: photoUrl }} style={{ width: 92, height: 92, borderRadius: 46 }} />
          ) : (
            <View style={{ width: 92, height: 92, borderRadius: 46, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: colors.accent, fontSize: 32, fontWeight: '900' }}>{initialsOf(name)}</Text>
            </View>
          )}
        </View>
        <View style={{ position: 'absolute', right: 0, bottom: 2, width: 34, height: 34, borderRadius: 17, backgroundColor: colors.accent, borderWidth: 3, borderColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="camera" size={16} color={colors.accentText} />
        </View>
      </Pressable>
      <Text accessibilityRole="header" style={{ color: colors.text, fontSize: 22, fontWeight: '900', marginTop: 4, textAlign: 'center' }}>{name}</Text>
      <Text style={{ color: colors.muted, fontSize: 14 }}>{email}</Text>
      <View style={{ backgroundColor: colors.accentSoft, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 3 }}>
        <Text style={{ color: colors.accent, fontSize: 12, fontWeight: '800' }}>{tag}</Text>
      </View>
    </View>
  );
}

/** Choose, take or remove the profile photo. */
export function PhotoChoices({ photo, hasPhoto }: { photo: ReturnType<typeof usePhotoActions>; hasPhoto: boolean }) {
  return (
    <Card>
      <Label>Profile photo</Label>
      <Button pill small kind="secondary" title="Choose from gallery" onPress={() => photo.change('library')} busy={photo.busy === 'library'} disabled={!!photo.busy} />
      <Button pill small kind="secondary" title="Take a photo" onPress={() => photo.change('camera')} busy={photo.busy === 'camera'} disabled={!!photo.busy} />
      {hasPhoto ? <Button pill small kind="danger" title="Remove photo" onPress={photo.remove} busy={photo.busy === 'remove'} disabled={!!photo.busy} /> : null}
    </Card>
  );
}

export function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <Label>{title}</Label>
      <Card style={{ padding: 0, gap: 0, overflow: 'hidden' }}>{children}</Card>
    </View>
  );
}

/** One line of a settings group. With children it opens in place; with an `action` icon it does something at once. */
export function SettingRow({
  icon,
  title,
  detail,
  open,
  onPress,
  action,
  busy,
  warn,
  last,
  children,
}: {
  icon: IconName;
  title: string;
  detail?: string;
  open?: boolean;
  onPress: () => void;
  action?: IconName;
  busy?: boolean;
  warn?: boolean;
  last?: boolean;
  children?: ReactNode;
}) {
  return (
    <View style={!last && { borderBottomWidth: 1, borderBottomColor: colors.border }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open, busy }}
        onPress={busy ? undefined : onPress}
        style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 }, pressed && { backgroundColor: colors.surface2 }]}
      >
        <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={icon} size={20} color={colors.accent} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: colors.text, fontSize: 16, fontWeight: '800' }}>{title}</Text>
          {detail ? (
            <Text numberOfLines={1} style={{ color: warn ? colors.warn : colors.muted, fontSize: 13 }}>{busy ? 'Working…' : detail}</Text>
          ) : null}
        </View>
        <Ionicons name={action ?? (open ? 'chevron-up' : 'chevron-forward')} size={18} color={colors.muted} />
      </Pressable>
      {open && children ? <View style={{ paddingHorizontal: 14, paddingBottom: 14, gap: 10 }}>{children}</View> : null}
    </View>
  );
}
