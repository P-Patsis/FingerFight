import {SFX_LENGTHS} from './audio-generators.mjs';
const cue=(at,name,gain=1)=>({at,name,gain});const seq=(times,name,gain=1)=>times.map(t=>cue(t,name,gain));
const byKind={
 'stone-v1':[cue(0,'charge',.9),cue(600,'stomp',.75),cue(1030,'stoneform',.8),cue(1120,'rumble',.55),cue(1710,'stoneform',.55),cue(2500,'crack'),cue(2830,'shatter')],
 barrage:[...Array.from({length:6},(_,i)=>[cue(650+i*320,'rockwhoosh',.72),cue(930+i*320,'rockhit',.82)]).flat(),cue(2470,'rockwhoosh',.95),cue(2920,'rockheavy',1.1),cue(2950,'shatter',.55)],
 rockstar:[cue(350,'charge',.45),...Array.from({length:5},(_,i)=>[cue(850+480*i,'guitar'+(i+1),.98),cue(1330+480*i,'ampimpact',i===4?.65:.47)]).flat().filter(c=>c.at<3300),cue(2780,'rockheavy',.65)],
 bowling:[cue(170,'ballrelease',.45),cue(650,'rockwhoosh',.35),cue(1130,'ballrelease',.75),{...cue(1500,'rolling',.9),duration:850},cue(2270,'bowlinghit',1),cue(2650,'debris',.45)],
 quake:[cue(660,'stomp',1),cue(690,'quake',.88),cue(880,'crack',.65),...seq([1040,1230,1440,1680,1900,2120,2350],'debris',.47),cue(2100,'rumble',.52),cue(2580,'rockheavy',.75)],
 clumsy:[cue(250,'mechanical',.32),...seq([460,620,790,960,1120],'footstep',.85),cue(1250,'stumble',.95),cue(1280,'metalwhoosh',.75),cue(2030,'comicimpact',.95)],
 giant:[...Array.from({length:4},(_,i)=>[cue(680+i*500,'metalwhoosh',.48),cue(870+i*500,'heavysnip',.92),cue(925+i*500,'slice',.45)]).flat(),cue(2680,'confettipop',.6),cue(2850,'reassemble',.75)],
 boomerang:[cue(550,'metalwhoosh',.8),...seq([1050,1510,1970,2430],'spinwhoosh',.55),...seq([1150,1560,1970,2380],'heavysnip',.58),cue(2700,'returnwhoosh',.82),cue(3140,'metalsnap',.38)],
 haircut:[cue(120,'charge',.36),...seq([650,795,940,1085,1230,1375,1520,1665,1810,1955,2100,2245],'hairsnip',.92),...seq([1000,1650,2150],'hairfall',.62),cue(2300,'comicimpact',.55)],
 trap:[cue(550,'mechanical',.85),cue(1050,'mechanical',.65),cue(1550,'metalwhoosh',.48),cue(1940,'metalsnap',1),cue(1960,'confettipop',.98)],
 storm:[cue(400,'flutter',.7),cue(650,'paperwind',.76),...seq([760,1050,1360,1670,1980,2290],'flutter',.6),cue(1690,'paperwind',.92),cue(2550,'paperburst',.95)],
 gift:[cue(420,'flutter',.72),...seq([800,1110,1420,1730,2040],'wrap',.73),...seq([1080,1390,1700,2010,2360],'crease',.75),cue(2620,'ribbon',.95),cue(2950,'confettipop',.4)],
 airforce:[...Array.from({length:9},(_,i)=>[cue(480+i*160,'planeswoop',.44),cue(1030+i*160,'paperhit',.59)]).flat(),cue(2120,'planeswoop',.95),cue(2690,'paperheavy',1.05),cue(2740,'paperburst',.52)],
 origami:[cue(320,'flutter',.62),cue(550,'flatten',.85),...seq([900,1310,1660,2030,2450,2770],'paperfold',.88),cue(2910,'origamifinal',.75),cue(3320,'paperburst',.72)],
 newspaper:[cue(550,'flutter',.72),cue(1300,'newsrustle',.83),cue(1350,'newssting',.87),...seq([1350,1720,2060],'headlinetick',.65),cue(2010,'newsrustle',.68),cue(2620,'paperburst',1)]
};
const revised={
 bowling:[cue(170,'ballrelease',.35),cue(650,'rockwhoosh',.27),cue(1130,'ballrelease',.6),{...cue(1330,'laneroll',.92),duration:960},cue(2270,'pincrash',1.05),cue(2650,'debris',.25)],
 giant:[...Array.from({length:4},(_,i)=>[cue(680+i*500,'metalwhoosh',.35),cue(820+i*500,'scissorcut',1),cue(925+i*500,'scissorfine',.35)]).flat(),cue(2680,'confettipop',.6),cue(2850,'reassemble',.75)],
 storm:[cue(400,'paperfoley',.8),cue(650,'paperwindfoley',.75),...seq([760,1050,1360,1670,1980,2290],'paperfoley',.72),cue(1690,'paperwindfoley',.9),cue(2550,'papercrease',.9),cue(2590,'paperburst',.55)],
 gift:[cue(420,'paperfoley',.72),...seq([800,1110,1420,1730,2040],'paperfoley',.85),...seq([1080,1390,1700,2010,2360],'papercrease',.82),cue(2620,'ribbon',.95),cue(2950,'confettipop',.4)],
 airforce:[...Array.from({length:9},(_,i)=>[cue(480+i*160,'planepass',.48),cue(1030+i*160,'paperhit',.52)]).flat(),cue(2050,'planefinal',1),cue(2690,'paperheavy',1.05),cue(2740,'paperburst',.52)],
 origami:[cue(320,'paperfoley',.62),cue(550,'flatten',.85),...seq([900,1310,1660,2030,2450,2770],'papercrease',.88),cue(2910,'origamifinal',.75),cue(3320,'paperburst',.72)]
};
export function audioCuesFor(entry){let cues=(entry.audioRevision===2?revised[entry.kind]:null)||byKind[entry.kind];if(!cues)throw Error('Missing audio cues '+entry.kind);if(entry.kind==='origami'){const flourish=entry.variant==='frog'?cue(2910,'comicimpact',.46):entry.variant==='flower'?cue(2910,'ribbon',.57):cue(2910,'flutter',.52);cues=[...cues,flourish];}return cues.filter(c=>c.at<entry.duration).sort((a,b)=>a.at-b.at).map(c=>({...c,duration:Math.min(c.duration??Math.round(SFX_LENGTHS[c.name]*1000),entry.duration-c.at)}));}
