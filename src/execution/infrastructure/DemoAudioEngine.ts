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
    const frame = this.running ? this.runningFrame() : idleFrame();
    this.listeners.forEach((listener) => listener(frame));
  }

  private runningFrame(): SignalFrame {
    this.phase += 0.09;
    const spike = Math.random() < 0.015 ? 0.7 : 0;
    return {
      audioIn: 0.04 + 0.05 * Math.random(),
      audioOut: 0.35 + 0.2 * Math.sin(this.phase) + 0.1 * Math.random() + spike,
      midiIn: Math.random() < 0.08,
      midiOut: Math.random() < 0.04,
      cpuLoad: 0.1 + 0.04 * Math.random(),
    };
  }
}

function idleFrame(): SignalFrame {
  return {
    audioIn: 0.04 + 0.05 * Math.random(),
    audioOut: 0,
    midiIn: Math.random() < 0.08,
    midiOut: false,
    cpuLoad: 0.01 + 0.01 * Math.random(),
  };
}
