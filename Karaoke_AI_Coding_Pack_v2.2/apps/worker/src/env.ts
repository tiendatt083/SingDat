export interface Env {
  DIRECTORY: DurableObjectNamespace;
  ROOM: DurableObjectNamespace;
  SEARCH_QUOTA: DurableObjectNamespace;
  ASSETS: Fetcher;
  ENVIRONMENT: 'development' | 'staging' | 'production';
  YOUTUBE_API_KEY?: string;
  HOST_OPERATOR_SECRET?: string;
  QR_ENCRYPTION_KEY?: string;
  RATE_KEY_SECRET?: string;
}
