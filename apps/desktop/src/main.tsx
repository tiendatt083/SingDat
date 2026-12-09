import { createRoot } from 'react-dom/client';
import {useEffect,useState} from 'react';
import {HostTvApp} from '@karaoke/host-ui/tv';
import {createDesktopPlatform} from '@karaoke/platform/desktop';
import {desktopConfigSchema,desktopServiceOriginSchema} from '@karaoke/contracts';
import type {DesktopConfig} from '@karaoke/contracts';
import '@karaoke/host-ui/desktop.css';
function DesktopApp(){
  const bridge=window.karaokeDesktop,[config,setConfig]=useState<DesktopConfig|null>(null),[origin,setOrigin]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  useEffect(()=>{if(bridge)void bridge.config().then(value=>setConfig(desktopConfigSchema.parse(value))).catch(()=>setError('Không đọc được cấu hình ứng dụng.'));},[bridge]);
  const [platform,setPlatform]=useState<ReturnType<typeof createDesktopPlatform>|null>(null);
  useEffect(()=>{if(config?.origin&&bridge)setPlatform(createDesktopPlatform(bridge,config.origin));},[config,bridge]);
  if(config?.origin&&platform&&config.encryptionAvailable)return <HostTvApp platform={platform} apiOrigin={config.origin}/>;
  return <div className="tv-app desktop-app"><header className="tv-header"><strong>KARAOKE · WINDOWS</strong></header><main><section className="tv-panel"><h1>Thiết lập Karaoke Windows</h1>{!bridge?<p>Mở ứng dụng từ bộ cài Windows để dùng host độc lập. Trang browser này không có quyền lưu host hay điều khiển native.</p>:!config?<p>Đang đọc cấu hình…</p>:<><p>Nhập URL HTTPS của dịch vụ do chủ hệ thống cung cấp. Không nhập API key, token hoặc mật khẩu vào ô này.</p><label htmlFor="service-origin">Địa chỉ dịch vụ HTTPS</label><input id="service-origin" type="url" autoComplete="off" value={origin} onChange={event=>setOrigin(event.target.value)}/><button disabled={busy||!origin||!config.encryptionAvailable} onClick={()=>{setBusy(true);setError('');void Promise.resolve().then(()=>bridge.configure(desktopServiceOriginSchema.parse(origin.trim()))).catch(()=>setError('Không kết nối/lưu được dịch vụ. Kiểm tra URL HTTPS, mạng và cấu hình của chủ hệ thống.')).finally(()=>setBusy(false));}}>Lưu và kiểm tra dịch vụ</button>{!config.encryptionAvailable&&<p role="alert">Windows chưa có bộ nhớ mã hóa an toàn. Không thể lưu host; không dùng plaintext thay thế.</p>}<p>{busy?'Đang kiểm tra…':'Ứng dụng cần Internet; không cần server local hoặc Web Controller.'}</p></>}{config?.error&&<p role="alert">{config.error}</p>}{error&&<p role="alert">{error}</p>}</section></main></div>;
}
createRoot(document.getElementById('root')!).render(<DesktopApp/>);
