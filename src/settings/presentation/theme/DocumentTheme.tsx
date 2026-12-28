import { useDocumentTheme } from './useDocumentTheme';

/** Renders nothing; keeps the document theme in sync with the settings. */
export function DocumentTheme() {
    useDocumentTheme();
    return null;
}
