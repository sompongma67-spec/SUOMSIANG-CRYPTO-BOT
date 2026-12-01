import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/* ============ SUOMSINGCRYPTO-GTA : GTA Thailand 3D ============
   Self-contained build (three.js is bundled, no CDN). Source: src/game.src.js
   Rebuild: npm i three esbuild && npx esbuild src/game.src.js --bundle --minify --outfile=game.bundle.js */
const $=s=>document.querySelector(s),clamp=THREE.MathUtils.clamp;
const R=52,HALF=8,KMAX=6,LIM=330,COARSE=matchMedia('(pointer:coarse)').matches;
let seed=1337;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
const wrapA=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a};
const SAVE='suomsiang_gta_v2';
let save={cash:2500,mission:0,house:false};try{Object.assign(save,JSON.parse(localStorage.getItem(SAVE)||'{}'))}catch(e){}
const persist=()=>{try{localStorage.setItem(SAVE,JSON.stringify({cash,mission:missionIndex,house}))}catch(e){}};

/* ---------- renderer / scene ---------- */
const scene=new THREE.Scene();scene.background=new THREE.Color(0x91b7c9);scene.fog=new THREE.Fog(0x91b7c9,110,500);
const camera=new THREE.PerspectiveCamera(66,innerWidth/innerHeight,.3,700);
const renderer=new THREE.WebGLRenderer({antialias:!COARSE,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio||1,COARSE?1.3:1.6));renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;
$('#game').appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xd9efff,0x58604c,1.6));
const sun=new THREE.DirectionalLight(0xffe3bd,2.4);sun.castShadow=true;sun.shadow.mapSize.set(COARSE?1024:2048,COARSE?1024:2048);
Object.assign(sun.shadow.camera,{left:-80,right:80,top:80,bottom:-80,near:10,far:400});sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.0004;scene.add(sun,sun.target);

const M=(c,o={})=>new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.85},o));
const asphalt=M(0x30383d),concrete=M(0x9a9b94),grass=M(0x4f6d49),parkMat=M(0x5c8552),glass=M(0x78a5b6,{roughness:.2,metalness:.2}),gold=M(0xf4bd45),dark=M(0x17232a),roofMat=M(0x586970);
function mesh(parent,geo,mat,x=0,y=0,z=0,shadow=true){const o=new THREE.Mesh(geo,mat);o.position.set(x,y,z);o.castShadow=shadow;o.receiveShadow=true;parent.add(o);return o}
const box=(p,x,y,z,w,h,d,m,s=true)=>mesh(p,new THREE.BoxGeometry(w,h,d),m,x,y,z,s);
const cyl=(p,x,y,z,r,h,m)=>mesh(p,new THREE.CylinderGeometry(r,r,h,12),m,x,y,z);

/* ---------- city: roads, blocks, buildings (merged for speed) ---------- */
const solids=[]; // static colliders {x,z,hw,hd}
const ground=mesh(scene,new THREE.PlaneGeometry(1400,1400),grass,0,-.02,0,false);ground.rotation.x=-Math.PI/2;
for(let k=-KMAX;k<=KMAX;k++){const p=k*R;
  const a=mesh(scene,new THREE.PlaneGeometry(2*LIM+40,HALF*2),asphalt,0,.01,p,false);a.rotation.x=-Math.PI/2;
  const b=mesh(scene,new THREE.PlaneGeometry(HALF*2,2*LIM+40),asphalt,p,.012,0,false);b.rotation.x=-Math.PI/2}
{const d=[];for(let k=-KMAX;k<=KMAX;k++)for(let n=-LIM;n<=LIM;n+=14){if(Math.abs(n/R-Math.round(n/R))*R<11)continue;d.push([n,k*R,0],[k*R,n,1])}
 const im=new THREE.InstancedMesh(new THREE.BoxGeometry(5,.02,.25),gold,d.length),o=new THREE.Object3D();
 d.forEach((v,i)=>{o.position.set(v[0],.03,v[1]);o.rotation.y=v[2]?Math.PI/2:0;o.updateMatrix();im.setMatrixAt(i,o.matrix)});scene.add(im)}
function winTexture(){const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,256,256);
  for(let r=0;r<4;r++)for(let k=0;k<4;k++){g.fillStyle=rnd()<.18?'#ffe3a0':'#30495a';g.fillRect(k*64+14,r*64+14,36,34);g.fillStyle='rgba(255,255,255,.18)';g.fillRect(k*64+14,r*64+14,36,8)}
  g.fillStyle='#c4c4c4';for(let r=0;r<4;r++)g.fillRect(0,r*64+58,256,5);
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t}
const facadeCols=[0xcbbda7,0xd6d0c2,0x9eafb2,0xcaa88b,0x788f9b,0xe0d5c1,0xb8c6bd,0x9a9c9d],wt=winTexture();
const facadeMats=facadeCols.map(c=>new THREE.MeshStandardMaterial({color:c,map:wt,roughness:.7}));
const bG=facadeCols.map(()=>[]),roofG=[],slabG=[],parkG=[],parks=[];
function scaleUV(g,w,h,d){const uv=g.attributes.uv;for(let f=0;f<6;f++)for(let i=0;i<4;i++){const k=f*4+i;let u=uv.getX(k),v=uv.getY(k);if(f<2){u*=d/16;v*=h/16}else if(f>3){u*=w/16;v*=h/16}else{u=.02;v=.02}uv.setXY(k,u,v)}}
function addBuilding(x,z,w,h,d){const g=new THREE.BoxGeometry(w,h,d);scaleUV(g,w,h,d);g.translate(x,h/2,z);bG[Math.floor(rnd()*facadeCols.length)].push(g);
  if(h>38){const t=new THREE.BoxGeometry(w*.35,2.5,d*.35);t.translate(x,h+1.25,z);roofG.push(t)}solids.push({x,z,hw:w/2,hd:d/2})}
