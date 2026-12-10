/** Port: native dialogs for picking folders. Implemented with Tauri's dialog API. Null if cancelled. */
export interface FileDialogs {
  chooseInstrumentFolder(): Promise<string | null>;
  chooseParentDirectory(start: string): Promise<string | null>;
}
