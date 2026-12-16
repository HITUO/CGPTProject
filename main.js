import * as THREE from 'three';
import { TRAINER_AIRCRAFT } from './src/aircraft-config.js';
import { calculateAerodynamics, windVector, windShearFactor } from './src/flight-model.js';
import { buildCockpit } from './src/cockpit.js';
import { integrateAttitude } from './src/rigid-body.js';
const $=id=>document.getElementById(id), clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), lerp=(a,b,t)=>a+(b-a)*t;
const DEG=Math.PI/180,KNOT=.514444,FT=3.28084;
let activeAircraft={...TRAINER_AIRCRAFT};
const aircraftPresets={trainer:{label:'基础教练机',mass:1050,wing:16.2,thrust:2400,stall:25,bank:55},sport:{label:'轻型运动机',mass:760,wing:12.8,thrust:1850,stall:22,bank:60},utility:{label:'通用运输机',mass:1450,wing:19.5,thrust:3200,stall:27,bank:48},'fighter-swift':{label:'F-17 雨燕战斗机',mass:2480,wing:24.5,thrust:16000,stall:43,bank:76,maxG:8,jet:true},'fighter-falcon':{label:'F-28 苍隼截击机',mass:4380,wing:32,thrust:28500,stall:48,bank:72,maxG:7.5,jet:true}};
function selectAircraft(id){const military=id.startsWith('fighter-');if(!military&&typeof career!=="undefined"&&!career.ownedAircraft.includes(id)){toast("该机型尚未解锁：请在职业生涯中购买");$("aircraftSelect").value=career.ownedAircraft.includes("trainer")?"trainer":career.ownedAircraft[0];return}const p=aircraftPresets[id]||aircraftPresets.trainer;activeAircraft={...activeAircraft,id:'skybound-'+id,name:p.label,massKg:p.mass,wingAreaM2:p.wing,maxThrustN:p.thrust,stallSpeedMS:p.stall,maxBankRad:p.bank*DEG,maxG:p.maxG||4.2,jet:!!p.jet};s.fuel=1;s.vel.set(0,0,0);s.pos.set(0,0,0);s.onGround=true;s.engine=false;s.throttle=0;if(typeof fighterVisual!=='undefined'){fighterVisual.visible=military;for(const o of civilianVisuals)o.visible=!military}sync();$('aircraftName').textContent=p.label;toast('已切换机型：'+p.label+' · 飞行状态已重置')}
const scene=new THREE.Scene();scene.background=new THREE.Color(0x9bc8dd);scene.fog=new THREE.Fog(0x9bc8dd,1800,8500);
const camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,.1,12000);
const renderer=new THREE.WebGLRenderer({canvas:$('view'),antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;
scene.add(new THREE.HemisphereLight(0xdcefff,0x69734e,2));const sun=new THREE.DirectionalLight(0xffefcf,2.4);sun.position.set(-500,900,-300);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);scene.add(sun);
const material=(c,r=.7,m=0)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m});
const terrainGeo=new THREE.PlaneGeometry(12000,12000,80,80),p=terrainGeo.attributes.position;
for(let i=0;i<p.count;i++){let x=p.getX(i),z=p.getY(i);p.setZ(i,Math.sin(x*.0017)*Math.cos(z*.0013)*20+Math.sin(x*.004+z*.002)*5)}
terrainGeo.computeVertexNormals();const terrain=new THREE.Mesh(terrainGeo,material(0x71865a));terrain.rotation.x=-Math.PI/2;terrain.position.y=-2.2;terrain.receiveShadow=true;scene.add(terrain);
const airportGroup=new THREE.Group();
const runway=new THREE.Group(),asphalt=new THREE.Mesh(new THREE.BoxGeometry(42,.5,1500),material(0x343a40));asphalt.position.y=-1.7;runway.add(asphalt);
for(let z=-690;z<700;z+=65){let stripe=new THREE.Mesh(new THREE.BoxGeometry(1.2,.08,28),material(0xf4f2e9));stripe.position.set(0,-1.38,z);runway.add(stripe)}
for(let x of [-17,17]){let edge=new THREE.Mesh(new THREE.BoxGeometry(.8,.08,1450),material(0xf4f2e9));edge.position.set(x,-1.38,0);runway.add(edge)}airportGroup.add(runway);
// SKYBOUND 6.0 airport environment: taxiway, apron, hangars and tower.
const taxiway=new THREE.Mesh(new THREE.BoxGeometry(28,.35,680),material(0x41484b));taxiway.position.set(72,-1.72,0);airportGroup.add(taxiway);
const apron=new THREE.Mesh(new THREE.BoxGeometry(190,.35,250),material(0x555b5d));apron.position.set(145,-1.72,0);airportGroup.add(apron);
for(let z=-310;z<=310;z+=35){const mark=new THREE.Mesh(new THREE.BoxGeometry(.7,.06,13),material(0xe8e5d8));mark.position.set(72,-1.48,z);airportGroup.add(mark)}
const hangarMat=material(0x89969a),hangarRoof=material(0x344b59),hangarDoor=material(0x243640);
function buildHangar(x,z,w=92,h=34,d=78){const g=new THREE.Group();const body=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),hangarMat);body.position.y=h/2-1;g.add(body);const roof=new THREE.Mesh(new THREE.ConeGeometry(w*.72,13,4),hangarRoof);roof.rotation.y=Math.PI/4;roof.scale.set(1,.7,d/w);roof.position.y=h+5;g.add(roof);const door=new THREE.Mesh(new THREE.BoxGeometry(w*.62,h*.72,.8),hangarDoor);door.position.set(0,h*.36,d/2+.45);g.add(door);g.position.set(x,0,z);g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});airportGroup.add(g)}
buildHangar(205,-170);buildHangar(205,0);buildHangar(205,170);
const tower=new THREE.Group();const towerBase=new THREE.Mesh(new THREE.BoxGeometry(24,48,24),material(0x78858a));towerBase.position.y=24;tower.add(towerBase);const towerCabin=new THREE.Mesh(new THREE.BoxGeometry(36,15,36),material(0x244a5a,.3,.2));towerCabin.position.y=55;tower.add(towerCabin);const towerRoof=new THREE.Mesh(new THREE.BoxGeometry(40,3,40),material(0x25323a));towerRoof.position.y=64;tower.add(towerRoof);tower.position.set(-135,0,65);tower.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});airportGroup.add(tower);
const edgeLightMat=new THREE.MeshBasicMaterial({color:0x9feaff}),thresholdMat=new THREE.MeshBasicMaterial({color:0xfff2bf}),airportLights=new THREE.Group();
for(let z=-700;z<=700;z+=70){for(let x of [-23,23]){const l=new THREE.Mesh(new THREE.SphereGeometry(1.25,8,6),edgeLightMat);l.position.set(x,-.6,z);airportLights.add(l)}}
// SKYBOUND 22.0: runway centerline and approach-light geometry for night/low-visibility operations.
const centerlineWhite=new THREE.MeshBasicMaterial({color:0xeaf7ff});
const centerlineRed=new THREE.MeshBasicMaterial({color:0xff554f});
const approachWhite=new THREE.MeshBasicMaterial({color:0xfff4d6});
const thresholdGreen=new THREE.MeshBasicMaterial({color:0x45ff9a});
const runwayEndRed=new THREE.MeshBasicMaterial({color:0xff3c45});
for(let z=-660;z<=660;z+=55){
 const nearEnd=z>480;
 const light=new THREE.Mesh(new THREE.SphereGeometry(.85,8,6),nearEnd?centerlineRed:centerlineWhite);
 light.position.set(0,-.48,z);airportLights.add(light);
}
for(let z=-780;z>=-1080;z-=30){
 const light=new THREE.Mesh(new THREE.SphereGeometry(1.05,8,6),approachWhite);
 light.position.set(0,-.48,z);airportLights.add(light);
}
for(let x=-18;x<=18;x+=6){
 const cross=new THREE.Mesh(new THREE.SphereGeometry(1.05,8,6),approachWhite);
 cross.position.set(x,-.48,-900);airportLights.add(cross);
}
for(let x=-16;x<=16;x+=4){
 const green=new THREE.Mesh(new THREE.SphereGeometry(1.1,8,6),thresholdGreen);
 green.position.set(x,-.48,-750);airportLights.add(green);
 const red=new THREE.Mesh(new THREE.SphereGeometry(1.1,8,6),runwayEndRed);
 red.position.set(x,-.48,750);airportLights.add(red);
}
// Four-lamp PAPI bar beside the approach end; colors update from glide-path error.
 const papiLamps=[];
 for(let i=0;i<4;i++){
  const lampMat=new THREE.MeshBasicMaterial({color:0xff554e});
  const bulb=new THREE.Mesh(new THREE.BoxGeometry(2.2,1.1,3.2),lampMat);
  bulb.position.set(-31+i*3.1,-.15,-585);airportLights.add(bulb);papiLamps.push(bulb);
 }