const TEMPLE=[-1,-1],MARKET=[0,0];
for(let gx=-KMAX;gx<KMAX;gx++)for(let gz=-KMAX;gz<KMAX;gz++){
  const cx=gx*R+R/2,cz=gz*R+R/2,special=(gx===TEMPLE[0]&&gz===TEMPLE[1])||(gx===MARKET[0]&&gz===MARKET[1]);
  const park=!special&&(((gx+7)*3+(gz+7)*5)%8===0);
  const s=new THREE.BoxGeometry(35,.14,35);s.translate(cx,.07,cz);(park?parkG:slabG).push(s);
  if(park){parks.push([cx,cz]);continue}if(special)continue;
  const center=Math.hypot(cx,cz)<150?1:.55;
  for(const [ox,oz] of [[-1,-1],[1,-1],[-1,1],[1,1]]){const w=8+rnd()*6.5,d=8+rnd()*6.5,h=9+Math.pow(rnd(),1.7)*(62*center+22);
    addBuilding(cx+ox*8.75+(rnd()-.5)*(15-w),cz+oz*8.75+(rnd()-.5)*(15-d),w,h,d)}}
{const sm=new THREE.Mesh(mergeGeometries(slabG),concrete);sm.receiveShadow=true;scene.add(sm);
 const pm=new THREE.Mesh(mergeGeometries(parkG),parkMat);pm.receiveShadow=true;scene.add(pm);
 for(const [cx,cz] of [[TEMPLE[0]*R+R/2,TEMPLE[1]*R+R/2],[MARKET[0]*R+R/2,MARKET[1]*R+R/2]]){const g=new THREE.BoxGeometry(35,.14,35);g.translate(cx,.07,cz);const m=new THREE.Mesh(g,concrete);m.receiveShadow=true;scene.add(m)}
 facadeMats.forEach((m,i)=>{if(!bG[i].length)return;const me=new THREE.Mesh(mergeGeometries(bG[i]),m);me.castShadow=me.receiveShadow=true;scene.add(me)});
 const rm=new THREE.Mesh(mergeGeometries(roofG),roofMat);rm.castShadow=true;scene.add(rm)}
// Thai landmarks: temple, market stalls, skytrain
const temple=new THREE.Group();scene.add(temple);temple.position.set(-26,0,-26);
box(temple,0,1.1,0,22,2.2,16,M(0xd7c6a5));for(let i=0;i<4;i++){const r=box(temple,0,2.6+i*1.35,0,24-i*4,.55,18-i*3.4,M(i===3?0x9b3a31:0x2f6265));r.rotation.z=.02}
mesh(temple,new THREE.ConeGeometry(1.2,7,8),gold,0,10.5,0);solids.push({x:-26,z:-26,hw:11,hd:8});
for(let row=0;row<2;row++)for(let i=0;i<6;i++){const x=12+i*5.4,z=row?32:20;box(scene,x,1.4,z,3.2,2.8,4,M(i%2?0xc35c3e:0x2e7470));box(scene,x,3.05,z,3.8,.3,4.6,M(0xe6a947));solids.push({x,z,hw:1.7,hd:2.2})}
const SKY_Z=-2*R;
for(let x=-LIM;x<=LIM;x+=18){cyl(scene,x,5,SKY_Z,.5,10,M(0x6c7478));solids.push({x,z:SKY_Z,hw:.5,hd:.5})}
box(scene,0,10,SKY_Z,2*LIM+40,.8,5,M(0x7c898d),false);box(scene,0,10.5,SKY_Z,2*LIM+40,.12,5,gold,false);
const train=new THREE.Group();for(let i=0;i<4;i++){box(train,i*11.6,0,0,11,3,3.8,M(0xdfe5e8));box(train,i*11.6,.4,0,11.02,.7,3.82,glass,false);box(train,i*11.6,-.9,0,11.02,.35,3.82,M(0x2f9a6b),false)}
train.position.set(-LIM,12,SKY_Z);scene.add(train);
// lamps + trees (instanced)
{const pos=[];for(let kx=-KMAX;kx<=KMAX;kx++)for(let kz=-KMAX;kz<=KMAX;kz++)for(const sx of [-1,1])for(const sz of [-1,1])pos.push([kx*R+sx*9.5,kz*R+sz*9.5]);
 const pole=new THREE.InstancedMesh(new THREE.CylinderGeometry(.12,.12,6,8),dark,pos.length),head=new THREE.InstancedMesh(new THREE.BoxGeometry(1.2,.14,.3),gold,pos.length),o=new THREE.Object3D();
 pos.forEach((p,i)=>{o.rotation.set(0,0,0);o.position.set(p[0],3,p[1]);o.updateMatrix();pole.setMatrixAt(i,o.matrix);o.position.set(p[0]+.5,6,p[1]);o.updateMatrix();head.setMatrixAt(i,o.matrix)});scene.add(pole,head);
 const tp=[];for(const [cx,cz] of parks)for(let i=0;i<12;i++)tp.push([cx+(rnd()-.5)*30,cz+(rnd()-.5)*30]);for(let i=0;i<10;i++){tp.push([-26+(rnd()-.5)*30,-26+(rnd()-.5)*30])}
 const trunk=new THREE.InstancedMesh(new THREE.CylinderGeometry(.3,.3,3.4,8),M(0x65472e),tp.length),leaf=new THREE.InstancedMesh(new THREE.SphereGeometry(2.2,10,8),M(0x34744b),tp.length);
 tp.forEach((p,i)=>{o.position.set(p[0],1.7,p[1]);o.updateMatrix();trunk.setMatrixAt(i,o.matrix);o.position.set(p[0],4.2,p[1]);o.updateMatrix();leaf.setMatrixAt(i,o.matrix)});trunk.castShadow=leaf.castShadow=true;scene.add(trunk,leaf)}

