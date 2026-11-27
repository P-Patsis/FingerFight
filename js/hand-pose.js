// MediaPipe uses smaller z values for points closer to the camera. Use image-space
// pixels for x, y and z so perspective and handedness are treated consistently.
const difference = (a,b) => ({x:a.x-b.x,y:a.y-b.y,z:(a.z??0)-(b.z??0)});
const dot = (a,b) => a.x*b.x+a.y*b.y+a.z*b.z;
const cross = (a,b) => ({x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x});
const scale = (a,n) => ({x:a.x*n,y:a.y*n,z:a.z*n});
const add = (a,b) => ({x:a.x+b.x,y:a.y+b.y,z:a.z+b.z});
const unit = a => {
  const length=Math.hypot(a.x,a.y,a.z);
  return length>1e-9?scale(a,1/length):null;
};

function dorsalNormal(hand, side){
  if(side!=='Right'&&side!=='Left')return null;
  if(!hand?.[0]||!hand[5]||!hand[17])return null;
  const normal=unit(cross(difference(hand[5],hand[0]),difference(hand[17],hand[0])));
  return normal?scale(normal,side==='Right'?-1:1):null;
}

export function handBack(hand, side){
  const normal=dorsalNormal(hand,side);
  return normal&&Math.abs(normal.z)>.14?normal.z<0:undefined;
}

// Carry the dorsal direction through each joint. A curled knuckle can show
// while the nail at the far end of that same finger faces away.
function thumbNailNormal(axes,transported){
  const proximal=axes[1],distal=axes[2];
  const bend=add(proximal,scale(distal,-dot(proximal,distal)));
  const outside=unit(bend);
  if(!outside)return transported;
  // The thumb opposes across the palm and its nail rolls with its own
  // interphalangeal hinge. A nearly straight thumb gives little bend data.
  const confidence=Math.min(1,Math.max(0,(dot(transported,outside)+.65)/1.25));
  const strength=confidence*Math.min(1,Math.max(0,(Math.hypot(bend.x,bend.y,bend.z)-.16)/.54));
  return unit(add(scale(transported,1-strength),scale(outside,strength)))??transported;
}

export function nailNormals(hand, side, chains){
  const dorsal=dorsalNormal(hand,side);
  if(!dorsal||!hand.some(point=>Number.isFinite(point.z)))return null;
  return Object.entries(chains).map(([finger,chain])=>{
    const axes=chain.slice(1).map((id,i)=>unit(difference(hand[id],hand[chain[i]])));
    if(axes.some(axis=>!axis))return null;
    // Start from the finger's own ray in the palm plane. Transport from
    // that ray through the proximal joint as well as the two tip joints.
    const root=difference(hand[chain[0]],hand[0]);
    const rest=unit(add(root,scale(dorsal,-dot(root,dorsal))));
    if(!rest)return null;
    let normal=dorsal;
    let from=rest;
    for(const to of axes){
      const alignment=1+dot(from,to);
      if(alignment<.02)return null;
      normal=add(normal,scale(add(from,to),-dot(normal,to)/alignment));
      from=to;
    }
    return finger==='thumb'?thumbNailNormal(axes,normal):unit(normal);
  });
}

export function visibleNails(hand,side,chains){
  return nailNormals(hand,side,chains)?.map(normal=>!!normal&&normal.z<-.18)??null;
}

// Register the model's world points to the camera projection using stable
// palm anchors. Keep the original screen coordinates and blend relative
// world depth only when scale and reprojection agree.
export function renderLandmarks(image, world){
  if(world?.length!==21||!world.every(p=>Number.isFinite(p?.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z)))return image;
  const wrist=image[0],origin=world[0];
  let alignment=0,energy=0,imageEnergy=0;
  for(const i of [5,9,13,17]){
    const a=difference(image[i],wrist),b=difference(world[i],origin);
    alignment+=a.x*b.x+a.y*b.y;
    energy+=b.x*b.x+b.y*b.y;
    imageEnergy+=a.x*a.x+a.y*a.y;
  }
  if(energy<1e-8||imageEnergy<1e-10||alignment/Math.sqrt(energy*imageEnergy)<.88)return image;
  const gain=alignment/energy;
  const scale=Math.sqrt(imageEnergy);
  if(world.some(p=>Math.abs((p.z-origin.z)*gain)>scale*2))return image;
  return image.map((point,i)=>{
    const estimated=(world[i].z-origin.z)*gain;
    const observed=Number.isFinite(point.z)&&Number.isFinite(wrist.z)?point.z-wrist.z:estimated;
    return {...point,z:observed*.35+estimated*.65};
  });
}

export function smoothRenderHand(previous, current, dt, width){
  if(!previous||Math.hypot(current[0].x-previous[0].x,current[0].y-previous[0].y)>width*.6)return current;
  return current.map((p,i)=>{
    const old=previous[i],motion=Math.hypot(p.x-old.x,p.y-old.y)/width;
    const alpha=1-Math.exp(-dt/(.028+.026/(1+24*motion)));
    const mix=(a,b)=>a+(b-a)*alpha;
    return {x:mix(old.x,p.x),y:mix(old.y,p.y),
      ...(Number.isFinite(p.z)?{z:Number.isFinite(old.z)?mix(old.z,p.z):p.z}:{})};
  });
}

// Test several positions along a segment against the projected palm plane.
// The vector palm itself then covers only the portion that really overlaps.
export function segmentsBehindPalm(hand, segments){
  const far=new Set();
  if(hand.length<21||!hand.every(p=>Number.isFinite(p.z)))return far;
  const wrist=hand[0],index=difference(hand[5],wrist),pinky=difference(hand[17],wrist);
  const determinant=index.x*pinky.y-index.y*pinky.x;
  const width=Math.hypot(index.x-pinky.x,index.y-pinky.y);
  if(width<=1e-6||Math.abs(determinant)<width*width*.08)return far;
  for(const [part,[start,end]] of Object.entries(segments)){
    const a=hand[start],b=hand[end];
    let samples=0,farther=0;
    for(const t of [.2,.5,.8]){
      const x=a.x+(b.x-a.x)*t-wrist.x,y=a.y+(b.y-a.y)*t-wrist.y;
      const u=(x*pinky.y-y*pinky.x)/determinant,v=(index.x*y-index.y*x)/determinant;
      if(u<-.16||v<-.16||u+v>1.18)continue;
      samples++;
      const z=a.z+(b.z-a.z)*t;
      if(z>wrist.z+u*index.z+v*pinky.z+width*.035)farther++;
    }
    if(samples&&farther*2>=samples)far.add(part);
  }
  return far;
}
