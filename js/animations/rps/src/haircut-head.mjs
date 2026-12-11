// Haircut V3: an actual child of the rendered head, not a canvas sprite whose
// screen coordinates can become stale on scroll/resize. No change to fighter look.
const NS='http://www.w3.org/2000/svg';
const FULL=[[-28,8],[-34,-15],[-25,-30],[-12,-35],[0,-40],[13,-36],[29,-30],[35,-12],[28,10],[21,-8],[13,1],[4,-8],[-5,3],[-15,-8],[-21,9]];
const CUT=[[-27,8],[-30,-4],[-23,-11],[-14,-6],[-7,-1],[-1,-5],[4,-2],[20,-32],[30,-24],[30,4],[22,-4],[15,3],[6,-3],[-6,4],[-14,-3]];
function make(name,attrs){const n=document.createElementNS(NS,name);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;}
export function attachHaircut(rig){
 const head=rig.querySelector('.head > g');if(!head?.firstElementChild)throw Error('Haircut requires a rendered fighter head');
 const b=head.firstElementChild.getBBox(),g=make('g',{'data-ff-haircut':'','pointer-events':'none','aria-hidden':'true',opacity:0});
 const cap=make('polygon',{fill:'#ad6339',stroke:'#513225','stroke-width':2,'stroke-linejoin':'round'}),highlights=make('g',{stroke:'#edb17b','stroke-width':2.3,'stroke-linecap':'round',fill:'none'});
 const marks=Array.from({length:5},(_,i)=>{const l=make('line',{x1:0,x2:0,y1:0,y2:0});highlights.append(l);return l;});
 g.append(cap,highlights);head.append(g);
 return {frame(growth,cut,fade=1){
  g.setAttribute('opacity',Math.max(0,Math.min(1,growth*4))*fade);
  // Fit the cap to the outline rather than to the bounding box of hats or props.
  const sx=b.width/50,sy=b.height/50;
  g.setAttribute('transform',`translate(${b.x+b.width/2} ${b.y+b.height*.14}) scale(${sx} ${sy*(.2+.8*growth)})`);
  cap.setAttribute('points',FULL.map(([x,y],i)=>`${x+(CUT[i][0]-x)*cut},${(y+(CUT[i][1]-y)*cut)*.72}`).join(' '));
  for(let i=0;i<marks.length;i++){const l=marks[i],x=-20+i*10;const a=x+(21-x)*cut;l.setAttribute('x1',a);l.setAttribute('x2',a+4);l.setAttribute('y1',-20-2*cut);l.setAttribute('y2',-9-3*cut);l.setAttribute('opacity',i===4?1:1-cut);}
 },cleanup(){g.remove();}};
}
