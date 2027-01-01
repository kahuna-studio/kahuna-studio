import { useCallback } from 'react';
import { ShortcutsTile, Workbench } from '../workbench';
import { ExampleQuestionDialog, InstrumentDetailsTile, LoadInstrumentsTile, loadInstrumentsTile } from '../instrument-management';
import { patchCommands } from '../patching';
import { CpuIndicator, RunButton, IoIndicators, runCommands } from '../execution';
import { ExportButton, exportCommands } from '../export';
import { DocumentTheme, SettingsTile } from '../settings';
import { InstallationNotice } from '../installation';
import { MODIFIER_LABEL } from '../shared/presentation/keyboard';
import { useStore } from '../shared/presentation/useStore';
import { AppProviders } from './AppProviders';
import { PlayablePatchTile } from './PlayablePatchTile';
import { WorkbenchPolicies } from './WorkbenchPolicies';
import { START_TILE_ID, TILE_LAYOUT } from './tileLayout';
import type { AppServices } from './composition';
import '../styles/themes.css';
import '../styles/base.css';

export function App({ services }: { services: AppServices }) {
  const { session } = services.instruments;
  const instrument = useStore(session.current);
  const keepCopy = useCallback(() => session.keepCopyOfExample(), [session]);

  return (
    <AppProviders services={services}>
      <DocumentTheme />
      <InstallationNotice
        installation={services.installation}
        prepareRestart={() => session.confirmLeaving()}
      />
      <Workbench
        layout={TILE_LAYOUT}
        startTileId={START_TILE_ID}
        instrumentName={instrument?.name ?? null}
        instrumentRequiredHint={INSTRUMENT_REQUIRED_HINT}
        windowFrame={services.windowFrame}
        toolbar={<><IoIndicators /><CpuIndicator /><RunButton /><ExportButton /></>}
      >
        <WorkbenchPolicies
          events={services.events}
          session={session}
          patching={services.patching}
          closeGuard={services.closeGuard}
        />
        <ShortcutsTile commands={COMMANDS} />
        <SettingsTile />
        <LoadInstrumentsTile />
        <InstrumentDetailsTile />
        <PlayablePatchTile execution={services.execution} onKeepCopy={keepCopy} />
        <ExampleQuestionDialog />
      </Workbench>
    </AppProviders>
  );
}

const COMMANDS = [...runCommands, ...exportCommands, ...patchCommands];

const INSTRUMENT_REQUIRED_HINT =
  `No instrument loaded: open or create one (${MODIFIER_LABEL} + ${loadInstrumentsTile.shortcutKey.toUpperCase()})`;
