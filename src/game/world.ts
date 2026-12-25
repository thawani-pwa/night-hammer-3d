import * as THREE from 'three';

export type Relay = { id:number; name:string; position:THREE.Vector3; active:boolean };
type Mover = { mesh:THREE.Group; speed:number; axis:'x'|'z'; limit:number; reset:number; phase:number };

const mat=(color:number,roughness=.8,metalness=.05,emissive=0,emissiveIntensity=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness,emissive,emissiveIntensity});
const box=(w:number,h:number,d:number,material:THREE.Material)=>new THREE.BoxGeometry(w,h,d);

export class NightWorld {
  scene=new THREE.Scene();
  camera=new THREE.PerspectiveCamera(58,1,.12,2200);
  renderer:THREE.WebGLRenderer;
  relays:Relay[]=[];
  private movers:Mover[]=[];
  private elapsed=0;
  private target=new THREE.Vector3(0,0,0);
  private yaw=.72;
  private pitch=.72;
  private distance=185;
  private pointers=new Map<number,{x:number;y:number}>();
  private previousPinch=0;
  private hud:HTMLDivElement;
  private canvas:HTMLCanvasElement;
  private reducedMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false;

  constructor(canvas:HTMLCanvasElement){
    this.canvas=canvas;
    this.scene.background=new THREE.Color(0x030812);
    this.scene.fog=new THREE.FogExp2(0x071321,.0019);
    this.renderer=new THREE.WebGLRenderer({canvas,antialias:!this.isMobile(),powerPreference:'high-performance',alpha:false});
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, this.isMobile()?1.25:1.6));
    this.renderer.shadowMap.enabled=!this.isMobile();
    this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.renderer.toneMapping=THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure=1.22;
    this.scene.add(new THREE.HemisphereLight(0x9cb9e2,0x101723,1.45));
    const moon=new THREE.DirectionalLight(0x9ebcff,1.35);
    moon.position.set(-260,420,180);
    moon.castShadow=!this.isMobile();
    moon.shadow.mapSize.set(1024,1024);
    moon.shadow.camera.left=-280;moon.shadow.camera.right=280;moon.shadow.camera.top=280;moon.shadow.camera.bottom=-280;
    this.scene.add(moon);
    this.buildTerrain();
    this.buildRoadNetwork();
    this.buildCoastAndHarbor();
    this.buildCity();
    this.buildAirfield();
    this.buildHillRadarSite();
    this.buildStreetLighting();
    this.buildConvoys();
    this.buildShips();
    this.buildRelays();
    this.buildStars();
    this.updateCamera();
    this.hud=document.createElement('div');
    this.hud.className='night-hud';
    Object.assign(this.hud.style,{position:'absolute',left:'18px',bottom:'18px',zIndex:'4',pointerEvents:'none',padding:'10px 13px',border:'1px solid #5aa5bd66',background:'#06111bd9',color:'#c7e7f2',font:'10px ui-monospace,monospace',letterSpacing:'.1em',backdropFilter:'blur(8px)',textShadow:'0 1px 8px #000'});
    this.hud.innerHTML='<div style="color:#6ee4ff;margin-bottom:5px">RECON VIEW // LIVE</div><span data-grid>GRID 31U DQ 48210 73140</span><span data-heading style="display:block;margin-top:5px;color:#f0c77b">▲ HDG 041°</span><span style="display:block;margin-top:5px;color:#8aa7b9">DRAG ROTATE · PINCH / WHEEL ZOOM</span>';
    canvas.parentElement?.appendChild(this.hud);
    this.bindCamera();
  }
  private isMobile(){return typeof navigator!=='undefined'&&/Android|iPad|iPhone|Tablet/i.test(navigator.userAgent);}
  private addMesh(geometry:THREE.BufferGeometry,material:THREE.Material,x:number,y:number,z:number,cast=false){
    const mesh=new THREE.Mesh(geometry,material);mesh.position.set(x,y,z);mesh.castShadow=cast;mesh.receiveShadow=true;this.scene.add(mesh);return mesh;
  }
  private buildTerrain(){
    const ground=this.addMesh(new THREE.PlaneGeometry(1800,1500),mat(0x101a20,.98),0,-1,0);
    ground.rotation.x=-Math.PI/2;
    const sea=this.addMesh(new THREE.PlaneGeometry(900,1500),new THREE.MeshStandardMaterial({color:0x061a2b,roughness:.28,metalness:.38,emissive:0x031321,emissiveIntensity:.3}),-690,-.8,0);
    sea.rotation.x=-Math.PI/2;
    const hillMat=mat(0x18232b,1);
    for(let i=0;i<13;i++){
      const x=250+(i%5)*92,z=-510+Math.floor(i/5)*250;
      const hill=this.addMesh(new THREE.ConeGeometry(100+(i%3)*22,90+(i%4)*24,7),hillMat,x,35,z);
      hill.rotation.z=(i%2)*.12;
    }
    const shore=this.addMesh(new THREE.PlaneGeometry(210,1500),mat(0x3a3b32,.95),-230,-.65,0);shore.rotation.x=-Math.PI/2;
  }
  private buildRoadNetwork(){
    const roadMat=mat(0x202a32,.95),lineMat=new THREE.MeshBasicMaterial({color:0x77858a});
    for(let x=-360;x<=360;x+=120){
      const road=this.addMesh(new THREE.PlaneGeometry(15,1050),roadMat,x,.02,0);road.rotation.x=-Math.PI/2;
      for(let z=-500;z<500;z+=35){const dash=this.addMesh(new THREE.PlaneGeometry(.35,12),lineMat,x,.04,z);dash.rotation.x=-Math.PI/2;}
    }
    for(let z=-420;z<=420;z+=120){const road=this.addMesh(new THREE.PlaneGeometry(850,14),roadMat,110,.025,z);road.rotation.x=-Math.PI/2;}
    // Coastal highway and two illuminated bridges crossing the inlet.
    for(const z of [-165,165]){
      const bridge=this.addMesh(box(280,2.4,13),mat(0x38444b,.55,.35),-340,4,z,true);
      bridge.position.x=-340;
      for(let x=-465;x<=-215;x+=28){
        const pillar=this.addMesh(box(2,13,2),mat(0x4c5960),x,-3,z,true);
        const lamp=new THREE.PointLight(0xffd59a,3,42,2);lamp.position.set(x,7,z);this.scene.add(lamp);
      }
    }
  }
  private buildCoastAndHarbor(){
    const quay=mat(0x3a454a,.75,.25),containerMats=[mat(0x354b59),mat(0x66513d),mat(0x405b50),mat(0x4b4e5a)];
    for(let i=0;i<38;i++){
      const x=-560+(i%8)*24,z=-260+Math.floor(i/8)*34;
      const c=this.addMesh(box(19,8,13),containerMats[i%containerMats.length],x,4,z,true);
      c.rotation.y=(i%3)*.035;
    }
    this.addMesh(box(300,3,24),quay,-510,1,-305,true);
    for(let i=0;i<7;i++){
      const crane=new THREE.Group();
      const tower=new THREE.Mesh(box(2,30,2),mat(0x59656a));tower.position.y=15;crane.add(tower);
      const arm=new THREE.Mesh(box(30,2,2),mat(0x718087));arm.position.set(12,28,0);crane.add(arm);
      crane.position.set(-590+i*35,1,-345);this.scene.add(crane);
      const beacon=new THREE.PointLight(0xffa85e,2,55);beacon.position.set(0,30,0);crane.add(beacon);
    }
    for(let i=0;i<9;i++){
      const buoy=this.addMesh(new THREE.CylinderGeometry(1,1.6,5,8),mat(0xff9c4a,.45,.1,0x9a3b0a,.8),-770,2,-260+i*65);
      const light=new THREE.PointLight(0xff9b56,1.5,24);light.position.copy(buoy.position).y+=4;this.scene.add(light);
    }
  }
  private buildCity(){
    const blocks:THREE.Group[]=[];
    const facade=[0x202a34,0x26333c,0x303943,0x1d2932].map(c=>mat(c,.78,.18));
    const windowGeo=new THREE.PlaneGeometry(1.05,1.35);
    const windowMats=[new THREE.MeshBasicMaterial({color:0xffc879}),new THREE.MeshBasicMaterial({color:0x8fc9db}),new THREE.MeshBasicMaterial({color:0x273d4a})];
    let seed=17;
    for(let gx=-3;gx<=5;gx++)for(let gz=-4;gz<=4;gz++){
      const x=gx*105+45,z=gz*94;
      if(x< -240||x>430||Math.abs(z)<48)continue;
      seed=(seed*9301+49297)%233280;
      const w=20+(seed%22),d=20+((seed*3)%24),h=18+((seed*7)%120);
      const building=new THREE.Group();
      const body=new THREE.Mesh(box(w,h,d),facade[seed%facade.length]);body.position.y=h/2;body.castShadow=true;body.receiveShadow=true;building.add(body);
      const floors=Math.min(22,Math.floor(h/4)),cols=Math.max(2,Math.floor(w/3.5));
      for(let floor=0;floor<floors;floor++)for(let col=0;col<cols;col++){
        if((seed+floor*13+col*7)%5===0)continue;
        const win=new THREE.Mesh(windowGeo,windowMats[(seed+floor+col)%windowMats.length]);
        win.position.set((col-(cols-1)/2)*3.1,2.6+floor*4,d/2+.025);building.add(win);
      }
      building.position.set(x,0,z);this.scene.add(building);blocks.push(building);
      if(h>85){
        const crown=this.addMesh(box(w*.55,2,d*.55),mat(0x53636b,.5,.4),x,h+1,z);
        const beacon=new THREE.PointLight(0xff4c43,.8,32);beacon.position.set(x,h+5,z);this.scene.add(beacon);
      }
    }
    // Distinct dense residential districts with low-rise blocks.
    for(let i=0;i<110;i++){
      const x=-120+(i%11)*22,z=245+Math.floor(i/11)*22;
      const w=13+(i%4)*2,h=8+(i%5)*2;
      this.addMesh(box(w,h,14),facade[i%facade.length],x,h/2,z,true);
    }
    // Business district skyline.
    for(let i=0;i<8;i++){
      const x=65+i*35,z=-30-(i%2)*35,h=115+(i%4)*28,w=22+(i%3)*5;
      const tower=this.addMesh(box(w,h,w),facade[(i+1)%facade.length],x,h/2,z,true);
      tower.material=facade[(i+1)%facade.length];
      const crown=this.addMesh(box(w*.8,2,w*.8),mat(0x60747d,.4,.5),x,h+1,z);
      const beacon=new THREE.PointLight(0xff5348,1.1,55);beacon.position.set(x,h+8,z);this.scene.add(beacon);
    }
  }
  private buildAirfield(){
    const runway=this.addMesh(new THREE.PlaneGeometry(330,34),mat(0x242c32,.9),420,.03,320);runway.rotation.x=-Math.PI/2;
    const taxi=this.addMesh(new THREE.PlaneGeometry(170,13),mat(0x30383d,.9),365,.04,280);taxi.rotation.x=-Math.PI/2;
    const stripeMat=new THREE.MeshBasicMaterial({color:0xd7d9d1});
    for(let x=270;x<570;x+=22){const stripe=this.addMesh(new THREE.PlaneGeometry(11,.65),stripeMat,x,.06,320);stripe.rotation.x=-Math.PI/2;}
    for(let x=270;x<=570;x+=30)for(const z of [301,339]){
      const l=new THREE.PointLight(0x8ddcff,1.8,38);l.position.set(x,2,z);this.scene.add(l);
    }
    for(let i=0;i<4;i++){
      const hangar=this.addMesh(box(38,16,27),mat(0x3b474d,.7,.25),330+i*55,8,390,true);
      const door=this.addMesh(box(18,12,.5),mat(0x17252e),330+i*55,6,376);
      const beacon=new THREE.PointLight(0xffc778,1.3,45);beacon.position.set(330+i*55,15,390);this.scene.add(beacon);
    }
    // Parked fictional service aircraft silhouettes.
    for(let i=0;i<3;i++){
      const plane=new THREE.Group();
      const fus=new THREE.Mesh(new THREE.CylinderGeometry(1.1,1.4,22,10),mat(0x65747a,.55,.45));fus.rotation.x=Math.PI/2;plane.add(fus);
      const wing=new THREE.Mesh(box(19,.35,5),mat(0x53636b,.55,.35));plane.add(wing);
      plane.position.set(305+i*75,2,270);this.scene.add(plane);
    }
  }
  private buildHillRadarSite(){
    const site=new THREE.Group();
    const pad=new THREE.Mesh(new THREE.CylinderGeometry(72,82,7,12),mat(0x303d42,.9));pad.position.y=5;site.add(pad);
    for(let i=0;i<5;i++){
      const mast=new THREE.Mesh(box(2,20,2),mat(0x56636a));mast.position.set(-45+i*22,17,-22);site.add(mast);
      const glow=new THREE.PointLight(0x6ac9e8,1.3,42);glow.position.set(-45+i*22,29,-22);site.add(glow);
    }
    const dome=new THREE.Mesh(new THREE.SphereGeometry(17,24,16,0,Math.PI*2,0,Math.PI/2),mat(0x82929a,.35,.55));dome.position.set(0,10,0);site.add(dome);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(19,.8,8,48),mat(0x3f5964,.5,.45));ring.rotation.x=Math.PI/2;ring.position.y=8;site.add(ring);
    const beacon=new THREE.PointLight(0x5bdcff,3,100);beacon.position.set(0,32,0);site.add(beacon);
    site.position.set(390,66,-470);this.scene.add(site);
    for(let i=0;i<6;i++){
      const bunker=this.addMesh(box(24,8,18),mat(0x343f43),315+(i%3)*45,16,-420+Math.floor(i/3)*45,true);
      bunker.rotation.y=(i%2)*.15;
    }
  }
  private buildStreetLighting(){
    const poleMat=mat(0x39454b,.45,.65);
    for(let x=-360;x<=420;x+=48)for(let z=-390;z<=390;z+=96){
      const pole=this.addMesh(new THREE.CylinderGeometry(.22,.34,8,6),poleMat,x,4,z);
      const arm=this.addMesh(box(3,.25,.3),poleMat,x+1.3,7.7,z);
      const bulb=new THREE.PointLight(0xffc98b,this.isMobile()?1.2:1.7,30,2);bulb.position.set(x+2.2,7.4,z);this.scene.add(bulb);
      const glow=this.addMesh(new THREE.SphereGeometry(.38,6,5),new THREE.MeshBasicMaterial({color:0xffd49a}),x+2.2,7.4,z);
    }
  }
  private makeVehicle(color:number,x:number,z:number,heading:number,kind:'civil'|'service'='civil'){
    const g=new THREE.Group(),bodyMat=mat(color,.55,.38);
    const body=new THREE.Mesh(box(kind==='service'?3.4:2.5,1.15,5.2),bodyMat);body.position.y=1.05;g.add(body);
    const cabin=new THREE.Mesh(box(2.1,1.1,2.3),mat(kind==='service'?0x43535b:0x293942,.4,.25));cabin.position.set(0,2,0);g.add(cabin);
    for(const side of [-1,1])for(const end of [-1,1]){
      const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.52,.52,.34,10),mat(0x11171b));wheel.rotation.z=Math.PI/2;wheel.position.set(side*1.35,.62,end*1.65);g.add(wheel);
    }
    for(const side of [-1,1]){
      const lamp=new THREE.PointLight(0xffe1ad,1.3,23,2);lamp.position.set(side*.72,1.15,-2.7);g.add(lamp);
      const light=new THREE.Mesh(new THREE.SphereGeometry(.18,6,6),new THREE.MeshBasicMaterial({color:0xffe2ad}));light.position.copy(lamp.position);g.add(light);
      const tail=new THREE.Mesh(new THREE.SphereGeometry(.15,6,6),new THREE.MeshBasicMaterial({color:0xff403b}));tail.position.set(side*.72,1.1,2.65);g.add(tail);
    }
    g.position.set(x,0,z);g.rotation.y=heading;this.scene.add(g);
    return g;
  }
  private buildConvoys(){
    for(let i=0;i<18;i++){
      const horizontal=i%2===0;
      const x=horizontal?-410+(i%9)*15:120+(i%6)*14;
      const z=horizontal?-240+(i%3)*8:-400+Math.floor(i/6)*330;
      const vehicle=this.makeVehicle(i%4===0?0x53616a:0x4b5558,x,z,horizontal?Math.PI/2:0,i%4===0?'service':'civil');
      this.movers.push({mesh:vehicle,speed:(i%3===0?9:5.5)*(horizontal?1:-1),axis:horizontal?'x':'z',limit:horizontal?430:480,reset:horizontal?-430:-480,phase:i*.8});
    }
  }
  private buildShips(){
    for(let i=0;i<4;i++){
      const ship=new THREE.Group();
      const hull=new THREE.Mesh(box(15,4,52),mat(0x293b47,.38,.55));hull.position.y=1;ship.add(hull);
      const deck=new THREE.Mesh(box(12,5,23),mat(0x53616a,.5,.35));deck.position.set(0,5,2);ship.add(deck);
      const mast=new THREE.Mesh(box(.7,12,.7),mat(0x89949a));mast.position.set(0,13,-5);ship.add(mast);
      const nav=new THREE.PointLight(0x78d8ff,2,45);nav.position.set(0,13,-5);ship.add(nav);
      ship.position.set(-760,0,-320+i*190);this.scene.add(ship);
      this.movers.push({mesh:ship,speed:1.5+i*.22,axis:'z',limit:560,reset:-560,phase:i});
    }
  }
  private buildRelays(){
    [[-180,-300],[180,100],[0,-500],[510,-110]].forEach((p,i)=>{
      const group=new THREE.Group();
      const ring=new THREE.Mesh(new THREE.TorusGeometry(4,.18,8,36),new THREE.MeshBasicMaterial({color:0x43dfff}));ring.rotation.x=Math.PI/2;ring.position.y=.3;
      const core=new THREE.Mesh(new THREE.CylinderGeometry(.35,.65,5,10),mat(0x2c637a,.4,.35,0x087b9c,1.2));core.position.y=2.5;
      const light=new THREE.PointLight(0x27cfff,2.5,36);light.position.y=5;
      group.add(ring,core,light);group.position.set(p[0],0,p[1]);this.scene.add(group);
      this.relays.push({id:i+1,name:['NORTH COAST NODE','EAST DISTRICT ARRAY','HIGHLAND BEACON','AIRFIELD RELAY'][i],position:new THREE.Vector3(p[0],.5,p[1]),active:true});
    });
  }
  private buildStars(){
    const count=this.isMobile()?900:1900,positions=new Float32Array(count*3);
    for(let i=0;i<count;i++){positions[i*3]=(Math.random()-.5)*1800;positions[i*3+1]=120+Math.random()*420;positions[i*3+2]=(Math.random()-.5)*1500;}
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
    this.scene.add(new THREE.Points(geometry,new THREE.PointsMaterial({color:0xc2dfff,size:1.05,transparent:true,opacity:.8,sizeAttenuation:true})));
  }
  private bindCamera(){
    const el=this.canvas;
    el.style.touchAction='none';
    const down=(e:PointerEvent)=>{this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});el.setPointerCapture(e.pointerId);if(this.pointers.size===2)this.previousPinch=this.pinchDistance();};
    const move=(e:PointerEvent)=>{
      const old=this.pointers.get(e.pointerId);if(!old)return;
      const dx=e.clientX-old.x,dy=e.clientY-old.y;this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(this.pointers.size>=2){const d=this.pinchDistance();if(this.previousPinch>0)this.distance=THREE.MathUtils.clamp(this.distance*this.previousPinch/Math.max(1,d),22,780);this.previousPinch=d;}
      else if(e.buttons){if(e.shiftKey||e.button===2){const right=new THREE.Vector3(Math.cos(this.yaw),0,-Math.sin(this.yaw));this.target.addScaledVector(right,-dx*this.distance*.0015);this.target.z+=dy*this.distance*.0015;}else{this.yaw-=dx*.004;this.pitch=THREE.MathUtils.clamp(this.pitch+dy*.003,-.05,1.48);}}
      this.updateCamera();
    };
    const up=(e:PointerEvent)=>{this.pointers.delete(e.pointerId);if(this.pointers.size<2)this.previousPinch=0;};
    const wheel=(e:WheelEvent)=>{e.preventDefault();this.distance=THREE.MathUtils.clamp(this.distance*Math.exp(e.deltaY*.001),22,780);this.updateCamera();};
    const context=(e:MouseEvent)=>e.preventDefault();
    el.addEventListener('pointerdown',down);el.addEventListener('pointermove',move);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);el.addEventListener('wheel',wheel,{passive:false});el.addEventListener('contextmenu',context);
    this.removeCamera=()=>{el.removeEventListener('pointerdown',down);el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',up);el.removeEventListener('pointercancel',up);el.removeEventListener('wheel',wheel);el.removeEventListener('contextmenu',context);};
  }
  private removeCamera=()=>{};
  private pinchDistance(){const p=[...this.pointers.values()];return p.length<2?0:Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y);}
  private updateCamera(){
    const horizontal=Math.cos(this.pitch)*this.distance;
    this.camera.position.set(this.target.x+Math.sin(this.yaw)*horizontal,this.target.y+Math.sin(this.pitch)*this.distance,this.target.z+Math.cos(this.yaw)*horizontal);
    this.camera.lookAt(this.target);
    const heading=((this.yaw*180/Math.PI+360)%360)|0;
    const grid=this.hud?.querySelector('[data-grid]');if(grid)grid.textContent='GRID 31U DQ '+String(Math.round(48210+this.target.x*3)).padStart(5,'0')+' '+String(Math.round(73140-this.target.z*3)).padStart(5,'0');
    const head=this.hud?.querySelector('[data-heading]');if(head)head.textContent='▲ HDG '+String(heading).padStart(3,'0')+'°';
  }
  resize(w:number,h:number){this.camera.aspect=Math.max(.1,w/Math.max(1,h));this.camera.updateProjectionMatrix();this.renderer.setSize(w,h,false);}
  update(dt:number){
    this.elapsed+=dt;
    for(const m of this.movers){const v=m.mesh.position;v[m.axis]+=m.speed*dt;if(m.speed>0&&v[m.axis]>m.limit)v[m.axis]=m.reset;if(m.speed<0&&v[m.axis]<m.reset)v[m.axis]=m.limit;m.mesh.rotation.y=m.axis==='x'?(m.speed>0?Math.PI/2:-Math.PI/2):(m.speed>0?0:Math.PI);}
    if(!this.reducedMotion){this.scene.traverse(o=>{if(o instanceof THREE.PointLight&&o.distance===36)o.intensity=2.2+Math.sin(this.elapsed*1.8)*.35;});}
  }
  render(){this.renderer.render(this.scene,this.camera);}
  dispose(){
    this.removeCamera();this.hud.remove();this.renderer.dispose();
    this.scene.traverse(o=>{if(o instanceof THREE.Mesh||o instanceof THREE.Points){o.geometry.dispose();const materials=Array.isArray(o.material)?o.material:[o.material];materials.forEach(m=>m.dispose());}});
  }
}