/* ---------- people ---------- */
function limb(parent,x,y,w,h,d,mat){const p=new THREE.Group();p.position.set(x,y,0);parent.add(p);const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.y=-h/2;m.castShadow=true;p.add(m);return p}
function human(shirtC=0x286879,pantsC=0x25303b){const g=new THREE.Group(),skin=M(0xc98f6d),shirt=M(shirtC),pants=M(pantsC);
  box(g,0,1.35,0,.74,.86,.42,shirt);mesh(g,new THREE.SphereGeometry(.27,14,10),skin,0,2,0);box(g,0,2.16,-.02,.5,.14,.46,M(0x20272b));
  g.userData.legL=limb(g,-.2,.92,.26,.92,.28,pants);g.userData.legR=limb(g,.2,.92,.26,.92,.28,pants);
  g.userData.armL=limb(g,-.5,1.72,.2,.8,.24,shirt);g.userData.armR=limb(g,.5,1.72,.2,.8,.24,skin);g.userData.ph=rnd()*6;return g}
function walkAnim(g,dt,speed){const u=g.userData;u.ph+=dt*(4+speed*1.1);const s=Math.sin(u.ph)*Math.min(.9,speed*.16);u.legL.rotation.x=s;u.legR.rotation.x=-s;u.armL.rotation.x=-s;u.armR.rotation.x=s}
const player=human(0x247d8d,0x29333b);scene.add(player);player.position.set(0,0,10);
const weaponNames=['ปืนพกจำลอง','ปืนยิงพลังงาน','อุปกรณ์ EMP'],weaponColors=[0x2d3236,0x33b9d2,0x9b75e8],weaponModels=[];
for(let i=0;i<3;i++){const w=new THREE.Group();box(w,0,0,0,.16,.14,.65,M(weaponColors[i]));box(w,0,.1,-.12,.1,.09,.25,dark);w.position.set(.5,1.3,.4);player.add(w);weaponModels.push(w)}
const npcs=[];for(let i=0;i<46;i++){const p=human([0xb74e38,0x3e6f4d,0x536a9b,0xb38c43,0x765c8c][i%5],0x26313a);
  const horiz=rnd()<.5,k=Math.floor(rnd()*(2*KMAX+1))-KMAX,along=(rnd()*2-1)*(LIM-20),off=(rnd()<.5?-1:1)*9.3;
  p.userData.home=new THREE.Vector3(horiz?along:k*R+off,0,horiz?k*R+off:along);p.position.copy(p.userData.home);p.userData.phase=rnd()*6;p.userData.down=0;scene.add(p);npcs.push(p)}

/* ---------- vehicles (length along local +Z) ---------- */
function makeCar(color,type='car'){const g=new THREE.Group(),body=M(color,{roughness:.5,metalness:.3});
  if(type==='car'){box(g,0,.78,0,1.9,.8,4.3,body);box(g,0,1.48,-.2,1.62,.72,2.3,glass);box(g,0,1.9,-.2,1.5,.1,2.1,body);
    for(const x of [-.95,.95])for(const z of [-1.4,1.4]){const w=mesh(g,new THREE.CylinderGeometry(.4,.4,.3,16),dark,x,.4,z);w.rotation.z=Math.PI/2}
    for(const x of [-.6,.6]){box(g,x,.85,2.16,.4,.2,.08,M(0xfff3c0,{emissive:0xfff3c0,emissiveIntensity:.8}),false);box(g,x,.85,-2.16,.4,.2,.08,M(0xb02020,{emissive:0xb02020,emissiveIntensity:.6}),false)}}
  else{box(g,0,.8,0,.5,.55,1.7,body);box(g,0,1.18,.25,.45,.2,.7,dark);for(const z of [-.85,.85]){const w=mesh(g,new THREE.CylinderGeometry(.42,.42,.2,16),dark,0,.42,z);w.rotation.z=Math.PI/2}box(g,0,1.45,.7,.9,.08,.08,dark)}
  g.userData={type,speed:0,stun:0,ai:false,cruise:6};scene.add(g);return g}
const vehicles=[],colors=[0xc64032,0x267e9d,0xe2ae32,0xddddda,0x202b35,0x378254];
for(let i=0;i<18;i++){const horiz=i%2===0,k=Math.floor(rnd()*11)-5,sgn=rnd()<.5?1:-1,p=k*R,along=(rnd()*2-1)*LIM,c=makeCar(colors[i%6]);
  if(horiz){c.position.set(along,0,p+(sgn>0?2.6:-2.6));c.rotation.y=sgn>0?Math.PI/2:-Math.PI/2}else{c.position.set(p+(sgn>0?2.6:-2.6),0,along);c.rotation.y=sgn>0?0:Math.PI}
  c.userData.ai=true;c.userData.cruise=5+rnd()*4;vehicles.push(c)}
