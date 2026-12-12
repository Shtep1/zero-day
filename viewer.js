import * as T from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
const $=id=>document.getElementById(id),view=$('view'),scene=new T.Scene();
scene.background=new T.Color(0x9aa9a3);
const camera=new T.PerspectiveCamera(48,1,1,6000),renderer=new T.WebGLRenderer({antialias:true});
view.appendChild(renderer.domElement);renderer.setPixelRatio(Math.min(devicePixelRatio,2));
scene.add(new T.HemisphereLight(0xffffff,0x58604a,2));
const sun=new T.DirectionalLight(0xffffff,2);sun.position.set(200,500,100);scene.add(sun);
const ground=new T.Mesh(new T.PlaneGeometry(5000,5000),new T.MeshStandardMaterial({color:0x697d59}));ground.rotation.x=-Math.PI/2;scene.add(ground);
const stream=new Streaming.Stream(),chunks=new Map(),features=new Map();
let origin,xy,epoch=0,busy=false,dirty=false;
const target=new T.Vector3();let zoom=850,angle=.65;
function cameraUpdate(){camera.position.set(target.x+Math.sin(angle)*zoom*.65,zoom*.7,target.z+Math.cos(angle)*zoom*.65);camera.lookAt(target);ground.position.set(target.x,0,target.z)}
function resize(){renderer.setSize(view.clientWidth,view.clientHeight);camera.aspect=view.clientWidth/view.clientHeight;camera.updateProjectionMatrix()}
window.addEventListener('resize',resize);resize();cameraUpdate();renderer.setAnimationLoop(()=>renderer.render(scene,camera));
function remove(key){const ids=chunks.get(key);if(!ids)return;for(const id of ids){const f=features.get(id);if(--f.refs===0){scene.remove(f.mesh);f.mesh.geometry.dispose();f.mesh.material.dispose();features.delete(id)}}chunks.delete(key)}
function add(key,fs){const b=Streaming.bounds(...origin),ids=new Set();for(const f of fs){const id=f.kind+':'+f.id;if(ids.has(id))continue;let old=features.get(id);if(old){old.refs++;ids.add(id);continue}const pts=f.points.map(([lon,lat])=>new T.Vector2((lon-b[1])/(b[3]-b[1])*500-250,(lat-b[0])/(b[2]-b[0])*500-250));let mesh;if(f.kind==='building'&&pts.length>=4){mesh=new T.Mesh(new T.ExtrudeGeometry(new T.Shape(pts),{depth:f.height,bevelEnabled:false}),new T.MeshStandardMaterial({color:0xc0b5a3}));mesh.rotation.x=-Math.PI/2}else{mesh=new T.Line(new T.BufferGeometry().setFromPoints(pts.map(p=>new T.Vector3(p.x,.3,-p.y))),new T.LineBasicMaterial({color:f.kind==='road'?0xddddbb:f.kind==='water'?0x4488bb:0x335533}))}scene.add(mesh);features.set(id,{mesh,refs:1});ids.add(id)}chunks.set(key,ids)}
function desired(){const a=[];for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++)a.push([xy[0]+x,xy[1]+y]);return a.sort((a,b)=>Math.hypot(a[0]-xy[0],a[1]-xy[1])-Math.hypot(b[0]-xy[0],b[1]-xy[1]))}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function refresh(){dirty=true;if(busy)return;busy=true;try{while(dirty){dirty=false;const e=epoch,list=desired(),keys=new Set(list.map(p=>p.join(',')));let errors=0;for(const key of chunks.keys())if(!keys.has(key))remove(key);for(const p of list){if(e!==epoch||dirty)break;const key=p.join(',');if(chunks.has(key))continue;$('status').textContent='Загрузка · '+chunks.size+'/9';for(let attempt=0;attempt<2;attempt++){if(e!==epoch||dirty)break;try{const fs=await stream.get(...p);if(e===epoch&&!dirty)add(key,fs);break}catch(err){if(attempt===1){errors++;break}await wait(4000)}}if(!dirty&&e===epoch)await wait(1500)}if(e===epoch&&!dirty)$('status').textContent=chunks.size+'/9 участков · '+features.size+' объектов'+(errors?' · неполная загрузка, нажмите Загрузить для повтора':'')}}finally{busy=false}}
function move(force=true){const next=[origin[0]+Math.floor((target.x+250)/500),origin[1]+Math.floor((-target.z+250)/500)];const changed=!xy||next.some((v,i)=>v!==xy[i]);xy=next;cameraUpdate();if(force||changed)refresh()}
$('go').onclick=()=>{const next=Streaming.tile(...World.cities[$('city').value]);if(!origin||next.join(',')!==origin.join(',')){epoch++;for(const key of chunks.keys())remove(key);origin=next;target.set(0,0,0)}move()};
document.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{const d=b.dataset.d.split(',').map(Number);target.x+=d[0]*500;target.z-=d[1]*500;move()});
renderer.domElement.addEventListener('wheel',e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(e.deltaY*.001),180,2500);cameraUpdate()},{passive:false});
let drag=null;renderer.domElement.style.touchAction='none';renderer.domElement.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY,e.button];renderer.domElement.setPointerCapture(e.pointerId)});renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());renderer.domElement.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag[0],dy=e.clientY-drag[1];if(drag[2]===2)angle-=dx*.006;else{const s=zoom/Math.max(1,view.clientHeight);target.x+=(-dx*Math.cos(angle)-dy*Math.sin(angle))*s;target.z+=(dx*Math.sin(angle)-dy*Math.cos(angle))*s}drag=[e.clientX,e.clientY,drag[2]];move(false)});for(const ev of ['pointerup','pointercancel'])renderer.domElement.addEventListener(ev,()=>{if(drag){drag=null;move()}});
$('go').click();
