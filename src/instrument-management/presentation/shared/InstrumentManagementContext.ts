import { createContext, useContext } from 'react';
import type { InstrumentSession } from '../../application/InstrumentSession';
import type { InstrumentQueries } from '../../application/InstrumentQueries';
import type { FileDialogs } from '../../application/FileDialogs';

export interface InstrumentManagement {
  session: InstrumentSession;
  queries: InstrumentQueries;
  dialogs: FileDialogs;
}

export const InstrumentManagementContext = createContext<InstrumentManagement | null>(null);

export function useInstrumentManagement(): InstrumentManagement {
  const services = useContext(InstrumentManagementContext);
  if (!services) throw new Error('InstrumentManagementContext is not provided');
  return services;
}
