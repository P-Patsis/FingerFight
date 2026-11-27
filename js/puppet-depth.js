// Each vector part has an approximate front surface in camera space. The
// half-plane where two surfaces exchange depth is evaluated independently
// of their silhouettes, so a finger crossing the palm can be partly visible.
const PALM_JOINTS = [0,5,9,13,17];
const partName = name => name.split(/[+@]/,1)[0].replace(/_ext$/,'_tip');
const clamp = (n,min,max) => Math.max(min,Math.min(max,n));

function palmPlane(points,width){
  const centre={x:0,y:0,z:0};
  for(const i of PALM_JOINTS)for(const axis of ['x','y','z'])centre[axis]+=points[i][axis]/PALM_JOINTS.length;
  // A regularized fit remains usable when edge-on knuckles nearly line up.
  let xx=(width*.035)**2,yy=xx,xy=0,xz=0,yz=0;
  for(const i of PALM_JOINTS){
    const x=points[i].x-centre.x,y=points[i].y-centre.y,z=points[i].z-centre.z;
    xx+=x*x;yy+=y*y;xy+=x*y;xz+=x*z;yz+=y*z;
  }
  const determinant=xx*yy-xy*xy;
  const x=clamp((yy*xz-xy*yz)/determinant,-4,4),y=clamp((xx*yz-xy*xz)/determinant,-4,4);
  return {x,y,c:centre.z-x*centre.x-y*centre.y-width*.055};
}

function fingerPlane(a,b,width){
  const dx=b.x-a.x,dy=b.y-a.y;
  const slope=(b.z-a.z)/(dx*dx+dy*dy+(width*.045)**2);
  const x=clamp(dx*slope,-4,4),y=clamp(dy*slope,-4,4);
  return {x,y,c:(a.z+b.z-x*(a.x+b.x)-y*(a.y+b.y))/2-width*.032};
}

function boundsFor(group,steps,skin){
  const bounds={left:Infinity,top:Infinity,right:-Infinity,bottom:-Infinity};
  for(const step of steps){
    const m=step.m;
    const length=skin.parts[group]?.length??50;
    const radius=Math.max(13,length*.48),padding=Math.max(8,length*.28);
    const corners=group==='palm'?[[-12,0],[132,0],[132,137],[-12,137]]:
      [[-radius,-length-padding],[radius,-length-padding],[radius,padding],[-radius,padding]];
    for(const [u,v] of corners){
      const x=m[0]*u+m[2]*v+m[4],y=m[1]*u+m[3]*v+m[5];
      bounds.left=Math.min(bounds.left,x);
      bounds.right=Math.max(bounds.right,x);
      bounds.top=Math.min(bounds.top,y);
      bounds.bottom=Math.max(bounds.bottom,y);
    }
  }
  return bounds;
}

function overlap(a,b){
  const left=Math.max(a.left,b.left),right=Math.min(a.right,b.right);
  const top=Math.max(a.top,b.top),bottom=Math.min(a.bottom,b.bottom);
  return right>left&&bottom>top?[[left,top],[right,top],[right,bottom],[left,bottom]]:null;
}

export function nearerRegion(surface,occluder,area){
  const x=surface.x-occluder.x,y=surface.y-occluder.y,c=surface.c-occluder.c;
  const at=p=>x*p[0]+y*p[1]+c;
  const polygon=[];
  for(let i=0;i<area.length;i++){
    const a=area[i],b=area[(i+1)%area.length],first=at(a),second=at(b);
    if(first>0)polygon.push(a);
    if((first>0)!==(second>0)){
      const t=first/(first-second);
      polygon.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);
    }
  }
  return polygon;
}

