import './style.css';
import { RunState, upgradePool } from './state.js';
import { PinballPhysics } from './physics.js';
import { TableRenderer } from './renderer.js';
import { RitualAudio } from './audio.js';
import { GameUI } from './ui.js';

const state=new RunState();
const audio=new RitualAudio();
let ui,renderer,physics,last=performance.now(),tiltLock=0,roomLock=false,shakeUntil=0;
const rng=()=>{state.seed=(state.seed*1664525+1013904223)>>>0;return state.seed/4294967296;};
function showToast(text){ui?.updateToast(text);}
function addCombo(){state.combo=Math.min(12,state.combo+1);state.bestCombo=Math.max(state.bestCombo,state.combo);}
function completeRoom(){if(roomLock||!state.started)return;roomLock=true;state.paused=true;audio.success();showToast('SHRINE PACIFIED');state.addScore(1200+state.combo*100);state.completeRoom();ui.render();if(state.gameWon){ui.showWin();return;}ui.showUpgrade(pickUpgrades());}
function pickUpgrades(){const pool=upgradePool.filter(o=>!(o.id==='ball'&&state.upgrades.filter(x=>x==='ball').length>=2));const picks=[];while(picks.length<3&&pool.length){const i=Math.floor(rng()*pool.length);picks.push(pool.splice(i,1)[0]);}return picks;}
function handleHit(kind,label,speed){if(!state.started||state.paused)return;audio.hit(kind);if(kind==='bumper'){addCombo();const value=(label==='CROWN'?420:260)*(state.upgrades.includes('bumper')?2:1)+(state.combo-1)*35;state.addScore(value);const b=physics.bumpers.find(o=>o.label===label);if(b){b.body.userData.pulse=.3;renderer?.burst(b.x,b.z,label==='CROWN'?'#e6c96f':'#94c98a');}if(state.room.kind==='boss'&&state.upgrades.includes('orbit')&&state.hit(1))completeRoom();showToast(state.combo>2?`CHAIN x${state.combo}`:'EMBER +'+Math.round(value));}
  else if(kind==='target'){addCombo();const target=physics.targets.find(o=>o.label===label);if(target)renderer?.burst(target.x,target.z,label==='WISP'?'#a9dfbd':label==='BOSS'?'#e24e3f':'#e4c66e');let points=label==='BOSS'?620:360;if(state.upgrades.includes('orbit'))points*=1.5;state.addScore(points+(state.combo-1)*45);
    let counts=false;switch(state.room.kind){case 'souls':counts=label==='WISP';break;case 'hits':counts=label!=='BOSS';break;case 'shrines':counts=label==='SHRINE';break;case 'timer':counts=false;break;case 'boss':counts=true;break;}
    const amount=state.upgrades.includes('orbit')?2:1;if(counts&&state.hit(amount))completeRoom();else showToast(label==='WISP'?'SOUL FREED':label==='BOSS'?'THE KING STAGGERS':`${label} STRUCK`);
  }else if(kind==='flipper'){if(speed>8)audio.hit('flipper');}else if(kind==='launch'){showToast(speed>30?'FULL CHARGE':'SPRING LOADED');}}
physics=new PinballPhysics(handleHit,onDrain);
renderer=new TableRenderer(document.getElementById('scene'),physics);
function onDrain(){if(!state.started)return;audio.drain();state.drain();if(state.over){ui.render();ui.showGameOver();}else{showToast('BALL RETURNED · LAUNCH AGAIN');}ui.render();}
function startRun(){state.begin();physics.resetRun();roomLock=false;tiltLock=0;ui.render();showToast('THE SHRINE STIRS');}
function applyUpgrade(id){state.upgrades.push(id);if(id==='ball')state.balls++;if(id==='multiball')physics.spawnMultiball();if(id==='launch')physics.extraPower=1;if(id==='charge')physics.chargeBonus=1;state.paused=false;roomLock=false;ui.render();showToast(`${upgradePool.find(o=>o.id===id)?.name||id} CLAIMED`);}
ui=new GameUI(state,audio,{start:startRun,upgrade:applyUpgrade,pause:()=>{state.paused=true;},resume:()=>{state.paused=false;},launch:power=>{if(!state.started||state.paused||state.balls<=0)return;const charged=Math.min(1,power+(physics.chargeBonus||0)*.18);physics.launch(Math.min(1,charged+(physics.extraPower||0)*.12));},flippers:(l,r)=>physics.setFlippers(tiltLock>0?false:l,tiltLock>0?false:r),nudge:dir=>{if(!state.started||state.paused||tiltLock>0)return;state.tilt=Math.min(1.5,state.tilt+.28);physics.nudge(dir);if(state.tilt>=1.2){tiltLock=1.35;showToast('TILT WARNING — FLIPPERS LOCKED');}else showToast('NUDGE');}});
// Three upward nudges in a short window trigger a tilt lock, with gradual recovery.
let nudgeTimes=[];const originalNudge=ui.cb.nudge;ui.cb.nudge=dir=>{if(!state.started||state.paused||tiltLock>0)return;const now=performance.now();nudgeTimes=nudgeTimes.filter(t=>now-t<1800);nudgeTimes.push(now);state.tilt=Math.min(1.4,state.tilt+.23);physics.nudge(dir);if(nudgeTimes.length>=3){tiltLock=1.5;showToast('TILT — FLIPPERS LOCKED');}else showToast('NUDGE');};
window.addEventListener('keydown',e=>{if(e.key==='Escape')ui.togglePause();});
function frame(now){requestAnimationFrame(frame);const dt=Math.min((now-last)/1000,.05);last=now;if(state.started&&!state.paused){if(tiltLock>0)tiltLock=Math.max(0,tiltLock-dt);state.tilt=Math.max(0,state.tilt-dt*.085);if(state.room.kind==='timer'){state.roomClock+=dt;if(state.roomClock>=state.room.goal)completeRoom();}physics.step(dt);if(now-shakeUntil>0)document.getElementById('game').classList.remove('shake');}ui.render();}
requestAnimationFrame(frame);
ui.render();
