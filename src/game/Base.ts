import * as THREE from 'three';

type HeightFn = (x: number, z: number) => number;
const mat = (color: number, roughness = 0.82, metalness = 0.08) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });
const box = (scene: THREE.Scene, x: number, y: number, z: number, sx: number, sy: number, sz: number, material: THREE.Material, cast = true) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material);
  mesh.position.set(x, y, z); mesh.castShadow = cast; mesh.receiveShadow = true; scene.add(mesh); return mesh;
};
const cylinder = (scene: THREE.Scene, x: number, y: number, z: number, radius: number, height: number, material: THREE.Material, radial = 12) => {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, radial), material);
  mesh.position.set(x, y, z); mesh.castShadow = true; scene.add(mesh); return mesh;
};
function makePerson(scene: THREE.Scene, x: number, z: number, scale = 1, rotation = 0) {
  const group = new THREE.Group(); group.position.set(x, 0, z); group.rotation.y = rotation; group.scale.setScalar(scale);
  const uniform = mat(0x465044), vest = mat(0x252d2a), boots = mat(0x171b1a), skin = mat(0x98775c), helmet = mat(0x333c35);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.72, 4, 8), uniform); torso.position.y = 1.35; group.add(torso);
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.48, 0.32), vest); chest.position.set(0, 1.48, 0.18); group.add(chest);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), skin); head.position.y = 2.08; group.add(head);
  const helmetMesh = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), helmet); helmetMesh.position.y = 2.17; group.add(helmetMesh);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.62, 3, 6), uniform); leg.position.set(side * 0.18, 0.48, 0); group.add(leg);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.4), boots); foot.position.set(side * 0.18, 0.12, 0.09); group.add(foot);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.56, 3, 6), uniform); arm.position.set(side * 0.43, 1.42, 0.08); arm.rotation.z = side * -0.16; group.add(arm);
  }
  const lamp = new THREE.PointLight(0xffd79b, 0.45, 5); lamp.position.set(0, 2.2, 0.4); group.add(lamp);
  group.traverse(o => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(group); return group;
}
function makeTruck(scene: THREE.Scene, x: number, z: number, rotation: number, launcher = false) {
  const group = new THREE.Group(); group.position.set(x, 0, z); group.rotation.y = rotation;
  const chassis = mat(0x303a35, 0.72, 0.28), cab = mat(0x465149, 0.58, 0.22), rubber = mat(0x111514, 0.95), glass = new THREE.MeshStandardMaterial({color:0x263c48, metalness:0.55, roughness:0.18});
  const deck = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.48, 10.2), chassis); deck.position.y = 1.25; group.add(deck);
  const cabBody = new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.35, 3.15), cab); cabBody.position.set(0, 2.45, 3.05); group.add(cabBody);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.92, 0.08), glass); windshield.position.set(0, 2.92, 4.66); group.add(windshield);
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.34, 0.42), chassis); bumper.position.set(0, 1.28, 4.75); group.add(bumper);
  for (const side of [-1,1]) for (const axle of [-3.35,-0.8,2.3]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.76,0.76,0.42,16), rubber); wheel.rotation.z = Math.PI/2; wheel.position.set(side*2.05,0.78,axle); group.add(wheel);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.29,0.29,0.46,12), mat(0x85877b,0.45,0.7)); hub.rotation.z=Math.PI/2; hub.position.set(side*2.06,0.78,axle); group.add(hub);
  }
  for (let i=0;i<5;i++) { const rail=new THREE.Mesh(new THREE.BoxGeometry(0.12,0.5,0.12),chassis); rail.position.set(-1.85+i*0.92,1.7,-2.2); group.add(rail); }
  if (launcher) {
    const platform = new THREE.Mesh(new THREE.BoxGeometry(3.55,0.38,5.4), chassis); platform.position.set(0,1.72,-2.45); group.add(platform);
    for (let i=0;i<4;i++) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.48,0.48,4.3,16), mat(0x626b60,0.52,0.38));
      pod.rotation.x = Math.PI/2 - 0.12; pod.position.set((i%2)*1.15-0.58,2.55+Math.floor(i/2)*0.92,-2.55); group.add(pod);
      const cap = new THREE.Mesh(new THREE.CircleGeometry(0.43,16),mat(0x202a27)); cap.position.set(pod.position.x,pod.position.y,pod.position.z-2.16); group.add(cap);
    }
    const label = new THREE.Mesh(new THREE.BoxGeometry(2.1,0.12,0.05),mat(0xd0ad6d)); label.position.set(0,1.98,0.2); group.add(label);
  } else {
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(3.4,1.45,4.2),mat(0x596357)); cargo.position.set(0,2.18,-2.25); group.add(cargo);
    for(let i=0;i<3;i++){const seam=new THREE.Mesh(new THREE.BoxGeometry(0.06,1.3,4.1),mat(0x303a35));seam.position.set(-1.1+i*1.1,2.2,-2.25);group.add(seam);}
  }
  group.traverse(o=>{if(o instanceof THREE.Mesh){o.castShadow=true;o.receiveShadow=true;}});
  scene.add(group); return group;
}
export function buildForwardBase(scene: THREE.Scene, heightAt: HeightFn) {
  const concrete=mat(0x666a63,0.96), sand=mat(0x77715f,1), dark=mat(0x242b29,0.9), metal=mat(0x737d79,0.62,0.62);
  const groundY=(x:number,z:number)=>heightAt(x,z)+0.18;
  // Main hardened apron and a broad, readable compound silhouette.
  const apron=new THREE.Mesh(new THREE.PlaneGeometry(230,170),concrete); apron.rotation.x=-Math.PI/2; apron.position.set(38,groundY(38,35),35); scene.add(apron);
  const hangar=box(scene,30,groundY(30,-4)+7,-4,48,14,30,mat(0x4b5553,0.86,0.18));
  box(scene,30,groundY(30,-4)+14.1,-4,50,0.7,32,mat(0x252e30));
  for(let i=0;i<7;i++){box(scene,10+i*6.4,groundY(10+i*6.4,-19)+5,-19,4.5,9,0.22,mat(0x172329));}
  // Control tower, roof equipment, lit windows.
  box(scene,83,groundY(83,-20)+8,-20,12,16,12,mat(0x535d5b));
  box(scene,83,groundY(83,-20)+17,-20,15,2,15,metal);
  box(scene,83,groundY(83,-20)+20,-20,11,4,11,mat(0x303d40));
  for(let i=0;i<4;i++){const pane=box(scene,83+(i%2)*4-2,groundY(83,-20)+20,-25+Math.floor(i/2)*3,2.6,1.3,0.12,new THREE.MeshBasicMaterial({color:0xffd89a}));pane.material.side=THREE.DoubleSide;}
  cylinder(scene,83,groundY(83,-20)+25,-20,0.18,7,metal,8);
  // Barracks, workshop and fuel service area.
  for(const [x,z,w,d,h] of [[-12,35,24,16,7],[16,55,28,17,8],[80,62,26,17,7],[104,16,18,14,6]] as number[][]){
    box(scene,x,groundY(x,z)+h/2,z,w,h,d,mat(0x5b625a));
    box(scene,x,groundY(x,z)+h+0.25,z,w+0.7,0.5,d+0.7,dark);
    for(let j=0;j<Math.floor(w/4);j++){box(scene,x-w/2+2+j*4,groundY(x,z)+2.5,z+d/2+0.08,1.4,1.2,0.12,new THREE.MeshBasicMaterial({color:0xe5bd7b}));}
  }
  for(let i=0;i<5;i++){
    const tank=cylinder(scene,104+i*8,groundY(104+i*8,52)+4,52,3.4,8,mat(0x737b75,0.45,0.55),20);
    const dome=new THREE.Mesh(new THREE.SphereGeometry(3.4,16,8,0,Math.PI*2,0,Math.PI/2),metal);dome.position.set(tank.position.x, tank.position.y+4,tank.position.z);scene.add(dome);
  }
  // Perimeter wall, fencing, towers and practical lighting.
  for(let i=0;i<34;i++){
    const a=i/34*Math.PI*2, x=125*Math.cos(a), z=105*Math.sin(a);
    const post=box(scene,x,groundY(x,z)+2,z,0.55,4,0.55,metal);
    if(i%2===0){const lamp=new THREE.PointLight(0xffc982,1.9,24,2);lamp.position.set(x,post.position.y+4,z);scene.add(lamp);}
  }
  const fenceMat=mat(0x626d69,0.8,0.7);
  for(const z of [-105,105]){for(let x=-120;x<=120;x+=8){cylinder(scene,x,groundY(x,z)+2,z,0.07,4,fenceMat,6);}}
  for(const x of [-125,125]){for(let z=-100;z<=100;z+=8){cylinder(scene,x,groundY(x,z)+2,z,0.07,4,fenceMat,6);}}
  // Watchtowers with stairs, rails and beacon lamps.
  for(const [x,z] of [[-105,-82],[112,-82],[-105,86],[112,86]]){
    for(const dx of [-2,2])for(const dz of [-2,2])cylinder(scene,x+dx,groundY(x,z)+5,z+dz,0.22,10,metal,8);
    box(scene,x,groundY(x,z)+10,z,7,0.45,7,dark);
    box(scene,x,groundY(x,z)+13,z,5,5,5,mat(0x424d49));
    const beacon=new THREE.PointLight(0xff4e38,2.8,28);beacon.position.set(x,groundY(x,z)+17,z);scene.add(beacon);
    for(const side of [-1,1])box(scene,x+side*3.1,groundY(x,z)+11,z,0.12,2.2,7,metal,false);
  }
  // Service road markings, cargo pallets, barriers and floodlight masts.
  const stripe=new THREE.MeshBasicMaterial({color:0xe1d4a8});
  for(let i=-5;i<=5;i++){box(scene,38+i*9,groundY(38+i*9,96)+0.08,96,4.2,0.08,0.35,stripe,false);}
  for(let i=0;i<9;i++){box(scene,-72+(i%3)*7,groundY(-72, -8+Math.floor(i/3)*7)+0.8,-8+Math.floor(i/3)*7,5,1.6,4,sand);}
  for(const [x,z] of [[-85,-12],[95,-40],[8,92]]){
    cylinder(scene,x,groundY(x,z)+14,z,0.22,28,metal,8);
    const flood=new THREE.SpotLight(0xffd6a0,55,95,Math.PI/5,0.5,1.5);flood.position.set(x,groundY(x,z)+27,z);flood.target.position.set(x-12,groundY(x,z),z+16);scene.add(flood,flood.target);
  }
  // A fictional transport launcher vehicle and support convoy, purely decorative.
  makeTruck(scene,-54,24,Math.PI/2,true);
  makeTruck(scene,-73,43,Math.PI/2,false);
  makeTruck(scene,66,86,Math.PI,false);
  makeTruck(scene,92,-64,Math.PI/2,false);
  // Human scale and life: sentries, technicians and a small patrol group.
  makePerson(scene,-40,18,1,0.4); makePerson(scene,-26,20,1,2.2);
  makePerson(scene,20,30,1,Math.PI); makePerson(scene,46,22,1,0.6);
  makePerson(scene,78,-2,1,Math.PI/2); makePerson(scene,90,38,1,Math.PI);
  makePerson(scene,-84,-64,1,0); makePerson(scene,111,70,1,2.6);
  // Helipad and perimeter identifiers.
  const pad=new THREE.Mesh(new THREE.CircleGeometry(13,48),mat(0x343b39));pad.rotation.x=-Math.PI/2;pad.position.set(-78,groundY(-78,78)+0.12,78);scene.add(pad);
  box(scene,-78,groundY(-78,78)+0.22,78,14,0.18,0.5,stripe,false);
  box(scene,-78,groundY(-78,78)+0.22,78,0.5,0.18,14,stripe,false);
  const mast=cylinder(scene,0,groundY(0,-98)+9,-98,0.16,18,metal,8);
  const red=new THREE.PointLight(0xff443d,3,30);red.position.set(0,mast.position.y+10,-98);scene.add(red);
  // Soft area glow gives readable night silhouettes without washing out the sky.
  const area=new THREE.PointLight(0x8faed4,32,150,2);area.position.set(15,42,25);scene.add(area);
}