for(let z of [-690,690])for(let x=-16;x<=16;x+=8){const l=new THREE.Mesh(new THREE.SphereGeometry(1.6,8,6),thresholdMat);l.position.set(x,-.55,z);airportLights.add(l)}airportGroup.add(airportLights);scene.add(airportGroup);
const treeGeo=new THREE.ConeGeometry(5,18,6),treeMat=material(0x345c3d),trunkGeo=new THREE.CylinderGeometry(1,1.3,5,6),trunkMat=material(0x65503a);
for(let i=0;i<190;i++){let x=(Math.random()-.5)*3800,z=(Math.random()-.5)*3800;if(Math.abs(x)<100&&Math.abs(z)<900)continue;let t=new THREE.Mesh(treeGeo,treeMat);t.position.set(x,7,z);t.castShadow=true;scene.add(t);let tr=new THREE.Mesh(trunkGeo,trunkMat);tr.position.set(x,-.5,z);scene.add(tr)}
// Procedural cloud layer and local rain particles; lightweight geometry for browser performance.
const cloudGroup=new THREE.Group();cloudGroup.visible=false;scene.add(cloudGroup);
const cloudMat=new THREE.MeshStandardMaterial({color:0xf1f5f7,roughness:1,transparent:true,opacity:.82,depthWrite:false});
for(let i=0;i<22;i++){const cloud=new THREE.Group(),cx=(Math.random()-.5)*3200,cz=(Math.random()-.5)*3200,cy=560+Math.random()*260;for(let j=0;j<5;j++){const puff=new THREE.Mesh(new THREE.SphereGeometry(48+Math.random()*34,8,6),cloudMat);puff.scale.y=.38;puff.position.set((j-2)*42,Math.random()*18,Math.sin(j*1.7)*30);cloud.add(puff)}cloud.position.set(cx,cy,cz);cloudGroup.add(cloud)}
const rainCount=420,rainPositions=new Float32Array(rainCount*3),rainGeo=new THREE.BufferGeometry();
for(let i=0;i<rainCount;i++){rainPositions[i*3]=(Math.random()-.5)*360;rainPositions[i*3+1]=Math.random()*260;rainPositions[i*3+2]=(Math.random()-.5)*360}
rainGeo.setAttribute('position',new THREE.BufferAttribute(rainPositions,3));
const rain=new THREE.Points(rainGeo,new THREE.PointsMaterial({color:0xb9d9eb,size:1.7,transparent:true,opacity:.55}));rain.visible=false;scene.add(rain);
const airportProfiles={
 valley:{name:"青岚平原机场",type:"平原支线机场",runway:0x343a40,ground:0x71865a,hangar:0x89969a,roof:0x344b59,tower:0x244a5a,sky:0x9bc8dd,scale:1,description:"标准长度跑道、开阔平原环境，适合练习起降与基础航线。"},
 coast:{name:"蓝湾海岸机场",type:"海岸机场",runway:0x3b454b,ground:0x638b78,hangar:0xb8c7c5,roof:0x315e70,tower:0x176477,sky:0x9bcbd4,scale:1.08,description:"海风色调与更长的跑道布局，适合航线巡航和侧风练习。"},
 highland:{name:"云岭高原机场",type:"高原机场",runway:0x45464a,ground:0x7b8060,hangar:0xaaa18c,roof:0x594b3d,tower:0x69543d,sky:0xb6c1ce,scale:.94,description:"冷色天空与紧凑机场布局，适合仪表飞行和精准着陆。"}
};
let airportProfile=airportProfiles.valley;
const environment={day:'day',weather:'clear',autoTime:0,dynamicWeather:false,dynamicClock:0,dynamicIndex:0};
const weatherCycle=[{id:'breeze',wind:7,gust:2,rain:false,clouds:true,label:'微风云层'},{id:'gusty',wind:15,gust:8,rain:false,clouds:true,label:'阵风增强'},{id:'rain',wind:12,gust:7,rain:true,clouds:true,label:'降雨天气'},{id:'fog',wind:4,gust:1,rain:false,clouds:true,label:'低能见度'},{id:'clear',wind:2,gust:0,rain:false,clouds:false,label:'天气转晴'}];
function setWeatherStage(w){environment.weather=w.id;s.wind=w.wind;s.gust=w.gust;$("wind").value=String(w.wind<=0?0:w.wind<=5?5:w.wind<=12?12:20);$("gust").value=String(w.gust<=0?0:w.gust<=3?3:w.gust<=7?7:12);rain.visible=!!w.rain;cloudGroup.visible=!!w.clouds;applyDaylight(environment.autoTime)}
function updateDynamicWeather(dt){if(!environment.dynamicWeather)return;environment.dynamicClock+=dt;if(environment.dynamicClock>=48){environment.dynamicClock=0;environment.dynamicIndex=(environment.dynamicIndex+1)%weatherCycle.length;const w=weatherCycle[environment.dynamicIndex];setWeatherStage(w);toast("动态天气变化："+w.label+" · 风速 "+w.wind+" kt")}}
function applyDaylight(t=0){
 const presets={dawn:{sun:0xffb47d,sky:0x9a9db4,hemi:1.05,key:1.35,x:-600,y:240,z:-500},day:{sun:0xffefcf,sky:0x9bc8dd,hemi:2,key:2.4,x:-500,y:900,z:-300},dusk:{sun:0xff895d,sky:0x665b75,hemi:.7,key:1.1,x:650,y:180,z:500},night:{sun:0x9ab5e8,sky:0x081321,hemi:.22,key:.18,x:-350,y:120,z:-250}};
 const phase=environment.day==='auto'?((Math.sin(t*.035)+1)*.5):null;
 let mode=environment.day==='auto'?(phase<.22?'night':phase<.42?'dawn':phase<.76?'day':phase<.9?'dusk':'night'):environment.day;
 const p=presets[mode]||presets.day;sun.color.setHex(p.sun);sun.position.set(p.x,p.y,p.z);sun.intensity=p.key;scene.children.find(o=>o.isHemisphereLight).intensity=p.hemi;const skyColor=mode==='night'?p.sky:airportProfile.sky;scene.background.setHex(skyColor);
 if(scene.fog){scene.fog.color.setHex(skyColor);scene.fog.near=environment.weather==='fog'?250:environment.weather==='rain'?500:environment.weather==='storm'?350:1800;scene.fog.far=environment.weather==='fog'?1500:environment.weather==='rain'?3400:environment.weather==='storm'?2300:8500}
 airportLights.visible=mode==='night'||mode==='dawn'||mode==='dusk';lamp.intensity=s.light?(mode==='night'?7:4):0;environment.lightPhase=mode;
}
function selectAirport(id){
 const profile=airportProfiles[id]||airportProfiles.valley;
 airportProfile=profile;
 airportGroup.scale.set(1,1,profile.scale);
 asphalt.material.color.setHex(profile.runway);
 terrain.material.color.setHex(profile.ground);
 hangarMat.color.setHex(profile.hangar);
 hangarRoof.color.setHex(profile.roof);
 towerCabin.material.color.setHex(profile.tower);
 scene.fog.color.setHex(profile.sky);
 if(environment.day!=='night')scene.background.setHex(profile.sky);
 $("airportName").textContent=profile.name+" · "+profile.type;
 $("airportDescription").textContent=profile.description;
 $("airportSelect").value=id;
 const mode=flightModes[modeState.id]||flightModes.free;
 modeState.elapsed=0;modeState.remaining=mode.time||0;modeState.active=true;modeState.finished=false;modeState.bankHold=0;modeState.bankCount=0;modeState.bankArmed=true;
 reset();
 toast("已切换机场："+profile.name);
}
const plane=new THREE.Group();scene.add(plane);
const instructorPlane=new THREE.Group();scene.add(instructorPlane);const coachMat=new THREE.MeshStandardMaterial({color:0x2d8195,metalness:.25,roughness:.5}),coachAccent=new THREE.MeshStandardMaterial({color:0xf0c66c,metalness:.2,roughness:.45});const coachPart=(geo,mat,x,y,z,rx=0)=>{const o=new THREE.Mesh(geo,mat);o.position.set(x,y,z);o.rotation.x=rx;o.castShadow=true;instructorPlane.add(o)};coachPart(new THREE.CylinderGeometry(.42,.58,7.8,12),coachMat,0,0,0,Math.PI/2);coachPart(new THREE.ConeGeometry(.42,2.4,12),coachAccent,0,0,5,Math.PI/2);coachPart(new THREE.BoxGeometry(8.8,.16,2.1),coachMat,0,.1,-.4);coachPart(new THREE.BoxGeometry(2.4,.12,1.1),coachAccent,0,.25,-3.3);coachPart(new THREE.BoxGeometry(.14,1.1,1.5),coachMat,0,.7,-3.3);
const cockpit=buildCockpit(THREE,plane);
const white=material(0xe7e9e5,.35),blue=material(0x1e536f,.35),glass=new THREE.MeshStandardMaterial({color:0x244c60,metalness:.4,roughness:.2,transparent:true,opacity:.8}),dark=material(0x202a31),rubber=material(0x15191c),metal=material(0x9aa5a8,.3,.7);
function part(g,m,parent=plane,x=0,y=0,z=0){let o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
part(new THREE.CylinderGeometry(.78,.9,9,16),white,plane,0,0,0).rotation.x=Math.PI/2;
part(new THREE.ConeGeometry(.78,2.2,16),blue,plane,0,0,5.5).rotation.x=Math.PI/2;
part(new THREE.ConeGeometry(.55,2.8,16),white,plane,0,0,-5.8).rotation.x=-Math.PI/2;
part(new THREE.BoxGeometry(11.2,.18,2.3),white,plane,0,.45,-.2);part(new THREE.BoxGeometry(3.3,.15,1.25),blue,plane,0,.8,-5.2);part(new THREE.BoxGeometry(.18,1.5,2.1),white,plane,0,1.1,-5.2);
part(new THREE.BoxGeometry(1.5,1.2,2.1),glass,plane,0,.9,1.6);part(new THREE.BoxGeometry(1.5,1.2,1.8),glass,plane,0,.9,-.3);
const propeller=new THREE.Group();plane.add(propeller);propeller.position.z=6.7;part(new THREE.BoxGeometry(.18,3.4,.22),dark,propeller);part(new THREE.SphereGeometry(.24,12,8),metal,propeller);
const wheels=[];for(let x of [-2.3,2.3]){part(new THREE.CylinderGeometry(.08,.1,1.3,8),metal,plane,x,-.8,1.1);let w=part(new THREE.CylinderGeometry(.48,.48,.22,16),rubber,plane,x,-1.35,1.1);w.rotation.z=Math.PI/2;wheels.push(w)}
const tailWheel=part(new THREE.CylinderGeometry(.22,.22,.13,12),rubber,plane,0,-.75,-5.7);tailWheel.rotation.z=Math.PI/2;
const lamp=new THREE.SpotLight(0xffedc8,0,260,Math.PI/7,.5,1);plane.add(lamp);lamp.position.set(0,-.1,5.8);lamp.target.position.set(0,-2,80);plane.add(lamp.target);
const civilianVisuals=[...plane.children],fighterVisual=new THREE.Group();fighterVisual.visible=false;plane.add(fighterVisual);const fighterSkin=material(0x667985,.42,.38),fighterGlass=material(0x4c8798,.2,.5),fighterAccent=material(0xc3d0d2,.4,.25);const fighterPart=(g,m,x,y,z,rx=0,ry=0,rz=0)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.rotation.set(rx,ry,rz);o.castShadow=true;fighterVisual.add(o)};fighterPart(new THREE.CylinderGeometry(.68,.9,13,12),fighterSkin,0,0,-.1,Math.PI/2);fighterPart(new THREE.ConeGeometry(.68,4.5,12),fighterAccent,0,0,8.5,Math.PI/2);fighterPart(new THREE.BoxGeometry(1.65,1.2,3.2),fighterGlass,0,.82,2.1);for(const side of [-1,1])fighterPart(new THREE.BoxGeometry(5.8,.22,4.8),fighterSkin,side*3.1,0,-.6,0,0,side*.12);fighterPart(new THREE.BoxGeometry(3.2,.18,2.1),fighterSkin,0,.05,-5.2);fighterPart(new THREE.BoxGeometry(.2,1.6,2.4),fighterSkin,0,.8,-5.3);

 // SKYBOUND 11.0: AI traffic follows scheduled circuits with separated altitude bands.
 const trafficAircraft=[];
 const trafficRoutes=[
  {call:"SB201",type:"教练机",color:0xe7e9e5,accent:0x27718d,speed:58,phase:.02,points:[[0,3,-650],[0,3,360],[0,18,820],[110,105,1080],[620,185,980],[920,185,240],[780,185,-570],[260,95,-1040],[0,18,-1000]]},
  {call:"SB342",type:"通用机",color:0xd9e2e7,accent:0xc0783d,speed:72,phase:.39,points:[[1150,560,-1450],[1750,590,-600],[1700,610,650],[950,580,1450],[250,560,700],[350,550,-650]]},
  {call:"SB118",type:"轻型机",color:0xe8e2c9,accent:0x4e9b82,speed:51,phase:.68,points:[[-650,265,-900],[-1150,280,-450],[-1250,265,450],[-700,245,1050],[-180,235,650],[-160,250,-400]]}
 ];
 function makeTrafficAircraft(spec){
  const group=new THREE.Group(),bodyMat=material(spec.color,.48,.16),accentMat=material(spec.accent,.4,.2),glassMat=material(0x294c5d,.25,.45),darkMat=material(0x202a31,.65);
  const add=(geo,mat,x,y,z,rx=0,ry=0,rz=0)=>{const mesh=new THREE.Mesh(geo,mat);mesh.position.set(x,y,z);mesh.rotation.set(rx,ry,rz);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);return mesh};
  add(new THREE.CylinderGeometry(.48,.58,9.4,12),bodyMat,0,0,0,Math.PI/2);
  add(new THREE.ConeGeometry(.48,1.9,12),accentMat,0,0,5.45,Math.PI/2);
  add(new THREE.BoxGeometry(11,.16,2.2),bodyMat,0,.12,-.2);
  add(new THREE.BoxGeometry(3.2,.14,1.2),accentMat,0,.35,-4.6);
  add(new THREE.BoxGeometry(.16,1.1,1.7),bodyMat,0,.75,-4.6);
  add(new THREE.BoxGeometry(1.35,1.05,1.8),glassMat,0,.62,1.35);
  const prop=new THREE.Group();group.add(prop);prop.position.z=6.2;
  const blade=new THREE.Mesh(new THREE.BoxGeometry(.12,2.6,.13),darkMat);prop.add(blade);
  const hub=new THREE.Mesh(new THREE.SphereGeometry(.2,8,6),accentMat);prop.add(hub);
  const red=add(new THREE.SphereGeometry(.2,8,6),new THREE.MeshBasicMaterial({color:0xff3344}),-5.7,.1,-.2);
  const green=add(new THREE.SphereGeometry(.2,8,6),new THREE.MeshBasicMaterial({color:0x36ff9a}),5.7,.1,-.2);
  const beacon=add(new THREE.SphereGeometry(.22,8,6),new THREE.MeshBasicMaterial({color:0xff493d}),0,.85,-.6);
  scene.add(group);
  const curve=new THREE.CatmullRomCurve3(spec.points.map(p=>new THREE.Vector3(p[0],p[1],p[2])),true,'catmullrom',.42);
  return {...spec,group,curve,length:curve.getLength(),progress:spec.phase,prop,red,green,beacon,phaseText:"巡航"};
 }
 trafficRoutes.forEach(spec=>trafficAircraft.push(makeTrafficAircraft(spec)));
 let trafficWarningCooldown=0,trafficUiClock=0;
 function updateTraffic(dt){
  trafficWarningCooldown=Math.max(0,trafficWarningCooldown-dt);
  let nearest=Infinity,nearestVertical=Infinity,nearestCall="";
  for(const ac of trafficAircraft){
   const current=ac.curve.getPointAt(ac.progress);
   const taxiBlend=clamp((current.y-4)/38,0,1);
   const groundspeed=lerp(7.5,ac.speed,taxiBlend);
   ac.progress=(ac.progress+groundspeed*dt/ac.length)%1;
   const point=ac.curve.getPointAt(ac.progress),tangent=ac.curve.getTangentAt(ac.progress).normalize();
   const before=ac.curve.getTangentAt((ac.progress-.002+1)%1),after=ac.curve.getTangentAt((ac.progress+.002)%1);
   const yaw=Math.atan2(tangent.x,tangent.z);
   const yawDelta=Math.atan2(Math.sin(Math.atan2(after.x,after.z)-Math.atan2(before.x,before.z)),Math.cos(Math.atan2(after.x,after.z)-Math.atan2(before.x,before.z)));
   const bank=clamp(yawDelta*groundspeed*2.4,-.38,.38);
   ac.group.position.copy(point);
   ac.group.rotation.order='YXZ';
   ac.group.rotation.set(-Math.atan2(tangent.y,Math.hypot(tangent.x,tangent.z)),yaw,-bank);
   ac.prop.rotation.z+=dt*groundspeed*2.8;
   const blink=Math.sin(performance.now()*.006+ac.progress*12)>-.15;
   ac.red.visible=blink;ac.green.visible=blink;ac.beacon.visible=blink;
   ac.phaseText=point.y<8?"地面滑行":point.y<75?"起飞 / 进近":point.y<330?"机场航线":"区域巡航";
   const dx=point.x-s.pos.x,dz=point.z-s.pos.z,dy=point.y-s.pos.y,horizontal=Math.hypot(dx,dz);
   if(horizontal<nearest){nearest=horizontal;nearestVertical=Math.abs(dy);nearestCall=ac.call}
  }
  trafficUiClock-=dt;
  if(trafficUiClock<=0){
   trafficUiClock=.5;
   const list=$("trafficList");
   if(list)list.textContent=trafficAircraft.map(a=>a.call+"  "+a.type+" · "+a.phaseText).join("\n");
   $("trafficNearest").textContent=(nearest===Infinity?"—":(nearest/1852).toFixed(1)+" NM")+" · "+nearestCall;
  }
  if(trafficWarningCooldown<=0&&nearest<950&&nearestVertical<150){
   trafficWarningCooldown=16;
   toast("空域交通提示："+nearestCall+" 接近，水平距 "+Math.round(nearest)+" m");
  }
 }

