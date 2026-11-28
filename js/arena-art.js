const tile=(art)=>'data:image/svg+xml,'+encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 240" preserveAspectRatio="none">'+art+'</svg>'
);
const ranged=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const cloud=(x,y,s=1)=>`<path transform="translate(${x} ${y}) scale(${s})" d="M0 23q8-17 31-11 16-22 46-8 24 1 28 19Z" fill="#e4efff" opacity=".66"/>`;
const peaks=(color)=>`<path d="M0 195 79 101l36 24 73-87 109 132 75-67 42 39 81-105 105 158v45H0Z" fill="${color}"/>`;
const city=(fill,light)=>ranged(10,i=>{
  const height=55+(i*47)%126,x=i*60+5,y=240-height;
  return `<path d="M${x} 240V${y}h50v${height}Z" fill="${fill}"/>` +
    ranged(Math.floor((height-10)/15),j=>`<path d="M${x+8} ${y+8+j*15}h5m6 0h5m6 0h5m6 0h5" stroke="${light}" stroke-width="3" opacity="${(j+i)%4===0?.65:.22}"/>`);
});
const tree=(x,h,fill)=>`<path d="M${x} ${240-h}l-28 62h15l-24 40h29v${h-102}h16V${342-h}h29l-24-40h15Z" fill="${fill}"/>`;
const forest=(fill)=>ranged(9,i=>tree(37+i*65,112+(i*49)%108,fill));
const stars=ranged(37,i=>`<circle cx="${(i*103+11)%600}" cy="${(i*53+4)%220}" r="${i%6===0?2:.8}" fill="#dcecff" opacity="${(i%5+2)/7}"/>`);
const surf=(a,b)=>`<path d="M0 88q75-27 150 0t150 0 150 0 150 0v152H0Z" fill="${a}"/><path d="M0 128q75-29 150 0t150 0 150 0 150 0v112H0Z" fill="${b}"/><path d="M0 157q75-28 150 0t150 0 150 0 150 0" fill="none" stroke="#c4f4f2" stroke-width="3" opacity=".72"/>`;
const steps=ranged(5,i=>`<path d="M${i*120} 240v-65h28v-23h28v-23h28v-23h36v134Z" fill="#344661" stroke="#9aafbd" stroke-width="2"/><path d="M${i*120+4} 173  ${i*120+95} 95h25" fill="none" stroke="#e4c899" stroke-width="3"/>`);

