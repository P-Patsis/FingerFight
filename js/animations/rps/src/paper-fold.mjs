// Paper mesh: every face samples the original fighter SVG through an affine map.
const NS='http://www.w3.org/2000/svg';
const el=(tag,attrs={})=>{const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;};
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
const mix=(a,b,q)=>a+(b-a)*q;
let sequence=0;
function affine(s,d){const [a,b,c]=s,[u,v,w]=d, x=b[0]-a[0],y=b[1]-a[1],X=c[0]-a[0],Y=c[1]-a[1],det=x*Y-y*X;
 const m=(v[0]-u[0])*Y-(w[0]-u[0])*y,n=(w[0]-u[0])*x-(v[0]-u[0])*X;
 const p=(v[1]-u[1])*Y-(w[1]-u[1])*y,q=(w[1]-u[1])*x-(v[1]-u[1])*X;
 const A=m/det,B=p/det,C=n/det,D=q/det;return [A,B,C,D,u[0]-A*a[0]-C*a[1],u[1]-B*a[0]-D*a[1]];}
const points=p=>p.map(x=>x.join(',')).join(' ');
// A 12-facet square fan. Fold targets share the same paper edges, rather than replacing
// the fighter with a separately drawn prop. The top central facet carries the original face.
const perimeter12=[[0,0],[33,0],[66,0],[100,0],[100,33],[100,66],[100,100],[66,100],[33,100],[0,100],[0,66],[0,33]];
// Fold targets are layered, non-fan origami surfaces. Points are in paper units.
// Each triangular face retains the corresponding source paper facet texture.
const shapes={
 crane:{facets:[
 [[-13,5],[-73,-15],[-39,-22]], [[-13,5],[-39,-22],[-7,-9]],
 [[-4,-4],[38,-62],[34,-1]], [[-4,-4],[34,-1],[12,17]],
 [[-28,10],[-8,-10],[24,-3]], [[-28,10],[24,-3],[7,23]],
 [[-7,1],[-69,-56],[-48,8]], [[-7,1],[-48,8],[7,23]],
 [[20,-1],[37,-43],[33,13]], [[37,-43],[43,-60],[50,-37]],
 [[37,-43],[50,-37],[33,13]], [[43,-60],[70,-47],[50,-37]]
 ], face:[[34,-48],[43,-60],[50,-37],[37,-39]], tones:[.38,.13,.38,.21,.08,-.14,.42,.12,.02,.22,-.13,.53]},
 frog:{facets:[
 [[-17,0],[-45,-21],[-58,12]], [[-17,0],[-58,12],[-40,22]], [[-40,22],[-58,12],[-70,28]],
 [[17,0],[45,-21],[58,12]], [[17,0],[58,12],[40,22]], [[40,22],[58,12],[70,28]],
 [[-37,-5],[0,-20],[0,29]], [[0,-20],[37,-5],[0,29]],
 [[-37,-5],[-16,22],[0,29]], [[37,-5],[16,22],[0,29]],
 [[-16,13],[-32,36],[-11,33]], [[16,13],[32,36],[11,33]],
 [[-37,-5],[-30,-39],[0,-27]], [[0,-27],[30,-39],[37,-5]],
 [[-37,-5],[0,-27],[0,11]], [[0,-27],[37,-5],[0,11]]
 ],face:[[-28,-30],[28,-30],[34,-5],[0,11],[-34,-5]],tones:[.18,-.12,.35,.32,-.1,.38,.08,-.09,.34,.18,.4,.32,.5,.5,.12,.25]},
 flower:{facets:(()=>{const f=[];for(let i=0;i<6;i++){const a=-Math.PI/2+i*Math.PI/3,pt=(r,d)=>[r*Math.cos(a+d),r*Math.sin(a+d)-8];const center=pt(10,0),tip=pt(65,0),left=pt(40,-.48),right=pt(40,.48);f.push([center,left,tip],[center,tip,right]);}return [...f,[[0,17],[-4,62],[4,62]],[[0,17],[4,62],[8,25]],[[-2,42],[-41,29],[-23,52]],[[5,48],[38,27],[24,54]]];})(),face:[[-18,-20],[0,-30],[18,-20],[18,1],[0,12],[-18,1]],tones:[.5,.15,.4,.08,.45,.12,.4,-.08,.45,.12,.38,.04,-.2,.06,.22,.07]}
};
function tone(hex,k){if(!/^#[0-9a-f]{6}$/i.test(hex))hex='#7895aa';const n=parseInt(hex.slice(1),16),v=[n>>16,(n>>8)&255,n&255],dest=k<0?22:255;return '#'+v.map(x=>Math.round(x+(dest-x)*Math.abs(k)).toString(16).padStart(2,'0')).join('');}
export function makePaperFold(svg,rig,variant='crane',reduced=false){
 const perimeter=variant==='crane'?perimeter12:[[0,0],[25,0],[50,0],[75,0],[100,0],[100,25],[100,50],[100,75],[100,100],[75,100],[50,100],[25,100],[0,100],[0,75],[0,50],[0,25]];const id='ff-fold-'+(++sequence),defs=el('defs'),box=rig.getBBox(),centerX=box.x+box.width/2,centerY=box.y+box.height/2;
 const prior=rig.getAttribute('style'),layer=el('g',{'pointer-events':'none','data-ff-paper-fold':variant});
 const source=el('g',{id:id+'-texture'}),clone=rig.cloneNode(true);clone.removeAttribute('style');clone.querySelectorAll('[id]').forEach(x=>x.removeAttribute('id'));
 const colors=[...rig.querySelectorAll('.torso [fill],.head [fill],.leg-l [fill]')].map(n=>n.getAttribute('fill')).filter(x=>/^#[\da-f]{3,8}$/i.test(x)&&x!=='#fff'&&x!=='#000');
 source.append(el('rect',{x:0,y:0,width:100,height:100,fill:'#fff2d6'}));
 source.append(el('rect',{x:1,y:1,width:98,height:98,fill:colors[0]||'#e3d4b8',opacity:.17}));
 const primary=colors[0]||'#7895aa';const art=el('g',{transform:`translate(8 3) scale(${84/Math.max(1,box.width)} ${94/Math.max(1,box.height)}) translate(${-box.x} ${-box.y})`});art.append(clone);source.append(art);defs.append(source);
 const square=el('g');const sheet=el('use',{href:'#'+id+'-texture'});square.append(sheet,el('rect',{x:0,y:0,width:100,height:100,fill:'none',stroke:'#3d424b','stroke-width':1.4}));layer.append(square);
 const facets=perimeter.map((a,i)=>{const src=[[50,50],a,perimeter[(i+1)%perimeter.length]],clip=el('clipPath',{id:id+'-'+i,clipPathUnits:'userSpaceOnUse'}),poly=el('polygon');clip.append(poly);defs.append(clip);
 const group=el('g',{'clip-path':`url(#${id}-${i})`}),use=el('use',{href:'#'+id+'-texture'}),shade=el('polygon',{fill:i%3===0?'#142d42':'#fff',opacity:i%3===0?.14:.05}),edge=el('polygon',{fill:'none',stroke:'#3e4c59','stroke-width':.85,'stroke-linejoin':'round'});const backing=el('polygon',{fill:primary});group.append(backing,use,shade,edge);layer.append(group);return {src,group,use,poly,shade,edge,backing};});
 // The face panel on the final object is a clipped piece of the original head artwork.
 const head=rig.querySelector('.head'),facePanel=el('g'),faceClip=el('clipPath',{id:id+'-face',clipPathUnits:'userSpaceOnUse'}),facePoly=el('polygon');faceClip.append(facePoly);defs.append(faceClip);facePanel.setAttribute('clip-path',`url(#${id}-face)`);const faceBacking=el('polygon',{fill:colors[0]||'#e0d0b5',stroke:'#40515d','stroke-width':.8});facePanel.append(faceBacking);let faceArt=null,hb=null;
 if(head){hb=head.getBBox();faceArt=head.cloneNode(true);faceArt.removeAttribute('style');faceArt.querySelectorAll('[id]').forEach(x=>x.removeAttribute('id'));facePanel.append(faceArt);}layer.append(facePanel);svg.prepend(defs);svg.append(layer);
 function frame(t){const flatten=smooth((t-.55)/.76),fold=smooth((t-1.31)/1.62),out=smooth((t-3.32)/.44);const size=mix(Math.max(box.width,box.height)*.72,100,flatten);const scale=size/100;
 layer.style.display=t>.55&&t<3.76?'':'none';layer.setAttribute('opacity',String(1-out));rig.style.opacity=String(1-flatten*(1-out));
 // Printed rectangular fighter sheet transitions to a flat square. Source image stays the same.
 const sx=mix(box.width/100,scale,flatten),sy=mix(box.height/100,scale,flatten);
 square.style.display=fold<.005?'':'none';square.setAttribute('transform',`translate(${centerX-50*sx} ${centerY-50*sy}) scale(${sx} ${sy})`);square.setAttribute('opacity',String(flatten));
 const target=shapes[variant]||shapes.crane,fold1=smooth(fold/.42),fold2=smooth((fold-.42)/.58);
 const at=([x,y])=>[centerX+x*scale,centerY+y*scale-(reduced?0:3*Math.sin(t*7)*fold2)];
 for(let i=0;i<facets.length;i++){const f=facets[i],goal=target.facets[i];const dest=f.src.map(([x,y],j)=>{const intermediate=[mix(x-50,(x-y)*.62,fold1),mix(y-50,(x+y-100)*.48,fold1)];return at([mix(intermediate[0],goal[j][0]*1.12,fold2),mix(intermediate[1],goal[j][1]*1.12,fold2)]);});f.group.style.display=fold>.005?'':'none';const s=points(dest);f.poly.setAttribute('points',s);f.backing.setAttribute('points',s);f.backing.setAttribute('fill',tone(primary,target.tones[i]));f.use.setAttribute('opacity',String(1-.68*fold2));f.shade.setAttribute('points',s);f.edge.setAttribute('points',s);f.edge.setAttribute('stroke',tone(primary,-.48));f.use.setAttribute('transform','matrix('+affine(f.src,dest).join(' ')+')');}
 // The original face remains recognizable on a folded facet; never synthesize a replacement face.
 const faceQ=smooth((fold-.68)/.32),region=target.face.map(([x,y])=>[x*1.12,y*1.12]);
 const fp=region.map(at),xs=fp.map(p=>p[0]),ys=fp.map(p=>p[1]),x0=Math.min(...xs),y0=Math.min(...ys),w=Math.max(...xs)-x0,h=Math.max(...ys)-y0;
 facePanel.style.display=faceQ>.001?'':'none';facePanel.setAttribute('opacity',String(faceQ));facePoly.setAttribute('points',points(fp));faceBacking.setAttribute('points',points(fp));if(faceArt&&hb){const f=Math.min(w/Math.max(1,hb.width),h/Math.max(1,hb.height));faceArt.setAttribute('transform',`translate(${x0+(w-hb.width*f)/2} ${y0+(h-hb.height*f)/2}) scale(${f}) translate(${-hb.x} ${-hb.y})`);}
 }
 function cleanup(){layer.remove();defs.remove();prior===null?rig.removeAttribute('style'):rig.setAttribute('style',prior);}
 return {frame,cleanup};
}
