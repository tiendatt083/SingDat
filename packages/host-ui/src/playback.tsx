import { useEffect, useRef, useState } from 'react';
import type { RoomConnection, RoomRealtimeClient } from '@karaoke/api-client';
import {newCommandId} from '@karaoke/api-client';
import { HostPlaybackSession, OfficialPlayer } from '@karaoke/player';
import './playback.css';

export function HostPlaybackSurface({connection,visible=true,allowLoopback=false}:{connection:RoomRealtimeClient;visible?:boolean;allowLoopback?:boolean}){
  const mount=useRef<HTMLDivElement|null>(null),session=useRef<HostPlaybackSession|null>(null);
  const visibility=useRef(visible);visibility.current=visible;
  const [state,setState]=useState<RoomConnection>(connection.state);
  const [error,setError]=useState(''),[attempt,setAttempt]=useState(0),[pending,setPending]=useState(false),[ready,setReady]=useState(false);
  useEffect(()=>connection.subscribe(setState),[connection]);
  useEffect(()=>{
    let disposed=false;setReady(false);setError('');
    void OfficialPlayer.create(mount.current!,{allowLoopback}).then(adapter=>{
      if(disposed){adapter.destroy();return;}
      session.current=new HostPlaybackSession(connection,adapter,error=>{if(!disposed)setError(error.message);});
      session.current.setVisible(visibility.current);setReady(true);
    }).catch(error=>{
      if(disposed)return;setError(error instanceof Error?error.message:'Không tạo được player.');
      const current=connection.state.snapshot;
      if(connection.state.phase==='online'&&current?.playback.playbackId&&error&&typeof error==='object'&&'code' in error&&error.code==='PLAYER_IDENTITY')void connection.api.report({reportId:newCommandId(),generation:current.playback.generation,playbackId:current.playback.playbackId,observed:'error',positionMs:current.playback.positionMs,durationMs:current.current?.video.durationMs??null,visible:false,errorCode:'PLAYER_IDENTITY',...(current.playback.instructionId?{instructionId:current.playback.instructionId}:{})}).then(()=>connection.resync()).catch(()=>undefined);
    });
    return()=>{disposed=true;session.current?.destroy();session.current=null;};
  },[connection,allowLoopback,attempt]);
  useEffect(()=>session.current?.setVisible(visible),[visible]);
  async function action(work:()=>Promise<void>){setPending(true);setError('');try{await work();}catch(error){setError(error instanceof Error?error.message:'Chưa thực hiện được thao tác.');}finally{setPending(false);}}
  const snapshot=state.snapshot,playback=snapshot?.playback,disabled=!ready||state.phase!=='online'||!snapshot?.current||pending;
  return <section className="host-playback" aria-label="Phát trên host">
    <header className="playback-strip"><span>Bài hát tiếp theo: {snapshot?.waiting[0]?.video.title??'Chưa có bài chờ'}</span><span>Phòng: {snapshot?.roomCode??'—'}</span></header>
    <div className="playback-viewport" ref={mount}/>
    <div className="playback-controls">
      <p role="status">{state.phase==='online'?`Yêu cầu: ${playback?.desired??'idle'} · Player báo: ${playback?.observed??'idle'}`:state.phase==='terminal'?'Phòng hoặc phiên không còn hợp lệ.':'Đang đồng bộ kết nối phòng…'}</p>
      <button type="button" disabled={disabled||playback?.desired!=='playing'} onClick={event=>{try{session.current?.gesture(event.nativeEvent);}catch(error){setError(error instanceof Error?error.message:'Cần thao tác trực tiếp trên host.');}}}>OK · Cho phép phát</button>
      <button type="button" disabled={disabled} onClick={()=>{void action(()=>session.current!.transport(playback?.desired==='paused'?'player.resume':'player.pause'));}}>{playback?.desired==='paused'?'Tiếp tục':'Tạm dừng'}</button>
      <button type="button" disabled={disabled} onClick={()=>{void action(()=>session.current!.transport('player.skip'));}}>Chuyển bài</button>
      <button type="button" disabled={pending||state.phase!=='online'} onClick={()=>{if(!ready)setAttempt(value=>value+1);else void action(()=>session.current!.retry());}}>Thử lại trên host</button>
      {playback?.errorCode&&<p role="alert">{playback.errorCode==='PLAYER_IDENTITY'?'Lỗi danh tính/referrer player (153 nếu YouTube trả mã này).':playback.errorCode==='PLAYER_BLOCKED'?'YouTube yêu cầu bấm OK trực tiếp trên host.':'Player chưa phát được. Hãy kiểm tra mạng hoặc chọn bài khác.'}</p>}
      {error&&<p role="alert">{error}</p>}
    </div>
  </section>;
}
