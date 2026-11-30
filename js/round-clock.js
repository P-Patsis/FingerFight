// Wall-clock deadlines survive throttled tab timers. A foreground transition drains overdue work once.
export class DeadlineQueue{
 constructor({now=Date.now,schedule=globalThis.setTimeout.bind(globalThis),cancel=globalThis.clearTimeout.bind(globalThis)}={}){this.now=now;this.schedule=schedule;this.cancel=cancel;this.jobs=new Set();}
 after(ms,fn,valid=()=>true){const job={at:this.now()+Math.max(0,ms),fn,valid};this.jobs.add(job);job.timer=this.schedule(()=>this.run(job),ms);job.timer?.unref?.();return job;}
 run(job){if(!this.jobs.delete(job))return;this.cancel(job.timer);if(job.valid())job.fn();}
 flush(){for(const job of [...this.jobs].sort((a,b)=>a.at-b.at))if(job.at<=this.now())this.run(job);}
 clear(){for(const job of this.jobs)this.cancel(job.timer);this.jobs.clear();}
}


export const CAMERA_READY_TIMEOUT_MS=15000;

/** Maps one host-authored start time onto both wall clocks using the camera-ready exchange. */
export function synchronizedStart(sent,received,ready,arrived,now=arrived){
  if(![sent,received,ready,arrived,now].every(Number.isFinite)||ready<received||arrived<sent)return null;
  const rtt=arrived-sent-(ready-received);
  if(rtt< -100||rtt>4000)return null;
  const offset=((received-sent)+(ready-arrived))/2;
  const start=now+Math.max(900,Math.ceil(rtt)+450);
  return {start,guestStart:Math.round(start+offset)};
}
