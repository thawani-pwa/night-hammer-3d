import{useEffect,useRef,useState}from'react';
import*as THREE from'three';
type Props={open:boolean;onClose:()=>void;onSelect:(p:THREE.Vector3)=>void;relays:{id:number;name:string;position:THREE.Vector3;active:boolean}[]};
type Point={x:number;y:number};
export default function TacticalMap({open,onClose,onSelect,relays}:Props){
  const ref=useRef<HTMLDivElement>(null);
  const [launch,setLaunch]=useState<Point|null>(null);
  const [target,setTarget]=useState<Point|null>(null);
  useEffect(()=>{
    if(!open||!ref.current)return;
    const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=720;canvas.style.width='100%';canvas.style.height='auto';canvas.style.display='block';canvas.style.touchAction='none';
    ref.current.replaceChildren(canvas);
    const c=canvas.getContext('2d');if(!c)return;
    const draw=()=>{
      c.clearRect(0,0,1200,720);c.fillStyle='#071522';c.fillRect(0,0,1200,720);
      // Stylized topographic coast, elevation contours and street blocks.
      c.fillStyle='#09283a';c.fillRect(0,0,225,720);
      c.fillStyle='#26352f';c.beginPath();c.moveTo(225,0);c.lineTo(330,0);c.lineTo(300,180);c.lineTo(370,350);c.lineTo(290,520);c.lineTo(330,720);c.lineTo(225,720);c.closePath();c.fill();
      c.strokeStyle='#526b68';c.lineWidth=2;
      for(let i=0;i<8;i++){c.beginPath();c.ellipse(1010-i*32,85+i*46,150+i*19,65+i*11,-.3,0,Math.PI*2);c.stroke();}
      c.strokeStyle='#273f50';c.lineWidth=1;
      for(let x=250;x<1200;x+=42){c.beginPath();c.moveTo(x,0);c.lineTo(x,720);c.stroke();}
      for(let y=0;y<720;y+=42){c.beginPath();c.moveTo(225,y);c.lineTo(1200,y);c.stroke();}
      c.strokeStyle='#4b5a62';c.lineWidth=15;
      for(let x=310;x<1200;x+=180){c.beginPath();c.moveTo(x,0);c.lineTo(x,720);c.stroke();}
      for(let y=110;y<720;y+=165){c.beginPath();c.moveTo(225,y);c.lineTo(1200,y);c.stroke();}
      c.strokeStyle='#e0b96e';c.lineWidth=4;c.setLineDash([12,9]);c.beginPath();c.moveTo(255,90);c.lineTo(1130,90);c.stroke();c.setLineDash([]);
      // Named districts and major landmarks.
      c.font='bold 17px ui-monospace,monospace';c.fillStyle='#9bc3d0';
      c.fillText('WEST HARBOR',32,54);c.fillText('COASTAL CITY',470,52);c.fillText('AIRFIELD',890,650);c.fillText('HIGHLAND RADAR',890,118);
      c.fillStyle='#ffcf8a';c.font='13px ui-monospace,monospace';c.fillText('PORT',65,370);c.fillText('RUNWAY',935,690);
      relays.forEach((r)=>{
        const x=225+((r.position.x+600)/1200)*975,y=((r.position.z+600)/1200)*720;
        c.fillStyle='#45dfff';c.beginPath();c.arc(x,y,8,0,Math.PI*2);c.fill();
        c.strokeStyle='#45dfff';c.lineWidth=2;c.beginPath();c.arc(x,y,15,0,Math.PI*2);c.stroke();
        c.fillStyle='#c4e7f0';c.font='12px ui-monospace,monospace';c.fillText(r.name,x+18,y+4);
      });
      const drawPoint=(p:Point,color:string,label:string)=>{
        const x=p.x*1200,y=p.y*720;c.fillStyle=color;c.strokeStyle='#e9f8ff';c.lineWidth=2;c.beginPath();c.arc(x,y,12,0,Math.PI*2);c.fill();c.stroke();
        c.fillStyle='#fff';c.font='bold 14px ui-monospace,monospace';c.fillText(label,x+18,y-14);
      };
      if(launch&&target){
        c.strokeStyle='#ffd27c';c.lineWidth=4;c.setLineDash([13,8]);c.beginPath();c.moveTo(launch.x*1200,launch.y*720);c.lineTo(target.x*1200,target.y*720);c.stroke();c.setLineDash([]);
      }
      if(launch)drawPoint(launch,'#45dfff','ORIGIN');
      if(target)drawPoint(target,'#ffd27c','DESTINATION');
      c.fillStyle='#9ab4c2';c.font='12px ui-monospace,monospace';c.fillText('N ↑',1150,35);
    };
    draw();
    const click=(e:PointerEvent)=>{
      const rect=canvas.getBoundingClientRect();const p={x:THREE.MathUtils.clamp((e.clientX-rect.left)/rect.width,0,1),y:THREE.MathUtils.clamp((e.clientY-rect.top)/rect.height,0,1)};
      if(!launch){setLaunch(p);setTarget(null);}
      else if(!target){setTarget(p);onSelect(new THREE.Vector3((p.x-.5)*1200,.5,(p.y-.5)*720));}
      else{setLaunch(p);setTarget(null);}
    };
    canvas.addEventListener('pointerdown',click);
    return()=>canvas.removeEventListener('pointerdown',click);
  },[open,launch,target,relays,onSelect]);
  if(!open)return null;
  return <div className="map-backdrop" style={{zIndex:50}}><section className="map-panel" style={{width:'min(1180px,98vw)',maxHeight:'94vh',overflowY:'auto'}}>
    <header><div><small>BLUE HORIZON // RECON THEATER</small><h2>TACTICAL MAP</h2></div><button onClick={onClose}>CLOSE ×</button></header>
    <div className="map-canvas" ref={ref}/>
    <footer style={{gap:12,flexWrap:'wrap'}}><span>● SIGNAL NODES</span><span>{launch?'STEP 2 · SELECT DESTINATION':'STEP 1 · SELECT ORIGIN'}</span><span>Tap once for origin, again for destination</span></footer>
  </section></div>;
}
