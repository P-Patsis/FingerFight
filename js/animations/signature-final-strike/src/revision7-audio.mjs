// Original synthetic foley alternatives. No external recording bytes are included.
export const NEW_LENGTHS=Object.freeze({laneroll:1.10,pincrash:.70,scissorcut:.24,scissorfine:.11,paperfoley:.43,papercrease:.31,paperwindfoley:1.20,planepass:.56,planefinal:.85});
export function renderRevision7(name,seed=0,rate=24000){const dur=NEW_LENGTHS[name],n=Math.round(rate*dur),out=new Float32Array(n);let s=(seed^0x496a7d31^Array.from(name).reduce((a,c)=>Math.imul(a,31)+c.charCodeAt(0),0))>>>0||1,lo=0,mid=0,hi=0,phase=0,phase2=0;
 const rand=()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return (s>>>0)/2147483648-1;},tau=Math.PI*2,gauss=(x,w)=>Math.exp(-.5*(x/w)**2),sin=(x)=>Math.sin(x),osc=(t,f)=>sin(tau*f*t);
 // Scattered impacts with independent resonant modes and irregular attack offsets.
 const events=Array.from({length:34},(_,i)=>({t:(i/34)*dur+rand()*.012,a:.32+.68*(rand()+1)/2,w:.002+(rand()+1)*.008,f:700+1800*(rand()+1)/2}));
 for(let i=0;i<n;i++){const t=i/rate,q=t/dur,r=rand();lo+=.018*(r-lo);mid+=.16*(r-mid);hi+=.48*(r-hi);const low=lo,band=mid-lo,crisp=hi-mid,edge=r-hi,env=Math.sin(Math.PI*q),attack=Math.min(1,t/.004);let v=0;
 switch(name){
 case 'laneroll':{const rateRoll=8+19*q,mod=.7+.3*osc(t,rateRoll);phase+=tau*(84+58*q)/rate;v=env**.4*(.54*low*mod+.19*band*mod+.07*sin(phase)+.045*osc(t,183)*mod);for(let j=0;j<7;j++)v+=gauss(t-(.08+j*.13),.016)*(.12*band+.08*osc(t,210+j*19));break;}
 case 'pincrash':{const times=[0,.019,.045,.072,.113,.148,.206,.294,.38,.48];for(let j=0;j<times.length;j++){let d=t-times[j];if(d<0)continue;const a=(1-j*.07)*Math.min(1,d/.002);v+=a*(.17*osc(d,530+j*31)*Math.exp(-d*43)+.11*osc(d,920+j*71)*Math.exp(-d*65)+.08*osc(d,1510-j*23)*Math.exp(-d*85)+.23*crisp*Math.exp(-d*67));}v+=.15*low*Math.exp(-t*18);break;}
 case 'scissorcut':case 'scissorfine':{const fine=name==='scissorfine',contact=gauss(q-.36,.16)+.68*gauss(q-.60,.08),scrape=(.58*crisp+.32*edge+.17*band)*contact*(.7+.3*osc(t,88+q*65));let d=t-dur*.61;v=scrape+.17*osc(t,fine?2470:1620)*gauss(q-.44,.17);if(d>0)v+=.22*osc(d,fine?2800:1920)*Math.exp(-d*110)+.20*edge*Math.exp(-d*90);v+=.12*band*gauss(q-.88,.07);break;}
 case 'paperfoley':case 'papercrease':case 'paperwindfoley':{const wind=name==='paperwindfoley',crease=name==='papercrease',amp=wind?env**.45:env**.65;v=amp*(wind?.14*band:.06*band);for(const e of events){const d=t-e.t;if(d<-.018||d>.06)continue;const contact=gauss(d,e.w)*(1+.3*osc(t,67+e.f*.04));v+=amp*e.a*contact*(.21*crisp+.15*edge+.09*band);if(crease&&d>0)v+=e.a*.06*osc(d,e.f)*Math.exp(-d*120);}if(wind)v+=.13*low*env*(.6+.4*osc(t,16+q*11));break;}
 case 'planepass':case 'planefinal':{const big=name==='planefinal',f=big?190:280,doppler=1.28-.55*smoothstep((q-.38)/.3);phase+=tau*f*doppler/rate;phase2+=tau*(f*2.013)*doppler/rate;const blade=.68+.32*osc(t,big?41:64);v=env**1.1*(.20*sin(phase)*blade+.075*sin(phase2)+.18*band*blade+.08*low+.055*osc(t,f*3.1*doppler));break;}
 }out[i]=v*attack;}
 let mean=0;for(const x of out)mean+=x/n;let peak=0;for(let i=0;i<n;i++){out[i]=(out[i]-mean)*Math.min(1,i/(rate*.004),(n-1-i)/(rate*.012));peak=Math.max(peak,Math.abs(out[i]));}if(peak)for(let i=0;i<n;i++)out[i]*=.52/peak;return out;
}
function smoothstep(x){x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);}
