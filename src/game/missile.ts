import * as THREE from 'three';
export class SignalDrone{
 readonly mesh:THREE.Group;readonly camera:THREE.PerspectiveCamera;private trail:THREE.Points;private positions:Float32Array;private geometry:THREE.BufferGeometry;private age=0;private from:THREE.Vector3;private to:THREE.Vector3;done=false;private zoom=1;
 constructor(scene:THREE.Scene,from:THREE.Vector3,to:THREE.Vector3){
  this.from=from.clone();this.to=to.clone();this.mesh=new THREE.Group();
  const bodyMat=new THREE.MeshStandardMaterial({color:0x77796f,roughness:.78,metalness:.22});
  const fuselage=new THREE.Mesh(new THREE.CapsuleGeometry(.42,3.5,5,10),bodyMat);fuselage.rotation.z=Math.PI/2;this.mesh.add(fuselage);
  const wing=new THREE.Mesh(new THREE.BoxGeometry(.55,.08,5.8),new THREE.MeshStandardMaterial({color:0x555d58,roughness:.9}));this.mesh.add(wing);
  const tail=new THREE.Mesh(new THREE.BoxGeometry(.35,.06,1.8),bodyMat);tail.position.x=-1.65;this.mesh.add(tail);
  const nose=new THREE.Mesh(new THREE.ConeGeometry(.4,.9,12),bodyMat);nose.rotation.z=-Math.PI/2;nose.position.x=2.1;this.mesh.add(nose);
  const lamp=new THREE.PointLight(0xffbd76,1.8,18);lamp.position.set(-1,0,0);this.mesh.add(lamp);
  this.mesh.position.copy(from);scene.add(this.mesh);
  this.camera=new THREE.PerspectiveCamera(62,window.innerWidth/Math.max(1,window.innerHeight),.1,1800);this.camera.rotation.order='YXZ';
  this.positions=new Float32Array(90*3);this.geometry=new THREE.BufferGeometry();this.geometry.setAttribute('position',new THREE.BufferAttribute(this.positions,3));
  this.trail=new THREE.Points(this.geometry,new THREE.PointsMaterial({color:0xd6a36c,size:.22,transparent:true,opacity:.55}));scene.add(this.trail);
 }
 setZoom(direction:number){this.zoom=THREE.MathUtils.clamp(this.zoom+direction*.5,1,6);this.camera.fov=62/this.zoom;this.camera.updateProjectionMatrix();return this.zoom;}
 getZoom(){return this.zoom;}
 resize(width:number,height:number){this.camera.aspect=Math.max(.1,width/Math.max(1,height));this.camera.updateProjectionMatrix();}
 update(dt:number){if(this.done)return true;this.age+=dt;const t=Math.min(this.age/45,1),s=t*t*(3-2*t);const p=this.from.clone().lerp(this.to,s);p.y+=Math.sin(t*Math.PI)*28+Math.max(0,1-t)*18;this.mesh.position.copy(p);this.mesh.rotation.z=Math.sin(t*Math.PI)*.035;
  const cameraPos=this.mesh.localToWorld(new THREE.Vector3(-8,2.8,0));const lookAt=this.mesh.localToWorld(new THREE.Vector3(34,0,0));this.camera.position.copy(cameraPos);this.camera.lookAt(lookAt);
  for(let i=89;i>0;i--){this.positions[i*3]=this.positions[(i-1)*3];this.positions[i*3+1]=this.positions[(i-1)*3+1];this.positions[i*3+2]=this.positions[(i-1)*3+2];}this.positions[0]=p.x;this.positions[1]=p.y;this.positions[2]=p.z;(this.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate=true;this.geometry.setDrawRange(0,Math.min(90,Math.floor(this.age*12)));if(this.age>=90)this.done=true;return this.done;}
 dispose(scene:THREE.Scene){scene.remove(this.mesh,this.trail);this.geometry.dispose();(this.trail.material as THREE.Material).dispose();}
}