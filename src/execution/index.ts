/* Public API of the execution context. */

export type { ExecutionEvent, ExecutionFailed, ExecutionStarted, ExecutionStopped, PatchAccepted, PatchRejected } from './domain/events';
export type { Execution, ExecutionTarget } from './domain/Execution';
export type { AudioEngine, EngineEvent } from './application/AudioEngine';
export type { CpuMonitor } from './application/CpuMonitor';
export type { InputMonitor } from './application/InputMonitor';
export { ExecutionService } from './application/ExecutionService';
export { MockAudioEngine } from './infrastructure/MockAudioEngine';
export { TauriAudioEngine, type OpenChannel, type RunDevices } from './infrastructure/TauriAudioEngine';
export { NoCpuMonitor } from './infrastructure/NoCpuMonitor';
export { TauriCpuMonitor } from './infrastructure/TauriCpuMonitor';
export { NoInputMonitor } from './infrastructure/NoInputMonitor';
export { TauriInputMonitor } from './infrastructure/TauriInputMonitor';
export { ExecutionContext } from './presentation/ExecutionContext';
export { RunButton } from './presentation/run/RunButton';
export { runCommands } from './presentation/run/runCommands';
export { CpuIndicator } from './presentation/monitoring/cpu/CpuIndicator';
export { IoIndicators } from './presentation/monitoring/io/IoIndicators';
