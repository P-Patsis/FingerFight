import {NEW_LENGTHS,renderRevision7} from './revision7-audio.mjs';
// Finger Fight P03, original deterministic procedural SFX. No recordings sampled.
// The same synthesis code renders the standalone review and the optional OGG assets.
export const SAMPLE_RATE=24000;
export const SFX_LENGTHS=Object.freeze({
 ...NEW_LENGTHS,
 charge:.60,stoneform:.74,rumble:1.04,crack:.22,shatter:.58,rockwhoosh:.25,rockhit:.27,rockheavy:.50,
 guitar1:.42,guitar2:.42,guitar3:.42,guitar4:.42,guitar5:.64,ampimpact:.36,
 ballrelease:.25,rolling:1.20,bowlinghit:.56,stomp:.35,quake:1.46,debris:.30,
 footstep:.12,stumble:.40,metalwhoosh:.62,comicimpact:.38,heavysnip:.24,slice:.25,reassemble:.38,
 spinwhoosh:.50,returnwhoosh:.46,hairsnip:.105,hairfall:.36,mechanical:.62,metalsnap:.25,confettipop:.43,
 flutter:.40,paperwind:1.20,wrap:.53,crease:.22,ribbon:.33,planeswoop:.52,paperhit:.20,paperheavy:.48,
 flatten:.45,paperfold:.33,origamifinal:.38,newsrustle:.44,newssting:.75,headlinetick:.14,paperburst:.48
});
const TAU=2*Math.PI, clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function rng(seed){let s=seed>>>0||1;return ()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return ((s>>>0)/4294967296)*2-1;};}
function hash(s){let h=2166136261;for(const c of s){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;}
export function renderCue(name,seed=0,rate=SAMPLE_RATE){
 if(Object.hasOwn(NEW_LENGTHS,name))return renderRevision7(name,seed,rate);
 const dur=SFX_LENGTHS[name];if(!dur)throw new Error('Unknown cue '+name);const n=Math.round(dur*rate),out=new Float32Array(n),rand=rng(hash(name)^seed);let lp=0,lp2=0,prev=0,phase=0;
 function osc(t,f){return Math.sin(TAU*f*t)}
 // High and low cutoff are deliberately bounded to avoid piercing treble and sub-bass.
 for(let i=0;i<n;i++){const t=i/rate,q=t/dur,r=rand();lp+=.105*(r-lp);lp2+=.018*(r-lp2);const band=lp-lp2,bright=r-lp,crunch=Math.tanh(3.2*band),decay=Math.exp(-5*q),attack=Math.min(1,t/.018),bell=attack*(1-q)**1.4;let v=0;
 switch(name){
 case 'charge':{const f=150+650*q;phase+=TAU*f/rate;v=bell*(.35*Math.sin(phase)+.17*Math.sin(phase*1.5)+.1*Math.sin(phase*2.01)+.18*band*(.5+.5*osc(t,19)));break;}
 case 'stoneform':v=bell*(.74*crunch*(.55+.45*osc(t,23+q*12))+.17*osc(t,121)*(1-q));break;
 case 'rumble':case 'quake':{const e=Math.sin(Math.PI*q)**.55;v=e*(.43*lp2*4+.14*osc(t,76+q*13)+.09*osc(t,127)+.4*crunch*(.4+.6*Math.abs(osc(t,7.3))));break;}
 case 'crack':{const ticks=[0,.039,.096,.144];for(const d of ticks){const x=t-d;if(x>=0)v+=(.7*bright+.18*osc(x,1320))*Math.exp(-x*105)*Math.min(1,x/.001);}break;}
 case 'shatter':case 'paperburst':case 'confettipop':{const isRock=name==='shatter',isPop=name==='confettipop';v=(isRock?.72:.46)*crunch*decay+(isPop?.25:.12)*osc(t,isRock?135:310)*Math.exp(-t*18);for(let j=0;j<7;j++){const x=t-(j*j%19)*dur/27;if(x>0)v+=.14*(bright+.25*osc(x,1300+j*117))*Math.exp(-x*(36+j*3));}break;}
 case 'rockwhoosh':case 'returnwhoosh':case 'planeswoop':case 'metalwhoosh':case 'spinwhoosh':{const e=Math.sin(Math.PI*q)**1.3,rev=name==='returnwhoosh',spin=name==='spinwhoosh',metal=name==='metalwhoosh',plane=name==='planeswoop';phase+=TAU*(plane?380+780*Math.sin(q*Math.PI):rev?600-350*q:200+430*q)/rate;v=e*(.64*band*(spin?.55+.45*osc(t,18):1)+.09*Math.sin(phase)+(metal?.18*osc(t,1350)*(.5+.5*osc(t,12)):0));break;}
 case 'rockhit':case 'rockheavy':case 'bowlinghit':case 'stomp':case 'ampimpact':case 'comicimpact':case 'paperhit':case 'paperheavy':{const heavy=['rockheavy','bowlinghit','stomp','paperheavy'].includes(name);const f=heavy?110:170;phase+=TAU*(f*(1-.5*q))/rate;const paper=name.startsWith('paper');v=attack*(decay*((paper?.15:.34)*Math.sin(phase)+.52*(paper?band:crunch))+.09*osc(t,520)*Math.exp(-t*32));if(name==='bowlinghit')for(let j=1;j<=4;j++){const x=t-j*.053;if(x>0)v+=.2*crunch*Math.exp(-x*33);}if(name==='comicimpact')v+=.24*osc(t,340-200*q)*Math.sin(Math.PI*q);if(name==='ampimpact')v+=.18*Math.tanh(2.3*(osc(t,196)+osc(t,294)))*decay;break;}
 case 'ballrelease':v=bell*(.45*band+.18*osc(t,170-70*q));break;
 case 'rolling':v=Math.sin(Math.PI*q)**.65*(.53*crunch*(.40+.60*Math.abs(osc(t,8+14*q)))+.20*lp2*3+.07*osc(t,94));break;
 case 'debris':v=decay*(.54*crunch+.15*osc(t,170)*Math.exp(-t*17));break;
 case 'footstep':v=attack*decay*(.42*band+.22*osc(t,175-45*q));break;
 case 'stumble':phase+=TAU*(410-230*q+24*Math.sin(t*35))/rate;v=bell*(.3*Math.sin(phase)+.21*band+.15*osc(t,660-q*300));break;
 case 'heavysnip':case 'hairsnip':case 'metalsnap':case 'slice':{const short=name==='hairsnip',f=short?1820:960;const tick=Math.exp(-t*(short?64:26)),tail=Math.exp(-Math.max(0,t-.058)*27);v=attack*(.48*bright*tick+.15*osc(t,f)*tick+.10*osc(t,f*1.49)*tail+.13*band*tail);if(name==='metalsnap')v+=.18*osc(t,390)*decay;break;}
 case 'reassemble':v=bell*(.26*osc(t,420+300*q)+.25*band*(.5+.5*osc(t,21)));break;
 case 'hairfall':v=bell*.30*band*(.35+.65*Math.sin(t*TAU*15)**2);break;
 case 'mechanical':v=bell*(.30*band*Math.abs(osc(t,10+q*9))+.16*osc(t,540)*Math.abs(osc(t,14))+.11*osc(t,1140)*Math.abs(osc(t,21)));break;
 case 'flutter':case 'paperwind':case 'wrap':case 'crease':case 'paperfold':case 'flatten':case 'newsrustle':{const wind=name==='paperwind',crease=name==='crease'||name==='paperfold';const freq=wind?14+12*q:name==='newsrustle'?21:crease?9:15;const e=wind?Math.sin(Math.PI*q)**.6:bell;const texture=.22*bright+.69*band;v=e*texture*(.33+.67*Math.abs(osc(t,freq)));if(crease){for(let j=0;j<3;j++){const d=j*.047,x=t-d;if(x>0)v+=.16*bright*Math.exp(-x*70);}}break;}
 case 'ribbon':phase+=TAU*(490+330*q)/rate;v=bell*(.25*Math.sin(phase)+.14*osc(t,970)*Math.exp(-t*10)+.23*band);break;
 case 'origamifinal':{const f=q<.35?440:q<.7?554:740;phase+=TAU*f/rate;v=bell*(.25*Math.sin(phase)+.12*osc(t,2*f)+.17*band);break;}
 case 'newssting':{const notes=[392,466.164,349.228,293.665],k=Math.min(3,Math.floor(t/.17)),u=t-k*.17,f=notes[k];v=Math.min(1,u/.014)*Math.exp(-u*9)*(.28*osc(t,f)+.15*osc(t,2*f)+.09*osc(t,3*f)+.15*band);break;}
 case 'headlinetick':v=attack*decay*(.28*osc(t,740-120*q)+.21*band);break;
 }
 out[i]=v;
 }
 if(name.startsWith('guitar')){
 // Original five-chord riff: E2 / G2 / Bb2 / D3 / A2. Three detuned plucked
 // strings, muted repeated pick, overdrive, cabinet-style lowpass. Not sampled.
 const base=[82.407,97.999,116.541,146.832,110][Number(name.slice(-1))-1],last=name==='guitar5';const notes=[base,base*1.498307,base*2.004];
 const addPluck=(f,at,level,damp)=>{const delay=Math.max(2,Math.round(rate/f)),ring=new Float32Array(delay);for(let j=0;j<delay;j++)ring[j]=rand()*.6;let i0=Math.round(at*rate),z=0;for(let i=i0;i<n;i++){const a=i-i0,j=a%delay,y=ring[j];ring[j]=damp*.5*(y+ring[(j+1)%delay]);const env=Math.min(1,a/(rate*.007))*Math.exp(-a/(rate*(last?.44:.20)));out[i]+=level*y*env;}};
 for(const f of notes){addPluck(f,0,.92,.996);if(!last)addPluck(f,.165,.48,.992);}
 let cabinet=0,dc=0;for(let i=0;i<n;i++){const x=Math.tanh(out[i]*5.8);cabinet+=.29*(x-cabinet);dc+=.013*(cabinet-dc);out[i]=(cabinet-dc)*.85;}
 }
 // DC removal + click-free edges + per-sample peak normalisation. The timeline
 // normaliser provides additional overlap headroom before the game's compressor.
 let mean=0;for(const x of out)mean+=x/n;let peak=0;for(let i=0;i<n;i++){const fade=Math.min(1,i/(rate*.004),(n-1-i)/(rate*.012));out[i]=(out[i]-mean)*fade;peak=Math.max(peak,Math.abs(out[i]));}const level=name==='footstep'||name==='hairsnip'||name==='headlinetick'?.35:name==='rumble'||name==='quake'||name==='paperwind'?.42:.58;
 if(peak>0)for(let i=0;i<n;i++)out[i]*=level/peak;return out;
}
