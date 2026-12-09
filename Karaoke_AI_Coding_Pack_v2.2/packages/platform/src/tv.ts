import type { HostCredentialStore, HostPlatform } from './index';

interface StoredCredential {key:CryptoKey;iv:Uint8Array<ArrayBuffer>;cipher:ArrayBuffer}
/** Origin-isolated encrypted storage; not a hardware keystore or protection against same-origin XSS. */
export function tvCredentialStore(factory:IDBFactory=indexedDB,cryptography:Crypto=crypto):HostCredentialStore {
  if(!factory||!cryptography.subtle)throw new Error('TV thiếu IndexedDB hoặc WebCrypto cần thiết để lưu host. Hãy kiểm tra engine và firmware với chủ hệ thống.');
  async function database():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const request=factory.open('karaoke-tv-credentials',1);request.onupgradeneeded=()=>request.result.createObjectStore('host');request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(new Error('Không mở được bộ nhớ host.'));});}
  async function stored():Promise<StoredCredential|undefined>{const db=await database();try{return await new Promise((resolve,reject)=>{const request=db.transaction('host').objectStore('host').get('credential');request.onsuccess=()=>resolve(request.result as StoredCredential|undefined);request.onerror=()=>reject(new Error('Không đọc được thông tin host.'));});}finally{db.close();}}
  async function save(value:StoredCredential|null){const db=await database();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction('host','readwrite'),store=tx.objectStore('host');if(value)store.put(value,'credential');else store.delete('credential');tx.oncomplete=()=>resolve();tx.onerror=()=>reject(new Error('Không lưu được host. Kiểm tra dung lượng bộ nhớ TV.'));tx.onabort=tx.onerror;});}finally{db.close();}}
  return {
    async read(){const value=await stored();if(!value)return null;try{const decoded=new TextDecoder().decode(await cryptography.subtle.decrypt({name:'AES-GCM',iv:value.iv},value.key,value.cipher));if(!/^[A-Za-z0-9_-]{43}$/.test(decoded))throw new Error();return decoded;}catch{throw new Error('Bộ nhớ host không hợp lệ; cần thiết lập lại với chủ hệ thống.');}},
    async write(credential){if(!/^[A-Za-z0-9_-]{43}$/.test(credential))throw new Error('Thông tin host không hợp lệ.');const key=await cryptography.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);const iv=cryptography.getRandomValues(new Uint8Array(12));const cipher=await cryptography.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(credential));await save({key,iv,cipher});},
    async clear(){await save(null);}
  };
}
export function createTvPlatform():HostPlatform {
  return {kind:'tv',credentials:{read:async()=>tvCredentialStore().read(),write:async value=>tvCredentialStore().write(value),clear:async()=>tvCredentialStore().clear()},lifecycle:{subscribeVisibility(listener){const update=()=>listener(document.visibilityState==='visible');document.addEventListener('visibilitychange',update);update();return()=>document.removeEventListener('visibilitychange',update);}}};
}

/** Geometry-derived directional graph, scoped to the current screen/modal. IME retains all native keys. */
export function installTvNavigation(root:HTMLElement,onBack:()=>void):()=>void{
  function elements(scope:HTMLElement):HTMLElement[]{return Array.from(scope.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),a[href],[tabindex="0"]')).filter(element=>element.getClientRects().length>0&&element.closest('[hidden]')===null);}
  const keydown=(event:KeyboardEvent)=>{
    const active=document.activeElement as HTMLElement|null;
    if(event.isComposing||event.keyCode===229)return;
    if(active?.tagName==='INPUT'||active?.tagName==='TEXTAREA'){
      if([65376,65385,10009,27].includes(event.keyCode)){active.blur();(root.querySelector<HTMLElement>('[data-ime-return]:not(:disabled)')??root.querySelector<HTMLElement>('button:not(:disabled)'))?.focus();}
      return; // Samsung IME needs native insert/delete/caret handling; never preventDefault here.
    }
    if(event.key==='Escape'||event.keyCode===10009){event.preventDefault();onBack();return;}
    const scope=root.querySelector<HTMLElement>('[role="dialog"]')??root,items=elements(scope);
    if(!items.length)return;
    if(event.key==='Tab'&&scope!==root){event.preventDefault();const at=items.indexOf(active!);items[(at+(event.shiftKey?-1:1)+items.length)%items.length]?.focus();return;}
    const direction=({'ArrowLeft':[-1,0],'ArrowRight':[1,0],'ArrowUp':[0,-1],'ArrowDown':[0,1]} as Record<string,[number,number]>)[event.key]??({37:[-1,0],39:[1,0],38:[0,-1],40:[0,1]} as Record<number,[number,number]>)[event.keyCode];
    if(!direction)return;
    event.preventDefault();
    if(!active||!items.includes(active)){items[0]?.focus();return;}
    const rect=active.getBoundingClientRect(),x=rect.left+rect.width/2,y=rect.top+rect.height/2;
    const [dx,dy]=direction;
    const next=items.filter(item=>item!==active).map(item=>{const r=item.getBoundingClientRect(),along=dx?(r.left+r.width/2-x)*dx:(r.top+r.height/2-y)*dy,cross=dx?Math.abs(r.top+r.height/2-y):Math.abs(r.left+r.width/2-x);return {item,along,score:along+cross*3};}).filter(item=>item.along>1).sort((a,b)=>a.score-b.score)[0];
    if(next){next.item.focus();next.item.scrollIntoView({block:'nearest',inline:'nearest'});}
  };
  root.addEventListener('keydown',keydown);return()=>root.removeEventListener('keydown',keydown);
}
