import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ApiClientError, fetchHealth } from '@karaoke/api-client';
import { BUILD_VERSION } from '@karaoke/core';
import type { ClientKind } from '@karaoke/platform';

type Connection = { phase: 'idle' | 'loading' | 'ready' | 'error'; text: string };
export function ScaffoldShell({ kind, apiOrigin = '' }: { kind: ClientKind; apiOrigin?: string }) {
  const [connection, setConnection] = useState<Connection>({ phase: 'idle', text: 'Chưa kiểm tra kết nối dịch vụ.' });
  const active = useRef<AbortController | null>(null);
  const checkButton = useRef<HTMLButtonElement | null>(null);
  useEffect(() => () => { active.current?.abort(); active.current = null; }, []);
  useLayoutEffect(() => {
    if (connection.phase !== 'loading' && document.activeElement === document.body) checkButton.current?.focus();
  }, [connection.phase]);
  async function checkConnection(): Promise<void> {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    setConnection({ phase: 'loading', text: 'Đang kiểm tra kết nối…' });
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const health = await fetchHealth({ baseUrl: apiOrigin, signal: controller.signal });
      if (active.current === controller) setConnection({ phase: 'ready', text: `Dịch vụ phản hồi: ${health.version}.` });
    } catch (error) {
      if (active.current === controller) setConnection({ phase: 'error', text: error instanceof ApiClientError ? error.message : 'Không thể kiểm tra kết nối. Hãy thử lại.' });
    } finally { clearTimeout(timeout); }
  }
  const label = kind === 'tv' ? 'Samsung TV' : kind === 'windows' ? 'Windows' : 'Web Controller';
  return <div className={`shell shell-${kind}`}>
    <header className="masthead"><span className="brand">KARAOKE</span><span>{label}</span><span className="version">{BUILD_VERSION}</span></header>
    <main>
      <p className="eyebrow">BẢN KHUNG M1</p>
      <h1>{kind === 'web' ? 'Điều khiển phòng hát' : 'Không gian karaoke của bạn'}</h1>
      <p className="intro">Bản khung đang được xây dựng. Tạo phòng, chọn bài và điều khiển phát nhạc chưa khả dụng.</p>
      <section className="connection" aria-labelledby="connection-title">
        <div><h2 id="connection-title">Kết nối dịch vụ</h2><p role="status" data-phase={connection.phase}>{connection.text}</p></div>
        <button ref={checkButton} type="button" disabled={connection.phase === 'loading'} onClick={() => { void checkConnection(); }}>Kiểm tra kết nối</button>
      </section>
      <section className="notice" aria-label="Phạm vi bản khung">
        <h2>{kind === 'web' ? 'Thiết bị điều khiển' : 'Thiết bị phát độc lập'}</h2>
        <p>{kind === 'web' ? 'Web dùng để tham gia và điều khiển phòng trên TV hoặc Windows. Web không phát video.' : 'TV và Windows sẽ có phòng hát riêng, không cần thiết bị Web để bắt đầu.'}</p>
        <p className="muted">Kiểm tra kết nối chỉ xác nhận dịch vụ phản hồi, chưa xác nhận khả năng phát YouTube.</p>
      </section>
    </main>
    <footer>Karaoke System V2.2 · Scaffolding · Chưa phải bản sử dụng hoàn chỉnh</footer>
  </div>;
}
