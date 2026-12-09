interface SpikeConfig { videoId: string | null; ownerApproved: boolean; registeredAppId: string | null; trustedHostedOrigin: string | null }
interface YTInstance { playVideo(): void; pauseVideo(): void; getCurrentTime(): number }
interface YTEvent { data: number }
declare const YT: { Player: new (id: string, options: object) => YTInstance };
declare global { interface Window { M0_CONFIG: SpikeConfig; onYouTubeIframeAPIReady: () => void } }
const config = window.M0_CONFIG;
const byId = (id: string): HTMLElement => document.getElementById(id)!;
const load = byId('load') as HTMLButtonElement;
const play = byId('play') as HTMLButtonElement;
const pause = byId('pause') as HTMLButtonElement;
const socketButton = byId('socket') as HTMLButtonElement;
const records: object[] = [];
let player: YTInstance | null = null;
function record(type: string, detail: unknown = null): void {
  records.push({ atUTC: new Date().toISOString(), type, detail });
  if (records.length > 200) records.shift();
  byId('log').textContent = records.map(row => JSON.stringify(row)).join('\n');
}
const isHTTP = location.protocol === 'https:' || location.protocol === 'http:';
byId('identity').textContent = 'Surface: ' + location.protocol + ' · Origin: ' + location.origin + ' · App ID: ' + (config.registeredAppId || 'CHƯA XÁC MINH') + ' · Referrer policy: strict-origin-when-cross-origin';
const valid = config.ownerApproved === true && typeof config.videoId === 'string' && /^[A-Za-z0-9_-]{11}$/.test(config.videoId);
byId('configuration').textContent = valid ? 'Đã cấu hình video owner duyệt; chưa kết luận khả năng phát.' : 'BLOCKED: chưa có video được owner duyệt. Không gọi YouTube.';
load.disabled = !valid;
// No invented Referer for local file://; that surface remains a measured candidate.
record('surface', { protocol: location.protocol, origin: location.origin, secureContext: window.isSecureContext, ownerApprovedVideo: valid, registeredAppIdentityVerified: false, userAgent: navigator.userAgent, viewport: { width: innerWidth, height: innerHeight } });
window.onYouTubeIframeAPIReady = (): void => {
  record('iframe-api-loaded');
  const vars: Record<string, string | number> = { playsinline: 1, controls: 1, autoplay: 0 };
  if (isHTTP) vars.origin = location.origin;
  player = new YT.Player('player', {
    videoId: config.videoId, width: '100%', height: '100%', playerVars: vars,
    events: {
      onReady: (): void => { play.disabled = false; pause.disabled = false; record('ready'); },
      onStateChange: (event: YTEvent): void => { record('state', { code: event.data, name: ({ '-1': 'unstarted', '0': 'ended', '1': 'playing', '2': 'paused', '3': 'buffering', '5': 'cued' } as Record<string,string>)[String(event.data)] || 'unknown' }); },
      onError: (event: YTEvent): void => { record('player-error', { code: event.data, identityError: event.data === 153 }); },
      onAutoplayBlocked: (): void => { record('blocked', 'Nhấn Phát / OK bằng thao tác người dùng.'); play.focus(); }
    }
  });
};
load.onclick = (): void => {
  if (!valid) return;
  load.disabled = true;
  const script = document.createElement('script');
  script.src = 'https://www.youtube.com/iframe_api';
  script.onerror = (): void => { record('iframe-api-network-error'); load.disabled = false; script.remove(); };
  document.head.appendChild(script);
  record('load-requested');
};
play.onclick = (): void => { if (player) { player.playVideo(); record('play-requested'); } };
pause.onclick = (): void => { if (player) { player.pauseVideo(); record('pause-requested'); } };
document.addEventListener('visibilitychange', () => { if (document.hidden && player) { player.pauseVideo(); record('hidden-pause-requested'); } });
document.addEventListener('keydown', event => {
  // Never capture arbitrary typed text into diagnostic logs.
  if (![13, 27, 37, 38, 39, 40, 10009].includes(event.keyCode)) return;
  record('key', event.keyCode);
  if (event.keyCode >= 37 && event.keyCode <= 40 && document.activeElement?.tagName !== 'IFRAME') {
    const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('button')).filter(button => !button.disabled);
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const direction = event.keyCode === 37 || event.keyCode === 38 ? -1 : 1;
    buttons[(index + direction + buttons.length) % buttons.length]?.focus();
    event.preventDefault();
  }
  if (event.keyCode === 27 || event.keyCode === 10009) { if (player) player.pauseVideo(); socketButton.focus(); }
});
let socket: WebSocket | null = null;
socketButton.disabled = !isHTTP;
socketButton.onclick = (): void => {
  if (socket) { socket.close(); socket = null; }
  socketButton.disabled = true;
  try {
    socket = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/probe/room/ws');
    socket.onopen = (): void => { record('socket-open', location.protocol === 'https:' ? 'WSS' : 'WS local, TLS NOT TESTED'); socket?.send('probe'); };
    socket.onmessage = event => { record('socket-message', JSON.parse(String(event.data))); socket?.close(); };
    socket.onerror = (): void => { record('socket-error'); };
    socket.onclose = (): void => {
      socketButton.disabled = false; record('socket-closed'); socket = null;
      if (document.activeElement === document.body) socketButton.focus();
    };
  } catch { socketButton.disabled = false; record('socket-construction-error'); }
};
byId('export').onclick = (): void => {
  const blob = new Blob([JSON.stringify({ scope: 'M0 actual observations only', soundVerified: false, model: null, firmware: null, events: records }, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob); link.download = 'm0-observations.json'; link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
socketButton.focus();
export {};
