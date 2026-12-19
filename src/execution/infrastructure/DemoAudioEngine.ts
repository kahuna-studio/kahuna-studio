import type { Unsubscribe } from '../../shared/application/EventBus';
import type { AudioEngine, SignalFrame } from '../application/AudioEngine';

const FRAME_MS = 60;

/**
 * Simulated engine until the Rust engine is connected via Tauri. Input and incoming MIDI
 * are always active (external sources); output appears only while running.
 */
export class DemoAudioEngine implements AudioEngine {
  private readonly listeners = new Set<(frame: SignalFrame) => void>();
  private running = false;
  private phase = 0;
  private timer: ReturnType<typeof setInterval> | undefined;

  public async start(): Promise<void> {
    this.running = true;
  }

  public async stop(): Promise<void> {
    this.running = false;
  }

  public onFrame(listener: (frame: SignalFrame) => void): Unsubscribe {
    this.listeners.add(listener);
    this.timer ??= setInterval(() => this.emit(), FRAME_MS);
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0) {
        clearInterval(this.timer);
        this.timer = undefined;
      }
    };
  }

  private emit() {
    const frame = {
      audioIn: 0,
      audioOut: 0,
      midiIn: false,
      midiOut: false
    }
    this.listeners.forEach((listener) => listener(frame));
  }
}