// Adjacent links on a straight digit share their joint by design. Keep the
// authored cap overlap in that case; a folded-back link still depth tests.
function sameStraightJoint(a,b,points,segments){
  const one=segments[a],two=segments[b];
  if(!one||!two||a.split('_')[0]!==b.split('_')[0])return false;
  const pair=one[1]===two[0]?[one,two]:two[1]===one[0]?[two,one]:null;
  if(!pair)return false;
  const start=points[pair[0][0]],joint=points[pair[0][1]],end=points[pair[1][1]];
  const u=[joint.x-start.x,joint.y-start.y,joint.z-start.z],v=[end.x-joint.x,end.y-joint.y,end.z-joint.z];
  return u[0]*v[0]+u[1]*v[1]+u[2]*v[2]>.68*Math.hypot(...u)*Math.hypot(...v);
}

export function depthGroups(plan,points,skin,segments){
  if(!points[0]||!Number.isFinite(points[0].z)||
     points.length<21||!points.every(p=>Number.isFinite(p.z)))return null;
  const width=Math.hypot(points[5].x-points[17].x,points[5].y-points[17].y,points[5].z-points[17].z);
  if(width<1e-4)return null;
  const groups=new Map();
  for(const step of plan){
    const name=partName(step.part);
    if(!groups.has(name))groups.set(name,{name,steps:[],silhouette:[],masks:[],before:new Set()});
    const group=groups.get(name);
    group.steps.push(step);
    if(step.part===name||step.part.endsWith('_ext'))group.silhouette.push(step);
  }
  const anatomical=[...groups.values()].filter(group=>group.name==='palm'||segments[group.name]);
  anatomical.forEach(group=>{
    const segment=segments[group.name];
    group.surface=segment?fingerPlane(points[segment[0]],points[segment[1]],width):palmPlane(points,width);
    // For coincident surfaces, retain a deterministic tie break.
    group.surface.c-=(group.name==='palm'?0:Object.keys(segments).indexOf(group.name)+1)*width*.000015;
    group.bounds=boundsFor(group.name,group.steps,skin);
  });
  for(let i=0;i<anatomical.length;i++)for(let j=i+1;j<anatomical.length;j++){
    const a=anatomical[i],b=anatomical[j];
    if(sameStraightJoint(a.name,b.name,points,segments))continue;
    const area=overlap(a.bounds,b.bounds);
    if(!area)continue;
    // The CMC-to-MCP portion of the thumb is embedded in the palm.
    // Only its silhouette outside the palm should remain visible there.
    const embedded=a.name==='thumb_base'&&b.name==='palm';
    const embeds=b.name==='thumb_base'&&a.name==='palm';
    const aMask=embedded?area:embeds?[]:nearerRegion(a.surface,b.surface,area);
    const bMask=embeds?area:embedded?[]:nearerRegion(b.surface,a.surface,area);
    if(aMask.length>=3)a.masks.push({polygon:aMask,silhouette:b.silhouette,occluder:b});
    if(bMask.length>=3)b.masks.push({polygon:bMask,silhouette:a.silhouette,occluder:a});
    if(aMask.length>=3&&!bMask.length)b.before.add(a);
    if(bMask.length>=3&&!aMask.length)a.before.add(b);
  }
  return [...groups.values()];
}

function paintOrder(groups){
  const pending=new Set(groups),order=[];
  while(pending.size){
    // A depth cycle can arise across disjoint parts of the screen; breaking
    // it is safe because the remaining overlaps still use their masks.
    const ready=[...pending].find(group=>![...group.before].some(other=>pending.has(other)))??
      pending.values().next().value;
    pending.delete(ready);
    order.push(ready);
  }
  return order;
}

function opaqueSilhouette(group){
  return group.silhouette.some(step=>step.shapes.some(s=>s.fill!=='none'))&&
    group.silhouette.every(step=>step.shapes.every(s=>s.fill==='none'||s.opacity<.35||(s.opacity>=.99&&!s.anim)));
}

const buffers=new WeakMap();
function bufferFor(ctx){
  const canvas=ctx.canvas;
  if(!canvas?.width||!canvas.height||typeof ctx.drawImage!=='function')return null;
  let buffer=buffers.get(ctx);
  if(!buffer){
    const scratch=canvas.ownerDocument?.createElement('canvas')??
      (typeof OffscreenCanvas==='function'?new OffscreenCanvas(1,1):null);
    buffer=scratch?.getContext('2d');
    if(!buffer)return null;
    scratch.width=1;scratch.height=1;
    buffers.set(ctx,buffer);
  }
  return buffer;
}

