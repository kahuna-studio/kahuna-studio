import { ShortcutsTile, Workbench } from '../workbench';
import { InstrumentDetailsTile, LoadInstrumentsTile, loadInstrumentsTile } from '../instrument-management';
import { PatchTile, patchCommands } from '../patching';
import { CpuIndicator, RunButton, IoIndicators, runCommands } from '../execution';
import { DocumentTheme, SettingsTile } from '../settings';
import { InstallationNotice } from '../installation';
import { MODIFIER_LABEL } from '../shared/presentation/keyboard';
import { useStore } from '../shared/presentation/useStore';
import { AppProviders } from './AppProviders';
import { WorkbenchPolicies } from './WorkbenchPolicies';
import { START_TILE_ID, TILE_LAYOUT } from './tileLayout';
import type { AppServices } from './composition';
import '../styles/themes.css';
import '../styles/base.css';

export function App({ services }: { services: AppServices }) {
  const instrument = useStore(services.instruments.session.current);

  return (
    <AppProviders services={services}>
      <DocumentTheme />
      <InstallationNotice
        installation={services.installation}
        hasUnsavedWork={() => services.patching.hasUnsavedChanges()}
      />
      <Workbench
        layout={TILE_LAYOUT}
        startTileId={START_TILE_ID}
        instrumentName={instrument?.name ?? null}
        instrumentRequiredHint={INSTRUMENT_REQUIRED_HINT}
        windowFrame={services.windowFrame}
        toolbar={<><IoIndicators /><CpuIndicator /><RunButton /></>}
      >
        <WorkbenchPolicies
          events={services.events}
          session={services.instruments.session}
          closeGuard={services.closeGuard}
        />
        <ShortcutsTile commands={COMMANDS} />
        <SettingsTile />
        <LoadInstrumentsTile />
        <InstrumentDetailsTile />
        <PatchTile />
      </Workbench>
    </AppProviders>
  );
}

const COMMANDS = [...runCommands, ...patchCommands];

const INSTRUMENT_REQUIRED_HINT =
  `No instrument loaded: open or create one (${MODIFIER_LABEL} + ${loadInstrumentsTile.shortcutKey.toUpperCase()})`;
