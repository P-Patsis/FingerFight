const $=id=>document.getElementById(id);
const frame=document.querySelector('iframe');
const key='ff-animation-review-v1';
const fields=['Visual quality','Choreography','Impact and payoff','Sound effects','Timing'];
const options=(node,values)=>node.replaceChildren(...values.map(([value,label])=>new Option(label,value)));
const statuses=['Not reviewed','Approved','Needs improvement','Rejected'];
let reviews={};
try{reviews=JSON.parse(localStorage.getItem(key)||'{}')||{};}catch{}
let items=[],engine,build={},index=0,serial=0,clock=0;
for(const field of fields){
  const label=document.createElement('label');label.textContent=field+' ';
  const select=document.createElement('select');select.dataset.field=field;
  options(select,[['','—'],...[1,2,3,4,5].map(n=>[n,n])]);label.append(select);$('ratings').append(label);
  select.onchange=save;
}
function total(){
  $('totals').textContent=statuses.map(s=>s+' '+items.filter(i=>(reviews[i.id]?.status||statuses[0])===s).length).join(' · ');
}
function select(indexValue){
  index=indexValue;const item=items[index],review=reviews[item.id]||{};
  serStop();
  $('animation').value=item.id;$('name').textContent=item.name;$('status').value=review.status||statuses[0];
  $('comments').value=review.comment||'';
  for(const select of $('ratings').querySelectorAll('select'))select.value=review.ratings?.[select.dataset.field]||'';
  $('hint').textContent=item.liveCamera?'Uses the local camera for this preview. Camera data stays on this device.':item.ready?'Uses the current shared game animation.':'Outstanding · '+item.reason;
  $('play').disabled=!item.ready;$('seek').disabled=!item.ready||item.liveCamera;$('pause').disabled=Boolean(item.liveCamera);
  total();
}
function serStop(){serial++;cancelAnimationFrame(clock);engine?.stop();$('seek').value=0;$('pause').textContent='Pause';}
function save(){
  if(!items[index])return;
  reviews[items[index].id]={variant:'current',status:$('status').value,comment:$('comments').value,
    ratings:Object.fromEntries([...$('ratings').querySelectorAll('select')].filter(s=>s.value).map(s=>[s.dataset.field,Number(s.value)]))};
  try{localStorage.setItem(key,JSON.stringify(reviews));}catch{}
  total();
}
function category(){
  const list=items.filter(i=>i.category===$('category').value);
  options($('animation'),list.map(i=>[i.id,i.name+(i.ready?'':' · Outstanding')]));
  select(items.indexOf(list[0]));
}
function advance(by,onlyReady=false){
  const list=items.filter(i=>i.category===$('category').value&&(!onlyReady||i.ready&&!i.liveCamera));
  if(!list.length)return;
  const i=list.indexOf(items[index]);select(items.indexOf(list[(i+by+list.length)%list.length]));
}
const audioOptions=()=>({effects:$('effects').checked,music:$('music').checked,voice:$('voice').checked,voiceStyle:$('voiceStyle').value,effectsLevel:Number($('effectsLevel').value)/100});
function play(){
  const item=items[index];if(!item?.ready)return;serStop();const run=serial;
  try{
    engine.play(item.id,{arena:Number($('arena').value),winner:$('winner').value,loser:$('loser').value,side:$('side').value,
      rate:Number($('speed').value),...audioOptions(),arcadeStyle:$('arcadeStyle').value,arcadeQuality:$('arcadeQuality').value,arcadeReduced:$('arcadeReduced').checked});
    const tick=()=>{
      if(run!==serial)return;
      const state=engine.state();$('seek').value=Math.round(state.progress*1000);
      if(state.status)$('hint').textContent=state.status;
      if(state.ended){
        if(item.liveCamera)return;
        if($('all').checked){advance(1,true);play();}
        else if($('loop').checked)play();
        return;
      }
      clock=requestAnimationFrame(tick);
    };
    tick();
  }catch(error){$('hint').textContent=error.message;}
}
$('category').onchange=category;
$('animation').onchange=()=>select(items.findIndex(i=>i.id===$('animation').value));
$('status').onchange=$('comments').oninput=save;
$('play').onclick=play;
$('prev').onclick=()=>advance(-1);$('next').onclick=()=>advance(1);
$('pause').onclick=()=>{$('pause').textContent=engine?.pause()?'Resume':'Pause';};
$('seek').oninput=()=>engine?.seek(Number($('seek').value)/1000);
$('speed').onchange=()=>engine?.speed(Number($('speed').value));
for(const id of ['effects','music','voice','voiceStyle','effectsLevel'])$(id).oninput=()=>engine?.audio(audioOptions());
$('size').onchange=()=>$('stage').classList.toggle('desktop',$('size').value==='Desktop');
$('fullscreen').onclick=()=>void $('stage').requestFullscreen?.();
const report=()=>({build,animations:items.map(item=>({...item,...(reviews[item.id]||{variant:'current',status:statuses[0]})})),outstanding:items.filter(i=>!i.ready).map(i=>i.id)});
function markdown(){
  const data=report();
  return '# Finger Fight animation review\n\nBuild '+build.version+' · '+build.commit+'\n\n'+data.animations.map(i=>'## '+i.name+'\n\n'+i.id+' · '+i.variant+' · '+i.status+(i.ready?'':' · Outstanding: '+i.reason)+'\n\n'+Object.entries(i.ratings||{}).map(([k,v])=>k+': '+v+'/5').join(' · ')+'\n\n'+(i.comment||'')).join('\n\n');
}
function download(name,text,type){const url=URL.createObjectURL(new Blob([text],{type})),link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$('markdown').onclick=()=>download('finger-fight-review.md',markdown(),'text/markdown');
$('json').onclick=()=>download('finger-fight-review.json',JSON.stringify(report(),null,2),'application/json');
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(markdown());$('hint').textContent='Copied review.';}catch{$('hint').textContent='Clipboard unavailable. Download the Markdown report.';}};
$('import').onchange=async()=>{
  try{
    const data=JSON.parse(await $('import').files[0].text());if(!Array.isArray(data.animations))throw Error();
    for(const row of data.animations)if(items.some(i=>i.id===row.id)&&statuses.includes(row.status)){
      reviews[row.id]={variant:'current',status:row.status,comment:String(row.comment||'').slice(0,5000),
        ratings:Object.fromEntries(fields.filter(f=>Number.isInteger(row.ratings?.[f])&&row.ratings[f]>=1&&row.ratings[f]<=5).map(f=>[f,row.ratings[f]]))};
    }
    select(index);save();
  }catch{$('hint').textContent='Could not import that review.';}
};
async function init(){
  build=await fetch('build.json').then(r=>r.json()).catch(()=>({version:'staging',commit:'unknown'}));
  $('build').textContent=build.version+' · '+build.commit;
  for(let i=0;i<150;i++){
    engine=frame.contentWindow?.animationStudio;
    if(engine)break;
    await new Promise(r=>setTimeout(r,100));
  }
  if(!engine){$('hint').textContent='The game renderer could not start. Reload to retry.';return;}
  items=engine.catalogue;
  options($('arena'),engine.arenas);
  for(const id of ['winner','loser'])options($(id),engine.fighters);
  $('loser').selectedIndex=Math.min(1,$('loser').options.length-1);
  options($('category'),[...new Set(items.map(i=>i.category))].map(s=>[s,s]));category();
}
void init();
