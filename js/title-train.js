// Roofs in the existing 1240 × 413 train painting. The couplings are below
// these contact spans and are part of the gaps.
const ROOFS = [[0,284],[326,916],[956,1240]];

export function trainRoofs(frame) {
  const scale = Math.max(frame.width/1240, frame.height/413);
  const inset = (frame.width-1240*scale)/2;
  const roofs = [];
  for(let panel=0;panel<4;panel++){
    const slot=frame.left+panel*frame.width;
    for(const [first,last] of ROOFS){
      const start=Math.max(slot,slot+inset+(panel%2?1240-last:first)*scale);
      const end=Math.min(slot+frame.width,slot+inset+(panel%2?1240-first:last)*scale);
      if(start<end)roofs.push([start,end]);
    }
  }
  roofs.sort((a,b)=>a[0]-b[0]);
  const spans=[];
  for(const [start,end] of roofs){
    const previous=spans.at(-1);
    if(previous&&start<=previous[1]+.1)previous[1]=Math.max(previous[1],end);
    else spans.push([start,end]);
  }
  return {spans,y:frame.top+(frame.height-413*scale)/2+253*scale,scale};
}

export function trainJump({spans,scale},x){
  const run=Math.max(13,14*scale);
  for(let i=1;i<spans.length;i++){
    const edge=spans[i-1][1],next=spans[i][0];
    const takeoff=Math.max(spans[i-1][0],edge-run),landing=Math.min(spans[i][1],next+run);
    if(x<=takeoff||x>=landing)continue;
    const phase=(x-takeoff)/(landing-takeoff);
    return {airborne:true,lift:4*phase*(1-phase)*Math.max(27,17*scale+(next-edge)*.14)};
  }
  return {airborne:false,lift:0};
}
