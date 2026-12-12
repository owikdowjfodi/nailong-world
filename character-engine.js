import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import {GLTFLoader} from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/environments/RoomEnvironment.js';
import {OrbitControls} from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/controls/OrbitControls.js';

import {clone as cloneSkeleton} from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/utils/SkeletonUtils.js';

let clips=[],rigged=false;
const ids=['hero','meet','touch','lab','home','secret'];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const stages=new Map();
let renderer, environment, template, frame=0, observer, resizeObserver;
const clock=new THREE.Clock();
let dirty=true;
function invalidate(){dirty=true;if(!frame&&!document.hidden)frame=requestAnimationFrame(render);}
function fallback(error){
 console.warn('NAILONG 3D fallback',error);
 if(frame)cancelAnimationFrame(frame);frame=0;
 observer?.disconnect();resizeObserver?.disconnect();
 for(const s of stages.values()){s.controls?.dispose();s.stage.classList.remove('has-model');s.host.remove();}
 stages.clear();renderer?.dispose();environment?.dispose();
 const note=document.querySelector('#meet .muted');
 if(note)note.textContent='3D 暫時無法載入，已保留原有插畫及互動功能。';
}
function addLight(scene,color,power,x,y,z){const l=new THREE.DirectionalLight(color,power);l.position.set(x,y,z);scene.add(l);return l;}
function makeStage(stage){
 const id=stage.dataset.dragon,host=document.createElement('div');
 host.className='master-model';host.tabIndex=0;host.setAttribute('role','group');host.setAttribute('aria-label','奶龍三維角色，拖曳旋轉，滾輪縮放，方向鍵旋轉');
 const canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');host.append(canvas);
 const status=document.createElement('span');status.className='model-status';status.textContent='3D / LIVE';host.append(status);
 stage.append(host);
 const scene=new THREE.Scene();scene.environment=environment;
 const camera=new THREE.PerspectiveCamera(32,1,.05,50);
 const actor=new THREE.Group();actor.add(cloneSkeleton(template));scene.add(actor);
 // Shared studio rig: asymmetric key, restrained fill, rear separation.
 scene.environmentIntensity=.42;
 scene.add(new THREE.HemisphereLight(0xfff4e6,0x8c7051,.32));
 const key=addLight(scene,0xfff0d6,2.0,-3.8,5,2.8);
 key.castShadow=true;
 key.shadow.mapSize.set(innerWidth<700?1024:2048,innerWidth<700?1024:2048);
 Object.assign(key.shadow.camera,{left:-2.6,right:2.6,top:3,bottom:-2.5,near:.1,far:14});
 key.target.position.set(0,1,0);scene.add(key.target);
 key.shadow.bias=-.00015;key.shadow.normalBias=.025;key.shadow.radius=3;
 addLight(scene,id==='lab'?0xb6f3e7:0xdce8ff,.26,4,2.2,1.5);
 addLight(scene,0xffe1a0,.85,1.5,3.5,-3.5);
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(8,8),new THREE.ShadowMaterial({opacity:.28}));
 ground.rotation.x=-Math.PI/2;ground.position.y=-.009;ground.receiveShadow=true;scene.add(ground);
 const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=128;
 const g=shadowCanvas.getContext('2d'),grad=g.createRadialGradient(64,64,3,64,64,62);grad.addColorStop(0,'rgba(48,32,15,.14)');grad.addColorStop(1,'rgba(48,32,15,0)');g.fillStyle=grad;g.fillRect(0,0,128,128);
 const shadowMap=new THREE.CanvasTexture(shadowCanvas);const shadow=new THREE.Mesh(new THREE.PlaneGeometry(2.6,2.6),new THREE.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=-.015;scene.add(shadow);
 camera.position.set(id==='lab'?1.6:.45,1.35,4.5);
 const controls=new OrbitControls(camera,host);controls.target.set(0,1,0);controls.enablePan=false;controls.enableDamping=false;controls.minDistance=2.4;controls.maxDistance=8;controls.minPolarAngle=.45;controls.maxPolarAngle=1.9;controls.rotateSpeed=.75;controls.zoomSpeed=.7;controls.update();
 controls.addEventListener('change',invalidate);
 const s={id,stage,host,canvas,scene,camera,actor,controls,visible:false,started:0,kind:'',pointer:null,painted:false};
 s.morphs=[];s.eyes=[];s.gaze=new THREE.Vector2();s.gesture=null;
 actor.traverse(o=>{if(o.morphTargetDictionary&&o.morphTargetInfluences)s.morphs.push(o);if(o.isBone&&['Eye_L','Eye_R'].includes(o.name))s.eyes.push(o);});
 if(clips.length){
  s.mixer=new THREE.AnimationMixer(actor);s.actions=new Map(clips.map(c=>[c.name,s.mixer.clipAction(c)]));
  s.mixer.addEventListener('finished',e=>{if(e.action===s.current)playClip(s,'Idle');});
  playClip(s,'Idle');
 }
 status.textContent=rigged?'3D / RIGGED':'3D / STATIC';
 stages.set(id,s);
 const ray=new THREE.Raycaster();
 function hit(e){const b=host.getBoundingClientRect();const p=new THREE.Vector2((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);ray.setFromCamera(p,camera);return ray.intersectObject(actor,true)[0];}
 // Capture before OrbitControls so cheek/belly gestures do not rotate the camera.
 host.addEventListener('pointerdown',e=>{
  s.pointer={x:e.clientX,y:e.clientY};
  if(id!=='touch'||!rigged||!e.isPrimary)return;
  const p=hit(e);if(!p)return;const local=actor.worldToLocal(p.point.clone());
  const key=local.y>1.38?(local.x>=0?'CheekPinch_L':'CheekPinch_R'):local.y>.48&&local.y<1.38?'BellyPoke':null;
  if(!key)return;
  s.gesture={key,x:e.clientX,y:e.clientY,strength:.38,id:e.pointerId};controls.enabled=false;host.setPointerCapture(e.pointerId);e.preventDefault();e.stopImmediatePropagation();invalidate();
 },true);
 host.addEventListener('pointermove',e=>{const b=host.getBoundingClientRect();s.gaze.set(THREE.MathUtils.clamp((e.clientX-b.left)/b.width*2-1,-1,1),THREE.MathUtils.clamp(1-(e.clientY-b.top)/b.height*2,-1,1));if(s.gesture&&e.pointerId===s.gesture.id){s.gesture.strength=Math.min(.9,.38+Math.hypot(e.clientX-s.gesture.x,e.clientY-s.gesture.y)/100);e.preventDefault();}invalidate();});
 function release(e,cancel=false){if(s.gesture&&e.pointerId===s.gesture.id){const key=s.gesture.key;s.gesture=null;controls.enabled=true;if(!cancel){document.querySelector('#touch [data-action="pet"]')?.click();s.kind=key;s.started=performance.now();}if(host.hasPointerCapture(e.pointerId))host.releasePointerCapture(e.pointerId);e.stopImmediatePropagation();}else if(!cancel&&id==='touch'&&s.pointer&&Math.hypot(e.clientX-s.pointer.x,e.clientY-s.pointer.y)<12){document.querySelector('#touch [data-action="pet"]')?.click();}s.pointer=null;invalidate();}
 host.addEventListener('pointerup',e=>release(e),true);
 host.addEventListener('pointercancel',e=>release(e,true),true);
 host.addEventListener('lostpointercapture',()=>{s.gesture=null;s.pointer=null;controls.enabled=true;invalidate();});
 host.addEventListener('pointerleave',()=>{s.gaze.set(0,0);invalidate();});
 host.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-'].includes(e.key))return;e.preventDefault();const v=camera.position.clone().sub(controls.target);const sp=new THREE.Spherical().setFromVector3(v);if(e.key==='ArrowLeft')sp.theta-=.15;if(e.key==='ArrowRight')sp.theta+=.15;if(e.key==='ArrowUp')sp.phi=Math.max(.45,sp.phi-.1);if(e.key==='ArrowDown')sp.phi=Math.min(1.9,sp.phi+.1);if(e.key==='+')sp.radius=Math.max(2.4,sp.radius-.2);if(e.key==='-')sp.radius=Math.min(8,sp.radius+.2);camera.position.copy(new THREE.Vector3().setFromSpherical(sp).add(controls.target));controls.update();invalidate();});
 resizeObserver.observe(stage);observer.observe(stage);
}
function playClip(s,name){
 const next=s.actions?.get(name);if(!next)return false;
 if(s.current===next&&name==='Idle')return true;
 const prev=s.current;
 next.reset().stopFading().stopWarping().setEffectiveTimeScale(1).setEffectiveWeight(1);
 next.setLoop(name==='Idle'?THREE.LoopRepeat:THREE.LoopOnce,name==='Idle'?Infinity:1);
 next.clampWhenFinished=name!=='Idle';next.play();
 if(prev&&prev!==next){prev.crossFadeTo(next,.22,false);}
 for(const action of s.actions.values()){if(action!==next&&action!==prev)action.stop();}
 s.current=next;return true;
}
function morph(s,name,value){for(const m of s.morphs){const index=m.morphTargetDictionary[name];if(index!==undefined)m.morphTargetInfluences[index]=Math.max(m.morphTargetInfluences[index]||0,value);}}
function updateRig(s,now){
 const dt=s.lastTick?Math.min(.05,Math.max(0,(now-s.lastTick)/1000)):0;s.lastTick=now;
 // Mixer owns baseline bone/morph values. Add procedural expressions after each update.
 if(s.morphBaseline)for(const [mesh,values] of s.morphBaseline)mesh.morphTargetInfluences.splice(0,values.length,...values);
 if(s.eyeBaseline)for(const [eye,q] of s.eyeBaseline)eye.quaternion.copy(q);
 s.mixer.update(reduced.matches?0:dt);
 s.morphBaseline=s.morphs.map(m=>[m,m.morphTargetInfluences.slice()]);
 s.eyeBaseline=s.eyes.map(e=>[e,e.quaternion.clone()]);
 const elapsed=(now-s.started)/1000;
 const pulse=elapsed>=0&&elapsed<1.2?Math.sin(Math.PI*elapsed/1.2):0;
 if(!reduced.matches){const blink=((now/1000+ids.indexOf(s.id)*.71)%4.4);if(blink<.16)morph(s,'Blink',Math.sin(Math.PI*blink/.16));}
 if(s.kind==='feed'){morph(s,'MouthOpen',pulse*.85);morph(s,'Smile',pulse*.6);}
 if(s.kind==='surprise')morph(s,'MouthOpen',pulse);
 if(s.kind==='pet'||s.kind==='tickle'||s.kind==='play'){morph(s,'Smile',pulse*.8);morph(s,'HappySquint',pulse*.75);}
 if(['BellyPoke','CheekPinch_L','CheekPinch_R'].includes(s.kind))morph(s,s.kind,pulse*.65);
 if(s.gesture)morph(s,s.gesture.key,s.gesture.strength);
 // Bone-local gaze is additive, following the mixer pose rather than accumulating.
 if(!reduced.matches){for(const eye of s.eyes){const delta=new THREE.Quaternion().setFromEuler(new THREE.Euler(-s.gaze.y*.10,s.gaze.x*.15,0));eye.quaternion.multiply(delta);}}
}
function render(now){
 frame=0;if(document.hidden)return;
 try{
 let active=false;const t=clock.getElapsedTime();
 for(const s of stages.values()){
  if(!s.visible){s.lastTick=0;continue;}const w=s.host.clientWidth,h=s.host.clientHeight;if(!w||!h)continue;
  const ratio=Math.min(devicePixelRatio||1,innerWidth<700?1.35:1.75);
  const pw=Math.max(1,Math.round(w*ratio)),ph=Math.max(1,Math.round(h*ratio));
  if(s.canvas.width!==pw||s.canvas.height!==ph){s.canvas.width=pw;s.canvas.height=ph;}
  s.camera.aspect=w/h;s.camera.updateProjectionMatrix();
  if(s.mixer){updateRig(s,now);active=active||!reduced.matches||!!s.gesture||(s.started>0&&now-s.started<1250);}else{
  let jump=0,squash=0,twist=0;
  const elapsed=(now-s.started)/700;
  if(!reduced.matches&&s.started&&elapsed<1){const e=Math.sin(Math.PI*elapsed);jump=.15*e;squash=.06*e;twist=s.kind==='dance'?.22*Math.sin(elapsed*Math.PI*4):.12*e;active=true;}
  const idle=!reduced.matches&&(s.id==='hero'||s.id==='secret');
  s.actor.position.y=jump+(idle?.025*Math.sin(t*1.8):0);
  s.actor.scale.set(1+squash,1-squash,1+squash);
  s.actor.rotation.y=twist+(idle?.13*Math.sin(t*.65):0);
  active=active||idle;
  }
  renderer.setSize(pw,ph,false);renderer.render(s.scene,s.camera);
  const ctx=s.canvas.getContext('2d');ctx.clearRect(0,0,pw,ph);ctx.drawImage(renderer.domElement,0,0,pw,ph);
  if(!s.painted){s.painted=true;s.stage.classList.add('has-model');}
 }
 dirty=false;if(active)frame=requestAnimationFrame(render);
 }catch(error){fallback(error);}
}
function react(id,kind){const s=stages.get(id);if(!s)return;s.kind=kind;s.started=performance.now();
 const map={wave:'Wave',dance:'Dance',surprise:'Jump',play:'Jump',sleep:'Sleep',tickle:'Dance'};
 if(!reduced.matches&&map[kind])playClip(s,map[kind]);if(kind==='scan'){s.camera.position.set(2.5,1.6,3.6);s.controls.update();}invalidate();}
async function init(){
 try{
 renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
 renderer.setPixelRatio(1);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.AgXToneMapping;renderer.toneMappingExposure=.92;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.setClearColor(0,0);
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback(new Error('WebGL context lost'));});
 const pmrem=new THREE.PMREMGenerator(renderer),room=new RoomEnvironment();environment=pmrem.fromScene(room,.04).texture;room.dispose();pmrem.dispose();
 const loader=new GLTFLoader();let asset;
 try{const url=new URL('./nailong%20(1).glb',import.meta.url);const response=await fetch(url,{method:'HEAD'});if(!response.ok)throw new Error('Rigged model not published');asset=await loader.loadAsync(url.href);let found=false;asset.scene.traverse(o=>{if(o.isSkinnedMesh)found=true;});if(!found||!['Idle','Wave','Dance','Jump','Sleep'].every(n=>asset.animations.some(a=>a.name===n)))throw new Error('Rig validation failed');rigged=true;clips=asset.animations;}catch(error){console.info('Using original static model:',error);asset=await loader.loadAsync(new URL('./nailong.glb',import.meta.url).href);clips=[];rigged=false;}
 const raw=asset.scene;raw.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(raw),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
 if(!Number.isFinite(size.y)||size.y<=0)throw new Error('Invalid model bounds');
 const factor=2/size.y;raw.scale.multiplyScalar(factor);raw.position.sub(center.multiplyScalar(factor));raw.position.y+=1;
 raw.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;for(const m of (Array.isArray(o.material)?o.material:[o.material])){if(!m)continue;if('envMapIntensity' in m)m.envMapIntensity=.65;if(m.name==='Nailong_Body_Mat'){m.roughness=.78;if('specularIntensity' in m)m.specularIntensity=.35;}else if((m.name==='Nailong_Eye_Mat'||m.name==='Nailong | Glossy Eye')){m.roughness=.22;if('clearcoat' in m)m.clearcoat=.28;if('clearcoatRoughness' in m)m.clearcoatRoughness=.3;}m.needsUpdate=true;}}});
 template=new THREE.Group();template.add(raw);
 observer=new IntersectionObserver(entries=>{for(const e of entries){const s=stages.get(e.target.dataset.dragon);if(s)s.visible=e.isIntersecting;}invalidate();},{rootMargin:'80px'});
 resizeObserver=new ResizeObserver(invalidate);
 for(const id of ids){const stage=document.querySelector('[data-dragon="'+id+'"]');if(stage)makeStage(stage);}
 document.querySelectorAll('[data-pose]').forEach(b=>b.addEventListener('click',()=>react('meet',b.dataset.pose)));
 document.querySelectorAll('[data-action]').forEach(b=>b.addEventListener('click',()=>{react(b.closest('#home')?'home':'touch',b.dataset.action);}));
 document.querySelector('#scan')?.addEventListener('click',()=>react('lab','scan'));
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&frame){cancelAnimationFrame(frame);frame=0;}for(const s of stages.values())s.lastTick=0;if(!document.hidden)invalidate();});
 const note=document.querySelector('#meet .muted');if(note)note.textContent=rigged?'V0.5 骨骼動畫已載入：待機、揮手、跳舞、跳躍、睡覺及面部互動。':'V0.5 引擎已就緒，目前使用原有靜態模型。';
 invalidate();
 }catch(error){fallback(error);}
}
init();
