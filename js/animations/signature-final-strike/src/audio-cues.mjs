import {SFX_LENGTHS} from './audio-generators.mjs';
// Cue positions are tied to visual contacts and key choreography beats.
const cues={
 meteor:[[0,'charge',.5],[.21,'meteorEntry',.9],[.59,'meteorCrash',1.12],[.65,'shatter',.65]],
 mummy:[[.08,'clothRoll',.72],...[.18,.29,.40,.51,.62].map(q=>[q,'clothRoll',.78]),[.67,'clothTug',.85],[.82,'clothRelease',1]],
 phantom:[[.015,'katanaDraw',.78],[.040,'katanaSwoosh',1],[.70,'katanaRing',.85]],
 press:[[.10,'pressMotor',.7],[.29,'pressMotor',.62],[.49,'pressClang',1.1],[.53,'comicimpact',.55],[.71,'pressMotor',.45]],
 rocket:[[.14,'mechanical',.5],[.28,'clothTug',.65],[.40,'rocketIgnition',.9],[.46,'rocketJet',1],[.74,'rocketJet',.58]],
 ice:[[.12,'iceGrow',.8],[.34,'iceGrow',.78],[.52,'iceGrow',.65],[.70,'crack',.6],[.74,'iceBreak',1],[.76,'shatter',.55]],
 wind:[[.12,'tornadoWind',.85],[.39,'tornadoWind',1],[.66,'tornadoWind',.85],[.78,'returnwhoosh',.68]],
 bubble:[[.12,'bubbleInflate',.8],[.32,'bubbleInflate',.65],[.48,'bubbleInflate',.8],[.68,'bubblePop',.45],[.87,'bubblePop',1]],
 hammer:[[.10,'hammerSwing',.6],[.29,'hammerSwing',.9],[.57,'hammerThump',.8],[.60,'hammerBong',1.15],[.69,'birdChirp',.72],[.77,'birdChirp',.65],[.86,'birdChirp',.6]],
 ufo:[[.04,'ufoLift',.64],[.22,'ufoBeam',.9],[.48,'ufoBeam',.68],[.73,'ufoLift',.88]],
 ufolaser:[[.12,'ufoLift',.55],[.30,'ufoLaserCharge',.9],[.62,'ufoLaser',1],[.73,'iceBreak',.85]],
 gift:[[.10,'boxDrop',.95],[.34,'paperfoley',.7],[.48,'giftClose',.85],[.63,'ribbon',.8],[.84,'confettipop',.8]],
 portal:[[.10,'portalOpen',.9],[.33,'portalSuck',1],[.58,'portalSuck',.85],[.79,'bubblePop',.7]],
 giantstep:[[.10,'charge',.55],[.42,'hammerSwing',.75],[.67,'footstep',.8],[.75,'hammerThump',1.1],[.80,'comicimpact',.55]],
 glove:[[.12,'gloveSpring',.85],[.42,'gloveSpring',.6],[.70,'glovePunch',1.1],[.76,'returnwhoosh',.75]],
 elastic:[[.16,'elasticStretch',.8],[.42,'elasticStretch',1],[.60,'elasticSnap',1.05],[.72,'elasticLaunch',.9]],
 orchestra:[[.12,'orchestraRise',.8],[.36,'orchestraRise',1],[.65,'cymbalCrash',1.1],[.72,'finalHit',.7]],
 piano:[[.12,'pianoFall',.7],[.35,'pianoFall',1],[.58,'pianoCrash',1.1],[.90,'pianoKey',.8]],
 aircombo:[[.12,'airComboWhoosh',.75],[.23,'airComboHit',.85],[.34,'airComboWhoosh',.8],[.42,'airComboHit',.9],[.52,'airComboWhoosh',.85],[.60,'airComboHit',.9],[.68,'airComboWhoosh',.95],[.75,'airComboHit',.95],[.83,'airComboFinal',1.1]],
 arc:[[.10,'arcCharge',.8],[.34,'arcCharge',1],[.57,'arcRelease',1],[.79,'arcImpact',1.1]],
 shuriken:[[.12,'shurikenThrow',.8],[.25,'shurikenSpin',.6],[.38,'shurikenImpact',.8],[.50,'shurikenThrow',.8],[.63,'shurikenImpact',.85],[.74,'shurikenThrow',1],[.82,'shurikenImpact',1]],
 ghost:[[.12,'ghostSummon',.9],[.55,'ghostMove',.65],[.78,'ghostMove',.75]]
};
// Revised choreography uses the existing generated audio files at the new contact beats.
const r2={
 phantom:[[.13281,'katanaDraw',.78],[.14469,'katanaSwoosh',1],[.15625,'katanaRing',.7],[.511,'katanaRing',.5]],
 rocket:cues.rocket,ice:[[.10,'iceGrow',.65],[.28,'iceGrow',.8],[.48,'iceGrow',.65],[.64,'crack',.6],[.70,'iceBreak',1],[.75,'shatter',.55]],
 wind:cues.wind,bubble:[[.10,'bubbleInflate',.55],[.28,'bubbleInflate',.62],[.43,'bubbleInflate',.65],[.64,'bubbleInflate',.85],[.83,'returnwhoosh',.44]],
 hammer:[[.09,'hammerSwing',.6],[.30,'hammerSwing',.9],[.55,'hammerThump',.8],[.55,'hammerBong',1.15],[.67,'birdChirp',.72],[.77,'birdChirp',.65],[.88,'birdChirp',.6]],
 ufo:cues.ufo,gift:[[.12,'boxDrop',.95],[.40,'paperfoley',.7],[.46,'giftClose',.85],[.66,'ribbon',.8],[.84,'confettipop',.8]],portal:cues.portal,giantstep:cues.giantstep,glove:cues.glove,elastic:cues.elastic,orchestra:[[.12,'orchestraRise',.8],[.36,'orchestraRise',1],[.68,'cymbalCrash',1.1],[.72,'finalHit',.7]],piano:cues.piano,
 aircombo:[[.15,'airComboWhoosh',.75],...[.23,.35,.46,.57].flatMap(b=>[[b-.04,'airComboWhoosh',.55],[b,'airComboHit',.85]]),[.68,'airComboWhoosh',.85],[.72,'airComboFinal',1.1]],arc:cues.arc,shuriken:[[.18,'shurikenThrow',.8],[.28,'shurikenImpact',.8],[.34,'shurikenThrow',.8],[.44,'shurikenImpact',.8],[.50,'shurikenThrow',.8],[.60,'shurikenImpact',.8],[.65,'shurikenThrow',1],[.78,'shurikenImpact',1]],ghost:[[.10,'ghostSummon',.9],[.50,'ghostMove',.7]]};