const startCar=makeCar(0xe2ae32);startCar.position.set(5,0,18);startCar.rotation.y=Math.PI;vehicles.push(startCar);
const bike=makeCar(0xdaa72f,'bike');bike.position.set(-4,0,4);bike.rotation.y=.3;vehicles.push(bike);
const polices=[];for(let i=0;i<5;i++){const c=makeCar(0x263b82);const lb=box(c,0,2.08,-.2,1.1,.18,.4,M(0xff2030,{emissive:0xff2030,emissiveIntensity:1}),false);box(c,0,.95,0,1.92,.3,4.32,M(0xf2f2f2),false);c.visible=false;c.userData.light=lb;c.userData.ai=false;polices.push(c)}

/* ---------- state ---------- */
let active=null,cash=save.cash,wanted=0,selected=0,house=!!save.house,missionIndex=clamp(save.mission|0,0,5),missionStarted=false,cd=0,paused=true,lastCrime=0,safeT=0,crimeCd=0,runKey=false,time=0;
const missions=[{name:'รับพัสดุที่ตลาด',desc:'ไปยังตลาดริมถนนเพื่อรับพัสดุ',pos:new THREE.Vector3(26,0,26),reward:900},
 {name:'ส่งของย่านสุขุมวิท',desc:'นำพัสดุไปส่งที่จุดหมายสีทอง (ลองขโมยรถเพื่อไปให้เร็ว)',pos:new THREE.Vector3(160,0,-110),reward:1400},
 {name:'ช่วยเหลือชาวเมือง',desc:'ไปถึงจุดนัดพบใกล้สถานีรถไฟฟ้า',pos:new THREE.Vector3(-150,0,110),reward:1800},
 {name:'หนีการไล่ล่า',desc:'ตำรวจไล่ตาม! ขับรถไปยังเซฟเฮาส์ให้ถึงก่อนถูกจับ',pos:new THREE.Vector3(210,0,190),reward:2200,wanted:2},
 {name:'ส่งภารกิจสุดท้าย',desc:'ไปยังจุดชมวิวริมแม่น้ำ',pos:new THREE.Vector3(-230,0,-210),reward:3500}];
const marker=mesh(scene,new THREE.TorusGeometry(4,.28,10,36),gold,0,.5,0,false);marker.rotation.x=Math.PI/2;
const beam=mesh(scene,new THREE.CylinderGeometry(.5,.5,60,8,1,true),new THREE.MeshBasicMaterial({color:0xf4bd45,transparent:true,opacity:.28}),0,30,0,false);
const bolts=[],rings=[];
const fmt=n=>'฿ '+n.toLocaleString('th-TH');
function hud(){$('#money').textContent=fmt(cash);$('#wanted').textContent='★'.repeat(wanted)+'☆'.repeat(5-wanted)}
function toast(s){const t=$('#toast');t.textContent=s;t.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('show'),2400)}
function chooseWeapon(i){selected=i;weaponModels.forEach((w,j)=>w.visible=i===j&&!active);$('#weapon').textContent='อุปกรณ์: '+weaponNames[i]}
function refreshMission(){if(missionIndex>=missions.length){marker.visible=beam.visible=false;$('#mission-title').textContent='จบเนื้อเรื่องหลักแล้ว!';$('#mission-desc').textContent='สำรวจกรุงเทพฯ ได้อย่างอิสระ';$('#mission-status').textContent='5 / 5';$('#mission-btn').textContent='จบเกม';return}
  const m=missions[missionIndex];$('#mission-title').textContent='ภารกิจ '+(missionIndex+1)+': '+m.name;$('#mission-desc').textContent=m.desc;$('#mission-status').textContent=missionIndex+' / 5';$('#mission-btn').textContent='เริ่มภารกิจ';marker.position.set(m.pos.x,.5,m.pos.z);beam.position.set(m.pos.x,30,m.pos.z);marker.visible=beam.visible=true}
function startMission(){if(missionIndex>=missions.length||missionStarted)return;missionStarted=true;const m=missions[missionIndex];toast('เริ่มภารกิจ: '+m.name);$('#mission-btn').textContent='ภารกิจกำลังดำเนิน';if(m.wanted)crime(m.wanted,true)}
function crime(n=1,force=false){if(!force&&crimeCd>0)return;crimeCd=1.2;wanted=Math.min(5,wanted+n);lastCrime=time;safeT=0;hud();beep(180,.15,.12,'sawtooth')}
$('#mission-btn').onclick=startMission;
$('#house-btn').onclick=()=>{if(house){toast('คุณมีบ้านในกรุงเทพฯ แล้ว (ค่าปรับลดครึ่ง)');return}if(cash<5000){toast('เงินไม่พอ ต้องมี ฿5,000');return}cash-=5000;house=true;hud();persist();toast('ซื้อบ้านสำเร็จ! ค่าปรับถูกจับลดครึ่ง');$('#house-btn').textContent='มีบ้านแล้ว ✓'};
if(house)$('#house-btn').textContent='มีบ้านแล้ว ✓';

/* ---------- audio ---------- */
let ac,eng,engG,sir,sirG,muted=false;
function audioInit(){if(ac){ac.resume&&ac.resume();return}try{ac=new (window.AudioContext||window.webkitAudioContext)();eng=ac.createOscillator();eng.type='sawtooth';engG=ac.createGain();engG.gain.value=0;const lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=380;eng.connect(lp);lp.connect(engG);engG.connect(ac.destination);eng.start();
  sir=ac.createOscillator();sir.type='triangle';sirG=ac.createGain();sirG.gain.value=0;sir.connect(sirG);sirG.connect(ac.destination);sir.start()}catch(e){ac=null}}
