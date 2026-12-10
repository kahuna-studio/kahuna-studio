import { InMemoryEventBus } from '../infrastructure/InMemoryEventBus';
import {
  InstrumentQueries,
  InstrumentSession,
  MockWorkspace,
  type InstrumentEvent,
} from '../instrument-management';
import { DemoAudioEngine, ExecutionService, type ExecutionEvent } from '../execution';
import { PatchService } from '../patching';
import { LocalSettingsRepository, SettingsService } from '../settings';

/** Every domain event in the app. Contexts only see the subset they publish or consume. */
export type AppEvent = InstrumentEvent | ExecutionEvent;

/**
 * Composition root: creates adapters and services and wires them to one event bus.
 * The only place that knows concrete infrastructure classes. Swap mocks for Tauri adapters here.
 */
export function createServices() {
  const events = new InMemoryEventBus<AppEvent>();
  const workspace = new MockWorkspace();
  const patching = new PatchService(events);
  const session = new InstrumentSession(workspace, events);

  // Closing or switching instruments must not lose unsaved patch edits.
  session.trackUnsavedWork(() => patching.hasUnsavedChanges());

  return {
    events,
    instruments: { session, queries: new InstrumentQueries(workspace), dialogs: workspace },
    execution: new ExecutionService(new DemoAudioEngine(), events, events),
    patching,
    settings: new SettingsService(new LocalSettingsRepository()),
  };
}

export type AppServices = ReturnType<typeof createServices>;