const art = [
  ['#725162',`<path d="M0 170H600v70H0Z" fill="#432739"/>${ranged(5,i=>`<path d="M${i*120} 42h120v145h-120zM${i*120} 91h120m-120 48h120m-60-97v145" fill="none" stroke="#d7a975" stroke-width="4"/>`)}`,
    `<path d="M0 206H600v34H0Z" fill="#754c42"/><path d="M0 206H600m0 13H0" stroke="#d0a169" stroke-width="4"/><path d="M116 34h48v77h-48zm286-3h48v77h-48z" fill="#a13742"/><path d="M140 41v55m286-58v55" stroke="#ffd5a7" stroke-width="7"/>`],
  ['#17112c',city('#242140','#b7aceb'),city('#091427','#4af6fb')+`<path d="M66 76h124v53H66zM369 43h128v63H369z" fill="#281f52" stroke="#f29cf0" stroke-width="3"/><path d="m383 92 47-36 27 11 19 25Z" fill="#75d8e8" opacity=".8"/><path d="M405 86h52M409 80h32M410 73h20" stroke="#171633" opacity=".6"/><text x="79" y="109" fill="#8efbff" font-size="25" font-family="monospace">NIGHT</text><path d="M210 66h24v95h-24zm310 1h21v102h-21z" fill="#d753ad"/><path d="M222 74v75m309-75v79" stroke="#ffe0f6" stroke-dasharray="6 8" stroke-width="5"/><path d="M0 214h600v26H0Z" fill="#152840"/><path d="M0 220h600" stroke="#56cce6" stroke-width="3" stroke-dasharray="45 15"/>`],
  ['#c06470',city('#625078','#fbe6c3'),city('#332d4f','#ffe2a3')],
  ['#4b243c',peaks('#422639'),`<path d="M0 208 107 158l21 18 56-10 55 37 94-28 75 20 85-32 107 45v32H0Z" fill="#3a2231"/>${surf('#8c2a24','#f86532')}`],
  ['#080c26',stars,`<circle cx="363" cy="103" r="69" fill="#834f79"/><path d="M269 128q104 5 181-39m-179 47q99 7 177-36" stroke="#d792b4" fill="none" stroke-width="5"/>`],
  ['#374962',peaks('#526482')+cloud(22,44)+cloud(318,78,.75),`<path d="M0 177h600v63H0Z" fill="#29374d"/><path d="M0 179h600m0 18H0" stroke="#bcc4ce" stroke-width="5"/>${ranged(6,i=>`<path d="M${i*100+12} 203h76v27h-76z" fill="#66879b"/><path d="M${i*100+12} 205h76" stroke="#d0e6e4" stroke-width="4"/>`)}`],
  ['#83a3c5',peaks('#c1ddf2')+`<path d="m115 125 73-87 65 79-56-19-27 14-24-9Zm299 17 81-105 54 82-51-23-29 23-18-10Z" fill="#f3faff"/>`,`<path d="M0 194q150-65 300 0t300 0v46H0Z" fill="#edf7fc"/><path d="M0 206q150-65 300 0t300 0" fill="none" stroke="#8bacd4" stroke-width="3"/>`],
  ['#d38d67',`<circle cx="340" cy="85" r="44" fill="#ffd99b"/><path d="M0 155q150-75 300 0t300 0v85H0Z" fill="#b66551"/>`,`<path d="M0 194q150-55 300 0t300 0v46H0Z" fill="#d59b68"/><path d="M86 175v-64h40v63m-55-68h70m-36 5v64m288-1v-66h109v66m-87-62v61m63-61v61" stroke="#8e5d55" stroke-width="8" fill="none"/>`],
  ['#526867',forest('#354e55'),forest('#19383b')+`<path d="M0 211q150-23 300 0t300 0v29H0Z" fill="#3e644f"/>`],
  ['#866775',`<path d="M0 0v240m60-240v240m60-240v240m60-240v240m60-240v240m60-240v240m60-240v240m60-240v240m60-240v240m60-240v240" stroke="#bc98a3" stroke-width="5"/><path d="M60 62h134v100H60zM391 43h133v113H391z" fill="#9b799a" stroke="#f1c7a3" stroke-width="5"/>`,`<path d="M0 189h600v51H0Z" fill="#735072"/><path d="M31 189v-41h41v41h6v-70h44v70m265 0v-61h54v61h38v-44h47v44" fill="#789ec0" stroke="#ebbe91" stroke-width="6"/><path d="M217 187v-29l41-24 41 24v29" fill="#d8827a" stroke="#ffbf92" stroke-width="6"/>`],
  ['#40758b',cloud(27,42)+cloud(203,66,.78)+cloud(447,42,1.1),surf('#3d9a9f','#2c747e')],
  ['#477bac',cloud(26,48,1.2)+cloud(223,123,1.33)+cloud(463,62)+cloud(393,158,.7),cloud(58,164,1.4)+cloud(385,145,1.55)],
  ['#504967',`<path d="M0 180H600v60H0Z" fill="#302f49"/><path d="M0 71H600m-600 44H600m-600 43H600" stroke="#6b6684" stroke-width="4"/>`,steps],
  ['#475263',`<path d="M0 46h600m-600 144h600" stroke="#8897a3" stroke-width="12"/>${ranged(6,i=>`<path d="M${i*100+30} 45v109h44m-44-52 37 29" fill="none" stroke="#637d8f" stroke-width="10"/><path d="M${i*100+68} 154h16v18h-16z" fill="#f0b864"/>`)}`,`<path d="M0 186h600v54H0Z" fill="#293c4a"/><path d="M0 192h600" stroke="#e7ad59" stroke-width="6" stroke-dasharray="30 20"/>${ranged(10,i=>`<circle cx="${i*60+30}" cy="217" r="12" fill="#617682" stroke="#a3adb4" stroke-width="2"/>`)}`],
];
const panoramas=art.map(([sky,far,near],i)=>[
  `<div class="arena-art" style="--arena-sky:${sky}"><i style="--tile:url('${tile(far)}')"></i><i style="--tile:url('${tile(near)}')"></i></div>`,
  i===1?'<div class="city-rain"></div>':i===6?'<div class="snow-flurry"></div>':'',
].join(''));

export const panoramaHTML=index=>panoramas[index]||panoramas[0];