const s={pos:new THREE.Vector3(),vel:new THREE.Vector3(),yaw:0,pitch:0,roll:0,p:0,q:0,r:0,throttle:0,mixture:1,prop:1,trim:0,aileron:0,elevator:0,rudder:0,flaps:0,gear:true,brake:true,engine:false,paused:false,light:false,fuel:1,temp:20,rpm:0,wind:0,windDirection:0,gust:0,autopilot:false,targetHeading:0,targetAltitude:1000,aero:{airspeed:0,aoa:0,sideslip:0,loadFactor:1,stallWarning:false,stallSeverity:0,buffet:0},camera:'chase',assist:'easy',onGround:true,vs:0};
const missions={
 free:{name:"自由飞行",checkpoints:[],description:"自由探索，不设任务限制。"},
 custom:{name:"自定义航线",checkpoints:[],description:"在任务编辑器中添加航点。"},
 circuit:{name:"航线巡检",checkpoints:[{x:0,z:480,label:"北侧航点"},{x:420,z:480,label:"东侧航点"},{x:420,z:-360,label:"南侧航点"},{x:0,z:-520,label:"返场航点"}],description:"依次穿越 4 个航点，再返回跑道完成着陆。"},
 landing:{name:"起降挑战",checkpoints:[],description:"完成一次起飞，并在跑道范围内平稳着陆。"},
 airCombat:{name:"空战训练",mission:"free",assist:"normal",time:210,combatGoal:3,description:"驾驶 F-17 击落 3 架靶机。"},
 intercept:{name:"截击任务",mission:"free",assist:"realistic",time:180,combatGoal:2,description:"驾驶 F-28 在限时内拦截 2 架靶机。"},
 combatSurvival:{name:"空域生存",mission:"free",assist:"normal",time:180,combatGoal:2,description:"在 3 分钟内击落至少 2 个目标。"},
 waypointRace:{name:"航点竞速",checkpoints:[{x:0,z:520,label:"起始门"},{x:480,z:420,label:"东侧门"},{x:520,z:-360,label:"东北门"},{x:-420,z:-430,label:"西侧门"},{x:0,z:-560,label:"返场门"}],description:"5 分钟内依次穿越 5 个航点，再返场着陆。"},
 lowLevel:{name:"低空巡航",checkpoints:[{x:0,z:420,label:"低空门 1"},{x:320,z:260,label:"低空门 2"},{x:300,z:-220,label:"低空门 3"},{x:-220,z:-420,label:"低空门 4"}],minAltitude:35,maxAltitude:145,description:"保持低空高度，依次穿越 4 个航点并返场着陆。"}
};
const missionState={id:"circuit",index:0,airborne:false,completed:false,score:0,lastLanding:"尚未着陆"};