function beep(f,d=.08,v=.1,type='square'){if(!ac||muted)return;const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(v,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+d);o.connect(g);g.connect(ac.destination);o.start();o.stop(ac.currentTime+d+.02)}
$('#mute').onclick=()=>{muted=!muted;$('#mute').textContent=muted?'🔇':'🔊'};
function audioTick(){if(!ac)return;const t=ac.currentTime;engG.gain.setTargetAtTime(active&&!muted?.05:0,t,.1);eng.frequency.setTargetAtTime(48+Math.abs(active?active.userData.speed:0)*6,t,.1);
  let near=1e9;for(const p of polices)if(p.visible)near=Math.min(near,p.position.distanceTo(player.position));
  sirG.gain.setTargetAtTime(wanted>0&&!muted?.03*clamp(1.2-near/140,0,1):0,t,.1);sir.frequency.setValueAtTime(Math.sin(time*5)>0?760:960,t)}

/* ---------- collisions ---------- */
function push(p,r){let hit=false;for(const s of solids){if(Math.abs(p.x-s.x)>s.hw+r||Math.abs(p.z-s.z)>s.hd+r)continue;
  const nx=clamp(p.x,s.x-s.hw,s.x+s.hw),nz=clamp(p.z,s.z-s.hd,s.z+s.hd),dx=p.x-nx,dz=p.z-nz,d2=dx*dx+dz*dz;
  if(d2<r*r){hit=true;if(d2>1e-6){const d=Math.sqrt(d2),k=(r-d)/d;p.x+=dx*k;p.z+=dz*k}else{const ox=s.hw-Math.abs(p.x-s.x),oz=s.hd-Math.abs(p.z-s.z);if(ox<oz)p.x+=(p.x>s.x?1:-1)*(ox+r);else p.z+=(p.z>s.z?1:-1)*(oz+r)}}}return hit}
const _f=new THREE.Vector3(),_q=new THREE.Vector3();
function collideVehicle(v){let hit=false;_f.set(Math.sin(v.rotation.y),0,Math.cos(v.rotation.y));for(const o of [1.2,-1.2]){_q.copy(v.position).addScaledVector(_f,o);const x=_q.x,z=_q.z;if(push(_q,1.1)){v.position.x+=_q.x-x;v.position.z+=_q.z-z;hit=true}}return hit}

/* ---------- input ---------- */
const keys={};let yaw=0,pitch=.3,dist=9;
function enter(){audioInit();if(active){const a=active;active=null;player.visible=true;_f.set(Math.cos(a.rotation.y),0,-Math.sin(a.rotation.y));player.position.copy(a.position).addScaledVector(_f,2.6);player.position.y=0;a.userData.speed*=.3;toast('ลงจากรถแล้ว');chooseWeapon(selected);return}
  let best=null,d=6;for(const c of vehicles){const n=c.position.distanceTo(player.position);if(n<d){d=n;best=c}}
  if(best){active=best;player.visible=false;weaponModels.forEach(w=>w.visible=false);if(best.userData.ai){best.userData.ai=false;crime(1);toast('ขโมยรถ! ตำรวจเริ่มค้นหา')}else toast(best.userData.type==='bike'?'ขึ้นมอเตอร์ไซค์แล้ว':'ขึ้นรถแล้ว')}else toast('เข้าใกล้รถก่อน (ระยะ 6 เมตร)')}
function nextVehicle(){if(!active)return;const i=vehicles.indexOf(active);active.userData.speed=0;active=vehicles[(i+1)%vehicles.length];active.userData.ai=false;toast('เปลี่ยนยานพาหนะ')}
function fire(){if(cd>0||paused)return;cd=.38;audioInit();const o=player.position.clone();o.y+=1.5;const dir=new THREE.Vector3(Math.sin(active?active.rotation.y:player.rotation.y),0,Math.cos(active?active.rotation.y:player.rotation.y));
  let witness=false;for(const n of npcs)if(n.position.distanceTo(player.position)<28){witness=true;break}
  if(selected===2){const ring=mesh(scene,new THREE.RingGeometry(.5,1,40),new THREE.MeshBasicMaterial({color:0x9b75e8,transparent:true,opacity:.7,side:THREE.DoubleSide}),player.position.x,.4,player.position.z,false);ring.rotation.x=-Math.PI/2;ring.userData.life=.7;rings.push(ring);
    for(const v of vehicles.concat(polices))if(v!==active&&v.position.distanceTo(player.position)<24)v.userData.stun=3;beep(90,.3,.15,'sawtooth');toast('EMP! ยานพาหนะรอบตัวหยุดชั่วคราว')}
  else{const b=mesh(scene,new THREE.SphereGeometry(selected?.22:.13,8,8),M(weaponColors[selected],{emissive:weaponColors[selected],emissiveIntensity:.7}),o.x,o.y,o.z,false);b.userData={dir,life:1.1,kind:selected};bolts.push(b);beep(selected?520:300,.09,.1)}
  if(witness)crime(1)}
addEventListener('keydown',e=>{const k=e.key.toLowerCase();keys[k]=true;if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k))e.preventDefault();
  if(paused)return;if(k==='e')enter();if(k==='f')nextVehicle();if(['1','2','3'].includes(k))chooseWeapon(+k-1);if(k==='j')fire();if(k==='m')startMission();if(k==='c')yaw=active?active.rotation.y:player.rotation.y;if(k==='n')$('#mute').click()});
addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);addEventListener('blur',()=>{for(const k in keys)keys[k]=false});
document.querySelectorAll('.pad button').forEach(b=>{const k=b.dataset.key;b.addEventListener('pointerdown',e=>{e.preventDefault();keys[k]=true});['pointerup','pointerleave','pointercancel'].forEach(ev=>b.addEventListener(ev,()=>keys[k]=false))});
document.querySelectorAll('.actions button').forEach(b=>b.addEventListener('click',()=>{if(paused)return;const a=b.dataset.act;if(a==='enter')enter();if(a==='jump'){keys[' ']=true;setTimeout(()=>keys[' ']=false,120)}if(a==='run')runKey=!runKey,b.style.background=runKey?'#e7aa3b':'';if(a==='fire')fire()}));
let drag=null;const cv=renderer.domElement;
cv.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,t:performance.now(),moved:0,id:e.pointerId};try{cv.setPointerCapture(e.pointerId)}catch(_){}});
cv.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.moved+=Math.abs(dx)+Math.abs(dy);drag.x=e.clientX;drag.y=e.clientY;yaw-=dx*.005;pitch=clamp(pitch+dy*.004,-.05,1.05);drag.free=performance.now()});
const endDrag=e=>{if(drag&&e.type==='pointerup'&&e.pointerType==='mouse'&&drag.moved<6&&performance.now()-drag.t<350)fire();drag=null};cv.addEventListener('pointerup',endDrag);cv.addEventListener('pointercancel',endDrag);
cv.addEventListener('wheel',e=>{e.preventDefault();dist=clamp(dist+e.deltaY*.01,5,15)},{passive:false});
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
document.addEventListener('visibilitychange',()=>{if(document.hidden)for(const k in keys)keys[k]=false});

/* ---------- police ---------- */
function spawnPolice(p){const a=rnd()*6.283,r=70+rnd()*30,x=clamp(player.position.x+Math.sin(a)*r,-LIM+20,LIM-20),z=clamp(player.position.z+Math.cos(a)*r,-LIM+20,LIM-20);
  if(Math.abs(x-Math.round(x/R)*R)<Math.abs(z-Math.round(z/R)*R)){p.position.set(Math.round(x/R)*R+2.6,0,z);p.rotation.y=0}else{p.position.set(x,0,Math.round(z/R)*R+2.6);p.rotation.y=Math.PI/2}
  p.userData.speed=0;p.userData.stuck=0;p.visible=true}
function busted(){const fine=Math.min(cash,house?250:500);cash-=fine;wanted=0;active=null;player.visible=true;player.position.set(0,0,10);yaw=0;hud();persist();for(const p of polices)p.visible=false;chooseWeapon(selected);missionStarted=false;refreshMission();toast('ถูกจับ! ค่าปรับ '+fmt(fine)+(house?' (มีบ้านลดครึ่ง)':''));beep(120,.4,.15,'sawtooth')}
function policeStep(dt){const need=wanted?Math.min(5,wanted+1):0;let minD=1e9;const tgt=active?active.position:player.position,pspeed=active?Math.abs(active.userData.speed):0;
  polices.forEach((p,i)=>{if(i>=need){p.visible=false;return}if(!p.visible)spawnPolice(p);const u=p.userData;u.stun=Math.max(0,u.stun-dt);
    const dx=tgt.x-p.position.x,dz=tgt.z-p.position.z,d=Math.hypot(dx,dz);minD=Math.min(minD,d);
    const top=11+wanted*2.6;u.speed+=((u.stun>0?0:top)-u.speed)*Math.min(1,dt*1.6);
    if(u.stun<=0)p.rotation.y+=clamp(wrapA(Math.atan2(dx,dz)-p.rotation.y),-1,1)*dt*2.6;
    p.translateZ(u.speed*dt);if(collideVehicle(p)){u.speed*=.5;u.stuck+=dt}else u.stuck=Math.max(0,u.stuck-dt);
    if(u.stuck>3||d>160){spawnPolice(p)}
    const on=Math.sin(time*14+i*2)>0;u.light.material.color.setHex(on?0xff2030:0x2050ff);u.light.material.emissive.setHex(on?0xff2030:0x2050ff);
    if(d<3.6&&(!active||pspeed<8)&&u.stun<=0)busted();else if(active&&d<3&&pspeed>=8){active.userData.speed*=.7;u.stun=1.2}});
  if(wanted>0){if(minD>70)safeT+=dt;else safeT=0;if(safeT>9||time-lastCrime>45){safeT=0;wanted--;hud();if(!wanted)toast('หลบหนีการค้นหาได้แล้ว!')}}}

