/** The installed Studio: what it sets up on the machine, and newer releases of it. */
export interface Installation {
  /** Returns once the compiler can be used; takes minutes at the first start. */
  prepareToolchain(onProgress: (message: string) => void): Promise<void>;
  updateAvailable(): Promise<boolean>;
  /** Installs the latest release and restarts the Studio. */
  installUpdate(): Promise<void>;
}
