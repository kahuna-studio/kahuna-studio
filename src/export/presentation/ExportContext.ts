import { createContext, useContext } from 'react';
import type { ExportService } from '../application/ExportService';

export const ExportContext = createContext<ExportService | null>(null);

export function useExport(): ExportService {
  const service = useContext(ExportContext);
  if (!service) throw new Error('ExportContext is not provided');
  return service;
}
