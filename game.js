(() => {
  const canvas = document.querySelector('#game-canvas');
  const ctx = canvas.getContext('2d');
  const overlay = document.querySelector('#game-overlay');
  const overlayCard = document.querySelector('#overlay-card');
  const $ = (s) => document.querySelector(s);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fmt = (n) => Math.floor(n).toString().padStart(6, '0');
  const tables = [
    {title:'MIDNIGHT CIRCUIT', kicker:'TABLE 01', type:'THE STARTER', goal:'CHARGE THE CORE', copy:'Hit the three orbit bumpers to awaken the reactor.', accent:'#8df4ca', glow:'#37bd9a'},
    {title:'GHOST FREQUENCY', kicker:'TABLE 02', type:'THE HAUNTED', goal:'BREAK THE SIGNAL', copy:'Tag each spectral node. The table gets faster from here.', accent:'#c8a4ff', glow:'#a46fff'},
    {title:'SOLAR FLARE', kicker:'TABLE 03', type:'THE FINALE', goal:'IGNITE THE SUN', copy:'Three more hits. Make this run one for the records.', accent:'#ffb463', glow:'#ff704f'}
  ];
  const upgradePool = [
    {name:'PHASE COIL', icon:'ϟ', desc:'Flippers launch the ball harder.', apply:()=>{run.power+=2.4;}},
    {name:'LUCKY BUMPER', icon:'✳', desc:'Bumper hits pay +250 points.', apply:()=>{run.bumperBonus+=250;}},
    {name:'CHROME PLATING', icon:'◈', desc:'One extra ball for the run.', apply:()=>{run.balls=Math.min(5,run.balls+1);}},
    {name:'MAGNETIC CORE', icon:'⊙', desc:'Pull the ball toward the table center.', apply:()=>{run.magnet=true;}},
    {name:'OVERCHARGE', icon:'⌁', desc:'All scores are worth 25% more.', apply:()=>{run.multiplier+=.25;}},
    {name:'SAFETY NET', icon:'⌄', desc:'The next drain is caught automatically.', apply:()=>{run.saves++;}}
  ];
  const run = {state:'title', table:0, score:0, balls:3, targets:[], relics:[], power:0, bumperBonus:0, multiplier:1, magnet:false, saves:0, best:Number(localStorage.getItem('neonDescentBest')||0), combo:0, shake:0, sound:true, lastTime:0, toastTime:0, popups:[], launched:false, chargeStarted:0};
  const ball = {x:523,y:770,vx:0,vy:0,r:9,trail:[]};
  const bumpers = [{x:190,y:252,r:33},{x:410,y:252,r:33},{x:300,y:380,r:36}];
  const PLUNGER_MIN_SPEED=11, PLUNGER_MAX_SPEED=20, PLUNGER_MAX_CHARGE=2000;
  const flippers = [{x:211,y:746,len:79,side:-1,angle:-.08,rest:-.08,flip:-.78},{x:389,y:746,len:79,side:1,angle:Math.PI+.08,rest:Math.PI+.08,flip:Math.PI+.78}];
  let keys={left:false,right:false,space:false};
  const keyboardFlippers={left:false,right:false};
  const pointerFlippers={left:new Set(),right:new Set()};
  let lastFrame=0; let ac=null;

  function syncFlippers(){keys.left=keyboardFlippers.left||pointerFlippers.left.size>0;keys.right=keyboardFlippers.right||pointerFlippers.right.size>0}
  function setPointerFlipper(side,id,pressed){if(pressed)pointerFlippers[side].add(id);else pointerFlippers[side].delete(id);syncFlippers()}
  function releasePointer(id){pointerFlippers.left.delete(id);pointerFlippers.right.delete(id);syncFlippers()}
  function table(){return tables[run.table]||tables[0]}
  function audio(freq=440,duration=.07,type='sine',vol=.035){if(!run.sound)return;try{ac ||= new(window.AudioContext||window.webkitAudioContext)();const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(vol,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+duration);o.connect(g);g.connect(ac.destination);o.start();o.stop(ac.currentTime+duration)}catch(e){}}
  function toast(text){const el=$('#toast');el.textContent=text;el.classList.add('show');run.toastTime=1.5}
  function showOverlay(html){overlayCard.innerHTML=html;overlay.classList.remove('hidden')}
  function hideOverlay(){overlay.classList.add('hidden')}
  function updateUI(){
    const t=table();document.documentElement.style.setProperty('--mint',t.accent);
    $('#table-title').textContent=t.title;$('#table-kicker').textContent=t.kicker;$('#table-type').textContent=t.type;
    $('#run-number').textContent=String(run.table+1).padStart(2,'0');$('#round-label').textContent=`0${run.table+1} / 03`;
    $('#objective-name').textContent=t.goal;$('#objective-copy').textContent=t.copy;
    $('#score-value').textContent=fmt(run.score);$('#best-value').textContent=fmt(run.best);
    $('#balls-value').textContent=Array.from({length:Math.max(0,run.balls)},()=> '●').join(' ')||'—';
    $('#progress-value').textContent=`${Math.min(100,Math.round(run.targets.length/3*100))}%`;
    $('#progress-bar').style.width=`${Math.min(100,run.targets.length/3*100)}%`;
    $('#objective-count').textContent=`${Math.min(3,run.targets.length)} / 3`;
    [...$('#objective-dots').children].forEach((d,i)=>d.classList.toggle('active',run.targets.includes(i)));
    $('#relic-count').textContent=String(run.relics.length).padStart(2,'0');
    $('#relic-list').innerHTML=run.relics.length?run.relics.map(r=>`<div class="relic-item"><span class="relic-icon">${r.icon}</span><span class="relic-text"><strong>${r.name}</strong><small>${r.desc}</small></span></div>`).join(''):'<div class="empty-relics">No relics yet. Survive the table.</div>';
  }
  function resetBall(){ball.x=523;ball.y=770;ball.vx=0;ball.vy=0;ball.trail=[];run.launched=false;run.chargeStarted=0}
  function chargeLevel(){return run.chargeStarted?clamp((performance.now()-run.chargeStarted)/PLUNGER_MAX_CHARGE,0,1):0}
  function beginCharge(){if(run.state==='playing'&&!run.launched&&!run.chargeStarted)run.chargeStarted=performance.now()||1}
  function releaseCharge(){if(run.chargeStarted){const charge=chargeLevel();run.chargeStarted=0;launch(charge)}}
  function startRun(){run.table=0;run.score=0;run.balls=3;run.targets=[];run.relics=[];run.power=0;run.bumperBonus=0;run.multiplier=1;run.magnet=false;run.saves=0;run.combo=0;run.state='playing';resetBall();updateUI();hideOverlay();toast('HOLD SPACE TO CHARGE — RELEASE TO LAUNCH');}
  function launch(charge=0){if(run.state!=='playing'||run.launched)return;const strength=PLUNGER_MIN_SPEED+(PLUNGER_MAX_SPEED-PLUNGER_MIN_SPEED)*clamp(charge,0,1);run.launched=true;ball.x=523;ball.vx=0;ball.vy=-strength;audio(220+strength*8,.12,'triangle');}
  function chooseUpgrades(){
    run.state='upgrade';run.launched=false;resetBall();
    if(run.table>=2){run.state='victory';showOverlay(`<div class="overlay-eyebrow">RUN COMPLETE · TABLE 03 CLEARED</div><h2>THE HOUSE<br>IS YOURS.</h2><p>You made it through all three tables. Final score: <b style="color:var(--mint)">${fmt(run.score)}</b></p><button class="primary-button" id="restart-button">RUN IT BACK&nbsp; ↗</button><div class="overlay-foot">YOUR BEST: ${fmt(run.best)}</div>`);$('#restart-button').onclick=startRun;return}
    const options=[...upgradePool].sort(()=>Math.random()-.5).slice(0,3);
    showOverlay(`<div class="overlay-eyebrow">TABLE ${String(run.table+1).padStart(2,'0')} CLEARED · PICK ONE</div><h2>CHOOSE YOUR<br>EDGE.</h2><p>The next table won't play fair. Take a relic before you drop in.</p><div class="overlay-grid">${options.map((o,i)=>`<button class="upgrade-option" data-upgrade="${i}"><span class="upgrade-icon">${o.icon}</span><strong>${o.name}</strong><small>${o.desc}</small></button>`).join('')}</div><div class="overlay-foot">ONE PICK. NO TAKEBACKS.</div>`);
    [...overlayCard.querySelectorAll('[data-upgrade]')].forEach((el,i)=>el.onclick=()=>{const choice=options[i];choice.apply();run.relics.push(choice);run.table++;run.targets=[];run.combo=0;run.state='playing';resetBall();updateUI();hideOverlay();toast(`${choice.name} ACQUIRED`);});updateUI();
  }
  function drain(){if(run.saves>0){run.saves--;ball.x=300;ball.y=690;ball.vx=0;ball.vy=-9;run.launched=true;toast('SAFETY NET — BALL SAVED');audio(660,.16,'sine');return}run.balls--;run.combo=0;updateUI();if(run.balls<=0){run.state='gameover';if(run.score>run.best){run.best=run.score;localStorage.setItem('neonDescentBest',run.best)}updateUI();showOverlay(`<div class="overlay-eyebrow">RUN ${run.score>=run.best?'ENDED':'OVER'} · TABLE ${String(run.table+1).padStart(2,'0')}</div><h2>THE HOUSE<br>WINS THIS TIME.</h2><p>You scored <b style="color:var(--mint)">${fmt(run.score)}</b>. The machines remember your best.</p><button class="primary-button" id="restart-button">START A NEW RUN&nbsp; ↗</button><div class="overlay-foot">PERSONAL BEST: ${fmt(run.best)}</div>`);$('#restart-button').onclick=startRun}else{resetBall();toast('BALL LOST — PRESS SPACE TO RELAUNCH');}}
  function addScore(amount,x=ball.x,y=ball.y,label=''){const value=Math.round(amount*run.multiplier);run.score+=value;run.combo++;run.popups.push({x,y,text:`+${value}${label?` ${label}`:''}`,life:1});if(run.score>run.best){run.best=run.score;localStorage.setItem('neonDescentBest',run.best)}updateUI()}
  function hitBumper(index){const b=bumpers[index],dx=ball.x-b.x,dy=ball.y-b.y,d=Math.hypot(dx,dy)||1;ball.x=b.x+dx/d*(b.r+ball.r+1);ball.y=b.y+dy/d*(b.r+ball.r+1);const speed=Math.max(9,Math.hypot(ball.vx,ball.vy));ball.vx=dx/d*speed*.75;ball.vy=dy/d*speed*.75-3.5;addScore(500+run.bumperBonus,b.x,b.y,'');audio(420+index*130,.1,'sine',.045);run.shake=4;if(!run.targets.includes(index)){run.targets.push(index);toast(`NODE ${index+1} CHARGED`);updateUI();if(run.targets.length>=3){addScore(1500,300,320,'CORE');setTimeout(()=>{if(run.state==='playing')chooseUpgrades()},650)}}}
  function collideFlipper(f,dt){const fx=f.x+Math.cos(f.angle)*f.len,fy=f.y+Math.sin(f.angle)*f.len;const dx=fx-f.x,dy=fy-f.y;const t=clamp(((ball.x-f.x)*dx+(ball.y-f.y)*dy)/(dx*dx+dy*dy),0,1);const px=f.x+dx*t,py=f.y+dy*t;let nx=ball.x-px,ny=ball.y-py;const d=Math.hypot(nx,ny);if(d<ball.r+9){if(d===0){nx=0;ny=-1}else{nx/=d;ny/=d}ball.x=px+nx*(ball.r+10);ball.y=py+ny*(ball.r+10);const speed=Math.hypot(ball.vx,ball.vy);ball.vy=-Math.max(11,Math.abs(ball.vy)*.8+8+run.power);ball.vx+=f.side===-1?2.2:-2.2;ball.vx+=f.side*0.9*t;ball.vx=clamp(ball.vx,-12,12);addScore(100+run.combo*10,px,py,'');audio(180,.06,'square',.025);}}
  function nudge(){if(run.state!=='playing'||!run.launched)return;ball.vx+= (Math.random()-.5)*3;ball.vy-=3.7;run.shake=7;audio(120,.1,'sawtooth',.03)}
  function step(dt){if(run.state!=='playing')return;dt=Math.min(dt,.032);if(!run.launched)return
    const fRate=Math.min(1,dt*15);flippers.forEach((f,i)=>{const active=i===0?keys.left:keys.right;f.angle+=((active?f.flip:f.rest)-f.angle)*fRate*1.7});
    if(run.magnet){ball.vx+=(300-ball.x)*.0004;ball.vx=clamp(ball.vx,-12,12)}
    ball.vy+=.22*dt*60;ball.vx*=.999;ball.x+=ball.vx*dt*60;ball.y+=ball.vy*dt*60;
    ball.trail.unshift({x:ball.x,y:ball.y});if(ball.trail.length>9)ball.trail.pop();
    if(ball.x<39+ball.r){ball.x=39+ball.r;ball.vx=Math.abs(ball.vx)*.82}
    if(ball.x>561-ball.r){ball.x=561-ball.r;ball.vx=-Math.abs(ball.vx)*.82}
    if(ball.y<42+ball.r){ball.y=42+ball.r;ball.vy=Math.abs(ball.vy)*.82}
    // Curved upper release: the vertical shaft exits through a sharp left hook.
    // The hook starts 4% down from the shaft top (149 + 638 * .04 = 174).
    const shaftTop=149,shaftBottom=790,curveStart=shaftTop+(shaftBottom-shaftTop)*.04;
    if(ball.y>curveStart&&ball.x>502&&ball.x<544){ball.x=523;ball.vx=0}
    if(ball.y<=curveStart+1 && ball.y>=curveStart-30 && ball.x>=455 && ball.x<=544){
      const t=clamp((curveStart-ball.y)/30,0,1);
      if(ball.x>465){ball.x=523+(t*t*-58)}
      if(t>.28){ball.vx-=.34*dt*60;ball.vx=clamp(ball.vx,-10,0)}
    }
    // Gentle side posts and the central drain guides.
    // The outer post stays in play; the right shooter shaft is deliberately obstacle-free.
    const p={x:78,y:688,r:13},dx=ball.x-p.x,dy=ball.y-p.y,d=Math.hypot(dx,dy);
    if(d<ball.r+p.r){ball.x=p.x+dx/d*(ball.r+p.r);ball.y=p.y+dy/d*(ball.r+p.r);ball.vx=dx/d*5;ball.vy=-7}
    bumpers.forEach((b,i)=>{const d=Math.hypot(ball.x-b.x,ball.y-b.y);if(d<ball.r+b.r)hitBumper(i)});
    flippers.forEach(f=>collideFlipper(f,dt));
    if(ball.y>862)drain();
  }
  function rr(x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r)}
  function line(x1,y1,x2,y2,color,width=1){ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
  function draw(){
    const t=table(),accent=t.accent;
    ctx.clearRect(0,0,600,850);

    // A warm, machined cabinet frames the dark glass playfield.
    const cabinet=ctx.createLinearGradient(0,0,600,850);
    cabinet.addColorStop(0,'#25302f');cabinet.addColorStop(.45,'#111c20');cabinet.addColorStop(1,'#20221e');
    ctx.fillStyle=cabinet;ctx.fillRect(0,0,600,850);
    ctx.fillStyle='#080d11';rr(23,22,554,806,20);ctx.fill();
    const brass=ctx.createLinearGradient(25,25,575,825);brass.addColorStop(0,'#b28c59');brass.addColorStop(.18,'#564632');brass.addColorStop(.72,'#302d25');brass.addColorStop(1,'#9c7547');
    ctx.strokeStyle=brass;ctx.lineWidth=5;rr(27,26,546,798,17);ctx.stroke();
    ctx.fillStyle='#101a1c';rr(38,38,524,774,12);ctx.fill();
    const felt=ctx.createLinearGradient(48,45,550,805);felt.addColorStop(0,'#193b38');felt.addColorStop(.48,'#102a2a');felt.addColorStop(1,'#10201f');
    ctx.fillStyle=felt;rr(44,44,512,760,9);ctx.fill();
    ctx.save();ctx.globalAlpha=.13;
    for(let y=58;y<795;y+=27)line(52,y,548,y,'#91c6a7',.55);
    ctx.restore();
    ctx.strokeStyle='#5c765d';ctx.lineWidth=2;rr(48,48,504,746,7);ctx.stroke();

    // Brass trim, corner screws and a compact backglass plaque.
    [[57,57],[543,57],[57,785],[543,785]].forEach(([x,y])=>{
      ctx.fillStyle='#c6a36b';ctx.beginPath();ctx.arc(x,y,3,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle='#493d2d';ctx.lineWidth=1;line(x-1.5,y,x+1.5,y,'#493d2d',1);
    });
    ctx.fillStyle='#0a1518';rr(142,62,316,67,7);ctx.fill();
    ctx.strokeStyle='#9a7950';ctx.lineWidth=1.5;rr(146,66,308,59,5);ctx.stroke();
    ctx.fillStyle=accent;ctx.textAlign='center';ctx.font='600 12px "DM Mono"';ctx.fillText('✦  '+t.title+'  ✦',300,91);
    ctx.fillStyle='#91a99a';ctx.font='8px "DM Mono"';ctx.fillText('NEON DESCENT   /   TABLE '+String(run.table+1).padStart(2,'0'),300,111);

    // Orbit rails frame the objective cluster without crossing the launch channel.
    ctx.save();ctx.lineCap='round';ctx.strokeStyle='#638c78';ctx.lineWidth=2;ctx.globalAlpha=.72;
    ctx.beginPath();ctx.moveTo(78,604);ctx.bezierCurveTo(64,436,82,210,185,151);ctx.stroke();
    ctx.beginPath();ctx.moveTo(482,604);ctx.bezierCurveTo(505,442,507,210,415,151);ctx.stroke();
    ctx.restore();
    [[190,158,-1],[410,158,1]].forEach(([x,y,s])=>{
      ctx.save();ctx.translate(x,y);ctx.rotate(s*-.45);ctx.fillStyle=accent;ctx.globalAlpha=.8;
      ctx.beginPath();ctx.moveTo(-6,-7);ctx.lineTo(7,0);ctx.lineTo(-6,7);ctx.closePath();ctx.fill();ctx.restore();
    });

    // Three illuminated objective inserts make the target order immediately legible.
    [230,300,370].forEach((x,i)=>{
      const lit=run.targets.includes(i);
      ctx.fillStyle=lit?'#183e35':'#0b191a';rr(x-25,174,50,21,7);ctx.fill();
      ctx.strokeStyle=lit?accent:'#527260';ctx.lineWidth=1.5;rr(x-25,174,50,21,7);ctx.stroke();
      ctx.fillStyle=lit?accent:'#9bb5a2';ctx.textAlign='center';ctx.font='500 8px "DM Mono"';ctx.fillText('NODE 0'+(i+1),x,188);
    });
    ctx.fillStyle='#8ea393';ctx.textAlign='center';ctx.font='7px "DM Mono"';ctx.fillText('CHARGE ALL THREE NODES',300,211);

    // Pop bumpers retain their original hitboxes and sit above the center lane.
    bumpers.forEach((b,i)=>{
      const charged=run.targets.includes(i),pulse=.5+.5*Math.sin(performance.now()/220+i*1.5);
      ctx.save();ctx.shadowColor=charged?accent:t.glow;ctx.shadowBlur=charged?20:8+pulse*5;
      ctx.fillStyle='#0a1719';ctx.beginPath();ctx.arc(b.x,b.y,b.r+8,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle=charged?accent:'#72977c';ctx.lineWidth=3;ctx.stroke();ctx.shadowBlur=0;
      const g=ctx.createRadialGradient(b.x-9,b.y-11,2,b.x,b.y,b.r);
      g.addColorStop(0,charged?'#edfff2':'#b0e6b8');g.addColorStop(.42,charged?'#55d5a1':'#478e70');g.addColorStop(1,'#173d39');
      ctx.fillStyle=g;ctx.beginPath();ctx.arc(b.x,b.y,b.r-4,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle=charged?'#f1fff2':'#a0d4a7';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(b.x,b.y,b.r-11,0,Math.PI*2);ctx.stroke();
      ctx.fillStyle='#f1f5df';ctx.textAlign='center';ctx.font='600 15px "Space Grotesk"';ctx.fillText(['I','II','III'][i],b.x,b.y+5);
      ctx.fillStyle=charged?accent:'#8ca894';ctx.font='6px "DM Mono"';ctx.fillText(charged?'CHARGED':'TARGET',b.x,b.y+19);ctx.restore();
    });

    // Inset lane markers and a restrained reactor seal add structure to the open center.
    ctx.save();ctx.globalAlpha=.42;ctx.setLineDash([3,7]);
    line(110,337,110,600,'#71947a',1);line(490,337,490,600,'#71947a',1);ctx.setLineDash([]);
    ctx.strokeStyle=accent;ctx.lineWidth=1;ctx.beginPath();ctx.arc(300,510,37,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.arc(300,510,29,0,Math.PI*2);ctx.stroke();
    ctx.restore();
    ctx.fillStyle='#9ab5a2';ctx.textAlign='center';ctx.font='7px "DM Mono"';ctx.fillText('REACTOR',300,508);
    ctx.fillStyle='#6f8b7a';ctx.font='6px "DM Mono"';ctx.fillText('CORE CHARGE',300,519);
    [[300,466],[300,554]].forEach(([x,y])=>{
      ctx.fillStyle='#6d9878';ctx.beginPath();ctx.arc(x,y,3,0,Math.PI*2);ctx.fill();
    });

    // Dedicated shooter lane with a sharp left-turning release horn beginning 4% down.
    ctx.fillStyle='#0b1719';ctx.fillRect(503,174,40,616);
    ctx.fillStyle='#28443b';ctx.fillRect(504,174,38,612);
    ctx.save();ctx.globalAlpha=.25;ctx.fillStyle='#8db696';ctx.fillRect(518,174,1,612);ctx.restore();
    line(502,174,502,790,'#b19a68',3);line(544,174,544,790,'#a88959',3);

    ctx.save();ctx.lineCap='round';ctx.strokeStyle='#a88959';ctx.lineWidth=3;
    ctx.beginPath();ctx.moveTo(544,174);ctx.bezierCurveTo(544,150,530,145,513,145);ctx.bezierCurveTo(493,145,478,158,467,174);ctx.stroke();
    ctx.strokeStyle='#6f8a70';ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(502,174);ctx.bezierCurveTo(502,157,492,151,476,151);ctx.stroke();
    ctx.restore();
    // The plunger hardware remains below the loaded ball, outside its upward path.
    ctx.fillStyle='#091114';rr(512,786,46,19,5);ctx.fill();
    ctx.strokeStyle='#967c55';ctx.lineWidth=2;rr(512,786,46,19,5);ctx.stroke();
    ctx.fillStyle=accent;rr(520,791,30,4,2);ctx.fill();
    if(!run.launched&&run.state==='playing'){
      const charge=chargeLevel();
      ctx.fillStyle='#b0c6aa';ctx.textAlign='center';ctx.font='6px "DM Mono"';ctx.fillText(run.chargeStarted?'RELEASE':'HOLD',523,757);
      ctx.fillStyle=accent;ctx.globalAlpha=.38+.62*charge;rr(520,790-charge*20,30,5+charge*20,2);ctx.fill();ctx.globalAlpha=1;
    }

    // Slings, inlanes and outlanes form a readable funnel into the drain.
    const kick=[89,639,178,683,103,704];
    ctx.fillStyle='#493a2b';ctx.strokeStyle='#d0a064';ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(kick[0],kick[1]);ctx.lineTo(kick[2],kick[3]);ctx.lineTo(kick[4],kick[5]);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle='#f0c886';ctx.textAlign='center';ctx.font='6px "DM Mono"';ctx.fillText('KICK',133,681);
    line(71,662,128,742,'#759277',3);
    line(127,742,211,746,'#809075',2);
    ctx.fillStyle='#0a1517';ctx.beginPath();ctx.moveTo(211,746);ctx.lineTo(244,778);ctx.lineTo(356,778);ctx.lineTo(389,746);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#a77b4f';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(255,782);ctx.quadraticCurveTo(300,798,345,782);ctx.stroke();
    ctx.fillStyle='#b18d63';ctx.textAlign='center';ctx.font='7px "DM Mono"';ctx.fillText('DRAIN',300,792);

    // The 79px flippers and their resting gap stay fixed to the physics anchors.
    flippers.forEach((f,i)=>{
      const ex=f.x+Math.cos(f.angle)*f.len,ey=f.y+Math.sin(f.angle)*f.len,active=i===0?keys.left:keys.right;
      ctx.save();ctx.lineCap='round';ctx.shadowColor=accent;ctx.shadowBlur=active?15:5;
      ctx.strokeStyle='#33291f';ctx.lineWidth=23;ctx.beginPath();ctx.moveTo(f.x,f.y);ctx.lineTo(ex,ey);ctx.stroke();
      ctx.strokeStyle=active?accent:'#d3a268';ctx.lineWidth=16;ctx.beginPath();ctx.moveTo(f.x,f.y);ctx.lineTo(ex,ey);ctx.stroke();
      ctx.shadowBlur=0;ctx.strokeStyle='#ffe0a6';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(f.x,f.y);ctx.lineTo(ex,ey);ctx.stroke();
      ctx.fillStyle='#e1b87a';ctx.beginPath();ctx.arc(f.x,f.y,11,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle='#fff0c4';ctx.lineWidth=1;ctx.stroke();ctx.restore();
    });

    // One outer slingshot post only: the right launch shaft has no obstacle.
    ctx.fillStyle='#b7905c';ctx.beginPath();ctx.arc(78,688,13,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#e6c48a';ctx.beginPath();ctx.arc(75,685,5,0,Math.PI*2);ctx.fill();

    if(!run.launched&&run.state==='playing'){
      ctx.save();ctx.setLineDash([4,6]);ctx.strokeStyle=accent;ctx.globalAlpha=.45;
      ctx.beginPath();ctx.moveTo(ball.x,ball.y-12);ctx.lineTo(490,535);ctx.stroke();ctx.restore();
    }
    ball.trail.forEach((p,i)=>{
      ctx.globalAlpha=(1-i/ball.trail.length)*.23;ctx.fillStyle='#d9fff2';
      ctx.beginPath();ctx.arc(p.x,p.y,ball.r*(1-i/ball.trail.length)*.75,0,Math.PI*2);ctx.fill();
    });ctx.globalAlpha=1;
    ctx.save();ctx.shadowColor='#eefff6';ctx.shadowBlur=14;
    const shine=ctx.createRadialGradient(ball.x-3,ball.y-4,1,ball.x,ball.y,ball.r+2);
    shine.addColorStop(0,'#fff');shine.addColorStop(.35,'#f0f5d9');shine.addColorStop(1,'#8ba9a6');
    ctx.fillStyle=shine;ctx.beginPath();ctx.arc(ball.x,ball.y,ball.r,0,Math.PI*2);ctx.fill();ctx.restore();
    run.popups.forEach(p=>{
      ctx.globalAlpha=clamp(p.life,0,1);ctx.fillStyle=accent;ctx.textAlign='center';ctx.font='bold 11px "DM Mono"';
      ctx.fillText(p.text,p.x,p.y-20-(1-p.life)*24);
    });ctx.globalAlpha=1;
    if(run.state==='playing'&&!run.launched){
      ctx.fillStyle='#fff';ctx.globalAlpha=.045+.025*Math.sin(performance.now()/280);
      ctx.beginPath();ctx.arc(ball.x,ball.y,20,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
    }
  }
  function frame(now){const dt=(now-lastFrame)/1000||0;lastFrame=now;step(dt);run.popups.forEach(p=>p.life-=dt);run.popups=run.popups.filter(p=>p.life>0);if(run.toastTime>0){run.toastTime-=dt;if(run.toastTime<=0)$('#toast').classList.remove('show')}run.shake=Math.max(0,run.shake-dt*20);if(run.shake>0){ctx.save();ctx.translate((Math.random()-.5)*run.shake,(Math.random()-.5)*run.shake);draw();ctx.restore()}else draw();requestAnimationFrame(frame)}

  function titleScreen(){run.state='title';updateUI();showOverlay(`<div class="overlay-eyebrow">INSERT COIN · BEGIN DESCENT</div><h2>THE MACHINE<br>IS HUNGRY.</h2><p>Three tables. One run. Build a broken pinball machine with every relic you find.</p><button class="primary-button" id="start-button">START YOUR RUN&nbsp; ↗</button><div class="overlay-foot">← → FLIPPERS &nbsp; · &nbsp; HOLD / RELEASE SPACE TO LAUNCH</div>`);$('#start-button').onclick=startRun;}
  titleScreen();requestAnimationFrame(frame);
  window.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','Space'].includes(e.code))e.preventDefault();if(e.code==='ArrowLeft'||e.code==='KeyA'){keyboardFlippers.left=true;syncFlippers()}if(e.code==='ArrowRight'||e.code==='KeyD'){keyboardFlippers.right=true;syncFlippers()}if(e.code==='Space'){keys.space=true;if(!e.repeat)beginCharge()}if(e.code==='ArrowUp'||e.code==='KeyW')nudge()});
  window.addEventListener('keyup',e=>{if(e.code==='ArrowLeft'||e.code==='KeyA'){keyboardFlippers.left=false;syncFlippers()}if(e.code==='ArrowRight'||e.code==='KeyD'){keyboardFlippers.right=false;syncFlippers()}if(e.code==='Space'){keys.space=false;releaseCharge()}});

  const canvasPointerStates=new Map();
  canvas.addEventListener('pointerdown',e=>{if(run.state!=='playing')return;canvas.setPointerCapture(e.pointerId);const rect=canvas.getBoundingClientRect(),x=(e.clientX-rect.left)/rect.width*600;if(!run.launched){if(x>470)beginCharge();else setPointerFlipper(x<300?'left':'right',`canvas:${e.pointerId}`,true);canvasPointerStates.set(e.pointerId,x);return}setPointerFlipper(x<300?'left':'right',`canvas:${e.pointerId}`,true);canvasPointerStates.set(e.pointerId,x)});
  canvas.addEventListener('pointermove',e=>{if(!canvasPointerStates.has(e.pointerId))return;const rect=canvas.getBoundingClientRect();const x=(e.clientX-rect.left)/rect.width*600;const oldSide=canvasPointerStates.get(e.pointerId)<300?'left':'right';const newSide=x<300?'left':'right';if(oldSide!==newSide){setPointerFlipper(oldSide,`canvas:${e.pointerId}`,false);setPointerFlipper(newSide,`canvas:${e.pointerId}`,true);canvasPointerStates.set(e.pointerId,x)}});
  function endCanvasPointer(e){releasePointer(`canvas:${e.pointerId}`);canvasPointerStates.delete(e.pointerId);if(!canvasPointerStates.size)releaseCharge()}
  canvas.addEventListener('pointerup',endCanvasPointer);canvas.addEventListener('pointercancel',endCanvasPointer);

  [['left','left-flipper'],['right','right-flipper']].forEach(([side,id])=>{const button=document.getElementById(id);if(!button)return;button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);setPointerFlipper(side,`button:${e.pointerId}`,true);button.classList.add('is-pressed')});const end=e=>{setPointerFlipper(side,`button:${e.pointerId}`,false);button.classList.remove('is-pressed');if(button.hasPointerCapture(e.pointerId))button.releasePointerCapture(e.pointerId)};button.addEventListener('pointerup',end);button.addEventListener('pointercancel',end);button.addEventListener('lostpointercapture',e=>{setPointerFlipper(side,`button:${e.pointerId}`,false);button.classList.remove('is-pressed')})});
  $('#sound-toggle').addEventListener('click',()=>{run.sound=!run.sound;$('#sound-toggle').innerHTML=run.sound?'◖)) <span>SOUND ON</span>':'◖)) <span>SOUND OFF</span>';if(run.sound)audio(520,.08)});
  updateUI();
})();