/* ---------- main update ---------- */
const sw=new THREE.Vector3();
function update(dt){time+=dt;cd=Math.max(0,cd-dt);crimeCd=Math.max(0,crimeCd-dt);
  const up=keys.w||keys.arrowup,dn=keys.s||keys.arrowdown,lf=keys.a||keys.arrowleft,rt=keys.d||keys.arrowright,run=keys.shift||runKey;
  if(active){const v=active.userData,bike=v.type==='bike',top=bike?30:24;v.stun=Math.max(0,v.stun-dt);
    if(!v.stun){v.speed+=((up?1:0)-(dn?1:0)*(v.speed>.5?2.2:1))*dt*(bike?17:13)}
    v.speed*=Math.pow(keys[' ']?.9:.975,dt*60);v.speed=clamp(v.speed,-8,top);
    const steer=((lf?1:0)-(rt?1:0))*clamp(Math.abs(v.speed)/5,0,1)*(v.speed>=0?1:-1);active.rotation.y+=steer*dt*(bike?2.3:1.8);
    active.translateZ(v.speed*dt);if(collideVehicle(active)){if(Math.abs(v.speed)>6)beep(70,.15,.14,'sawtooth');v.speed*=-.25}
    for(const o of vehicles.concat(polices)){if(o===active||!o.visible)continue;const dx=active.position.x-o.position.x,dz=active.position.z-o.position.z,d=Math.hypot(dx,dz);if(d<2.7&&d>.01){const k=(2.7-d)/d;active.position.x+=dx*k*.6;active.position.z+=dz*k*.6;o.position.x-=dx*k*.4;o.position.z-=dz*k*.4;if(Math.abs(v.speed)>5){beep(90,.12,.12,'sawtooth');o.userData.stun=Math.max(o.userData.stun,.8)}v.speed*=.7}}
    player.position.copy(active.position);player.rotation.y=active.rotation.y;
    if(!drag&&Math.abs(v.speed)>1.5)yaw+=wrapA(active.rotation.y-yaw)*Math.min(1,dt*2.4);
    for(const n of npcs)if(!n.userData.down&&Math.abs(v.speed)>5&&n.position.distanceTo(active.position)<2){n.userData.down=3.5;n.userData.dirx=Math.sin(active.rotation.y);n.userData.dirz=Math.cos(active.rotation.y);crime(1);beep(200,.1,.1)}}
  else{const f=sw.set(Math.sin(yaw),0,Math.cos(yaw)),rx=-f.z,rz=f.x;let mx=0,mz=0;if(up){mx+=f.x;mz+=f.z}if(dn){mx-=f.x;mz-=f.z}if(rt){mx+=rx;mz+=rz}if(lf){mx-=rx;mz-=rz}
    const l=Math.hypot(mx,mz),sp=run?10.5:5.2;if(l){mx/=l;mz/=l;player.position.x+=mx*sp*dt;player.position.z+=mz*sp*dt;player.rotation.y=Math.atan2(mx,mz)}
    player.userData.vy=(player.userData.vy||0)-18*dt;if(keys[' ']&&player.position.y<=.01)player.userData.vy=6.2;player.position.y=Math.max(0,player.position.y+player.userData.vy*dt);if(player.position.y===0)player.userData.vy=0;
    push(player.position,.55);walkAnim(player,dt,l?sp:0);if(!l){player.userData.legL.rotation.x=player.userData.legR.rotation.x=player.userData.armL.rotation.x=player.userData.armR.rotation.x=0}}
  player.position.x=clamp(player.position.x,-LIM,LIM);player.position.z=clamp(player.position.z,-LIM,LIM);if(active){active.position.x=clamp(active.position.x,-LIM,LIM);active.position.z=clamp(active.position.z,-LIM,LIM)}
  // pedestrians
  for(const n of npcs){const u=n.userData;if(u.down>0){u.down-=dt;n.rotation.z=Math.min(Math.PI/2,n.rotation.z+dt*8);n.position.y=.35;if(u.dirx){n.position.x+=u.dirx*dt*Math.max(0,u.down-2.5)*7;n.position.z+=u.dirz*dt*Math.max(0,u.down-2.5)*7}if(u.down<=0){n.rotation.z=0;n.position.y=0;u.dirx=0;u.home.copy(n.position)}continue}
    u.phase+=dt*.5;const nx=u.home.x+Math.sin(u.phase)*3,nz=u.home.z+Math.cos(u.phase*.8)*3;const mvx=nx-n.position.x,mvz=nz-n.position.z;n.position.x=nx;n.position.z=nz;if(Math.hypot(mvx,mvz)>1e-4)n.rotation.y=Math.atan2(mvx,mvz);walkAnim(n,dt,1.4)}
  // traffic
  for(const c of vehicles){const u=c.userData;if(c===active)continue;u.stun=Math.max(0,u.stun-dt);
    if(u.ai){const sp=u.stun>0?0:u.cruise;c.translateZ(sp*dt);if(Math.abs(c.position.x)>LIM+10)c.position.x=-Math.sign(c.position.x)*LIM;if(Math.abs(c.position.z)>LIM+10)c.position.z=-Math.sign(c.position.z)*LIM}
    else{u.speed*=Math.pow(.93,dt*60);if(Math.abs(u.speed)>.05){c.translateZ(u.speed*dt);collideVehicle(c)}}}
  train.position.x+=dt*16;if(train.position.x>LIM+60)train.position.x=-LIM-60;
  // bolts & EMP rings
  for(let i=bolts.length-1;i>=0;i--){const b=bolts[i],u=b.userData;b.position.addScaledVector(u.dir,dt*(u.kind?60:75));u.life-=dt;let dead=u.life<=0;
    for(const s of solids)if(Math.abs(b.position.x-s.x)<s.hw&&Math.abs(b.position.z-s.z)<s.hd&&b.position.y<42){dead=true;break}
    if(!dead)for(const n of npcs)if(!n.userData.down&&Math.hypot(n.position.x-b.position.x,n.position.z-b.position.z)<1&&b.position.y<2.3){n.userData.down=3.5;n.userData.dirx=u.dir.x;n.userData.dirz=u.dir.z;crime(1);dead=true;break}
    if(!dead)for(const p of polices)if(p.visible&&p.position.distanceTo(b.position)<2.4){p.userData.stun=u.kind?3.2:1.8;dead=true;break}
    if(dead){scene.remove(b);bolts.splice(i,1)}}
  for(let i=rings.length-1;i>=0;i--){const r=rings[i];r.userData.life-=dt;r.scale.setScalar(1+(.7-r.userData.life)*34);r.material.opacity=Math.max(0,r.userData.life);if(r.userData.life<=0){scene.remove(r);rings.splice(i,1)}}
  policeStep(dt);
  // mission
  if(missionIndex<missions.length){const m=missions[missionIndex],d=Math.hypot(player.position.x-m.pos.x,player.position.z-m.pos.z);
    if(d<7){if(missionStarted){cash+=m.reward;if(m.wanted){wanted=0;for(const p of polices)p.visible=false}missionStarted=false;missionIndex++;hud();persist();toast('ภารกิจสำเร็จ! +'+fmt(m.reward));beep(660,.15,.12);setTimeout(()=>beep(880,.2,.12),150);refreshMission()}else if(!update.hint||time-update.hint>4){update.hint=time;toast('กด “เริ่มภารกิจ” (หรือปุ่ม M) ก่อน')}}}
  marker.rotation.z+=dt*.8;
  // camera
  sun.position.set(player.position.x-90,150,player.position.z+70);sun.target.position.copy(player.position);sun.target.updateMatrixWorld();
  const cp=Math.cos(pitch),tx=player.position.x,ty=player.position.y+1.6,tz=player.position.z,
        want=sw.set(tx-Math.sin(yaw)*dist*cp,ty+Math.sin(pitch)*dist+.6,tz-Math.cos(yaw)*dist*cp);
  camera.position.lerp(want,1-Math.pow(.0005,dt));camera.lookAt(tx,ty,tz);
  $('#vehicle').textContent=active?(active.userData.type==='bike'?'🏍️ มอเตอร์ไซค์ '+Math.round(Math.abs(active.userData.speed)*3.6)+' กม./ชม.':'🚘 รถยนต์ '+Math.round(Math.abs(active.userData.speed)*3.6)+' กม./ชม.'):'เดินเท้า';
  $('#location').textContent='BANGKOK • '+(player.position.z<0?(player.position.x<0?'CHINATOWN':'SUKHUMVIT'):(player.position.x<0?'SILOM':'RIVERSIDE'));
  audioTick()}

