// TEST ONLY. This page is built only into .test-dist and is never a production application route.
import {createRoot} from 'react-dom/client';
import {RoomApiClient,RoomRealtimeClient} from '@karaoke/api-client';
import {HostPlaybackSurface} from '@karaoke/host-ui/playback';
import {useState} from 'react';
import './m4-harness.css';
const api=new RoomApiClient({roomId:'browser-fixture-room',role:'host',baseUrl:location.origin,allowLoopback:true,hostAuthorization:async()=>`Bearer ${'H'.repeat(43)}`});
const connection=new RoomRealtimeClient(api,{random:()=>0});
declare global{interface Window{m4Harness:{connection:RoomRealtimeClient;setVisible:(visible:boolean)=>void}}}
function Harness(){const[visible,setVisible]=useState(true);window.m4Harness={connection,setVisible};return <main><p className="fixture-note">M4 TEST FIXTURE · IFrame/API bị thay bằng fixture · KHÔNG phải phát YouTube thật</p><HostPlaybackSurface connection={connection} visible={visible} allowLoopback/></main>;}
createRoot(document.getElementById('root')!).render(<Harness/>);connection.start();
