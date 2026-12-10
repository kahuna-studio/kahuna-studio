import { createContext, useContext } from 'react';
import type { PatchService } from '../application/PatchService';

export const PatchingContext = createContext<PatchService | null>(null);

export function usePatching(): PatchService {
  const service = useContext(PatchingContext);
  if (!service) throw new Error('PatchingContext is not provided');
  return service;
}
