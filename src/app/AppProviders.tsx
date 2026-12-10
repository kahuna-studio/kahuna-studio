import type { ReactNode } from 'react';
import { InstrumentManagementContext } from '../instrument-management';
import { ExecutionContext } from '../execution';
import { PatchingContext } from '../patching';
import { SettingsContext } from '../settings';
import type { AppServices } from './composition';

/** Makes each context's services available to its views. */
export function AppProviders({ services, children }: { services: AppServices; children: ReactNode }) {
  return (
    <SettingsContext.Provider value={services.settings}>
      <InstrumentManagementContext.Provider value={services.instruments}>
        <PatchingContext.Provider value={services.patching}>
          <ExecutionContext.Provider value={services.execution}>
            {children}
          </ExecutionContext.Provider>
        </PatchingContext.Provider>
      </InstrumentManagementContext.Provider>
    </SettingsContext.Provider>
  );
}
