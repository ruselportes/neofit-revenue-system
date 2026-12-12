import AsyncStorage from '@react-native-async-storage/async-storage';
import { useState } from 'react';
import { todayText } from './format';
import { latestSync, syncedAtText } from './historyView';
import { LAST_SYNC_KEY } from './services/Services';
import { messageOf, useAsync, useAuthState, useServices } from './state';

/** Pages waiting to upload, when a page last reached the cloud, and uploading them now. */
export function useSyncStatus() {
  const { queue, uploads } = useServices();
  const state = useAuthState();
  const profile = state.kind === 'staff' ? state.profile : null;
  const [message, setMessage] = useState<{ kind: 'ok' | 'warn' | 'error'; text: string }>();
  const [busy, setBusy] = useState(false);

  // "Last upload" is the later of the saved time and this account's newest synced page: a page saved while online goes
  // straight to the cloud and leaves no saved time.
  const sync = useAsync(async () => {
    const stored = await AsyncStorage.getItem(LAST_SYNC_KEY).catch(() => null);
    const newest = profile ? await uploads.mine(profile.id, 1).catch(() => []) : [];
    return {
      waiting: await queue.pendingCount(),
      last: latestSync(stored, newest.map((u) => ({ time: u.createdAt, synced: u.isSynced }))),
    };
  }, [profile?.id]);

  const upload = async () => {
    setBusy(true);
    setMessage(undefined);
    try {
      const result = await queue.syncQueue();
      await sync.reload();
      setMessage(
        result.failed > 0
          ? { kind: 'warn', text: `${result.synced} uploaded, ${result.failed} still waiting for a connection.` }
          : { kind: 'ok', text: result.synced === 0 ? 'Nothing was waiting to upload.' : `${result.synced} uploaded.` },
      );
    } catch (err) {
      setMessage({ kind: 'error', text: messageOf(err) });
    } finally {
      setBusy(false);
    }
  };

  return {
    waiting: sync.data?.waiting,
    last: sync.data?.last ? syncedAtText(sync.data.last, todayText()) : '—',
    message,
    busy,
    upload,
  };
}
