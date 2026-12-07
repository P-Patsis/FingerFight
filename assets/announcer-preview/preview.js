const voices=[
  ['Dragon · intimidating arcade','VoiceBosch','CC BY-SA 4.0','https://voicebosch.itch.io/dragon-announcer-audio-pack','https://creativecommons.org/licenses/by-sa/4.0/',[['Fight! · Original','dragon-Fight.wav'],['Fight! · Arcade mix','dragon-Fight-Arcade.wav'],['Fight! · Cinematic mix','dragon-Fight-Cinematic.wav'],['First Round','dragon-First-Round.wav'],['Knockout','dragon-Knockout.wav']]],
  ['Mr. Happy · high-energy arcade','VoiceBosch','CC BY-SA 4.0','https://voicebosch.itch.io/mr-happy-announcer-audio-pack','https://creativecommons.org/licenses/by-sa/4.0/',[['Fight!','mr-happy-Fight.wav'],['Bonus Round','mr-happy-Bonus-Round.wav'],['Victory','mr-happy-Victory.wav']]],
  ['Arcade','Kenney','CC0 1.0','voiceover-pack-fighter-40-taunts','https://creativecommons.org/publicdomain/zero/1.0/',[['Round One','Arcade-Round-One.ogg'],['Fight!','Arcade-Fight.ogg'],['Flawless Victory','Arcade-Flawless-Victory.ogg']]],
  ['Arena','Alba MacKenna (commissioned by BePoGames)','CC BY 4.0','voice-pack%E2%94%82fighting-game-announcer','https://creativecommons.org/licenses/by/4.0/',[['Round One','Arena-Round_01.ogg'],['Fight!','Arena-Fight.ogg'],['Victory!','Arena-Victory.ogg'],['Bonus Round','Arena-Bonus_round.ogg']]],
  ['Energetic female','Aimee Smith (posted by WinterWalrus)','CC BY 4.0','announcer-voice-pack-fighting-female','https://creativecommons.org/licenses/by/4.0/',[['Round One','Female-Round-One.wav'],['Fight!','Female-Fight.wav'],['K.O.','Female-KO.wav']]],
  ['Cinematic','Wolfgang Wozniak (Ouren)','CC BY 3.0','male-fighting-announcer','https://creativecommons.org/licenses/by/3.0/',[['Fight!','Cinematic-Fight.wav'],['Fight! (alternate)','Cinematic-Fight-Alt.wav']]],
  ['Bonus-round reference','Tim Rockk','CC0 1.0','game-voice','https://creativecommons.org/publicdomain/zero/1.0/',[['Bonus Round','Bonus-Round-Reference.wav']]],
];
const $=id=>document.getElementById(id);
const player=new Audio();
let revision=0,finish;
const selected=new Set();
try{for(const name of JSON.parse(localStorage.getItem('ff-auditions')||'[]'))selected.add(name);}catch{}
function stop(){revision++;player.pause();finish?.();finish=null;}
async function play(samples){
  stop();
  const current=revision;
  try{
    for(const [phrase,file] of samples){
      if(current!==revision)return;
      $('status').textContent='Playing '+phrase;
      player.volume=Number($('volume').value)/100;
      player.src=file;
      await player.play();
      if(current!==revision)return;
      await new Promise((resolve,reject)=>{
        finish=resolve;
        player.onended=resolve;
        player.onerror=()=>reject(new Error('Playback failed'));
      });
    }
    if(current===revision)$('status').textContent='Playback finished.';
  }catch{if(current===revision)$('status').textContent='Could not play this recording.';}
}
function node(tag,text){const element=document.createElement(tag);element.textContent=text;return element;}
function button(text,action){const b=node('button',text);b.type='button';b.onclick=action;return b;}
for(const [style,actor,license,source,terms,samples] of voices){
  const card=node('article',''),credit=node('p',''),sourceLink=node('a',actor),licenseLink=node('a',license);
  sourceLink.href=source.startsWith('https://')?source:'https://opengameart.org/content/'+source;
  licenseLink.href=terms;
  credit.append(sourceLink,' · ',licenseLink);
  const label=node('label','Prefer this voice'),check=document.createElement('input');
  check.type='checkbox';check.checked=selected.has(style);
  check.onchange=()=>{if(check.checked)selected.add(style);else selected.delete(style);try{localStorage.setItem('ff-auditions',JSON.stringify([...selected]));}catch{}};
  label.prepend(check);
  card.append(node('h2',style),credit,label);
  if(style.startsWith('Dragon'))card.append(node('p','Original recordings by VoiceBosch. Finger Fight arcade and cinematic edits add compression and EQ. The cinematic edit also adds short spatial reflections. Both edits are CC BY-SA 4.0.'));
  if(samples.length)card.append(button('Play all',()=>play(samples)));
  else card.append(node('p','Listen on the creator’s pack page.'));
  const controls=node('div','');
  for(const sample of samples)controls.append(button(sample[0],()=>play([sample])));
  card.append(controls);
  $('voices').append(card);
}
$('volume').oninput=()=>{player.volume=Number($('volume').value)/100;};
$('stop').onclick=()=>{stop();$('status').textContent='Playback stopped.';};
$('copy').onclick=async()=>{
  const text='Finger Fight preferred voices: '+([...selected].join(', ')||'None selected');
  try{await navigator.clipboard.writeText(text);$('status').textContent='Selection copied.';}
  catch{$('feedback').hidden=false;$('feedback').value=text;$('feedback').select();}
};
