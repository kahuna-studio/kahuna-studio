import type { Unsubscribe } from '../../shared/application/EventBus';
import type { AudioEngine, EngineEvent } from '../application/AudioEngine';
import type { ExecutionTarget } from '../domain/Execution';

const BUILD_LINES = ['Compiling kahuna-core', 'Compiling kahuna-engine', 'Compiling live-host'];
const LINE_MS = 600;

/** Pretends to build and play, for `npm run dev` in a browser. */
export class MockAudioEngine implements AudioEngine {
  private cancel: (() => void) | undefined;
  private listener: ((event: EngineEvent) => void) | undefined;

  public start(_target: ExecutionTarget, listener: (event: EngineEvent) => void): Promise<void> {
    this.cancel?.();
    this.listener = listener;
    return new Promise((resolve, reject) => {
      const remaining = [...BUILD_LINES];
      const timer = setInterval(() => {
        const line = remaining.shift();
        if (line) return listener({ type: 'output', line });
        clearInterval(timer);
        resolve();
      }, LINE_MS);
      this.cancel = () => {
        clearInterval(timer);
        reject(new Error('Stopped'));
      };
    });
  }

  public async stop(): Promise<void> {
    this.cancel?.();
    this.cancel = undefined;
    this.listener = undefined;
  }

  public update(): void {
    this.listener?.({ type: 'applied' });
  }

  public setParameter(): void {}

  public playDemo(): void {}

  public onFrame(): Unsubscribe {
    return () => {};
  }
}
