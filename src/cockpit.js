// Procedural 3D cockpit and animated six-pack style instruments.
// All geometry and values are illustrative, not a replica of a certified aircraft.
export function buildCockpit(THREE, aircraftRoot) {
  const panelMat=new THREE.MeshStandardMaterial({color:0x18252b,roughness:.82});
  const rimMat=new THREE.MeshStandardMaterial({color:0x7e8b8d,metalness:.65,roughness:.35});
  const faceMat=new THREE.MeshStandardMaterial({color:0x101719,roughness:.45});
  const needleMat=new THREE.MeshStandardMaterial({color:0xff5d55,emissive:0x3a0805});
  const whiteMat=new THREE.MeshStandardMaterial({color:0xe8eee7});
  const cockpit=new THREE.Group();
  cockpit.position.set(0,0,0);
  aircraftRoot.add(cockpit);
  const panel=new THREE.Mesh(new THREE.BoxGeometry(5.4,.72,.34),panelMat);
  panel.position.set(0,1.05,2.45);
  cockpit.add(panel);
  const instruments=[];
  function dial(x,y,label) {
    const g=new THREE.Group();
    g.position.set(x,y,2.66);
    cockpit.add(g);
    const rim=new THREE.Mesh(new THREE.CylinderGeometry(.36,.36,.09,32),rimMat);
    rim.rotation.x=Math.PI/2;g.add(rim);
    const face=new THREE.Mesh(new THREE.CircleGeometry(.315,32),faceMat);
    face.position.z=.052;g.add(face);
    const needle=new THREE.Mesh(new THREE.BoxGeometry(.025,.235,.025),needleMat);
    needle.position.set(0,.105,.075);g.add(needle);
    const hub=new THREE.Mesh(new THREE.SphereGeometry(.045,12,8),whiteMat);
    hub.position.z=.095;g.add(hub);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      const tick=new THREE.Mesh(new THREE.BoxGeometry(.018,.055,.012),whiteMat);
      tick.position.set(Math.sin(a)*.255,Math.cos(a)*.255,.072);
      tick.rotation.z=-a;g.add(tick);
    }
    instruments.push({label,needle});
    return g;
  }
  // Airspeed, attitude, altimeter, turn coordinator, heading, vertical speed.
  dial(-2.05,1.08,"ASI");dial(-1.23,1.08,"ATT");dial(-.41,1.08,"ALT");
  dial(.41,1.08,"TURN");dial(1.23,1.08,"HDG");dial(2.05,1.08,"VSI");
  const yoke=new THREE.Group();
  yoke.position.set(0,.32,1.72);
  cockpit.add(yoke);
  const column=new THREE.Mesh(new THREE.CylinderGeometry(.065,.09,.68,12),rimMat);
  column.position.y=.28;yoke.add(column);
  const bar=new THREE.Mesh(new THREE.TorusGeometry(.34,.055,10,24),rimMat);
  bar.position.y=.58;bar.rotation.x=Math.PI/2;yoke.add(bar);
  const seat=new THREE.Mesh(new THREE.BoxGeometry(1.1,1.35,.22),new THREE.MeshStandardMaterial({color:0x263a40,roughness:.95}));
  seat.position.set(0,.12,-.55);cockpit.add(seat);
  function update(v){
    const values=[
      Math.max(-2.4,Math.min(2.4,(v.airspeed/80-0.5)*4.8)),
      -v.roll,
      Math.max(-2.4,Math.min(2.4,(v.altitude/5000-0.5)*4.8)),
      Math.max(-1.2,Math.min(1.2,v.roll*.8)),
      -v.heading,
      Math.max(-2.4,Math.min(2.4,v.vs/2500*2.4))
    ];
    instruments.forEach((item,i)=>{item.needle.rotation.z=values[i]||0});
    yoke.rotation.z=-v.roll*.35;
    yoke.rotation.x=v.pitch*.5;
  }
  return {update};
}