const flightModes={
 free:{name:"自由飞行",mission:"free",assist:"easy",description:"自由探索，不限时、不设任务目标。"},
 training:{name:"新手训练",mission:"landing",assist:"easy",tutorial:true,description:"练习启动、滑跑、起飞、巡航和着陆。"},
 trainingAcademy:{name:"飞行训练学院",mission:"landing",assist:"easy",academy:true,description:"分阶段完成发动机启动、滑跑起飞、爬升、转弯、平飞与标准着陆。"},
 academyExam:{name:"飞行执照考核",mission:"landing",assist:"normal",academy:true,exam:true,time:420,description:"七项独立飞行考核，教练不提供操作提示；限时 7 分钟，达到 780 分方可通过。"},
 dynamicWeather:{name:"动态天气航线",mission:"circuit",assist:"normal",weather:"dynamic",day:"auto",time:360,description:"完成航线期间天气将逐步变化，注意风速、阵风、降雨和能见度。"},
 timeTrial:{name:"计时航线",mission:"circuit",assist:"normal",time:240,description:"在 4 分钟内完成全部航点并返场着陆。"},
 crosswind:{name:"侧风着陆",mission:"landing",assist:"normal",wind:18,direction:90,gust:5,description:"在 18 kt 横风和阵风中完成着陆。"},
 instrument:{name:"仪表飞行",mission:"circuit",assist:"realistic",weather:"fog",day:"night",time:360,description:"夜间低能见度条件下依靠仪表和导航完成航线。"},
 engineOut:{name:"发动机失效迫降",mission:"landing",assist:"normal",engineOut:true,description:"发动机推力失效，管理能量并尝试迫降。"},
 stallRecovery:{name:"失速恢复挑战",mission:"free",assist:"normal",time:100,stallRecovery:true,description:"在高度余量内降低迎角、恢复空速并稳定飞行。"},
 systemFailure:{name:"故障返场",mission:"landing",assist:"normal",time:240,systemFailure:true,description:"飞行开始约 28 秒后触发发动机故障，管理能量并返场着陆。"},
 aerobatics:{name:"特技挑战",mission:"free",assist:"realistic",time:180,bankGoal:3,description:"在 3 分钟内完成 3 次持续大坡度转弯。"},
 precision:{name:"精准着陆",mission:"landing",assist:"normal",wind:0,direction:0,gust:0,description:"静风条件下争取高分、平稳且对正跑道的着陆。"},
 waypointRace:{name:"航点竞速",mission:"waypointRace",assist:"normal",time:300,description:"5 分钟内穿越 5 个航点并安全返场。"},
 lowLevel:{name:"低空巡航",mission:"lowLevel",assist:"easy",time:240,description:"保持 35–145 米高度，穿越 4 个低空航点并返场。"}
};
const modeState={id:"free",elapsed:0,remaining:0,active:true,finished:false,engineOut:false,bankHold:0,bankCount:0,bankArmed:true};
const academyState={step:0,turnHold:0,levelHold:0,complete:false};
const instructorState={score:1000,feedback:"欢迎参加飞行训练。我会在旁边伴飞并给出实时建议。",grade:"待评定",clock:0,penaltyClock:0,awarded:false};
const academyLessons=[{title:"第一课 · 启动发动机",hint:"按 I 或点击发动机按钮启动发动机。",key:"I"},{title:"第二课 · 释放刹车",hint:"按 B 释放刹车，准备进入跑道滑跑。",key:"B"},{title:"第三课 · 滑跑与起飞",hint:"按住 Shift 增加油门；空速达到约 30 m/s 后轻柔抬头起飞。",key:"Shift + 鼠标 / W"},{title:"第四课 · 爬升与收轮",hint:"爬升至 120 m 以上，保持安全空速，然后按 G 收起起落架。",key:"G"},{title:"第五课 · 转弯练习",hint:"用 A/D 建立 18°–35° 坡度并保持约 1.2 秒，再回正机翼。",key:"A / D"},{title:"第六课 · 平飞与着陆构型",hint:"机翼回正后，下降至进近高度，放下起落架并将襟翼设为 20°。",key:"G · F"},{title:"第七课 · 安全着陆",hint:"对正跑道，控制下降率与速度，完成一次平稳着陆。",key:"保持跑道对正"}];
const combatState={targets:[],selected:-1,gunAmmo:420,missiles:4,gunCooldown:0,missileCooldown:0,projectiles:[],destroyed:0,score:0};
function buildCombatTargets(){[[-160,820,1180],[620,980,1780],[-820,760,1980],[1180,1120,540]].forEach((p,i)=>{const g=new THREE.Group(),b=new THREE.Mesh(new THREE.SphereGeometry(5,10,8),material(0xd17b54)),w=new THREE.Mesh(new THREE.BoxGeometry(22,1.4,5),material(0x9b5946));g.add(b,w);g.position.set(...p);g.visible=false;scene.add(g);combatState.targets.push({group:g,hp:100,alive:true,phase:i*1.7,base:new THREE.Vector3(...p),label:"靶机 "+(i+1)})})}buildCombatTargets();
function resetCombat(){combatState.selected=-1;combatState.gunAmmo=420;combatState.missiles=4;combatState.gunCooldown=0;combatState.missileCooldown=0;combatState.projectiles.forEach(p=>scene.remove(p.mesh));combatState.projectiles=[];combatState.destroyed=0;combatState.score=0;combatState.targets.forEach(t=>{t.hp=100;t.alive=true;t.group.visible=true;t.group.position.copy(t.base)})}
function combatMode(){return !!flightModes[modeState.id]?.combatGoal}
function targetAngle(t){const v=t.group.position.clone().sub(s.pos),f=new THREE.Vector3(Math.sin(s.yaw)*Math.cos(s.pitch),Math.sin(s.pitch),Math.cos(s.yaw)*Math.cos(s.pitch));return {distance:v.length(),angle:f.angleTo(v.normalize())}}
function lockCombatTarget(){let best=-1,d=Infinity;combatState.targets.forEach((t,i)=>{if(!t.alive)return;const a=targetAngle(t);if(a.distance<2600&&a.angle<18*DEG&&a.distance<d){best=i;d=a.distance}});combatState.selected=best;toast(best>=0?"已锁定 "+combatState.targets[best].label:"未获得锁定，请将机头对准目标")}
function launchMissile(){if(!combatMode())return toast("仅空战模式可用");if(combatState.missiles<=0)return toast("训练弹已用完");const t=combatState.targets[combatState.selected];if(!t?.alive)return toast("请先按 T 锁定目标");const a=targetAngle(t);if(a.distance>2600||a.angle>22*DEG)return toast("锁定不稳定");if(combatState.missileCooldown>0)return;const mesh=new THREE.Mesh(new THREE.SphereGeometry(.7,8,6),new THREE.MeshBasicMaterial({color:0xffb45e}));mesh.position.copy(s.pos);scene.add(mesh);combatState.projectiles.push({mesh,target:t,speed:210,life:12});combatState.missiles--;combatState.missileCooldown=2.4;toast("训练弹发射 · 剩余 "+combatState.missiles)}
function destroyCombatTarget(t){if(!t.alive)return;t.alive=false;t.hp=0;t.group.visible=false;combatState.destroyed++;combatState.score+=300;missionState.score=combatState.score;if(combatState.selected===combatState.targets.indexOf(t))combatState.selected=-1;toast(t.label+" 击落 · "+combatState.destroyed+"/4")}
function updateWeapons(dt){const active=combatMode();combatState.targets.forEach(t=>{t.group.visible=active&&t.alive;if(active&&t.alive){t.group.position.x=t.base.x+Math.sin(modeState.elapsed*.34+t.phase)*48;t.group.position.y=t.base.y+Math.sin(modeState.elapsed*.7+t.phase)*16;t.group.position.z=t.base.z+Math.cos(modeState.elapsed*.27+t.phase)*35}});if(!active)return;combatState.gunCooldown=Math.max(0,combatState.gunCooldown-dt);combatState.missileCooldown=Math.max(0,combatState.missileCooldown-dt);if(keys.has(" ")&&combatState.gunCooldown<=0&&combatState.gunAmmo>0){combatState.gunCooldown=.13;combatState.gunAmmo--;const t=combatState.targets[combatState.selected];if(t?.alive){const a=targetAngle(t);if(a.distance<760&&a.angle<4.5*DEG){t.hp-=17;if(t.hp<=0)destroyCombatTarget(t)}}}for(let i=combatState.projectiles.length-1;i>=0;i--){const p=combatState.projectiles[i],t=p.target;p.life-=dt;if(!t.alive||p.life<=0){scene.remove(p.mesh);combatState.projectiles.splice(i,1);continue}p.mesh.position.addScaledVector(t.group.position.clone().sub(p.mesh.position).normalize(),p.speed*dt);if(p.mesh.position.distanceTo(t.group.position)<22){destroyCombatTarget(t);scene.remove(p.mesh);combatState.projectiles.splice(i,1)}}const t=combatState.targets[combatState.selected];$("weaponStatus").textContent="机炮 "+combatState.gunAmmo+" · 制导弹 "+combatState.missiles+" · 击落 "+combatState.destroyed+"/4";$("targetStatus").textContent=t?.alive?t.label+" · "+Math.round(targetAngle(t).distance)+" m · "+Math.round(t.hp)+"%":"未锁定目标"}
const systems={airframe:0,gear:0,engine:0,controls:0,engineFailed:false,overheatTime:0,overloadTime:0,repairCount:0};
function damageSystem(key,amount,reason){systems[key]=clamp(systems[key]+amount,0,100);if(key==="engine"&&systems.engine>=88){systems.engineFailed=true;s.engine=false;s.throttle=0;s.rpm=0}if(reason)toast("系统损伤："+reason+"（"+Math.round(systems[key])+"%）")}
function repairAircraft(){if(!s.onGround||s.vel.length()>1.8||Math.abs(s.pos.x)>230||Math.abs(s.pos.z)>820){toast("维修条件：请在机场附近停稳飞机");return}systems.airframe=systems.gear=systems.engine=systems.controls=0;systems.engineFailed=false;systems.overheatTime=systems.overloadTime=0;s.fuel=1;s.temp=25;s.engine=false;s.throttle=0;s.rpm=0;systems.repairCount++;sync();toast("检修完成：机体、起落架与发动机已修复，燃油已补充")}
const CAREER_KEY="skybound-career-v1";
const careerDefaults={level:1,xp:0,credits:500,flightSeconds:0,flights:0,landings:0,smoothLandings:0,bestScore:0,academyGrade:0,ownedAircraft:["trainer"],medals:[]};
function loadCareer(){try{const saved=JSON.parse(localStorage.getItem(CAREER_KEY)||"null");return {...careerDefaults,...(saved||{}),ownedAircraft:Array.isArray(saved?.ownedAircraft)?saved.ownedAircraft:["trainer"],medals:Array.isArray(saved?.medals)?saved.medals:[]}}catch{return {...careerDefaults,ownedAircraft:["trainer"],medals:[]}}}
const career=loadCareer();
let careerSaveClock=0;
function careerRank(level=career.level){return level>=7?"机长":level>=4?"商业飞行员":level>=2?"单飞飞行员":"见习飞行员"}
function careerXpNeed(level=career.level){return 600+(level-1)*350}
function saveCareer(){try{localStorage.setItem(CAREER_KEY,JSON.stringify(career))}catch{}}
function renderCareer(){
 const need=careerXpNeed(),pct=Math.min(100,career.xp/need*100);
 $("careerRank").textContent=careerRank();$("careerLevel").textContent="LV."+career.level;
 $("careerXp").textContent=career.xp+" / "+need+" XP";$("careerXpBar").style.width=pct+"%";
 $("careerCredits").textContent=career.credits.toLocaleString("zh-CN")+" CR";
 $("careerHours").textContent=(career.flightSeconds/3600).toFixed(1)+" h";
 $("careerFlights").textContent=career.flights;$("careerLandings").textContent=career.landings;
 $("careerMedals").textContent=career.medals.length;
 const sport=career.ownedAircraft.includes("sport"),utility=career.ownedAircraft.includes("utility");
 $("buySport").textContent=sport?"运动机 · 已拥有":"解锁运动机 · 1,500 CR";
 $("buyUtility").textContent=utility?"通用机 · 已拥有":"解锁通用机 · 4,000 CR";
 $("buySport").disabled=sport||career.level<2||career.credits<1500;
 $("buyUtility").disabled=utility||career.level<4||career.credits<4000;
 $("aircraftSelect").querySelector('option[value="sport"]').disabled=!sport;
 $("aircraftSelect").querySelector('option[value="utility"]').disabled=!utility;
}
function awardCareerFlight(){
 if(modeState.careerAwarded)return;
 const success=missionState.completed||modeState.stallRecovered||modeState.combatCompleted||(flightModes[modeState.id]?.bankGoal&&modeState.bankCount>=flightModes[modeState.id].bankGoal);
 if(!success)return;
 modeState.careerAwarded=true;
 const score=Math.max(0,missionState.score||0),xp=120+Math.round(score*.18)+(score>=850?80:0),credits=180+Math.round(score*.32)+(score>=850?120:0);
 career.flights++;career.xp+=xp;career.credits+=credits;
 if(missionState.completed)career.landings++;
 if(missionState.completed&&score>=850){career.smoothLandings++;if(!career.medals.includes("稳健着陆"))career.medals.push("稳健着陆")}
 if(score>=950&&!career.medals.includes("完美进近"))career.medals.push("完美进近");
 if(modeState.stallRecovered&&!career.medals.includes("失速恢复"))career.medals.push("失速恢复");if(modeState.combatCompleted&&!career.medals.includes("空战王牌"))career.medals.push("空战王牌");
 if(flightModes[modeState.id]?.bankGoal&&modeState.bankCount>=flightModes[modeState.id].bankGoal&&!career.medals.includes("特技飞行"))career.medals.push("特技飞行");
 career.bestScore=Math.max(career.bestScore,score);
 let levels=0;while(career.xp>=careerXpNeed()&&career.level<20){career.xp-=careerXpNeed();career.level++;levels++}
 saveCareer();renderCareer();
 toast("职业生涯结算：+"+xp+" XP · +"+credits+" CR"+(levels?" · 晋升 "+careerRank():""));
}
function buyCareerAircraft(id){
 const prices={sport:{level:2,cost:1500},utility:{level:4,cost:4000}},item=prices[id];
 if(!item||career.ownedAircraft.includes(id))return;
 if(career.level<item.level||career.credits<item.cost){toast("尚未满足机型解锁条件");return}
 career.credits-=item.cost;career.ownedAircraft.push(id);saveCareer();renderCareer();$("aircraftSelect").value=id;selectAircraft(id);toast("已购入："+aircraftPresets[id].label);
}
$("buySport").onclick=()=>buyCareerAircraft("sport");
$("buyUtility").onclick=()=>buyCareerAircraft("utility");
function setFlightMode(id){
 const p=flightModes[id]||flightModes.free;
 modeState.id=id;modeState.elapsed=0;modeState.remaining=p.time||0;modeState.active=true;modeState.finished=false;environment.dynamicWeather=p.weather==="dynamic";environment.dynamicClock=0;environment.dynamicIndex=0;academyState.step=0;academyState.turnHold=0;academyState.levelHold=0;academyState.complete=false;instructorState.score=1000;instructorState.feedback="欢迎参加飞行训练。我会在旁边伴飞并给出实时建议。";instructorState.grade="待评定";instructorState.clock=0;instructorState.penaltyClock=0;instructorState.awarded=false;modeState.engineOut=!!p.engineOut;modeState.failureTriggered=false;modeState.stallStable=0;modeState.stallRecovered=false;modeState.combatCompleted=false;modeState.careerAwarded=false;modeState.bankHold=0;modeState.bankCount=0;modeState.bankArmed=true;
 $("flightMode").value=id;
 setMission(p.mission);
 reset();
 s.assist=p.assist||"easy";
 $("difficulty").value=s.assist;
 const tutorial=!!p.tutorial||!!p.academy;$("tutorialToggle").dataset.on=tutorial?"1":"0";$("tutorialToggle").textContent=tutorial?"关闭教学":"开启教学";$("tutorialText").textContent=p.exam?"考核模式：独立完成七项任务，教练只评分、不提示。":p.academy?academyLessons[0].hint:tutorial?"教学：启动发动机 → 释放刹车 → 推油门起飞。":"教学关闭";if(p.academy){$("academyCard").classList.remove("hidden");renderAcademy()}else $("academyCard").classList.add("hidden");
 s.wind=p.wind??0;s.windDirection=p.direction??0;s.gust=p.gust??0;
 $("wind").value=String(s.wind<=0?0:s.wind<=5?5:s.wind<=12?12:20);$("windDirection").value=String(s.windDirection);$("gust").value=String(s.gust<=0?0:s.gust<=3?3:s.gust<=7?7:12);
 const weather=p.weather||"clear";$("weatherPreset").value=weather;
 const wx={clear:{rain:false,clouds:false},fog:{rain:false,clouds:true},gusty:{rain:false,clouds:true}};
 if(weather==="dynamic"){environment.dynamicWeather=true;setWeatherStage(weatherCycle[0])}else{environment.dynamicWeather=false;environment.weather=weather;rain.visible=!!wx[weather]?.rain;cloudGroup.visible=!!wx[weather]?.clouds}
 environment.day=p.day||"day";$("dayPreset").value=environment.day;applyDaylight(environment.autoTime);
 if(modeState.engineOut){s.engine=false;s.throttle=0;s.rpm=0;sync()}
 if(p.combatGoal){resetCombat();const idAircraft=id==="intercept"?"fighter-falcon":"fighter-swift";$("aircraftSelect").value=idAircraft;selectAircraft(idAircraft);s.pos.set(0,860,-850);s.vel.set(0,0,id==="intercept"?122:104);s.pitch=2*DEG;s.roll=0;s.yaw=0;s.onGround=false;s.brake=false;s.engine=true;s.throttle=.82;s.rpm=2550;s.gear=false;s.flaps=0;s.assist=p.assist;$("difficulty").value=p.assist;combatState.targets.forEach(t=>t.group.visible=true);sync();toast("战斗机出动：T 锁定 · 空格机炮 · M 发射训练弹")}else combatState.targets.forEach(t=>t.group.visible=false);

 if(p.stallRecovery){
  s.pos.set(0,720,-650);s.vel.set(0,0,31);s.pitch=24*DEG;s.roll=0;s.engine=true;s.throttle=.42;s.rpm=1450;
  s.onGround=false;s.brake=false;s.gear=true;s.flaps=10;s.assist="normal";$("difficulty").value="normal";sync();
  toast("失速恢复挑战：柔和低头减小迎角，恢复空速后平稳拉起");
 }
 if(p.systemFailure){s.pos.set(0,650,-2600);s.vel.set(0,0,42);s.pitch=2*DEG;s.roll=0;s.engine=true;s.throttle=.62;s.rpm=1820;s.onGround=false;s.brake=false;s.gear=true;s.flaps=0;sync();toast("故障返场：先保持飞行，约 28 秒后发动机将出现故障");}

 $("modeStatus").textContent=p.time?("剩余 "+p.time+" 秒 · "+p.description):p.description;
 toast("已进入 "+p.name+" 模式");
}
function renderAcademy(){const p=academyLessons[Math.min(academyState.step,academyLessons.length-1)],exam=!!flightModes[modeState.id]?.exam;$("academyStep").textContent="第 "+Math.min(academyState.step+1,academyLessons.length)+" / "+academyLessons.length+" 项";$("academyTitle").textContent=p.title;$("academyHint").textContent=exam?"执照考核：请独立完成本项，不提供操作提示。":p.hint;$("academyKey").textContent=exam?"自主操作":p.key;$("academyProgress").style.width=(academyState.step/academyLessons.length*100)+"%";$("academyChecklist").innerHTML=academyLessons.map((x,i)=>'<span class="'+(i<academyState.step?"done":i===academyState.step?"current":"")+'">'+(i<academyState.step?"✓":i+1)+' '+x.title.replace(/^第[一二三四五六七]课 · /,"")+"</span>").join("");$("instructorScore").textContent=instructorState.score+" / 1000";$("instructorFeedback").textContent=instructorState.feedback;$("instructorGrade").textContent=instructorState.grade;}
function advanceAcademy(){academyState.step=Math.min(academyLessons.length-1,academyState.step+1);renderAcademy();instructorState.feedback=["教练：很好，发动机已启动。","教练：刹车已释放，注意跑道方向。","教练：继续平稳加速，轻柔抬轮。","教练：保持爬升姿态，确认空速后收轮。","教练：保持协调转弯，不要过度压坡度。","教练：机翼回平，建立稳定进近构型。","教练：最后进近，控制下滑率并对准跑道。"][academyState.step]||"教练：动作完成。";renderAcademy();toast("训练进度："+academyLessons[academyState.step].title)}
function instructorEvaluate(dt){instructorState.clock-=dt;instructorState.penaltyClock=Math.max(0,instructorState.penaltyClock-dt);if(instructorState.clock>0)return;instructorState.clock=.65;const v=s.airSpeed??s.vel.length(),stall=s.aero.stallSpeed||activeAircraft.stallSpeedMS,bank=Math.abs(s.roll/DEG),sink=Math.max(0,-s.vs);let tip="教练：状态良好，继续保持平稳操纵。",penalty=0;if(s.aero.stallWarning||s.aero.stallSeverity>.35){tip="教练：失速警告！减小迎角，优先恢复空速。";penalty=18}else if(!s.onGround&&v<stall*1.12){tip="教练：空速偏低，避免继续抬头，留意失速风险。";penalty=10}else if(bank>48){tip="教练：坡度过大，逐渐回正，避免过载。";penalty=8}else if(academyState.step>=5&&sink>900){tip="教练：下降率过大，适当收小下降率。";penalty=12}else if(academyState.step>=5&&Math.abs(s.pos.x)>25){tip="教练：你偏离跑道中心线，修正横向位置。";penalty=8}else if(academyState.step>=5&&(!s.gear||s.flaps<20)){tip="教练：检查着陆构型，放下起落架并设置襟翼。";penalty=5}else if(!s.onGround&&bank<8&&Math.abs(s.aero.sideslip/DEG)>8){tip="教练：侧滑较大，使用方向舵协调转弯。"}if(penalty&&instructorState.penaltyClock<=0){instructorState.score=Math.max(400,instructorState.score-penalty);instructorState.penaltyClock=2.2}if(flightModes[modeState.id]?.exam)tip="考核进行中：教练不提供操作提示，评分仍在持续。";instructorState.feedback=tip;renderAcademy()}
function updateTrainingAcademy(dt){if(!flightModes[modeState.id]?.academy||modeState.finished)return;instructorEvaluate(dt);const v=s.airSpeed??s.vel.length(),roll=Math.abs(s.roll/DEG);switch(academyState.step){case 0:if(s.engine)advanceAcademy();break;case 1:if(!s.brake)advanceAcademy();break;case 2:if(!s.onGround&&v>24)advanceAcademy();break;case 3:if(s.pos.y>120&&v>(s.aero.stallSpeed||activeAircraft.stallSpeedMS)*1.2&&!s.gear)advanceAcademy();break;case 4:if(roll>=18&&roll<=35){academyState.turnHold+=dt;if(academyState.turnHold>=1.2){academyState.turnHold=0;advanceAcademy()}}else academyState.turnHold=0;break;case 5:if(s.gear&&s.flaps>=20&&s.pos.y<450&&roll<12)advanceAcademy();break;case 6:if(missionState.completed&&!academyState.complete){academyState.complete=true;modeState.finished=true;modeState.active=false;const exam=!!flightModes[modeState.id]?.exam,passed=instructorState.score>=(exam?780:650);instructorState.grade=instructorState.score>=900?"优秀 · A":instructorState.score>=780?"良好 · B":instructorState.score>=650?"合格 · C":"需补考";$("modeStatus").textContent=(exam?(passed?"执照考核通过":"执照考核未通过"):"训练学院结业")+" · "+instructorState.grade+" · "+instructorState.score+" 分";$("academyHint").textContent=(exam?"考核结束。":"训练完成。")+instructorState.grade+"，总评 "+instructorState.score+" 分。"+(passed?(exam?"达到执照考核标准。":"已达到结业标准。"):"未达到通过标准，请重考。");if(passed&&!career.medals.includes(exam?"初级飞行执照":"飞行学院结业"))career.medals.push(exam?"初级飞行执照":"飞行学院结业");if(passed)career.academyGrade=Math.max(career.academyGrade||0,instructorState.score);saveCareer();renderCareer();renderAcademy();toast((passed?"考核通过：":"考核未通过：")+instructorState.grade+" · "+instructorState.score+" 分")};break;}}
function tickFlightMode(dt){
 if(!modeState.active||modeState.finished)return;
 modeState.elapsed+=dt;
 const p=flightModes[modeState.id];
 if(p.academy)updateTrainingAcademy(dt);
 if(p.systemFailure&&!modeState.failureTriggered&&modeState.elapsed>=28){modeState.failureTriggered=true;systems.engineFailed=true;damageSystem("engine",42,"发动机突发故障");s.engine=false;s.throttle=0;s.rpm=0;$("modeStatus").textContent="发动机故障！保持空速，规划返场";toast("发动机故障！立即管理空速与高度，返场着陆");}
 if(p.systemFailure&&modeState.failureTriggered&&missionState.completed){modeState.finished=true;modeState.active=false;$("modeStatus").textContent="故障返场成功 · 得分 "+missionState.score;}

 if(p.stallRecovery){
  const recovered=s.airSpeed>(s.aero.stallSpeed||activeAircraft.stallSpeedMS)*1.28
   &&Math.abs(s.aero.aoa)<10*DEG&&s.aero.stallSeverity<.16&&s.pos.y>150&&!s.onGround;
  modeState.stallStable=recovered?modeState.stallStable+dt:0;
  if(modeState.stallStable>=3){
   modeState.stallRecovered=true;modeState.finished=true;modeState.active=false;
   $("modeStatus").textContent="失速恢复成功！稳定保持 3 秒";toast("挑战成功：迎角、空速与高度均已恢复");
  }else if(s.onGround||s.pos.y<100){
   modeState.finished=true;modeState.active=false;$("modeStatus").textContent="恢复失败 · 高度余量不足";toast("失速恢复失败：重置后再试");
  }
 }
 if(p.combatGoal&&combatState.destroyed>=p.combatGoal&&s.pos.y>80&&!modeState.finished){modeState.combatCompleted=true;modeState.finished=true;modeState.active=false;missionState.score=combatState.score+Math.round(Math.max(0,modeState.remaining)*2);$("modeStatus").textContent="空战完成 · 击落 "+combatState.destroyed+" · 得分 "+missionState.score;toast("空战任务完成！")}
 if(p.bankGoal){
  if(Math.abs(s.roll)>48*DEG&&s.airSpeed>28){modeState.bankHold+=dt;if(modeState.bankHold>=.8&&modeState.bankArmed){modeState.bankCount++;modeState.bankArmed=false;modeState.bankHold=0;toast("特技动作 "+modeState.bankCount+"/"+p.bankGoal);}}
  else{modeState.bankHold=0;if(Math.abs(s.roll)<32*DEG)modeState.bankArmed=true;}
  if(modeState.bankCount>=p.bankGoal){modeState.finished=true;modeState.active=false;$("modeStatus").textContent="挑战完成！ "+modeState.bankCount+"/"+p.bankGoal+" 次";toast("特技挑战完成！")}
 }
 if(p.time&&!modeState.finished){
  modeState.remaining=Math.max(0,p.time-modeState.elapsed);
  const progress=missionState.id==="waypointRace"||missionState.id==="lowLevel"?" · 航点 "+missionState.index+"/"+currentMission().checkpoints.length:"";
  const extra=p.stallRecovery?" · 稳定恢复 "+modeState.stallStable.toFixed(1)+"/3.0 秒":"";
  $("modeStatus").textContent="剩余 "+modeState.remaining.toFixed(1)+" 秒 · "+(p.bankGoal?("已完成 "+modeState.bankCount+"/"+p.bankGoal+" 次"):p.description)+progress+extra;
  if(modeState.remaining<=0&&!modeState.finished){modeState.active=false;modeState.finished=true;$("modeStatus").textContent="时间到 · 挑战失败";toast("时间到，本次挑战未完成")}
 }
 if(missionState.completed&&!modeState.finished){modeState.finished=true;modeState.active=false;$("modeStatus").textContent=p.academy?"训练学院毕业 · 全部课程完成":"任务完成 · 得分 "+missionState.score;toast(p.academy?"训练学院毕业！":p.name+"：挑战完成！")}
 if(modeState.finished)awardCareerFlight();
}


