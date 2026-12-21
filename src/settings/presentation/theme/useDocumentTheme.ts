import { useEffect } from 'react';
import { useStore } from '../../../shared/presentation/useStore';
import { useSettings } from '../SettingsContext';

/** Applies the selected theme and font size to the document root. */
export function useDocumentTheme() {
  const settings = useSettings();
  const themeId = useStore(settings.themeId);
  const fontSize = useStore(settings.fontSize);

  useEffect(() => {
    document.documentElement.dataset.theme = themeId;
    document.documentElement.style.fontSize = `${20 * fontSize / 100}px`;
  }, [themeId, fontSize]);
}
