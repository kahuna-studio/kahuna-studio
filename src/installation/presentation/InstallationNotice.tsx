import { useCallback, useEffect, useState } from 'react';
import type { Installation } from '../application/Installation';
import './InstallationNotice.css';

interface Props {
  installation: Installation;
  /** An update restarts the Studio. */
  hasUnsavedWork: () => boolean;
}

/** Shows the setup of the toolchain while it runs, and offers newer releases. */
export function InstallationNotice({ installation, hasUnsavedWork }: Props) {
  const setup = useSetup(installation);
  const update = useUpdate(installation, hasUnsavedWork);

  if (setup.message === null && update.message === null) return null;
  return (
    <aside className="installation-notice" role="status">
      {setup.message !== null && (
        <p>
          <span>{setup.message}</span>
          {setup.failed && <button onClick={setup.retry}>Try again</button>}
        </p>
      )}
      {update.message !== null && (
        <p>
          <span>{update.message}</span>
          <button onClick={update.install} disabled={update.installing}>Install and restart</button>
          <button onClick={update.dismiss} disabled={update.installing}>Later</button>
        </p>
      )}
    </aside>
  );
}

function useSetup(installation: Installation) {
  const [state, setState] = useState<{ message: string | null; failed: boolean }>({ message: null, failed: false });

  const prepare = useCallback(() => {
    setState({ message: null, failed: false });
    installation
      .prepareToolchain((message) => setState({ message, failed: false }))
      .then(() => setState({ message: null, failed: false }))
      .catch((error: unknown) => setState({ message: String(error), failed: true }));
  }, [installation]);

  useEffect(prepare, [prepare]);
  return { ...state, retry: prepare };
}

function useUpdate(installation: Installation, hasUnsavedWork: () => boolean) {
  const [message, setMessage] = useState<string | null>(null);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    // Without a network or a release there is simply nothing to offer.
    installation
      .updateAvailable()
      .then((available) => setMessage(available ? 'A new version of Kahuna Studio is available.' : null))
      .catch(() => {});
  }, [installation]);

  const install = () => {
    if (hasUnsavedWork()) {
      setMessage('Save your changes before updating.');
      return;
    }
    setInstalling(true);
    setMessage('Downloading the new version…');
    installation.installUpdate().catch((error: unknown) => {
      setInstalling(false);
      setMessage(`The update failed: ${String(error)}`);
    });
  };

  return { message, installing, install, dismiss: () => setMessage(null) };
}
