import { fileURLToPath } from 'node:url';
import { clientConfig } from '../../scripts/vite-shared.ts';
export default clientConfig(fileURLToPath(new URL('.', import.meta.url)), '/');
