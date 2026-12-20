import { useEffect, useState } from 'react';

/** Shows the download progress of a new version and, once it is ready, offers to restart into it. */
export default function UpdateBanner() {
  const [downloading, setDownloading] = useState<{ version: string; percent: number } | null>(null);
  const [ready, setReady] = useState<string | null>(null);

  useEffect(() => {
    const n = window.neofit;
    n?.onUpdateAvailable?.((version) => setDownloading({ version, percent: 0 }));
    n?.onDownloadProgress?.((percent) => setDownloading((d) => (d ? { ...d, percent } : d)));
    n?.onUpdateDownloaded?.((version) => {
      setDownloading(null);
      setReady(version);
    });
  }, []);

  if (ready) {
    return (
      <div className="update-toast ready" role="status">
        <span>Update v{ready} ready</span>
        <button onClick={() => void window.neofit?.installUpdate?.()}>Restart now</button>
        <button className="x" onClick={() => setReady(null)} aria-label="Dismiss">
          &times;
        </button>
      </div>
    );
  }
  if (!downloading) return null;
  return (
    <div className="update-toast" role="status">
      <div className="update-line">
        <span>Updating to v{downloading.version}…</span>
        <span>{downloading.percent}%</span>
      </div>
      <div className="update-track">
        <div style={{ width: `${downloading.percent}%` }} />
      </div>
    </div>
  );
}
