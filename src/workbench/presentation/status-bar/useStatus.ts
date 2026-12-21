import { useCallback, useEffect, useMemo, useState } from 'react';
import type { DirectionName } from '../tile-world/tileGrid';

/** How the tile world reacts visually to a denied action. */
export type DenyFeedback = DirectionName | 'shake';

export interface Notice {
  text: string;
  tone: 'info' | 'error';
  feedback?: DenyFeedback;
}

/** What other contexts use to put a message into the status bar. */
export interface Notifier {
  info: (text: string) => void;
  error: (text: string) => void;
  clear: () => void;
}

export interface Status {
  message: string;
  tone: Notice['tone'];
  /** The current denial; a new object per deny() call, so it can restart animations. */
  denial: Notice | null;
  deny: (text: string, feedback: DenyFeedback) => void;
  notifier: Notifier;
}

const NOTICE_DURATION_MS = 3500;

/** Shows `defaultMessage` unless a temporary notice is active. */
export function useStatus(defaultMessage: string): Status {
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_DURATION_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  const deny = useCallback(
    (text: string, feedback: DenyFeedback) => setNotice({ text, tone: 'error', feedback }),
    [],
  );

  const notifier = useMemo<Notifier>(() => ({
    info: (text) => setNotice({ text, tone: 'info' }),
    error: (text) => setNotice({ text, tone: 'error' }),
    clear: () => setNotice(null),
  }), []);

  return {
    message: notice?.text ?? defaultMessage,
    tone: notice?.tone ?? 'info',
    denial: notice?.feedback ? notice : null,
    deny,
    notifier,
  };
}
