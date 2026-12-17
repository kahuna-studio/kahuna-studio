/** Port: native dialogs for picking directories. Implemented with Tauri's dialog API. Null if cancelled. */
export interface FileDialogs {
  chooseInstrumentDirectory(): Promise<string | null>;
  chooseParentDirectory(start: string): Promise<string | null>;
}
