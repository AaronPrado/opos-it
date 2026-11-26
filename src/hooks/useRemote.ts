import { useCallback, useEffect, useState } from 'react';
import { currentUserEmail, remoteConfigured } from '../data/remote';

/** Signed-in user of the optional shared backend (null when not configured or signed out). */
export function useRemoteUser() {
  const [email, setEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(remoteConfigured);
  const refresh = useCallback(async () => {
    if (!remoteConfigured) return;
    setLoading(true);
    setEmail(await currentUserEmail());
    setLoading(false);
  }, []);
  useEffect(() => {
    if (!remoteConfigured) return;
    let alive = true;
    void currentUserEmail().then((e) => {
      if (!alive) return;
      setEmail(e);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, []);
  return { configured: remoteConfigured, email, loading, refresh };
}
