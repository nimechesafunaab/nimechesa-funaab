/** Shape of a saved scene file, shared by every module. */
export interface Scene<T> {
  module: string; // "vibration"
  version: 1;
  system: T;
}
