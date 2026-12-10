import { createContext, useContext } from 'react';
import type { ExecutionService } from '../application/ExecutionService';

export const ExecutionContext = createContext<ExecutionService | null>(null);

export function useExecution(): ExecutionService {
  const service = useContext(ExecutionContext);
  if (!service) throw new Error('ExecutionContext is not provided');
  return service;
}
