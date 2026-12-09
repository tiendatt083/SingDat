export type ClientKind = 'tv' | 'windows' | 'web';
export interface HostCredentialStore {
  read(): Promise<string | null>;
  write(credential: string): Promise<void>;
  clear(): Promise<void>;
}
export interface HostLifecycle {
  subscribeVisibility(listener: (visible: boolean) => void): () => void;
}
export interface HostPlatform {
  readonly kind: Exclude<ClientKind, 'web'>;
  readonly credentials?: HostCredentialStore;
  readonly nativeHost?: {enrolled():Promise<boolean>;enroll(secret:string):Promise<void>;clear():Promise<void>;fetch:typeof fetch};
  readonly lifecycle: HostLifecycle;
  fullscreen?():Promise<boolean>;
  exit?():Promise<void>;
}
