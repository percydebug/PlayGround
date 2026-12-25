import * as CANNON from 'cannon-es';
const V = (x,y,z) => new CANNON.Vec3(x,y,z);
const mat = (friction=.12, restitution=.72) => new CANNON.Material({ friction, restitution });
export class PinballPhysics {
  constructor(onHit, onDrain) {
    this.world = new CANNON.World({ gravity: V(0,-17,0) }); this.world.allowSleep = false; this.world.broadphase = new CANNON.SAPBroadphase(this.world); this.world.solver.iterations = 12; this.world.solver.tolerance = .001;
    this.ballMat=mat(.03,.78); this.wallMat=mat(.16,.62); this.flipperMat=mat(.08,.9); this.sensorMat=mat(.01,1); this.onHit=onHit; this.onDrain=onDrain; this.balls=[]; this.targets=[]; this.bumpers=[]; this.flippers=[]; this.accumulator=0; this.launched=false; this.ready=true; this.drainNotified=false; this.charge=0; this.comboCooldown=0;
    this.world.addContactMaterial(new CANNON.ContactMaterial(this.ballMat,this.wallMat,{friction:.08,restitution:.68}));
    this.world.addContactMaterial(new CANNON.ContactMaterial(this.ballMat,this.flipperMat,{friction:.02,restitution:.88}));
    this.makeTable(); this.makeBall();
  }
  box(x,y,z,sx,sy,sz,material=this.wallMat,angle=0,type=CANNON.Body.STATIC,userData={}) {
    const b=new CANNON.Body({mass:type===CANNON.Body.DYNAMIC?1:0,type,material,shape:new CANNON.Box(V(sx/2,sy/2,sz/2))}); b.position.set(x,y,z); if(angle)b.quaternion.setFromAxisAngle(V(0,1,0),angle); b.userData=userData; this.world.addBody(b); return b;
  }
  makeTable() {
    this.box(0,-.48,0,10.8,.5,19.5,mat(.3,.05));
    this.box(-5,.1,0,.36,.8,19.2); this.box(5,.1,0,.36,.8,19.2); this.box(0,.1,-9.35,10,.8,.35); this.box(-2.65,.1,9.3,4.7,.8,.36); this.box(2.65,.1,9.3,4.7,.8,.36);
    this.box(-4.25,.25,4.4,.28,.72,9.7,this.wallMat); this.box(-3.35,.25,8,.24,.72,2.4,this.wallMat); // guarded outlane
    this.box(3.42,.25,8,.24,.72,2.4,this.wallMat); this.box(4.82,.25,0,.24,.72,19,this.wallMat);
    // Soft red slings and upper lane guides
    this.box(-3.05,.2,3.5,2,.55,.27,this.wallMat,.52); this.box(3.05,.2,3.5,2,.55,.27,this.wallMat,-.52);
    this.box(-2.25,.2,-6.3,4.2,.55,.24,this.wallMat,-.17); this.box(2.15,.2,-6.3,4.2,.55,.24,this.wallMat,.17);
    // Launcher lane is separated by a long rail with an opening at the top
    this.box(3.35,.25,3.05,.22,.72,11.9,this.wallMat); this.box(3.35,.25,-5.9,.22,.72,3.5,this.wallMat);
    // angled drain guards and inlane return lips
    this.box(-2.65,.2,7.45,2.8,.55,.24,this.wallMat,-.55); this.box(2.65,.2,7.45,2.8,.55,.24,this.wallMat,.55);
    // Static pegs form an upper shrine triangle.
    [[-2.45,-4.2],[0,-5.0],[2.45,-4.2],[-1.3,-1.6],[1.3,-1.6]].forEach(([x,z],i)=>this.addBumper(x,z,i===1?1.08:.9,i===1?'CROWN':'EMBER'));
    this.addTarget(-3.25,-2.7,'WISP'); this.addTarget(3.25,-2.7,'WISP'); this.addTarget(0,-2.7,'WISP');
    this.addTarget(-2.45,1.1,'IDOL'); this.addTarget(2.45,1.1,'IDOL'); this.addTarget(0,1.1,'BOSS');
    this.addTarget(0,-7.25,'SHRINE');
    this.addFlipper(-1.08,6.1,false); this.addFlipper(1.08,6.1,true);
  }
  addBumper(x,z,r,label) { const b=new CANNON.Body({mass:0,material:this.wallMat,shape:new CANNON.Sphere(r)}); b.position.set(x,.38,z); b.userData={kind:'bumper',label}; this.world.addBody(b); this.bumpers.push({body:b,x,z,r,label}); }
  addTarget(x,z,label) { const b=new CANNON.Body({mass:0,material:this.wallMat,shape:new CANNON.Sphere(.43)}); b.position.set(x,.34,z); b.userData={kind:'target',label,hitAt:0}; this.world.addBody(b); this.targets.push({body:b,x,z,label,hitAt:0}); }
  addFlipper(x,z,right) { const b=new CANNON.Body({mass:0,type:CANNON.Body.KINEMATIC,material:this.flipperMat,shape:new CANNON.Box(V(.91,.21,.22))}); b.position.set(x,.18,z); b.userData={kind:'flipper'}; this.world.addBody(b); this.flippers.push({body:b,x,z,right,angle:right?Math.PI:0,target:right?Math.PI:0}); }
  makeBall() { const body=new CANNON.Body({mass:1,material:this.ballMat,shape:new CANNON.Sphere(.27),linearDamping:.04,allowSleep:false}); body.position.set(4.1,.5,8.1); body.userData={kind:'ball',live:false}; body.collisionResponse=true; body.addEventListener('collide',e=>{const other=e.body?.userData;if(!other)return; if(other.kind==='bumper'){const d=body.position.vsub(e.body.position);d.y=0; if(d.length()<.01)d.set(0,0,1);d.normalize();body.velocity.x+=d.x*6;body.velocity.z+=d.z*6;this.onHit('bumper',other.label,body.velocity.length());} else if(other.kind==='target'){const now=performance.now();if(now-other.hitAt>650){other.hitAt=now;const d=body.position.vsub(e.body.position);d.y=0;if(d.length()<.01)d.set(0,0,1);d.normalize();body.velocity.x+=d.x*2;body.velocity.z+=d.z*2;this.onHit('target',other.label,body.velocity.length());}} else if(other.kind==='flipper'){this.onHit('flipper','snap',body.velocity.length());}}); this.world.addBody(body);this.balls.push(body);return body; }
  resetRun() { for(let i=0;i<this.balls.length;i++){const b=this.balls[i];b.position.set(i===0?4.1:0,i===0?.5:-3,i===0?8.1:0);b.velocity.set(0,0,0);b.angularVelocity.set(0,0,0);b.userData.live=false;}this.ready=true;this.launched=false;this.drainNotified=false;this.setFlippers(false,false); }
  launch(power) { const ball=this.balls[0]; if(!ball)return; if(this.ready){ball.position.set(4.1,.55,8.1);ball.velocity.set(0,0,0);ball.angularVelocity.set(0,0,0);this.ready=false;} const force=20+Math.min(power,1)*16;ball.userData.live=true;ball.velocity.set(-.25,1.5,-force);this.launched=true;this.drainNotified=false;this.onHit('launch','spring',force); }
  spawnMultiball() { const source=this.balls[0];if(!source)return;for(const [dx,dz] of [[-.42,.35],[.42,-.3]]){const b=this.makeBall();b.position.set(source.position.x+dx,.58,source.position.z+dz);b.velocity.set(source.velocity.x+dx*2,1.5,source.velocity.z-2);b.userData.live=true;}this.ready=false;this.launched=true;this.drainNotified=false; }
  setFlippers(left,right) { for(const f of this.flippers) f.target=f.right?(right?Math.PI-.65:Math.PI):(left?.65:0); }
  nudge(direction) { if(this.ready||!this.balls.length)return; const b=this.balls[0];b.velocity.x+=direction*2.5;b.velocity.y+=1.1; }
  step(dt) { const sub=Math.min(dt,.05);this.world.step(1/120,sub,8); for(const f of this.flippers){const delta=f.target-f.angle;f.angle+=delta*Math.min(1,dt*19);f.body.quaternion.setFromAxisAngle(V(0,1,0),f.angle);f.body.angularVelocity.set(0,(delta/dt)||0,0);f.body.aabbNeedsUpdate=true;} let drained=false;for(let i=0;i<this.balls.length;i++){const b=this.balls[i];if(!b.userData.live)continue;const speed=b.velocity.length();if(speed>25)b.velocity.scale(25/speed,b.velocity);if(b.position.y<-.8){b.position.y=.3;b.velocity.y=Math.abs(b.velocity.y)*.65;}if(b.position.z>9.2||b.position.x>5.6||b.position.x< -5.6){b.userData.live=false;b.position.set(4.1,-2,8.1);b.velocity.set(0,0,0);drained=true;if(i===0)this.ready=true;}}if(drained&&!this.balls.some(b=>b.userData.live)&&!this.drainNotified){this.drainNotified=true;this.ready=true;this.launched=false;this.balls[0].position.set(4.1,.5,8.1);this.onDrain();} }
}
