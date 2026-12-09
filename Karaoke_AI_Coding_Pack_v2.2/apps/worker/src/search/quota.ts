import { defaultConfig, quotaSchema } from '@karaoke/contracts';
import type { Quota } from '@karaoke/contracts';
import type { Sql } from '../storage/migrations';
import { ApiFault } from '../service';
const formatter=new Intl.DateTimeFormat('en-US',{timeZone:defaultConfig.quotaTimezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
function parts(time:number):Record<string,number> { return Object.fromEntries(formatter.formatToParts(new Date(time)).filter(value=>value.type!=='literal').map(value=>[value.type,Number(value.value)])); }
export function pacificWindow(now:number):{day:string;resetAt:number} {
  const current=parts(now);const target=Date.UTC(current['year']!,current['month']!-1,current['day']!+1);
  let resetAt=target+8*3600000;
  for(let iteration=0;iteration<3;iteration++) {const local=parts(resetAt);const offset=Date.UTC(local['year']!,local['month']!-1,local['day']!,local['hour']!,local['minute']!,local['second']!)-Math.floor(resetAt/1000)*1000;resetAt=target-offset;}
  return{day:`${current['year']}-${String(current['month']).padStart(2,'0')}-${String(current['day']).padStart(2,'0')}`,resetAt};
}
type Daily={search_attempts:number;other_units:number;blocked_until:number|null;other_blocked_until:number|null};
export function quotaState(sql:Sql,now:number):Quota {
  const window=pacificWindow(now);const row=sql.exec<Daily>('SELECT * FROM quota_daily WHERE day_pt=?',window.day).toArray()[0];const used=row?.search_attempts??0;
  return quotaSchema.parse({dayPT:window.day,estimatedUsed:used,limit:defaultConfig.searchDailyLimit,resetAt:window.resetAt,mode:used>=defaultConfig.searchDailyLimit||(row?.blocked_until??0)>now?'exhausted':used>=90?'confirm':used>=80?'warning':'normal',otherEstimatedUsed:row?.other_units??0,otherLimit:defaultConfig.otherDailyUnits,otherBlockedUntil:row?.other_blocked_until??null});
}
// Caller reserves quota+lease in a single transaction, before the external attempt.
export function reserveAttempt(sql:Sql,kind:'search'|'other',now:number,confirmed:boolean):void {
  const state=quotaState(sql,now);
  if(kind==='search') {
    if(state.mode==='exhausted')throw new ApiFault(429,'SEARCH_QUOTA_EXHAUSTED',state.resetAt-now);
    if(state.mode==='confirm'&&!confirmed)throw new ApiFault(429,'SEARCH_QUOTA_EXHAUSTED',undefined,'Đã đạt ngưỡng90%; cần xác nhận tìm kiếm YouTube mới. Cache và tuyển tập vẫn dùng được.');
  } else if((state.otherEstimatedUsed??0)>=defaultConfig.otherDailyUnits||(state.otherBlockedUntil??0)>now)throw new ApiFault(429,'YOUTUBE_UNAVAILABLE',state.resetAt-now);
  sql.exec('INSERT OR IGNORE INTO quota_daily(day_pt) VALUES(?)',state.dayPT);
  sql.exec(kind==='search'?'UPDATE quota_daily SET search_attempts=search_attempts+1 WHERE day_pt=?':'UPDATE quota_daily SET other_units=other_units+1 WHERE day_pt=?',state.dayPT);
}
export function blockQuota(sql:Sql,kind:'search'|'other',now:number):void {
  const window=pacificWindow(now);sql.exec('INSERT OR IGNORE INTO quota_daily(day_pt) VALUES(?)',window.day);
  sql.exec(kind==='search'?'UPDATE quota_daily SET blocked_until=? WHERE day_pt=?':'UPDATE quota_daily SET other_blocked_until=? WHERE day_pt=?',window.resetAt,window.day);
}