const r3={phantom:[[900/3650,'katanaDraw',.78],[938/3650,'katanaSwoosh',1],[975/3650,'katanaRing',.85],[2085/3650,'katanaRing',.7]]};
const r4={glove:[[.12,'gloveSpring',.7],[.35,'springBoing',.9],[.395,'glovePunch',1.1],[.46,'springBoing',.72]],elastic:[[.14,'elasticStretch',.45],[.36,'elasticStretch',.9],[.49,'elasticStretch',.72],[.64,'elasticSnap',1],[.675,'elasticLaunch',.9]],piano:[[.10,'pianoFall',.5],[.33,'pianoCrash',1.1],[.56,'pianoMelody',.92]],aircombo:[[.12,'airComboWhoosh',.6],...[.24,.35,.445,.53,.60,.66,.715,.765,.81,.85].flatMap((b,i)=>[[b-.022,'airComboWhoosh',.30],[b,i===9?'airComboFinal':'airComboHit',i===9?1.1:.76]])],shuriken:[...[.19,.36,.50,.56,.615,.665,.71,.75,.79].flatMap((b,i)=>[[b,'shurikenThrow',.6],[b+(i<2?.12:.09),'shurikenImpact',i===8?1:.62]])]};
export function audioCuesFor(e){const rows=(e.revisionP04R4&&r4[e.kind])||(e.revisionP04R3?r3:e.revisionP04R2?r2:cues)[e.kind];if(!rows)throw new Error('Missing audio cue definition for '+e.kind);return rows.map(([q,name,gain])=>{const at=Math.round(q*e.duration);return Object.freeze({at,name,gain,duration:Math.min(Math.round(SFX_LENGTHS[name]*1000),e.duration-at)});}).sort((a,b)=>a.at-b.at);}