// SKYBOUND 7.0: lightweight flight recorder and deterministic state playback.
const recorder={records:[],recording:false,elapsed:0,lastCapture:0,distance:0,lastPosition:null,maxAltitude:0,maxSpeed:0,maxG:0,maxDescent:0};
const replay={active:false,time:0,duration:0};
function refreshRecorderStats(){
 $("recStatDuration").textContent=recorder.elapsed.toFixed(1)+" s";
 $("recStatDistance").textContent=(recorder.distance/1000).toFixed(2)+" km";
 $("recStatSpeed").textContent=Math.round(recorder.maxSpeed)+" kt";
 $("recStatAltitude").textContent=Math.round(recorder.maxAltitude).toLocaleString()+" ft";
 $("recStatLoad").textContent=recorder.maxG.toFixed(2)+" G";
 $("recStatDescent").textContent=Math.round(recorder.maxDescent)+" fpm";
}
function captureFlight(dt){
 recorder.elapsed+=dt;
 if(recorder.lastPosition)recorder.distance+=s.pos.distanceTo(recorder.lastPosition);
 recorder.lastPosition=s.pos.clone();
 recorder.maxAltitude=Math.max(recorder.maxAltitude,s.pos.y*FT);
 recorder.maxSpeed=Math.max(recorder.maxSpeed,(s.airSpeed??s.vel.length())/KNOT);
 recorder.maxG=Math.max(recorder.maxG,s.aero.loadFactor||0);recorder.maxDescent=Math.max(recorder.maxDescent,Math.max(0,-s.vs));
 if(recorder.elapsed-recorder.lastCapture<.2)return;
 recorder.lastCapture=recorder.elapsed;
 recorder.records.push({t:recorder.elapsed,x:s.pos.x,y:s.pos.y,z:s.pos.z,yaw:s.yaw,pitch:s.pitch,roll:s.roll,speed:(s.airSpeed??s.vel.length())/KNOT,alt:s.pos.y*FT,vs:s.vs,throttle:s.throttle,rpm:s.rpm,fuel:s.fuel,aoa:s.aero.aoa/DEG,bank:s.roll/DEG,heading:(s.yaw/DEG+360)%360,load:s.aero.loadFactor||0,sideslip:s.aero.sideslip/DEG});
 if(recorder.records.length>1800)recorder.records.shift();
 refreshRecorderStats();
 const status=$("recStatus");if(status)status.textContent="录制中 · "+recorder.records.length+" 点";
}
function stopRecording(){
 recorder.recording=false;
 refreshRecorderStats();
 $("recordFlight").textContent="开始录制";
 $("recStatus").textContent="已记录 "+recorder.records.length+" 点";
}
function startRecording(){
 if(replay.active)stopReplay();
 recorder.records=[];recorder.elapsed=0;recorder.lastCapture=0;recorder.distance=0;recorder.lastPosition=s.pos.clone();recorder.maxAltitude=s.pos.y*FT;recorder.maxSpeed=0;recorder.maxG=0;recorder.maxDescent=0;recorder.recording=true;refreshRecorderStats();
 $("recordFlight").textContent="停止录制";$("recStatus").textContent="录制中 · 0 点";toast("飞行记录已开始");
}
function stopReplay(){
 replay.active=false;$("replayFlight").textContent="播放回放";$("replaySeek").disabled=true;
 $("recStatus").textContent="回放已停止";
}
function startReplay(){
 if(recorder.records.length<2){toast("至少需要 2 个记录点才能回放");return}
 stopRecording();replay.active=true;replay.time=0;replay.duration=recorder.records[recorder.records.length-1].t-recorder.records[0].t;
 $("replayFlight").textContent="回放中…";$("replaySeek").disabled=false;$("replaySeek").max=Math.round(replay.duration*1000);$("replaySeek").value=0;
 $("recStatus").textContent="回放中 · 0.0 / "+replay.duration.toFixed(1)+" 秒";s.paused=false;$("pause").textContent="暂停模拟";
}
function updateReplay(dt){
 replay.time=Math.min(replay.duration,replay.time+dt);
 const rows=recorder.records,base=rows[0].t,target=base+replay.time;
 let i=0;while(i<rows.length-2&&rows[i+1].t<target)i++;
 const a=rows[i],b=rows[Math.min(i+1,rows.length-1)],f=clamp((target-a.t)/Math.max(.001,b.t-a.t),0,1);
 const mix=(k)=>a[k]+(b[k]-a[k])*f,angle=(k)=>a[k]+Math.atan2(Math.sin(b[k]-a[k]),Math.cos(b[k]-a[k]))*f;
 s.pos.set(mix("x"),mix("y"),mix("z"));s.yaw=angle("yaw");s.pitch=angle("pitch");s.roll=angle("roll");
 s.airSpeed=mix("speed")*KNOT;s.vs=mix("vs");s.throttle=mix("throttle");s.rpm=mix("rpm");s.fuel=mix("fuel");
 s.aero={...s.aero,airspeed:s.airSpeed,aoa:mix("aoa")*DEG,loadFactor:1};
 s.vel.set((b.x-a.x)/Math.max(.001,b.t-a.t), (b.y-a.y)/Math.max(.001,b.t-a.t), (b.z-a.z)/Math.max(.001,b.t-a.t));
 $("replaySeek").value=Math.round(replay.time*1000);$("recStatus").textContent="回放中 · "+replay.time.toFixed(1)+" / "+replay.duration.toFixed(1)+" 秒";
 if(replay.time>=replay.duration)stopReplay();
}
function exportFlightCSV(){
 if(!recorder.records.length){toast("没有可导出的飞行记录");return}
 const keys=Object.keys(recorder.records[0]),csv=[keys.join(","),...recorder.records.map(r=>keys.map(k=>Number(r[k]).toFixed(4)).join(","))].join("\n");
 const url=URL.createObjectURL(new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8"})),a=document.createElement("a");
 a.href=url;a.download="skybound-flight-"+new Date().toISOString().replace(/[:.]/g,"-")+".csv";a.click();URL.revokeObjectURL(url);toast("CSV 飞行数据已导出");
}
$("recordFlight").onclick=()=>recorder.recording?stopRecording():startRecording();
$("replayFlight").onclick=()=>replay.active?stopReplay():startReplay();
$("exportFlight").onclick=exportFlightCSV;
$("replaySeek").oninput=e=>{if(!replay.active)return;replay.time=Number(e.target.value)/1000;updateReplay(0)};

const waypointGroup=new THREE.Group();scene.add(waypointGroup);
const waypointMeshes=[];
for(let i=0;i<8;i++){const ring=new THREE.Mesh(new THREE.TorusGeometry(28,2.2,8,32),new THREE.MeshBasicMaterial({color:0x69f3d5,transparent:true,opacity:.85}));ring.rotation.x=Math.PI/2;waypointGroup.add(ring);waypointMeshes.push(ring)}
function currentMission(){return missions[missionState.id]}
function refreshMissionUI(){
 const m=currentMission(),goal=missionState.completed?"任务完成！":m.checkpoints.length?(missionState.index<m.checkpoints.length?"航点 "+(missionState.index+1)+"/"+m.checkpoints.length+" · "+m.checkpoints[missionState.index].label:"航点已完成，返场着陆"):(missionState.airborne?"返场并平稳着陆":"启动发动机并起飞");
 $("missionName").textContent=m.name;$("missionGoal").textContent=goal;$("missionScore").textContent=String(missionState.score).padStart(4,"0");$("missionDesc").textContent=missionState.lastLanding;
 waypointMeshes.forEach((mesh,i)=>{const p=m.checkpoints[i];mesh.visible=!!p&&i>=missionState.index; if(p){mesh.position.set(p.x,Math.max(90,s.pos.y+65),p.z);mesh.material.opacity=i===missionState.index?1:.35}});
}
function setMission(id){missionState.id=id;missionState.index=0;missionState.airborne=false;missionState.completed=false;missionState.score=0;missionState.lastLanding="任务已重置";refreshMissionUI();toast("任务已切换："+currentMission().name)}
function handleLanding(impactVy){
 const impact=Math.max(0,-impactVy);
 if(impact>4.5)damageSystem("gear",Math.min(48,(impact-4.5)*13),"重着陆损伤起落架");
 if(impact>7)damageSystem("airframe",Math.min(65,(impact-7)*11),"接地冲击损伤机体");
 if(impact>10)damageSystem("controls",Math.min(45,(impact-10)*9),"猛烈接地导致操纵系统偏差");
 const speed=s.vel.length()/KNOT,sink=impact*196.85,inside=Math.abs(s.pos.x)<19&&Math.abs(s.pos.z)<720,aligned=Math.abs(Math.atan2(Math.sin(s.yaw),Math.cos(s.yaw)))<12*DEG;
 const speedOK=speed>=38&&speed<=95,sinkOK=sink<850;
 let score=1000-(inside?0:450)-(aligned?0:220)-(speedOK?0:Math.min(220,Math.abs(speed-65)*5))-(sinkOK?0:Math.min(220,(sink-850)*.35));
 score=Math.max(0,Math.round(score));missionState.score=Math.max(missionState.score,score);
 missionState.lastLanding=inside&&aligned&&speedOK&&sinkOK?"着陆优秀 · "+score+" 分":"着陆评分 "+score+" 分 · "+(!inside?"偏离跑道":!aligned?"方向未对正":!speedOK?"速度不理想":"接地过重");
 if(missionState.airborne&&inside&&aligned&&speedOK&&sinkOK&&systems.gear<85&&systems.airframe<90&&(["landing","circuit","custom","waypointRace","lowLevel"].includes(missionState.id))&&missionState.index>=currentMission().checkpoints.length)missionState.completed=true;
 refreshMissionUI();toast(missionState.lastLanding);
}
function updateMission(){
 if(!s.onGround)missionState.airborne=true;
 const m=currentMission();
 if(m.checkpoints.length&&!missionState.completed&&missionState.index<m.checkpoints.length){
  const p=m.checkpoints[missionState.index],d=Math.hypot(s.pos.x-p.x,s.pos.z-p.z);
  const minAlt=m.minAltitude??35,maxAlt=m.maxAltitude??450;
  if(d<65&&s.pos.y>minAlt&&s.pos.y<maxAlt){missionState.index++;missionState.score+=150;toast("航点通过："+p.label);refreshMissionUI()}
  else if(d<65&&(s.pos.y<=minAlt||s.pos.y>=maxAlt)&&modeState.id==="lowLevel"){toast("高度不符合要求：保持 35–145 米")}
 }
 if(missionState.completed)waypointMeshes.forEach(x=>x.visible=false);
}
const keys=new Set();let last=performance.now(),toastTimer;
const mouseFlight={x:0,y:0,active:false,startX:0,startY:0};
const orbit={yaw:Math.PI,pitch:.22,distance:34,dragging:false,lastX:0,lastY:0};
const cameraModes=['chase','cockpit','tower','orbit'];
const cameraNames={chase:'追踪视角',cockpit:'驾驶舱视角',tower:'塔台视角',orbit:'自由环绕视角'};
function setCamera(mode){s.camera=mode;$('camera').value=mode;toast('视角：'+cameraNames[mode])}
function cycleCamera(){setCamera(cameraModes[(cameraModes.indexOf(s.camera)+1)%cameraModes.length])}
$('camera').innerHTML='<option value="chase">追踪视角</option><option value="cockpit">驾驶舱视角</option><option value="tower">塔台视角</option><option value="orbit">自由环绕视角</option>';
function toast(msg){$('toast').textContent=msg;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2000)}
function sync(){for(let [id,v] of [['throttle',s.throttle*100],['mixture',s.mixture*100],['prop',s.prop*100],['trim',s.trim*100]])$(id).value=Math.round(v);for(let [id,v] of [['throttleVal',s.throttle*100],['mixtureVal',s.mixture*100],['propVal',s.prop*100],['trimVal',s.trim*100]])$(id).textContent=Math.round(v)+'%';
$('engine').textContent=s.engine?'关闭':'启动';$('engine').classList.toggle('active',s.engine);
$('autopilot').textContent=s.autopilot?'断开自动驾驶':'接通自动驾驶';$('autopilot').classList.toggle('active',s.autopilot);$('gear').textContent=s.gear?'放下':'收起';$('gear').classList.toggle('active',s.gear);$('brake').textContent=s.brake?'施加':'释放';$('brake').classList.toggle('active',s.brake);$('lamp').textContent=s.light?'开启':'关闭';$('lamp').classList.toggle('active',s.light);$('flapState').textContent=s.flaps+'°';$('gearState').textContent=s.gear?'放下':'收起';document.querySelectorAll('[data-flap]').forEach(b=>b.classList.toggle('active',+b.dataset.flap===s.flaps))}
for(let [id,key] of [['throttle','throttle'],['mixture','mixture'],['prop','prop'],['trim','trim']])$(id).oninput=e=>{s[key]=Number(e.target.value)/(id==='trim'?100:100);sync()};
$('engine').onclick=()=>{if(modeState.engineOut||systems.engineFailed||systems.engine>=88){toast('发动机无法启动：请检查故障并在机场维修');return}s.engine=!s.engine;toast(s.engine?'发动机启动':'发动机关闭');sync()};
$('repairAircraft').onclick=repairAircraft;$('lockTarget').onclick=lockCombatTarget;$('fireMissile').onclick=launchMissile;
$('gear').onclick=()=>{if(s.onGround&&!s.gear){toast('飞机在地面，不能收起起落架');return}s.gear=!s.gear;sync()};
$('brake').onclick=()=>{s.brake=!s.brake;sync()};$('lamp').onclick=()=>{s.light=!s.light;lamp.intensity=s.light?5:0;sync()};
document.querySelectorAll('[data-flap]').forEach(b=>b.onclick=()=>{s.flaps=+b.dataset.flap;sync()});
$('wind').onchange=e=>{s.wind=+e.target.value;toast('风速：'+s.wind+' kt')};
$('windDirection').onchange=e=>{s.windDirection=+e.target.value;toast('风向已更新')};
$('gust').onchange=e=>{s.gust=+e.target.value;toast('阵风强度：'+s.gust+' kt')};
$('targetHeading').oninput=e=>{s.targetHeading=+e.target.value;$('targetHeadingValue').textContent=String(Math.round(s.targetHeading)).padStart(3,'0')+'°'};
$('targetAltitude').oninput=e=>{s.targetAltitude=+e.target.value;$('targetAltitudeValue').textContent=s.targetAltitude+' ft'};
$('autopilot').onclick=()=>{s.autopilot=!s.autopilot;sync();toast(s.autopilot?'自动驾驶已接通':'自动驾驶已断开')};
$('camera').onchange=e=>{s.camera=e.target.value;toast('视角：'+cameraNames[s.camera])};
$('cycleCamera').onclick=cycleCamera;
$('difficulty').onchange=e=>{s.assist=e.target.value;toast('操纵辅助：'+({easy:'辅助驾驶',normal:'标准',realistic:'真实操纵'}[s.assist]))};
$("missionSelect").onchange=e=>setMission(e.target.value);
$("flightMode").onchange=e=>setFlightMode(e.target.value);
$("aircraftSelect").onchange=e=>selectAircraft(e.target.value);
$("airportSelect").onchange=e=>selectAirport(e.target.value);
$("weatherPreset").onchange=e=>{
 const presets={clear:{wind:0,gust:0,label:"晴朗",rain:false,clouds:false},breeze:{wind:8,gust:2,label:"微风",rain:false,clouds:true},gusty:{wind:15,gust:8,label:"阵风",rain:false,clouds:true},fog:{wind:3,gust:0,label:"低能见度",rain:false,clouds:true},storm:{wind:22,gust:12,label:"强风天气",rain:true,clouds:true},rain:{wind:12,gust:7,label:"降雨",rain:true,clouds:true},cloudy:{wind:5,gust:2,label:"多云",rain:false,clouds:true}};
 if(e.target.value==="dynamic"){environment.dynamicWeather=true;environment.dynamicClock=0;environment.dynamicIndex=0;setWeatherStage(weatherCycle[0]);toast("已启用动态天气：每 48 秒变化一次")}else{environment.dynamicWeather=false;const w=presets[e.target.value];environment.weather=e.target.value;s.wind=w.wind;s.gust=w.gust;$("wind").value=String(w.wind<=0?0:w.wind<=5?5:w.wind<=12?12:20);$("gust").value=String(w.gust<=0?0:w.gust<=3?3:w.gust<=7?7:12);rain.visible=w.rain;cloudGroup.visible=w.clouds;applyDaylight(environment.autoTime);toast("天气："+w.label+" · 风 "+w.wind+" kt")}
};
$("dayPreset").onchange=e=>{environment.day=e.target.value;applyDaylight(environment.autoTime);toast("光照："+e.target.options[e.target.selectedIndex].text)};
$("addWaypoint").onclick=()=>{
 const m=missions.custom;if(m.checkpoints.length>=8){toast("最多创建 8 个航点");return}
 const x=Number($("waypointX").value),z=Number($("waypointZ").value);
 if(!Number.isFinite(x)||!Number.isFinite(z)||Math.abs(x)>2500||Math.abs(z)>2500){toast("坐标范围：-2500 至 2500 米");return}
 m.checkpoints.push({x,z,label:"自定义点 "+m.checkpoints.length+1});$("missionSelect").value="custom";missionState.id="custom";missionState.index=0;missionState.airborne=false;missionState.completed=false;missionState.score=0;missionState.lastLanding="已添加航点 "+m.checkpoints.length;refreshMissionUI();toast("航点已添加："+x+", "+z);
};
$("clearWaypoints").onclick=()=>{missions.custom.checkpoints.length=0;setMission("custom");toast("自定义航线已清空")};
setMission("circuit");
$("tutorialToggle").onclick=()=>{const on=$("tutorialToggle").dataset.on!=="1";$("tutorialToggle").dataset.on=on?"1":"0";$("tutorialToggle").textContent=on?"关闭教学":"开启教学";$("tutorialText").textContent=on?"教学：启动发动机 → 释放刹车 → 推油门起飞。":"教学已关闭";};
setMission("circuit");
selectAirport("valley");
const canvas=$('view');
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{
 if(e.button===0){mouseFlight.active=true;mouseFlight.startX=e.clientX;mouseFlight.startY=e.clientY;mouseFlight.x=0;mouseFlight.y=0}
 if(e.button===2){orbit.dragging=true;orbit.lastX=e.clientX;orbit.lastY=e.clientY}
 canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove',e=>{
 if(mouseFlight.active&&(e.buttons&1)){
  mouseFlight.x=clamp((e.clientX-mouseFlight.startX)/115,-1,1);
  mouseFlight.y=clamp((e.clientY-mouseFlight.startY)/115,-1,1);
 }
 if(orbit.dragging&&(e.buttons&2)){
  orbit.yaw-=(e.clientX-orbit.lastX)*.006;
  orbit.pitch=clamp(orbit.pitch+(e.clientY-orbit.lastY)*.004,-.12,1.15);
  orbit.lastX=e.clientX;orbit.lastY=e.clientY;
 }
});
function releasePointer(){mouseFlight.active=false;mouseFlight.x=0;mouseFlight.y=0;orbit.dragging=false}
canvas.addEventListener('pointerup',releasePointer);
canvas.addEventListener('pointercancel',releasePointer);
canvas.addEventListener('wheel',e=>{if(s.camera==='orbit'){orbit.distance=clamp(orbit.distance+e.deltaY*.025,10,90);e.preventDefault()}},{passive:false});
function pause(){s.paused=!s.paused;$('pause').textContent=s.paused?'继续模拟':'暂停模拟';toast(s.paused?'模拟暂停':'模拟继续')}
$('pause').onclick=pause;
function reset(){if(replay.active)stopReplay();if(recorder.recording)stopRecording();systems.airframe=systems.gear=systems.engine=systems.controls=0;systems.engineFailed=false;systems.overheatTime=systems.overloadTime=0;Object.assign(s,{pos:new THREE.Vector3(),vel:new THREE.Vector3(),yaw:0,pitch:0,roll:0,p:0,q:0,r:0,throttle:0,mixture:1,prop:1,trim:0,aileron:0,elevator:0,rudder:0,flaps:0,gear:true,brake:true,engine:false,autopilot:false,paused:false,light:false,fuel:1,temp:20,rpm:0,onGround:true,vs:0});if(modeState.engineOut){s.pos.set(0,600,-650);s.vel.set(0,0,35);s.onGround=false;s.brake=false;s.gear=true;s.engine=false;s.throttle=0;s.rpm=0}if(flightModes[modeState.id]?.systemFailure){s.pos.set(0,650,-2600);s.vel.set(0,0,42);s.onGround=false;s.brake=false;s.gear=true;s.engine=true;s.throttle=.62;s.rpm=1820}lamp.intensity=0;$('pause').textContent='暂停模拟';setMission(missionState.id);sync();toast('飞行状态已重置')}
$('reset').onclick=reset;
function showHelp(show){$('modal').classList.toggle('hidden',!show)}$('help').onclick=()=>showHelp(true);$('close').onclick=()=>showHelp(false);
addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();if(e.repeat)return;let k=e.key.toLowerCase();keys.add(k);if(k==='h')showHelp($('modal').classList.contains('hidden'));if(k==='v')cycleCamera();if(['1','2','3','4'].includes(k))setCamera(cameraModes[+k-1]);if(k==='i')$('engine').click();if(k==='g')$('gear').click();if(k==='b')$('brake').click();if(k==='f'){s.flaps=s.flaps===0?10:s.flaps===10?20:s.flaps===20?30:0;sync()}if(k==='p')pause();if(k==='r')reset();if(k==='t')lockCombatTarget();if(k==='m')launchMissile()});
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));addEventListener('blur',()=>{keys.clear();releasePointer()});
function physics(dt){
const wasGround=s.onGround;
const manualA=(keys.has('a')||keys.has('arrowleft')?-1:0)+(keys.has('d')||keys.has('arrowright')?1:0);
const manualE=(keys.has('w')||keys.has('arrowdown')?1:0)+(keys.has('s')||keys.has('arrowup')?-1:0);
const manualR=(keys.has('q')?-1:0)+(keys.has('e')?1:0);
let a=clamp(manualA+mouseFlight.x,-1,1),e=clamp(manualE-mouseFlight.y,-1,1),r=manualR;
if(s.autopilot){
  const targetAlt=s.targetAltitude/FT,headingError=Math.atan2(Math.sin((s.targetHeading*DEG)-s.yaw),Math.cos((s.targetHeading*DEG)-s.yaw));
  const targetBank=clamp(headingError*.85,-activeAircraft.maxBankRad,activeAircraft.maxBankRad);
  a=clamp(targetBank*.1333+(targetBank-s.roll)*.5,-1,1);
  e=clamp((targetAlt-s.pos.y)*.00042-s.vel.y*.045,-.7,.7);
  r=clamp(-(s.aero.sideslip||0)*1.8,-.5,.5);
}
if(!s.autopilot){
 const level=s.assist==='easy' ? 1 : (s.assist==='normal' ? .38 : 0);
 a=clamp(a-s.roll*level*.9,-1,1);
 e=clamp(e-s.pitch*level*.42,-1,1);
 if(s.assist!=='realistic')r=clamp(r-s.aero.sideslip*(s.assist==='easy'?2.4:1.4),-1,1);
 if(s.aero.stallWarning&&s.assist==='easy'&&e>0)e*=.25;
}
s.aileron=lerp(s.aileron,a,Math.min(1,dt*4));s.elevator=lerp(s.elevator,e,Math.min(1,dt*3));s.rudder=lerp(s.rudder,r,Math.min(1,dt*3));
if(keys.has('shift'))s.throttle=clamp(s.throttle+dt*.22,0,1);if(keys.has('control'))s.throttle=clamp(s.throttle-dt*.22,0,1);
s.rpm=lerp(s.rpm,s.engine?650+s.throttle*1900*s.mixture:0,dt*1.7);propeller.rotation.z+=dt*s.rpm*.35;
const altitudeAGL=Math.max(0,s.pos.y+2.2);
const wind=windVector(s.wind,s.windDirection,s.gust,environment.autoTime,altitudeAGL);
const aero=calculateAerodynamics({velocity:[s.vel.x,s.vel.y,s.vel.z],wind,yaw:s.yaw,pitch:s.pitch,roll:s.roll,flaps:s.flaps,gear:s.gear,altitude:s.pos.y,altitudeAGL},activeAircraft);
s.aero=aero;s.airSpeed=aero.airspeed;s.stallWarning=aero.stallWarning;
const thrustN=(!modeState.engineOut&&!systems.engineFailed&&s.engine)?s.throttle*s.mixture*s.prop*activeAircraft.maxThrustN*(s.rpm/2550)*(1-systems.engine/125):0;
const forward=new THREE.Vector3(...aero.forward);
const acceleration=forward.multiplyScalar(thrustN/activeAircraft.massKg)
  .add(new THREE.Vector3(...aero.lift))
  .add(new THREE.Vector3(...aero.drag));
acceleration.y-=9.80665;
const controlHealth=1-systems.controls/125;
integrateAttitude(s,{aileron:s.aileron*controlHealth,elevator:clamp(s.elevator+s.trim*.35,-1,1)*controlHealth,rudder:s.rudder*controlHealth},aero.airspeed,dt,activeAircraft,{stallSeverity:aero.stallSeverity,sideslip:aero.sideslip});
if(aero.loadFactor>(activeAircraft.maxG||4.2)&&!s.onGround){systems.overloadTime+=dt;if(systems.overloadTime>.8){damageSystem("airframe",Math.min(8,(aero.loadFactor-(activeAircraft.maxG||4.2))*1.2),"超过机体过载限制");systems.overloadTime=0}}else systems.overloadTime=Math.max(0,systems.overloadTime-dt*1.5);
s.buffet=aero.buffet||0;
if(aero.stallRatio>.01&&s.pos.y>3){s.pitch-=aero.stallRatio*dt*.34;s.vel.y-=aero.stallRatio*dt*3.2;s.q+=Math.sin(performance.now()*.055)*aero.buffet*.018;s.p+=Math.sin(performance.now()*.071)*aero.buffet*.014}
s.vel.addScaledVector(acceleration,dt);
if(s.onGround){const rolling=s.brake?3.8:.08;s.vel.x*=Math.max(0,1-dt*rolling);s.vel.z*=Math.max(0,1-dt*rolling)}
else s.vel.multiplyScalar(Math.max(0,1-dt*.002));
s.pos.addScaledVector(s.vel,dt);
if(s.pos.y<=0){s.pos.y=0;const impactVy=s.vel.y;s.onGround=true;if(!wasGround)handleLanding(impactVy);if(s.vel.y<0)s.vel.y=0;s.vel.y=0}else s.onGround=false;
updateMission();
if(s.onGround&&s.vel.length()<.6&&s.brake)s.vel.set(0,0,0);
s.fuel=Math.max(0,s.fuel-(s.engine?dt*(.000012+s.throttle*.000035):0));if(!s.fuel){s.engine=false;s.throttle=0}
const thermalTarget=s.engine?70+s.throttle*38+(s.airSpeed<25?9:0):20;s.temp=lerp(s.temp,thermalTarget,dt*.045);
 if(s.engine&&s.temp>105){systems.overheatTime+=dt;if(s.temp>116&&systems.overheatTime>3){damageSystem("engine",Math.min(1.8,dt*1.2),"发动机持续过热");if(systems.engineFailed)toast("发动机过热损坏并停止工作")}}else systems.overheatTime=Math.max(0,systems.overheatTime-dt*.6);s.vs=s.vel.y*196.85;
}
const chase=new THREE.Vector3(),look=new THREE.Vector3();
function update3D(dt){plane.position.copy(s.pos);plane.rotation.order='YXZ';plane.rotation.set(s.pitch,s.yaw,-s.roll);const coachOffset=new THREE.Vector3(-22,5,-9).applyAxisAngle(new THREE.Vector3(0,1,0),s.yaw);instructorPlane.visible=!!flightModes[modeState.id]?.academy&&!modeState.finished;instructorPlane.position.copy(s.pos).add(coachOffset);instructorPlane.rotation.order="YXZ";instructorPlane.rotation.set(s.pitch*.8,s.yaw,-s.roll*.75);wheels.forEach(w=>w.position.y=-1.35+(s.gear?0:.8));tailWheel.position.y=-.75+(s.gear?0:.8);
if(s.camera==='cockpit'){camera.position.copy(plane.position).add(new THREE.Vector3(0,1.15,1).applyAxisAngle(new THREE.Vector3(0,1,0),s.yaw));camera.lookAt(plane.position.clone().add(new THREE.Vector3(Math.sin(s.yaw)*80,0,Math.cos(s.yaw)*80)))}
else if(s.camera==='tower'){camera.position.lerp(new THREE.Vector3(180,110,260),dt*.8);camera.lookAt(plane.position)}
else if(s.camera==='orbit'){
 const cp=Math.cos(orbit.pitch),sp=Math.sin(orbit.pitch),sy=Math.sin(orbit.yaw),cy=Math.cos(orbit.yaw);
 const target=plane.position.clone().add(new THREE.Vector3(0,1,0));
 const desired=target.clone().add(new THREE.Vector3(sy*cp*orbit.distance,sp*orbit.distance,cy*cp*orbit.distance));
 camera.position.lerp(desired,Math.min(1,dt*5));camera.lookAt(target);
}
else{chase.copy(plane.position).add(new THREE.Vector3(0,8,-24).applyAxisAngle(new THREE.Vector3(0,1,0),s.yaw));camera.position.lerp(chase,Math.min(1,dt*3));look.copy(plane.position).add(new THREE.Vector3(0,1,12).applyAxisAngle(new THREE.Vector3(0,1,0),s.yaw));camera.lookAt(look)}}
function drawNavMap(){
 const el=$("navMap");if(!el)return;const ctx=el.getContext("2d"),w=el.width,h=el.height,cx=w/2,cy=h/2,scale=.105;
 ctx.clearRect(0,0,w,h);ctx.fillStyle="#081b28";ctx.fillRect(0,0,w,h);
 ctx.strokeStyle="#284657";ctx.lineWidth=1;for(let r=30;r<100;r+=30){ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.stroke()}
 ctx.strokeStyle="#d8d8c9";ctx.lineWidth=8;ctx.beginPath();ctx.moveTo(cx,cy-78);ctx.lineTo(cx,cy+78);ctx.stroke();
 ctx.strokeStyle="#6e8490";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(cx+7,cy-35);ctx.lineTo(cx+20,cy-35);ctx.lineTo(cx+20,cy+35);ctx.stroke();
 const m=currentMission();m.checkpoints.forEach((p,i)=>{const x=cx+p.x*scale,y=cy+p.z*scale;ctx.beginPath();ctx.arc(x,y,4,0,Math.PI*2);ctx.fillStyle=i<missionState.index?"#6caa8d":"#75e8d7";ctx.fill()});
 trafficAircraft.forEach(ac=>{const p=ac.group.position,x=cx+p.x*scale,y=cy+p.z*scale;if(x<0||x>w||y<0||y>h)return;ctx.save();ctx.translate(x,y);ctx.rotate(Math.PI-ac.group.rotation.y);ctx.fillStyle='#6ed6ff';ctx.beginPath();ctx.moveTo(0,5);ctx.lineTo(-3,-4);ctx.lineTo(0,-2);ctx.lineTo(3,-4);ctx.closePath();ctx.fill();ctx.restore()});
  const px=cx+s.pos.x*scale,py=cy+s.pos.z*scale;ctx.save();ctx.translate(px,py);ctx.rotate(Math.PI-s.yaw);ctx.fillStyle="#fff4b0";ctx.beginPath();ctx.moveTo(0,9);ctx.lineTo(-5,-6);ctx.lineTo(0,-3);ctx.lineTo(5,-6);ctx.closePath();ctx.fill();ctx.restore();
 ctx.fillStyle="#9cb6c6";ctx.font="9px monospace";ctx.fillText("N",cx-3,12);ctx.fillText("S",cx-3,h-6);
}
function updateNavGuidance(){
 const mission=currentMission(),target=mission.checkpoints[missionState.index];
 if(!target){$("navTargetName").textContent=missionState.completed?"航线已完成":"无活动航点";$("navTargetDistance").textContent="—";$("navTargetBearing").textContent="—";$("navTargetEta").textContent="—";$("navTargetDelta").textContent="—";return}
 const dx=target.x-s.pos.x,dz=target.z-s.pos.z,distance=Math.hypot(dx,dz);
 const bearing=(Math.atan2(dx,dz)/DEG+360)%360,heading=(s.yaw/DEG+360)%360;
 const delta=((bearing-heading+540)%360)-180,groundSpeed=Math.hypot(s.vel.x,s.vel.z);
 const etaSeconds=groundSpeed>3?distance/groundSpeed:Infinity;
 $("navTargetName").textContent=(missionState.index+1)+"/"+mission.checkpoints.length+" · "+target.label;
 $("navTargetDistance").textContent=Math.round(distance).toLocaleString()+" m";
 $("navTargetBearing").textContent=String(Math.round(bearing)).padStart(3,"0")+"°";
 $("navTargetDelta").textContent=(delta>0?"+":"")+Math.round(delta)+"°";
 $("navTargetEta").textContent=etaSeconds===Infinity?"—":etaSeconds<60?Math.ceil(etaSeconds)+" s":Math.ceil(etaSeconds/60)+" min";
}
function updateApproachGuidance(){
 const distance=-750-s.pos.z;
 const inbound=s.pos.z<-650&&s.pos.z>-4300&&Math.cos(s.yaw)>.55;
 const final=inbound&&distance>=-250&&distance<=3000&&!s.onGround;
 const speed=(s.airSpeed??s.vel.length())/KNOT;
 const targetSpeed=(s.aero.stallSpeed||activeAircraft.stallSpeedMS)*1.3/KNOT;
 const targetHeight=Math.max(0,distance)*Math.tan(3*DEG);
 const glideError=s.pos.y-targetHeight;
 let phase=s.onGround?(s.vel.length()>8?"起飞滑跑":"地面滑行 / 停留"):s.pos.y<18&&s.vel.y>0?"初始爬升":final?(distance<250?"越过跑道入口":"最后进近"):s.pos.y>250?"巡航 / 航线飞行":"下降 / 机场航线";
 if(s.onGround&&s.pos.z>650&&s.vel.length()<35)phase="着陆滑跑 / 脱离跑道";
 $("approachPhase").textContent=phase;
 $("approachDistance").textContent=final?Math.round(Math.max(0,distance))+" m":"—";
 $("approachLateral").textContent=final?Math.round(s.pos.x)+" m":"—";
 $("approachGlide").textContent=final?(glideError>0?"+":"")+Math.round(glideError)+" m":"—";
 $("approachSpeed").textContent=final?Math.round(targetSpeed)+" kt":"—";
 const active=final&&distance>0;
 const ratio=glideError>20?4:glideError>8?3:glideError>-8?2:glideError>-20?1:0;
 papiLamps.forEach((lamp,i)=>{lamp.material.color.setHex(active?(i<ratio?0xfff1c4:0xff554e):0x52616a)});
 const items=[
  [s.gear,"起落架放下"],[s.flaps>=20,"襟翼 ≥20°"],
  [Math.abs(s.pos.x)<25,"跑道横向对正"],[Math.abs(s.yaw)<10*DEG,"航向对正"],
  [speed>=targetSpeed*.92&&speed<=targetSpeed*1.18,"进近速度"]
 ];
 $("approachChecks").innerHTML=items.map(([ok,label])=>'<span class="'+(ok?"ok":"warn")+'">'+(ok?"✓ ":"! ")+label+'</span>').join("　");
 const windNow=windVector(s.wind,s.windDirection,s.gust,environment.autoTime,Math.max(0,s.pos.y+2.2));
 const crosswind=Math.abs(windNow[0])/KNOT,runwayWind=windNow[2]/KNOT;
 $("runwayCrosswind").textContent=crosswind.toFixed(1)+" kt";
 $("runwayAxisWind").textContent=(runwayWind>0?"+":"")+runwayWind.toFixed(1)+" kt";
 $("windAssessment").textContent=crosswind>=15?"横风较强":crosswind>=8?"注意横风":"横风较弱";
 $("windAssessment").className=crosswind>=15?"critical":crosswind>=8?"warning":"ok";
 const lightsOn=airportLights.visible;$("approachLighting").textContent=lightsOn?(environment.lightPhase==='night'?"夜间灯光 · 跑道/进近":"暮光灯光 · 跑道/进近"):"日间 · 灯光待命";$("visibilityRange").textContent=Math.round(scene.fog.far).toLocaleString()+" m";
}
function hud(){refreshMissionUI();drawNavMap();updateNavGuidance();updateApproachGuidance();$("airframeDamage").textContent=Math.round(systems.airframe)+"%";$("gearDamage").textContent=Math.round(systems.gear)+"%";$("engineDamage").textContent=Math.round(systems.engine)+"%";$("controlDamage").textContent=Math.round(systems.controls)+"%";$("systemState").textContent=systems.engineFailed?"发动机故障":systems.engine>30||systems.gear>30||systems.airframe>30||systems.controls>30?"需要检修":s.temp>105?"温度过高":"系统正常";$("systemState").className=systems.engineFailed?"critical":systems.engine>30||systems.gear>30||systems.airframe>30||systems.controls>30||s.temp>105?"warning":"";let speed=(s.airSpeed??s.vel.length())/KNOT,groundSpeed=s.vel.length()/KNOT,hdg=Math.round((s.yaw/DEG+360)%360);$('speed').textContent=Math.round(speed);$('alt').textContent=Math.round(s.pos.y*FT)+' ft';$('vsi').textContent=Math.round(s.vs)+' fpm';$('hdg').textContent=String(hdg).padStart(3,'0')+'°';$('gs').textContent=Math.round(groundSpeed)+' kt';$('pitch').textContent=(s.pitch/DEG).toFixed(1)+'°';$('bank').textContent=(s.roll/DEG).toFixed(1)+'°';$('aoa').textContent=(s.aero.aoa/DEG).toFixed(1)+'°';$('slip').textContent=(s.aero.sideslip/DEG).toFixed(1)+'°';$('load').textContent=(s.aero.loadFactor||0).toFixed(2)+' G';$('groundEffect').textContent=(s.aero.groundEffect||0)>.05?'增强 '+Math.round(s.aero.groundEffectLift*100-100)+'%':'关闭';const shear=windShearFactor(s.pos.y+2.2);$('windShear').textContent=shear>.65?'明显':shear>.2?'逐渐减弱':'较弱';$('rpm').textContent=Math.round(s.rpm);$('fuel').textContent=Math.round(s.fuel*100)+'%';$('temp').textContent=Math.round(s.temp)+'°C';const stallEl=$('stallState');stallEl.textContent=s.aero.stallSeverity>.55?'失速中':s.stallWarning?'失速警告':s.aero.stallSeverity>.15?'接近失速':'正常';stallEl.className=s.aero.stallSeverity>.55?'critical':s.stallWarning?'warning':'';$('engineState').textContent=s.engine?'运行中':'关闭';$('flightState').textContent=s.onGround?'地面 / TAXI':'空中 / AIRBORNE';$('compass').textContent=String(hdg).padStart(3,'0')+'°';$('clock').textContent='SIM '+new Date().toLocaleTimeString('zh-CN');$('hint').textContent=$("tutorialToggle").dataset.on==="1"?"教学："+(s.onGround?(s.engine?(s.brake?"释放刹车并逐渐推油门":"继续增加油门准备起飞"):"按 I 启动发动机"):"保持姿态，完成航点并练习平稳着陆"):s.stallWarning?'失速警告：降低迎角并恢复空速':s.autopilot?'自动驾驶：'+(s.targetAltitude)+' ft / '+String(Math.round(s.targetHeading)).padStart(3,'0')+'°':s.onGround?'地面：启动发动机、释放刹车并逐渐增加油门':'空中：保持空速，协调转弯并注意失速';
cockpit.update({airspeed:s.airSpeed??0,altitude:s.pos.y*FT,vs:s.vs,heading:s.yaw,pitch:s.pitch,roll:s.roll});
const h=document.querySelector('.horizon');h.style.transform='rotate('+(-s.roll/DEG)+'deg) translateY('+(s.pitch*90)+'px)';}
function frame(now){requestAnimationFrame(frame);let dt=Math.min(.04,(now-last)/1000||0);last=now;if(!s.paused){if(replay.active)updateReplay(dt);else{physics(dt);if(!s.onGround){career.flightSeconds+=dt;careerSaveClock+=dt;if(careerSaveClock>=5){careerSaveClock=0;saveCareer();renderCareer()}}tickFlightMode(dt);if(recorder.recording)captureFlight(dt)}environment.autoTime+=dt;updateDynamicWeather(dt);applyDaylight(environment.autoTime);if(rain.visible){rain.position.set(s.pos.x,0,s.pos.z);const a=rainGeo.attributes.position;for(let i=0;i<rainCount;i++){let y=a.array[i*3+1]-dt*210;if(y<0){y=220+Math.random()*60;a.array[i*3]=(Math.random()-.5)*360;a.array[i*3+2]=(Math.random()-.5)*360}a.array[i*3+1]=y}a.needsUpdate=true}updateTraffic(dt);updateWeapons(dt);update3D(dt);hud()}renderer.render(scene,camera)}requestAnimationFrame(frame);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.7))});sync();renderCareer();setFlightMode('free');toast('欢迎来到 SKYBOUND 18.0 · 教练伴飞与训练考核系统已上线 · 按 H 查看操作指南');
