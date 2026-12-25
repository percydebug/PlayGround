const STORAGE = 'hollow-tilt-save-v1';
const rooms = [
  { title: 'BANISH THE WISPS', kind: 'souls', goal: 3, hazard: 'WISP' },
  { title: 'BREAK THE HORNED IDOLS', kind: 'hits', goal: 5, hazard: 'IDOL' },
  { title: 'LIGHT THE OLD SHRINES', kind: 'shrines', goal: 3, hazard: 'SHRINE' },
  { title: 'SURVIVE THE BLOOD MOON', kind: 'timer', goal: 45, hazard: 'MOON' },
  { title: 'UNSEAT THE BONE KING', kind: 'boss', goal: 8, hazard: 'BOSS' }
];
export class RunState {
  constructor() {
    this.saved = this.readSave(); this.runNo = 0; this.score = 0; this.balls = 3; this.roomIndex = 0; this.progress = 0; this.combo = 0; this.bestCombo = 0; this.tilt = 0; this.multiplier = 1; this.paused = false; this.started = false; this.over = false; this.upgrades = []; this.seed = 0; this.roomClock = 0; this.runLength = 8; this.roomPlan = [0,1,2,3,4]; this.gameWon = false;
  }
  readSave() { try { return JSON.parse(localStorage.getItem(STORAGE)) || { best: 0, currency: 0, runs: 0, history: [] }; } catch { return { best: 0, currency: 0, runs: 0, history: [] }; } }
  persist() { localStorage.setItem(STORAGE, JSON.stringify(this.saved)); }
  begin() { this.runNo++; this.score = 0; this.balls = 3; this.roomIndex = 0; this.progress = 0; this.combo = 0; this.tilt = 0; this.multiplier = 1; this.paused = false; this.started = true; this.over = false; this.upgrades = []; this.seed = (Date.now() ^ Math.floor(Math.random()*0xffffffff)) >>> 0; this.roomClock = 0; this.runLength=6+Math.floor(Math.random()*5);this.gameWon=false;const pool=[0,1,2,3];this.roomPlan=[];for(let i=0;i<this.runLength-1;i++)this.roomPlan.push(pool[Math.floor(Math.random()*pool.length)]);this.roomPlan.push(4); }
  get room() { return rooms[this.roomPlan[this.roomIndex] ?? 4]; }
  addScore(value) { this.score += Math.round(value * this.multiplier); }
  hit(amount=1) { this.progress = Math.min(this.room.goal, this.progress + amount); return this.progress >= this.room.goal; }
  completeRoom() { this.roomIndex++; this.progress = 0; this.roomClock = 0; this.combo = 0; this.saved.currency += 1; this.saved.best = Math.max(this.saved.best, this.score); this.saved.history.unshift({ score: this.score, room: this.roomIndex, time: Date.now() }); this.saved.history = this.saved.history.slice(0, 8);if(this.roomIndex>=this.runLength){this.gameWon=true;this.started=false;this.saved.runs++;}this.persist(); }
  drain() { this.balls--; this.combo = 0; if (this.balls <= 0) this.endRun(); }
  endRun() { this.over = true; this.started = false; this.saved.runs++; this.saved.currency += Math.max(1, Math.floor(this.roomIndex/2)); this.saved.best = Math.max(this.saved.best, this.score); this.saved.history.unshift({ score: this.score, room: this.roomIndex+1, time: Date.now() }); this.saved.history = this.saved.history.slice(0, 8); this.persist(); }
}
export const upgradePool = [
  { name: 'SOUL ORBIT', desc: 'Enemies take extra orbit damage', id: 'orbit' },
  { name: 'HEART OF OAK', desc: 'One extra ball in your sleeve', id: 'ball' },
  { name: 'GILDED BUMPERS', desc: 'Bumpers score twice as much', id: 'bumper' },
  { name: 'WITCHLIGHT', desc: 'A charged ball hits harder', id: 'charge' },
  { name: 'CHAIN REACTION', desc: 'Longer combo window', id: 'combo' },
  { name: 'SPRING-HEELED', desc: 'A mightier launch', id: 'launch' }
];
