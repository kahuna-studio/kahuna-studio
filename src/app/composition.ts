import { Channel, invoke, isTauri } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { InMemoryEventBus } from '../infrastructure/InMemoryEventBus';
import { openAppFile, openMemoryFile } from '../infrastructure/appStorage';
import {
  InstrumentQueries,
  InstrumentSession,
  MockWorkspace,
  TauriWorkspace,
  type InstrumentEvent,
} from '../instrument-management';
import {
  ExecutionService,
  MockAudioEngine,
  NoCpuMonitor,
  NoInputMonitor,
  TauriAudioEngine,
  TauriCpuMonitor,
  TauriInputMonitor,
  type ExecutionEvent,
  type OpenChannel,
} from '../execution';
import {
  MockPatchCompiler,
  MockPatchRepository,
  PatchService,
  TauriPatchCompiler,
  TauriPatchRepository,
  type PatchingEvent,
} from '../patching';
import { ExportService, MockExporter, TauriExporter, type ExportEvent } from '../export';
import {
  JsonSettingsRepository,
  mockExportFolders,
  NoDeviceCatalog,
  SettingsService,
  TauriDeviceCatalog,
  tauriExportFolders,
} from '../settings';
import { exportDestinations } from './exportDestinations';
import { TauriCloseGuard, TauriWindowControls, type CloseGuard, type WindowFrame } from '../workbench';
import { NoInstallation, TauriInstallation } from '../installation';
import { isMac } from '../shared/platform';
import type { JsonStore } from '../shared/application/JsonStore';

/** Every domain event in the app. Contexts only see the subset they publish or consume. */
export type AppEvent = InstrumentEvent | PatchingEvent | ExecutionEvent | ExportEvent;

/**
 * Composition root: creates adapters and services and wires them to one event bus.
 * The only place that knows concrete infrastructure classes. Picks the Tauri adapters inside the app and mocks in a browser.
 */
export async function createServices() {
  const [settingsStore, recentInstrumentsStore] = await Promise.all([
    openStorage(SETTINGS_FILE),
    openStorage(RECENT_INSTRUMENTS_FILE),
  ]);
  const events = new InMemoryEventBus<AppEvent>();
  const workspace = isTauri()
    ? new TauriWorkspace(invoke, recentInstrumentsStore)
    : new MockWorkspace(); // `npm run dev` in a browser
  const cpuMonitor = isTauri() ? new TauriCpuMonitor(invoke) : new NoCpuMonitor();
  const deviceCatalog = isTauri() ? new TauriDeviceCatalog(invoke) : new NoDeviceCatalog();
  const exportFolders = isTauri() ? await tauriExportFolders(invoke) : mockExportFolders;
  const settings = new SettingsService(new JsonSettingsRepository(settingsStore), deviceCatalog, exportFolders);
  const audioEngine = isTauri()
    ? new TauriAudioEngine(invoke, openChannel, () => settings.devices.get())
    : new MockAudioEngine();
  const inputMonitor = isTauri() ? new TauriInputMonitor(invoke, openChannel, settings.devices) : new NoInputMonitor();
  const patchRepository = isTauri() ? new TauriPatchRepository(invoke) : new MockPatchRepository();
  const patchCompiler = isTauri() ? new TauriPatchCompiler(invoke) : new MockPatchCompiler();
  const patching = new PatchService(events, patchRepository, patchCompiler, events);
  const session = new InstrumentSession(workspace, events);
  const exporter = isTauri() ? new TauriExporter(invoke, openChannel) : new MockExporter();

  // The patch is saved automatically; it is only unsaved work if it could not be written.
  session.attachDocument({
    flush: () => patching.flush(),
    isChangedSinceOpened: () => patching.isChangedSinceOpened(),
  });
  session.trackUnsavedWork({
    isUnsaved: () => patching.hasUnsavedChanges(),
    save: () => savePatch(patching),
  });

  return {
    events,
    windowFrame: openWindowFrame(),
    closeGuard: openCloseGuard(),
    instruments: { session, queries: new InstrumentQueries(workspace), dialogs: workspace },
    execution: new ExecutionService(audioEngine, inputMonitor, cpuMonitor, events, events),
    patching,
    exporting: new ExportService(
      exporter,
      exportDestinations(settings, exportFolders),
      () => flushPatch(patching),
      events,
      events,
    ),
    settings,
    installation: isTauri() ? new TauriInstallation(invoke, openChannel) : new NoInstallation(),
  };
}

export type AppServices = Awaited<ReturnType<typeof createServices>>;

/* Files in the user's config directory (`%APPDATA%\kahuna` on Windows). */
const SETTINGS_FILE = 'settings.json';
const RECENT_INSTRUMENTS_FILE = 'recent-instruments.json';

/* The way the backend streams messages to the frontend. */
const openChannel: OpenChannel = <T>(onMessage: (message: T) => void) => new Channel<T>(onMessage);

/* macOS keeps its own window buttons (`tauri.macos.conf.json`), elsewhere the window has no decorations. */
function openWindowFrame(): WindowFrame {
  if (!isTauri()) return { kind: 'browser' };
  if (isMac()) return { kind: 'traffic-lights' };
  return { kind: 'toolbar-buttons', controls: new TauriWindowControls(getCurrentWindow()) };
}

/* A browser tab has nothing to lose that the mocks would keep. */
function openCloseGuard(): CloseGuard {
  return isTauri() ? new TauriCloseGuard(getCurrentWindow()) : { guard: () => () => {}, close: async () => {} };
}

async function savePatch(patching: PatchService): Promise<void> {
  const saved = await patching.save();
  if (!saved.ok) throw new Error('The patch cannot be saved: see the patch for the reason.');
}

async function flushPatch(patching: PatchService): Promise<void> {
  await patching.flush();
  if (patching.hasUnsavedChanges()) throw new Error('The patch is not saved: see the patch for the reason.');
}

function openStorage(fileName: string): Promise<JsonStore> {
  return isTauri() ? openAppFile(fileName, invoke) : Promise.resolve(openMemoryFile());
}
