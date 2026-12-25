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
    // The plunger sends the ball straight up the walled shaft; the only lateral turn is the top release curve.
    if(ball.y>190&&ball.x>500&&ball.x<544){ball.x=523;ball.vx=0}
    if(ball.y<=190&&ball.y>145&&ball.x>460&&ball.x<544){
      const t=clamp((190-ball.y)/45,0,1);
      ball.x=523-53*t*t;
      ball.vx=-Math.min(10,Math.max(2,Math.abs(ball.vy)*.3));
    }
    // Gentle side posts and the central drain guides.
    for(const p of [{x:78,y:688,r:13},{x:522,y:688,r:13}]){const dx=ball.x-p.x,dy=ball.y-p.y,d=Math.hypot(dx,dy);if(d<ball.r+p.r){ball.x=p.x+dx/d*(ball.r+p.r);ball.y=p.y+dy/d*(ball.r+p.r);ball.vx=dx/d*5;ball.vy=-7}}
    bumpers.forEach((b,i)=>{const d=Math.hypot(ball.x-b.x,ball.y-b.y);if(d<ball.r+b.r)hitBumper(i)});
    flippers.forEach(f=>collideFlipper(f,dt));
    if(ball.y>862)drain();
  }
  function rr(x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r)}
  function line(x1,y1,x2,y2,color,width=1){ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
  function draw(){
    const t=table(),accent=t.accent;ctx.clearRect(0,0,600,850);
    // lacquered cabinet and inset playfield
    const bg=ctx.createLinearGradient(0,0,600,850);bg.addColorStop(0,'#18232b');bg.addColorStop(.48,'#10201f');bg.addColorStop(1,'#11171f');ctx.fillStyle=bg;ctx.fillRect(0,0,600,850);
    ctx.fillStyle='#090e14';rr(24,25,552,800,18);ctx.fill();ctx.strokeStyle='#8c7658';ctx.lineWidth=3;ctx.stroke();
    ctx.fillStyle='#142326';rr(38,39,524,772,13);ctx.fill();
    const felt=ctx.createLinearGradient(40,40,540,810);felt.addColorStop(0,'#17302e');felt.addColorStop(.55,'#142823');felt.addColorStop(1,'#10201e');ctx.fillStyle=felt;rr(43,44,514,760,11);ctx.fill();
    // ambient pinstripes
    ctx.save();ctx.globalAlpha=.12;for(let y=75;y<780;y+=28){line(55,y,545,y,'#7faaa0',.5)}ctx.restore();
    // cabinet rails / top ornament
    ctx.strokeStyle='#55715e';ctx.lineWidth=2;rr(48,48,504,746,8);ctx.stroke();
    ctx.fillStyle='#0b1419';rr(154,65,292,62,5);ctx.fill();ctx.strokeStyle='#587866';ctx.lineWidth=1;ctx.stroke();
    ctx.fillStyle=accent;ctx.font='500 11px "DM Mono"';ctx.textAlign='center';ctx.fillText('✦   '+t.title+'   ✦',300,91);
    ctx.fillStyle='#718f80';ctx.font='8px "DM Mono"';ctx.fillText('NEON DESCENT  /  TABLE '+String(run.table+1).padStart(2,'0'),300,111);
    // orbit lanes and scoring arrows
    ctx.save();ctx.strokeStyle='#628773';ctx.lineWidth=2;ctx.globalAlpha=.75;
    ctx.beginPath();ctx.moveTo(79,530);ctx.bezierCurveTo(68,414,88,190,190,155);ctx.stroke();
    ctx.beginPath();ctx.moveTo(521,530);ctx.bezierCurveTo(532,414,512,190,410,155);ctx.stroke();
    ctx.restore();
    [[190,160,-1],[410,160,1]].forEach(([x,y,s])=>{ctx.save();ctx.translate(x,y);ctx.rotate(s*-.45);ctx.fillStyle='#98cda8';ctx.globalAlpha=.72;ctx.beginPath();ctx.moveTo(-6,-7);ctx.lineTo(7,0);ctx.lineTo(-6,7);ctx.closePath();ctx.fill();ctx.restore()});
    // pop bumper trio
    bumpers.forEach((b,i)=>{
      const charged=run.targets.includes(i),pulse=.5+.5*Math.sin(performance.now()/220+i*1.5);ctx.save();ctx.shadowColor=charged?accent:t.glow;ctx.shadowBlur=charged?19:8+pulse*5;
      ctx.fillStyle='#101a20';ctx.beginPath();ctx.arc(b.x,b.y,b.r+7,0,Math.PI*2);ctx.fill();ctx.strokeStyle=charged?accent:'#618c78';ctx.lineWidth=3;ctx.stroke();ctx.shadowBlur=0;
      const g=ctx.createRadialGradient(b.x-8,b.y-10,2,b.x,b.y,b.r);g.addColorStop(0,charged?'#d9fff0':'#7dcaa6');g.addColorStop(.45,charged?'#48c99c':'#347c68');g.addColorStop(1,'#183b38');ctx.fillStyle=g;ctx.beginPath();ctx.arc(b.x,b.y,b.r-4,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle=charged?'#effff3':'#8ed9b0';ctx.lineWidth=1;ctx.beginPath();ctx.arc(b.x,b.y,b.r-10,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#eef8e9';ctx.textAlign='center';ctx.font='bold 15px "Space Grotesk"';ctx.fillText(['I','II','III'][i],b.x,b.y+5);ctx.restore();
    });
    // bonus rollover lanes
    [230,300,370].forEach((x,i)=>{ctx.fillStyle=run.targets.includes(i)?accent:'#1c302b';rr(x-23,178,46,20,8);ctx.fill();ctx.strokeStyle='#658b70';ctx.lineWidth=1;ctx.stroke();ctx.fillStyle='#c8dbc7';ctx.textAlign='center';ctx.font='8px "DM Mono"';ctx.fillText(['A','B','C'][i],x,191)});
    // center reactor and guide arrows
    ctx.save();ctx.strokeStyle=accent;ctx.globalAlpha=.45;ctx.lineWidth=1;ctx.beginPath();ctx.arc(300,510,38,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.arc(300,510,29,0,Math.PI*2);ctx.stroke();ctx.restore();
    ctx.fillStyle='#91b5a1';ctx.textAlign='center';ctx.font='8px "DM Mono"';ctx.fillText('REACTOR',300,513);
    // shooter lane and divider
    ctx.fillStyle='#0d1719';rr(502,148,42,642,15);ctx.fill();ctx.strokeStyle='#65806c';ctx.lineWidth=2;ctx.stroke();
    // Solid rails keep the ball in a vertical launch shaft.
    line(502,150,502,790,'#9a9d70',4);line(544,150,544,790,'#758568',4);
    line(500,771,500,790,'#89917c',2);
    ctx.save();ctx.strokeStyle='#a9c0a5';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(502,545);ctx.bezierCurveTo(502,518,520,505,535,505);ctx.stroke();ctx.restore();
    // Plunger mechanism below the loaded ball.
    ctx.fillStyle='#0a1115';rr(513,786,44,18,5);ctx.fill();ctx.strokeStyle='#758568';ctx.lineWidth=2;ctx.stroke();
    ctx.fillStyle=accent;rr(520,790,30,5,2);ctx.fill();
    if(!run.launched&&run.state==='playing'){
      const charge=chargeLevel();ctx.fillStyle='#5c7565';ctx.textAlign='center';ctx.font='6px "DM Mono"';ctx.fillText(run.chargeStarted?'RELEASE':'HOLD',523,775);
      ctx.fillStyle=accent;ctx.globalAlpha=.38+.62*charge;rr(520,790-charge*20,30,5+charge*20,2);ctx.fill();ctx.globalAlpha=1;
    }
    ctx.fillStyle='#5c7565';ctx.textAlign='center';ctx.font='7px "DM Mono"';ctx.save();ctx.translate(523,425);ctx.rotate(Math.PI/2);ctx.fillText('PLUNGER LANE',0,0);ctx.restore();
    // slingshot triangles
    ctx.fillStyle='#593f31';ctx.strokeStyle='#cf9d5a';ctx.lineWidth=2;
    [[90,639,179,683,103,704],[510,639,421,683,497,704]].forEach(p=>{ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(p[2],p[3]);ctx.lineTo(p[4],p[5]);ctx.closePath();ctx.fill();ctx.stroke()});
    ctx.fillStyle='#ffcf88';ctx.font='7px "DM Mono"';ctx.textAlign='center';ctx.fillText('KICK',133,681);ctx.fillText('KICK',467,681);
    // inlane/outlane guide lines
    line(71,662,128,742,'#5f806d',3);line(529,662,472,742,'#5f806d',3);line(127,742,211,746,'#657b68',2);line(473,742,389,746,'#657b68',2);
    // drain channel
    ctx.fillStyle='#0b1417';ctx.beginPath();ctx.moveTo(211,746);ctx.lineTo(244,778);ctx.lineTo(356,778);ctx.lineTo(389,746);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#b07b48';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(255,782);ctx.quadraticCurveTo(300,799,345,782);ctx.stroke();
    ctx.fillStyle='#9d7954';ctx.font='7px "DM Mono"';ctx.fillText('DRAIN',300,792);
    // flippers: swept brass bodies, reactive glow
    flippers.forEach((f,i)=>{const ex=f.x+Math.cos(f.angle)*f.len,ey=f.y+Math.sin(f.angle)*f.len;ctx.save();ctx.lineCap='round';ctx.shadowColor=accent;ctx.shadowBlur=(i===0?keys.left:keys.right)?14:5;ctx.strokeStyle='#3b2e24';ctx.lineWidth=23;ctx.beginPath();ctx.moveTo(f.x,f.y);ctx.lineTo(ex,ey);ctx.stroke();ctx.strokeStyle=(i===0?keys.left:keys.right)?accent:'#d5a064';ctx.lineWidth=16;ctx.beginPath();ctx.moveTo(f.x,f.y);ctx.lineTo(ex,ey);ctx.stroke();ctx.shadowBlur=0;ctx.strokeStyle='#ffe0a8';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(f.x,f.y);ctx.lineTo(ex,ey);ctx.stroke();ctx.fillStyle='#e0b77e';ctx.beginPath();ctx.arc(f.x,f.y,11,0,Math.PI*2);ctx.fill();ctx.restore()});
    // side bumper posts
    [{x:78,y:688},{x:522,y:688}].forEach(p=>{ctx.fillStyle='#b7905c';ctx.beginPath();ctx.arc(p.x,p.y,13,0,Math.PI*2);ctx.fill();ctx.fillStyle='#e6c48a';ctx.beginPath();ctx.arc(p.x-3,p.y-3,5,0,Math.PI*2);ctx.fill()});
    // launch guide when waiting
    if(!run.launched&&run.state==='playing'){ctx.save();ctx.setLineDash([4,6]);ctx.strokeStyle=accent;ctx.globalAlpha=.5;ctx.beginPath();ctx.moveTo(ball.x,ball.y-12);ctx.lineTo(490,535);ctx.stroke();ctx.restore()}
    // ball tail and chrome orb
    ball.trail.forEach((p,i)=>{ctx.globalAlpha=(1-i/ball.trail.length)*.23;ctx.fillStyle='#d9fff2';ctx.beginPath();ctx.arc(p.x,p.y,ball.r*(1-i/ball.trail.length)*.75,0,Math.PI*2);ctx.fill()});ctx.globalAlpha=1;
    ctx.save();ctx.shadowColor='#eefff6';ctx.shadowBlur=14;const shine=ctx.createRadialGradient(ball.x-3,ball.y-4,1,ball.x,ball.y,ball.r+2);shine.addColorStop(0,'#fff');shine.addColorStop(.35,'#f0f5d9');shine.addColorStop(1,'#8ba9a6');ctx.fillStyle=shine;ctx.beginPath();ctx.arc(ball.x,ball.y,ball.r,0,Math.PI*2);ctx.fill();ctx.restore();
    // score sparks and points
    run.popups.forEach(p=>{ctx.globalAlpha=clamp(p.life,0,1);ctx.fillStyle=accent;ctx.textAlign='center';ctx.font='bold 11px "DM Mono"';ctx.fillText(p.text,p.x,p.y-20-(1-p.life)*24)});ctx.globalAlpha=1;
    // table lit state
    if(run.state==='playing'&&!run.launched){ctx.fillStyle='#ffffff';ctx.globalAlpha=.045+.025*Math.sin(performance.now()/280);ctx.beginPath();ctx.arc(ball.x,ball.y,20,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1}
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