function maskBounds(masks,width,height){
  let left=width,top=height,right=0,bottom=0;
  for(const {polygon} of masks)for(const [x,y] of polygon){
    left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);
  }
  left=Math.max(0,Math.floor(left)-2);top=Math.max(0,Math.floor(top)-2);
  right=Math.min(width,Math.ceil(right)+2);bottom=Math.min(height,Math.ceil(bottom)+2);
  return {left,top,w:right-left,h:bottom-top};
}

function eraseNearerParts(scratch,masks,pathOf,origin){
  scratch.globalCompositeOperation='destination-out';
  scratch.globalAlpha=1;
  for(const {polygon,silhouette} of masks){
    scratch.save();
    try{
      scratch.setTransform(1,0,0,1,-origin.left,-origin.top);
      scratch.beginPath();
      scratch.moveTo(...polygon[0]);
      for(let i=1;i<polygon.length;i++)scratch.lineTo(...polygon[i]);
      scratch.closePath();
      scratch.clip();
      for(const step of silhouette){
        const [a,b,c,d,x,y]=step.m;
        scratch.setTransform(a,b,c,d,x-origin.left,y-origin.top);
        for(const shape of step.shapes){
          if(shape.fill==='none'||shape.opacity<.35)continue;
          const path=pathOf(shape);
          scratch.fill(path);
          if(shape.stroke!=='none'&&shape.strokeWidth>0){
            scratch.lineWidth=shape.strokeWidth;
            scratch.stroke(path);
          }
        }
      }
    }finally{scratch.restore();}
  }
}

// Only the affected rectangle goes through the scratch canvas. The rest of
// a part is painted directly, including art that extends past its rig bound.
export function drawDepthGroups(ctx,groups,paint,pathOf,useLayer=()=>true,opaque=false){
  if(!groups?.some(group=>group.masks.length))return false;
  const scratch=bufferFor(ctx);
  if(!scratch)return false;
  const {width,height}=ctx.canvas;
  const order=opaque?paintOrder(groups):groups;
  const later=new Set(order.filter(opaqueSilhouette));
  const jobs=order.map(group=>{
    later.delete(group);
    const steps=group.steps.filter(useLayer);
    const masks=opaque?group.masks.filter(mask=>!later.has(mask.occluder)):group.masks;
    return {steps,masks,bounds:maskBounds(masks,width,height)};
  }).filter(job=>job.steps.length);
  const maxW=Math.max(1,...jobs.map(job=>job.bounds.w)),maxH=Math.max(1,...jobs.map(job=>job.bounds.h));
  if(scratch.canvas.width<maxW)scratch.canvas.width=Math.ceil(maxW/32)*32;
  if(scratch.canvas.height<maxH)scratch.canvas.height=Math.ceil(maxH/32)*32;
  ctx.save();
  try{
    ctx.setTransform(1,0,0,1,0,0);
    for(const {steps,masks,bounds} of jobs){
      const {left,top,w,h}=bounds;
      if(w<=0||h<=0){paint(ctx,steps);continue;}
      ctx.save();
      try{
        ctx.beginPath();
        ctx.rect(0,0,width,height);
        ctx.rect(left,top,w,h);
        ctx.clip('evenodd');
        paint(ctx,steps);
      }finally{ctx.restore();}
      scratch.save();
      try{
        scratch.setTransform(1,0,0,1,0,0);
        scratch.clearRect(0,0,w,h);
        scratch.beginPath();
        scratch.rect(0,0,w,h);
        scratch.clip();
        paint(scratch,steps,bounds);
        eraseNearerParts(scratch,masks,pathOf,bounds);
      }finally{scratch.restore();}
      ctx.globalAlpha=1;
      ctx.drawImage(scratch.canvas,0,0,w,h,left,top,w,h);
    }
  }finally{ctx.restore();}
  return true;
}