/* ---------- minimap ---------- */
const mini=$('#mini'),mg=mini.getContext('2d');
function drawMini(){const W=mini.width,s=.5,h=W/2;mg.clearRect(0,0,W,W);mg.save();mg.beginPath();mg.arc(h,h,h-2,0,7);mg.clip();mg.fillStyle='#14232b';mg.fillRect(0,0,W,W);
  const fx=Math.sin(yaw),fz=Math.cos(yaw),rx=-fz,rz=fx,px=player.position.x,pz=player.position.z,P=(x,z)=>{const dx=x-px,dz=z-pz;return[h+(dx*rx+dz*rz)*s,h-(dx*fx+dz*fz)*s]};
  mg.strokeStyle='#44565f';mg.lineWidth=HALF*2*s;mg.lineCap='butt';mg.beginPath();for(let k=-KMAX;k<=KMAX;k++){const p=k*R;let a=P(-LIM,p),b=P(LIM,p);mg.moveTo(a[0],a[1]);mg.lineTo(b[0],b[1]);a=P(p,-LIM);b=P(p,LIM);mg.moveTo(a[0],a[1]);mg.lineTo(b[0],b[1])}mg.stroke();
  if(missionIndex<missions.length){const m=missions[missionIndex].pos;let[x,y]=P(m.x,m.z);const dx=x-h,dy=y-h,d=Math.hypot(dx,dy),mx=h-10;if(d>mx){x=h+dx/d*mx;y=h+dy/d*mx}mg.fillStyle='#f4bd45';mg.beginPath();mg.arc(x,y,d>mx?4:6,0,7);mg.fill()}
  for(const p of polices)if(p.visible){const[x,y]=P(p.position.x,p.position.z);mg.fillStyle=Math.sin(time*10)>0?'#ff3040':'#3a6bff';mg.beginPath();mg.arc(Math.max(6,Math.min(W-6,x)),Math.max(6,Math.min(W-6,y)),4,0,7);mg.fill()}
  mg.restore();mg.strokeStyle='#ffffff55';mg.lineWidth=2;mg.beginPath();mg.arc(h,h,h-2,0,7);mg.stroke();
  mg.fillStyle='#fff';mg.beginPath();mg.moveTo(h,h-8);mg.lineTo(h+6,h+7);mg.lineTo(h-6,h+7);mg.closePath();mg.fill()}

/* ---------- loop ---------- */
const clock=new THREE.Clock();let fr=0;
function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.05);if(!paused)update(dt);if((fr++&1)===0)drawMini();renderer.render(scene,camera)}
function begin(){audioInit();paused=false;const l=$('#loading');l.style.opacity=0;setTimeout(()=>l.remove(),500);try{window.focus()}catch(e){}toast('ยินดีต้อนรับสู่ GTA Thailand! กด E ขึ้นรถ • ลากเมาส์/นิ้วเพื่อหมุนกล้อง')}
chooseWeapon(0);refreshMission();hud();
$('#start').onclick=begin;$('#start').disabled=false;$('#start').textContent='▶ เริ่มเล่น';$('.loadbar').style.display='none';$('#loadmsg').textContent='พร้อมแล้ว — แตะ/คลิกเพื่อเริ่ม';
animate();
window.__gta={player,vehicles,polices,npcs,solids,get active(){return active},get wanted(){return wanted},get cash(){return cash},get paused(){return paused},camera,scene,renderer};
