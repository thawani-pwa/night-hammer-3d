import * as THREE from 'three';

export type Relay={id:number;name:string;position:THREE.Vector3;active:boolean};
type Mover={mesh:THREE.Group;speed:number;axis:'x'|'z';limit:number;reset:number};
const material=(color:number,roughness=.92,metalness=.02,emissive=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness,emissive,emissiveIntensity:emissive?0.35:0});
const box=(w:number,h:number,d:number,m:THREE.Material)=>new THREE.BoxGeometry(w,h,d);

export class NightWorld{
 scene=new THREE.Scene();
 camera=new THREE.PerspectiveCamera(58,1,.15,2600);
 renderer:THREE.WebGLRenderer;
 relays:Relay[]=[];
 private movers:Mover[]=[];
 private elapsed=0;
 private target=new THREE.Vector3(0,0,0);
 private yaw=.72;private pitch=.72;private distance=310;
 private pointers=new Map<number,{x:number;y:number}>();private previousPinch=0;
 private hud:HTMLDivElement;private canvas:HTMLCanvasElement;private removeCamera=()=>{};
 private sun:THREE.DirectionalLight;private ambient:THREE.HemisphereLight;private sky=new THREE.Color(0x111d2a);
 private mobile=typeof navigator!=='undefined'&&/Android|iPad|iPhone|Tablet/i.test(navigator.userAgent);
 private reducedMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false;
 constructor(canvas:HTMLCanvasElement){
  this.canvas=canvas;this.scene.background=this.sky;this.scene.fog=new THREE.FogExp2(0x8b8777,.00075);
  this.renderer=new THREE.WebGLRenderer({canvas,antialias:!this.mobile,powerPreference:'high-performance',alpha:false});
  this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,this.mobile?1.2:1.65));this.renderer.shadowMap.enabled=!this.mobile;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.08;
  this.ambient=new THREE.HemisphereLight(0xd7e3ec,0x594c3c,1.45);this.scene.add(this.ambient);
  this.sun=new THREE.DirectionalLight(0xffe1b3,2.2);this.sun.position.set(-350,520,240);this.sun.castShadow=!this.mobile;this.sun.shadow.mapSize.set(1024,1024);this.sun.shadow.camera.left=-420;this.sun.shadow.camera.right=420;this.sun.shadow.camera.top=420;this.sun.shadow.camera.bottom=-420;this.scene.add(this.sun);
  this.buildTerrain();this.buildRoads();this.buildSettlements();this.buildBases();this.buildAirstrip();this.buildConvoys();this.buildRelays();this.buildSky();this.updateCamera();
  this.hud=document.createElement('div');this.hud.className='night-hud';Object.assign(this.hud.style,{position:'absolute',left:'18px',bottom:'18px',zIndex:'4',pointerEvents:'none',padding:'10px 13px',border:'1px solid #c9b18a66',background:'#10151bd9',color:'#e8dfce',font:'10px ui-monospace,monospace',letterSpacing:'.1em',backdropFilter:'blur(8px)',textShadow:'0 1px 8px #000'});
  this.hud.innerHTML='<div style="color:#f0c27b;margin-bottom:5px">NIGHT HAMMER // DESERT THEATER</div><span data-grid>SECTOR 04 · GRID 000 000</span><span data-heading style="display:block;margin-top:5px;color:#d7c7a8">▲ HDG 041°</span><span data-phase style="display:block;margin-top:5px;color:#a5b4bd">DRAG ROTATE · PINCH / WHEEL ZOOM</span>';
  canvas.parentElement?.appendChild(this.hud);this.bindCamera();
 }
 private add(geo:THREE.BufferGeometry,mat:THREE.Material,x:number,y:number,z:number,cast=false){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=cast;m.receiveShadow=true;this.scene.add(m);return m;}
 private height(x:number,z:number){const ridge=Math.max(0,Math.sin((x+z*.32)*.009)+Math.cos((z-x*.22)*.012));const hills= Math.exp(-((x-300)**2+(z+230)**2)/90000)*72+Math.exp(-((x+300)**2+(z-250)**2)/120000)*48;const dunes=Math.sin(x*.018+Math.sin(z*.012)*2)*2.6+Math.cos(z*.023)*1.8;return ridge*ridge*15+hills+dunes;}
 private buildTerrain(){
  const geo=new THREE.PlaneGeometry(1900,1700,150,135);const p=geo.attributes.position as THREE.BufferAttribute;
  for(let i=0;i<p.count;i++){const x=p.getX(i),z=-p.getY(i);p.setZ(i,this.height(x,z));}geo.computeVertexNormals();
  const ground=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:0x9a896c,roughness:1,metalness:0}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;this.scene.add(ground);
  const rock=material(0x655d50,1);for(let i=0;i<26;i++){const x=-780+(i*137)%1550,z=-720+(i*223)%1420,h=45+(i*29)%115;const g=this.add(new THREE.ConeGeometry(38+(i%4)*12,h,7),rock,x,this.height(x,z)+h*.42,z);g.rotation.z=(i%3)*.11;g.rotation.x=(i%4)*.035;}
  const sand=material(0xb09a73,1);for(let i=0;i<15;i++){const x=-700+i*95,z=420+Math.sin(i*.8)*95;const dune=this.add(new THREE.SphereGeometry(1,16,10),sand,x,this.height(x,z)+3,z);dune.scale.set(90,9,42);dune.rotation.z=.05;}
  const rockMat=material(0x514d43,1);for(let i=0;i<14;i++){const x=-760+i*118,z=-520+Math.sin(i)*90;const ridge=this.add(new THREE.ConeGeometry(90,120+(i%3)*35,5),rockMat,x,this.height(x,z)+42,z);ridge.rotation.z=.18;}
 }
 private road(x1:number,z1:number,x2:number,z2:number,width=12){const dx=x2-x1,dz=z2-z1,len=Math.hypot(dx,dz),m=this.add(new THREE.PlaneGeometry(width,len),material(0x4b4942,1), (x1+x2)/2,.8,(z1+z2)/2);m.rotation.x=-Math.PI/2;m.rotation.z=-Math.atan2(dx,dz);const stripe=this.add(new THREE.PlaneGeometry(.45,len*.94),new THREE.MeshBasicMaterial({color:0xb6a98b}), (x1+x2)/2,1,(z1+z2)/2);stripe.rotation.x=-Math.PI/2;stripe.rotation.z=m.rotation.z;}
 private buildRoads(){this.road(-760,610,690,-590,15);this.road(-680,-600,630,570,10);this.road(-250,-700,-130,650,8);this.road(500,-650,410,650,9);for(let i=0;i<10;i++)this.road(-650+i*140,-560,-600+i*125,540,5);}
 private building(x:number,z:number,w:number,d:number,h:number,color:number){const g=new THREE.Group();const body=new THREE.Mesh(box(w,h,d),material(color));body.position.y=h/2;body.castShadow=true;g.add(body);const roof=new THREE.Mesh(box(w*.72,1.2,d*.72),material(0x5b5143));roof.position.y=h+.6;g.add(roof);g.position.set(x,this.height(x,z),z);this.scene.add(g);return g;}
 private settlement(cx:number,cz:number,scale:number){for(let i=0;i<30;i++){const x=cx+Math.sin(i*12.4)*scale,z=cz+Math.cos(i*8.7)*scale*.72;this.building(x,z,10+(i%4)*3,9+(i%3)*3,5+(i%5)*2,[0x9b8b70,0x857b68,0xaaa087][i%3]);}}
 private buildSettlements(){this.settlement(-390,-120,125);this.settlement(360,420,115);this.settlement(610,-250,80);this.building(-60,80,72,56,22,0x8a806b);this.building(20,120,42,36,15,0x776f60);}
 private base(x:number,z:number,name:string){
  const y=this.height(x,z);const pad=this.add(new THREE.CylinderGeometry(82,90,3,32),material(0x777365),x,y+1,z);pad.rotation.x=0;
  for(let i=0;i<6;i++){const a=i*Math.PI/3;this.building(x+Math.cos(a)*42,z+Math.sin(a)*42,20,16,8,0x77786d);}
  for(let i=0;i<3;i++){const light=new THREE.PointLight(0xffbd70,1.2,70);light.position.set(x-55+i*55,y+15,z-55);this.scene.add(light);}
  const marker=this.add(new THREE.CylinderGeometry(1.4,1.4,20,8),new THREE.MeshBasicMaterial({color:0xe6b66d}),x,y+11,z);marker.visible=false;
 }
 private buildBases(){this.base(-610,-430,'WEST OUTPOST');this.base(580,260,'EAST AIR BASE');this.base(140,-560,'HIGHLAND SITE');}
 private buildAirstrip(){const x=600,z=-120,y=this.height(x,z)+1;const runway=this.add(new THREE.Mesh(new THREE.PlaneGeometry(310,38),material(0x55534c)),new THREE.MeshBasicMaterial());}
 private buildConvoys(){for(let i=0;i<10;i++){const g=new THREE.Group();const body=new THREE.Mesh(box(3.5,1.5,6),material(i%2?0x555b55:0x4a514d));body.position.y=1;g.add(body);const cab=new THREE.Mesh(box(2.6,1.4,2.2),material(0x65695e));cab.position.set(0,2,1);g.add(cab);g.position.set(-600+i*110,this.height(-600+i*110,-300)+1,-300+(i%3)*13);this.scene.add(g);this.movers.push({mesh:g,speed:3+(i%3)*1.2,axis:'x',limit:700,reset:-720});}}
 private buildRelays(){const points:[number,number][]=[[-570,130],[170,-260],[500,480],[-100,570]];points.forEach((p,i)=>{const y=this.height(p[0],p[1]);const g=new THREE.Group();const base=new THREE.Mesh(new THREE.CylinderGeometry(7,9,2,16),material(0x464c48));base.position.y=1;const mast=new THREE.Mesh(new THREE.CylinderGeometry(.4,.8,15,8),material(0x7c8075));mast.position.y=9;const ring=new THREE.Mesh(new THREE.TorusGeometry(5,.22,8,32),new THREE.MeshBasicMaterial({color:0x53d7e8}));ring.rotation.x=Math.PI/2;ring.position.y=2;const glow=new THREE.PointLight(0x42cde5,1.5,45);glow.position.y=12;g.add(base,mast,ring,glow);g.position.set(p[0],y,p[1]);this.scene.add(g);this.relays.push({id:i+1,name:['WEST RIDGE','DRY RIVER','EAST OUTPOST','SOUTH VALLEY'][i],position:new THREE.Vector3(p[0],y,p[1]),active:true});});}
 private buildSky(){const count=this.mobile?650:1400,positions=new Float32Array(count*3);for(let i=0;i<count;i++){positions[i*3]=(Math.random()-.5)*2200;positions[i*3+1]=180+Math.random()*500;positions[i*3+2]=(Math.random()-.5)*1800;}const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(positions,3));const stars=new THREE.Points(geo,new THREE.PointsMaterial({color:0xd9e7ff,size:1,transparent:true,opacity:.75}));stars.name='night-stars';this.scene.add(stars);}
 private bindCamera(){const el=this.canvas;el.style.touchAction='none';const down=(e:PointerEvent)=>{this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});el.setPointerCapture(e.pointerId);if(this.pointers.size===2)this.previousPinch=this.pinchDistance();};const move=(e:PointerEvent)=>{const old=this.pointers.get(e.pointerId);if(!old)return;const dx=e.clientX-old.x,dy=e.clientY-old.y;this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(this.pointers.size>=2){const d=this.pinchDistance();if(this.previousPinch>0)this.distance=THREE.MathUtils.clamp(this.distance*this.previousPinch/Math.max(1,d),28,1050);this.previousPinch=d;}else if(e.buttons){if(e.shiftKey||e.button===2){const right=new THREE.Vector3(Math.cos(this.yaw),0,-Math.sin(this.yaw));this.target.addScaledVector(right,-dx*this.distance*.0015);this.target.z+=dy*this.distance*.0015;}else{this.yaw-=dx*.004;this.pitch=THREE.MathUtils.clamp(this.pitch+dy*.003,-.04,1.48);}}this.updateCamera();};const up=(e:PointerEvent)=>{this.pointers.delete(e.pointerId);if(this.pointers.size<2)this.previousPinch=0;};const wheel=(e:WheelEvent)=>{e.preventDefault();this.distance=THREE.MathUtils.clamp(this.distance*Math.exp(e.deltaY*.001),28,1050);this.updateCamera();};const context=(e:MouseEvent)=>e.preventDefault();el.addEventListener('pointerdown',down);el.addEventListener('pointermove',move);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);el.addEventListener('wheel',wheel,{passive:false});el.addEventListener('contextmenu',context);this.removeCamera=()=>{el.removeEventListener('pointerdown',down);el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',up);el.removeEventListener('pointercancel',up);el.removeEventListener('wheel',wheel);el.removeEventListener('contextmenu',context);};}
 private pinchDistance(){const p=[...this.pointers.values()];return p.length<2?0:Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y);}
 private updateCamera(){const h=Math.cos(this.pitch)*this.distance;this.camera.position.set(this.target.x+Math.sin(this.yaw)*h,this.target.y+Math.sin(this.pitch)*this.distance,this.target.z+Math.cos(this.yaw)*h);this.camera.lookAt(this.target);const hdg=((this.yaw*180/Math.PI+360)%360)|0;const grid=this.hud?.querySelector('[data-grid]');if(grid)grid.textContent='SECTOR 04 · GRID '+String(Math.round(500+this.target.x)).padStart(3,'0')+' '+String(Math.round(500-this.target.z)).padStart(3,'0');const head=this.hud?.querySelector('[data-heading]');if(head)head.textContent='▲ HDG '+String(hdg).padStart(3,'0')+'°';}
 resize(w:number,h:number){this.camera.aspect=Math.max(.1,w/Math.max(1,h));this.camera.updateProjectionMatrix();this.renderer.setSize(w,h,false);}
 update(dt:number){this.elapsed+=dt;for(const m of this.movers){const v=m.mesh.position;v[m.axis]+=m.speed*dt;if(v[m.axis]>m.limit)v[m.axis]=m.reset;}const phase=(Math.sin(this.elapsed/95)+1)/2;const night=1-phase;this.sun.intensity=.18+phase*2.25;this.sun.color.setHSL(.11+night*.48,.42,.72);this.ambient.intensity=.35+phase*1.15;this.scene.background=this.sky.setRGB(.012+phase*.42,.025+phase*.48,.055+phase*.55);(this.scene.fog as THREE.FogExp2).color.copy(this.scene.background as THREE.Color);(this.scene.fog as THREE.FogExp2).density=.00062+night*.00032;const stars=this.scene.getObjectByName('night-stars');if(stars)stars.visible=night>.48;const phaseText=this.hud?.querySelector('[data-phase]');if(phaseText)phaseText.textContent=phase>.53?'DAYLIGHT CYCLE · DAY':'DAYLIGHT CYCLE · NIGHT';}
 render(){this.renderer.render(this.scene,this.camera);}
 dispose(){this.removeCamera();this.hud.remove();this.renderer.dispose();this.scene.traverse(o=>{if(o instanceof THREE.Mesh||o instanceof THREE.Points){o.geometry.dispose();const mats=Array.isArray(o.material)?o.material:[o.material];mats.forEach(m=>m.dispose());}});}
}
