import { createContext, useContext } from 'react';
import type { SettingsService } from '../application/SettingsService';

export const SettingsContext = createContext<SettingsService | null>(null);

export function useSettings(): SettingsService {
  const service = useContext(SettingsContext);
  if (!service) throw new Error('SettingsContext is not provided');
  return service;
}
