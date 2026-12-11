// Original Foley-style synthesizers. No external recordings or musical samples.
export const POLISH_LENGTHS=Object.freeze({meteorEntry:.85,meteorCrash:.84,clothRoll:.48,clothTug:.22,clothRelease:.47,katanaDraw:.34,katanaSwoosh:.42,katanaRing:.62,pressMotor:.64,pressClang:.48,rocketIgnition:.42,rocketJet:1.2,iceGrow:.66,iceBreak:.53,tornadoWind:1.10,bubbleInflate:.63,bubblePop:.26,hammerSwing:.47,hammerThump:.48,ufoBeam:1.03,ufoLift:.75,boxDrop:.27,giftClose:.31,portalOpen:.82,portalSuck:.95,miniSplit:.33,miniPop:.25,gloveSpring:.46,glovePunch:.40,elasticStretch:.78,elasticSnap:.34,elasticLaunch:.62,orchestraRise:1.55,cymbalCrash:.95,pianoFall:1.05,pianoCrash:.78,pianoKey:.72,pianoMelody:1.76,springBoing:.62,airComboWhoosh:.30,airComboHit:.25,airComboFinal:.58,arcCharge:.92,arcRelease:.56,arcImpact:.68,shurikenThrow:.28,shurikenSpin:.72,shurikenImpact:.34,ghostSummon:.78,ghostMove:.52,ghostSlap:.62,ufoLaserCharge:.72,ufoLaser:.66,hammerBong:.88,birdChirp:.48,finalHit:.55});
const TAU=Math.PI*2,clamp=x=>Math.max(0,Math.min(1,x));
export function renderPolish(name,seed=0,rate=24000){
 const dur=POLISH_LENGTHS[name],n=Math.round(rate*dur),out=new Float32Array(n);let st=(seed^Array.from(name).reduce((v,c)=>Math.imul(v,31)+c.charCodeAt(0),0)^0x12d04e11)>>>0||1,lo=0,mid=0,hi=0,phase=0,phase2=0;
 const rnd=()=>{st^=st<<13;st^=st>>>17;st^=st<<5;return (st>>>0)/2147483648-1;};const sine=(t,f)=>Math.sin(TAU*t*f),gauss=(v,w)=>Math.exp(-.5*(v/w)**2);
 const fibers=Array.from({length:24},(_,j)=>({at:j*dur/24+rnd()*.011,a:.25+.75*(rnd()+1)/2,w:.004+.008*(rnd()+1)/2}));
 for(let i=0;i<n;i++){
  const t=i/rate,q=t/dur,r=rnd();lo+=.016*(r-lo);mid+=.11*(r-mid);hi+=.40*(r-hi);const bass=lo*3,band=(mid-lo)*2,crisp=hi-mid,edge=r-hi,env=Math.sin(Math.PI*q),decay=Math.exp(-t*7);let v=0;
  const sweep=f=>{phase+=TAU*f/rate;return Math.sin(phase)};
  switch(name){
   case 'meteorEntry':v=env**.55*(.42*band*(.35+.65*q)+.28*bass+.12*sweep(98+70*q)+.12*crisp*q);break;
   case 'meteorCrash':{v=.34*sweep(126-67*q)*Math.exp(-t*10)+.38*bass*Math.exp(-t*5)+.53*band*Math.exp(-t*8)+.19*crisp*Math.exp(-t*19);for(let j=0;j<8;j++){const d=t-(.08+j*.057);if(d>0)v+=(.19*band+.11*sine(d,270+j*49))*Math.exp(-d*29);}break;}
   case 'clothRoll':case 'clothTug':case 'clothRelease':{const tug=name==='clothTug',un=name==='clothRelease';v=env**.7*(.22*band+.16*crisp)*(1+.38*sine(t,un?22:15));for(const f of fibers){const d=t-f.at;v+=gauss(d,f.w)*f.a*(.16*band+.12*crisp+.025*edge);}if(tug)v+=gauss(t-dur*.55,.022)*(.26*band+.1*sine(t,210));if(un)v+=env*.09*sweep(280-120*q);break;}
   case 'katanaDraw':v=env*(.33*crisp+.22*band)*(.4+.6*q)+.12*sweep(900+850*q)*gauss(q-.66,.25)+.055*sine(t,2310)*env;break;
   case 'katanaSwoosh':{const e=gauss(q-.48,.20);v=e*(.52*band+.38*crisp+.12*edge+.1*sweep(310+480*q));const d=t-dur*.57;if(d>0)v+=.09*sine(d,1680)*Math.exp(-d*14)+.045*sine(d,2470)*Math.exp(-d*19);break;}
   case 'katanaRing':v=(.19*sine(t,1210)+.15*sine(t,1823)+.075*sine(t,2732))*Math.exp(-t*6)+.11*crisp*Math.exp(-t*31);break;
   case 'pressMotor':v=env*(.18*sweep(115+40*q)+.08*sine(t,230+40*q)+.26*band*(.6+.4*sine(t,27)));break;
   case 'pressClang':v=.22*sweep(135-50*q)*Math.exp(-t*18)+.29*band*Math.exp(-t*15)+.15*sine(t,660)*Math.exp(-t*16)+.09*sine(t,1170)*Math.exp(-t*21);break;
   case 'rocketIgnition':v=env**.6*(.35*bass+.45*band+.19*crisp+.10*sweep(91+80*q));break;
   case 'rocketJet':v=env**.55*(.38*bass+.41*band+.09*sweep(104+110*q)+.07*crisp);break;
   case 'iceGrow':v=env*(.13*sweep(420+680*q)+.13*sine(t,990)*(.5+.5*sine(t,19))+.25*crisp);for(const f of fibers)v+=.12*gauss(t-f.at,.005)*crisp;break;
   case 'iceBreak':for(let j=0;j<9;j++){const d=t-j*.037;if(d>=0)v+=(.18*crisp+.09*sine(d,1300+j*103)+.07*sine(d,2200-j*75))*Math.exp(-d*38);}break;
   case 'tornadoWind':v=env**.55*(.32*bass+.36*band+.16*crisp)*(.68+.32*sine(t,11+4*q));break;
   case 'bubbleInflate':v=env*(.24*sweep(180+360*q)+.10*sine(t,365+670*q)+.12*band*(.5+.5*sine(t,22)));break;
   case 'bubblePop':v=(.36*band+.18*crisp+.2*sweep(550-330*q))*Math.exp(-t*26);break;
   case 'hammerSwing':v=env**1.4*(.42*band+.28*bass+.10*sweep(250-150*q));break;
   case 'hammerThump':v=.35*sweep(150-95*q)*Math.exp(-t*15)+.34*bass*Math.exp(-t*12)+.24*band*Math.exp(-t*22)+.08*sine(t,500)*Math.exp(-t*18);break;
   case 'ufoBeam':phase2+=TAU*(340+34*sine(t,5))/rate;v=env**.8*(.22*sweep(170+23*sine(t,6))+.12*Math.sin(phase2)+.13*band*(.7+.3*sine(t,24)));break;
   case 'ufoLift':v=env*(.23*sweep(210+550*q)+.10*sine(t,480+300*q)+.11*band);break;
   case 'boxDrop':v=(.29*band+.16*bass+.18*sweep(195-55*q))*Math.exp(-t*20);break;
   case 'giftClose':v=(.20*band+.24*crisp+.15*sweep(310-60*q))*Math.exp(-t*17);break;
   case 'portalOpen':v=env*(.21*sweep(100+300*q)+.12*sine(t,293+28*sine(t,5))+.25*band+.12*bass);break;
   case 'portalSuck':v=env**.65*(.32*band+.21*bass+.17*sweep(390-290*q))*(.8+.2*sine(t,15));break;
   case 'miniSplit':v=env*(.24*sweep(450+410*q)+.13*sine(t,930)+.17*crisp);break;

   case 'miniPop':v=(.26*crisp+.20*band+.20*sweep(750-300*q))*Math.exp(-t*25);break;
   case 'gloveSpring':v=env*(.28*band+.20*crisp+.16*sweep(160+470*q))*(.5+.5*sine(t,18));break;
   case 'glovePunch':v=.36*sweep(155-70*q)*Math.exp(-t*16)+.35*bass*Math.exp(-t*11)+.25*band*Math.exp(-t*22)+.10*sine(t,480)*Math.exp(-t*20);break;
   case 'elasticStretch':v=env*(.30*band+.22*crisp)*(1+.35*sine(t,8+q*18))+.08*sweep(90+180*q);break;
   case 'elasticSnap':v=.42*crisp*Math.exp(-t*32)+.24*sine(t,240-110*q)*Math.exp(-t*13)+.12*band*Math.exp(-t*19);break;
   case 'elasticLaunch':v=env**.6*(.28*bass+.34*band+.15*sweep(140+250*q)+.10*crisp);break;
   case 'orchestraRise':{const f=[196,247,294,392][Math.min(3,Math.floor(q*4))];phase+=TAU*f/rate;v=env**.7*(.19*Math.sin(phase)+.10*Math.sin(phase*1.5)+.12*band+.08*crisp)*(q*.7+.3);break;}
   case 'cymbalCrash':v=env**.35*(.44*crisp+.34*band+.12*edge+.08*sweep(900-300*q))*Math.exp(-t*1.2)+.08*sine(t,3300)*Math.exp(-t*4);break;
   case 'pianoFall':phase+=TAU*(180-90*q)/rate;v=env**.45*(.32*bass+.18*band+.08*Math.sin(phase))*(.6+.4*sine(t,14));break;
   case 'pianoCrash':v=.4*bass*Math.exp(-t*8)+.35*band*Math.exp(-t*12)+.14*sine(t,104)*Math.exp(-t*5)+.18*crisp*Math.exp(-t*25);break;
   case 'pianoKey':{const notes=[261.63,329.63,392,523.25];v=(.20*sine(t,notes[0])+.14*sine(t,notes[1])+.09*sine(t,notes[2]))*Math.exp(-t*3.8)+.04*crisp*Math.exp(-t*16);break;}
   case 'pianoMelody':{const notes=[261.626,329.628,391.995,523.251,391.995,329.628,293.665,349.228,440,587.33,523.251,261.626],spacing=.1386;for(let j=0;j<notes.length;j++){const k=t-j*spacing;if(k<0||k>.48)continue;const f=notes[j],amp=Math.min(1,k/.004)*Math.exp(-k*9);v+=amp*(.24*sine(k,f)+.105*sine(k,f*2.002)+.048*sine(k,f*3.009)+.018*sine(k,f*4.02));}break;}
   case 'springBoing':{const f=155+115*Math.sin(TAU*7.5*t)*Math.exp(-t*5);phase+=TAU*f/rate;v= Math.sin(phase)*.37*Math.exp(-t*6)+.12*Math.sin(phase*2.03)*Math.exp(-t*8)+.07*crisp*Math.exp(-t*21);break;}
   case 'airComboWhoosh':v=env**1.2*(.36*band+.27*crisp+.08*sweep(220+520*q));break;
   case 'airComboHit':v=.34*sweep(180-65*q)*Math.exp(-t*20)+.26*band*Math.exp(-t*23)+.14*crisp*Math.exp(-t*29);break;
   case 'airComboFinal':v=.40*bass*Math.exp(-t*7)+.35*band*Math.exp(-t*12)+.18*sweep(120-45*q)*Math.exp(-t*10)+.12*crisp*Math.exp(-t*20);break;
   case 'arcCharge':phase+=TAU*(130+780*q*q)/rate;v=env*(.22*Math.sin(phase)+.11*Math.sin(phase*1.51)+.22*band*(.5+.5*sine(t,19))+.08*crisp);break;
   case 'arcRelease':phase+=TAU*(420+780*q)/rate;v=env**.55*(.28*band+.19*crisp+.15*Math.sin(phase)+.09*bass);break;
   case 'arcImpact':v=.34*bass*Math.exp(-t*9)+.32*band*Math.exp(-t*13)+.20*sine(t,620)*Math.exp(-t*21)+.12*crisp*Math.exp(-t*26);break;
   case 'shurikenThrow':v=env*(.32*crisp+.20*band+.12*sweep(600+500*q));break;
   case 'shurikenSpin':phase+=TAU*(470+190*q)/rate;v=env**.7*(.22*band+.18*crisp+.12*Math.sin(phase))*(.65+.35*sine(t,24));break;
   case 'shurikenImpact':v=.28*crisp*Math.exp(-t*23)+.23*sine(t,1550)*Math.exp(-t*25)+.12*band*Math.exp(-t*17);break;
   case 'ghostSummon':phase+=TAU*(110+360*q)/rate;v=env*(.20*Math.sin(phase)+.15*Math.sin(phase*1.503)+.23*band+.08*crisp);break;
   case 'ghostMove':v=env*(.22*band+.15*crisp)*(.6+.4*sine(t,8+q*6))+.06*sweep(270+160*q);break;
   case 'ghostSlap':v=.42*bass*Math.exp(-t*8)+.28*band*Math.exp(-t*15)+.18*crisp*Math.exp(-t*21)+.10*sine(t,240)*Math.exp(-t*10);break;
   case 'ufoLaserCharge':phase+=TAU*(180+520*q)/rate;v=env*(.24*Math.sin(phase)+.19*band+.10*crisp)*(q*.6+.4);break;
   case 'ufoLaser':v=env**.4*(.28*band+.21*crisp+.13*sweep(700-250*q)+.12*bass);break;
   case 'hammerBong':v=(.30*sine(t,118)+.22*sine(t,236)+.10*sine(t,354))*Math.exp(-t*2.7)+.10*band*Math.exp(-t*8);break;
   case 'birdChirp':{const f=950+850*Math.sin(q*Math.PI);phase+=TAU*f/rate;v=env**.5*(.22*Math.sin(phase)+.09*Math.sin(phase*2)+.08*crisp);break;}
   case 'finalHit':v=.38*bass*Math.exp(-t*9)+.28*band*Math.exp(-t*14)+.16*sine(t,420)*Math.exp(-t*18)+.12*crisp*Math.exp(-t*24);break;

  }
  out[i]=v*Math.min(1,t/.004,(dur-t)/.012);
 }
 let mean=0,peak=0;for(const x of out)mean+=x/n;for(let i=0;i<n;i++){out[i]=(out[i]-mean)*Math.min(1,i/(rate*.005),(n-1-i)/(rate*.012));peak=Math.max(peak,Math.abs(out[i]));}if(peak)for(let i=0;i<n;i++)out[i]*=.52/peak;return out;
}
