import './polyfills';
import { createRoot } from 'react-dom/client';
import { HostTvApp } from '@karaoke/host-ui/tv';
import { createTvPlatform } from '@karaoke/platform/tv';
const platform=createTvPlatform();
createRoot(document.getElementById('root')!).render(<HostTvApp platform={platform} apiOrigin={import.meta.env['VITE_API_BASE_URL'] as string} allowLoopback={['localhost','127.0.0.1','[::1]'].includes(location.hostname)}/>);
