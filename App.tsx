import { useCallback, useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { NightWorld, type VisionMode } from './game/World';

type Point = { x: number; z: number };
const initialPoint: Point = { x: 38, z: -34 };

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<NightWorld | null>(null);
  const dragRef = useRef<{ x: number; y: number } | null>(null);
  const [vision, setVision] = useState<VisionMode>('VISUAL');
  const [zoom, setZoom] = useState(1);
  const [mapOpen, setMapOpen] = useState(false);
  const [storeOpen, setStoreOpen] = useState(false);
  const [credits, setCredits] = useState(1200);
  const [scans, setScans] = useState(0);
  const [target, setTarget] = useState<Point>(initialPoint);
  const [audioOn, setAudioOn] = useState(false);
  const [notice, setNotice] = useState('SYSTEM READY · RECON FLIGHT ACTIVE');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const world = new NightWorld(canvas, () => {
      setCredits((value) => value + 250);
      setScans((value) => value + 1);
      setNotice('SCAN COMPLETE · +250 CREDITS');
    });
    worldRef.current = world;
    world.setAim(initialPoint.x, initialPoint.z);
    return () => {
      world.dispose();
      worldRef.current = null;
    };
  }, []);

  const changeZoom = useCallback((next: number) => {
    const value = Math.max(1, Math.min(10, next));
    setZoom(value);
    worldRef.current?.setZoom(value);
  }, []);

  const changeVision = useCallback((mode: VisionMode) => {
    setVision(mode);
    worldRef.current?.setVisionMode(mode);
  }, []);

  const selectTarget = useCallback((point: Point) => {
    setTarget(point);
    worldRef.current?.setAim(point.x, point.z);
    setNotice('SURVEY POINT UPDATED · ROUTE PREVIEW');
  }, []);

  const launch = useCallback(() => {
    const started = worldRef.current?.launchSurveyPulse() ?? false;
    setNotice(started ? 'SURVEY PULSE IN PROGRESS · TRACKING' : 'PULSE ACTIVE · PLEASE WAIT');
  }, []);

  const toggleAudio = useCallback(async () => {
    if (!worldRef.current) return;
    await worldRef.current.startEngineAudio();
    setAudioOn(true);
  }, []);

  const onCanvasPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = { x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onCanvasPointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const previous = dragRef.current;
    if (!previous) return;
    worldRef.current?.orbit(event.clientX - previous.x, event.clientY - previous.y);
    dragRef.current = { x: event.clientX, y: event.clientY };
  };

  const onMapClick = (event: MouseEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width - 0.5) * 420;
    const z = ((event.clientY - rect.top) / rect.height - 0.5) * 300;
    selectTarget({ x: Math.round(x), z: Math.round(z) });
  };

  const purchase = (cost: number, label: string) => {
    if (credits < cost) {
      setNotice('INSUFFICIENT CREDITS');
      return;
    }
    setCredits((value) => value - cost);
    setNotice(label + ' · MODULE ACQUIRED');
  };

  const markerX = 210 + target.x / 420 * 420;
  const markerY = 150 + target.z / 300 * 300;

  return (
    <main className={`app-shell vision-${vision.toLowerCase()}`}>
      <canvas ref={canvasRef} className="world-canvas" onPointerDown={onCanvasPointerDown} onPointerMove={onCanvasPointerMove} onPointerUp={() => { dragRef.current = null; }} onPointerCancel={() => { dragRef.current = null; }} aria-label="Interactive three dimensional night reconnaissance environment" />
      <div className="vignette" />
      <div className="scanlines" />

      <header className="topbar">
        <div className="brand-lockup"><div className="brand-mark">NH</div><div><strong>NIGHT HAMMER</strong><span>TACTICAL RECON SIMULATOR</span></div></div>
        <div className="top-status"><i className="live-dot" /> LIVE FEED <span className="status-divider" /> OPERATION IRON DUNES</div>
        <button className="credits-chip" onClick={() => setStoreOpen(true)}><span>◈</span>{credits.toLocaleString()} <small>CR</small><b>+</b></button>
      </header>

      <section className="left-rail">
        <div className="panel-kicker">FLIGHT TELEMETRY</div>
        <div className="telemetry-value">4,820 <small>FT</small></div><div className="telemetry-label">ALTITUDE · AGL</div>
        <div className="telemetry-grid">
          <div><span>GROUND SPEED</span><b>118 <small>KT</small></b></div><div><span>HEADING</span><b>274°</b></div>
          <div><span>LINK QUALITY</span><b className="green">98.4%</b></div><div><span>WIND</span><b>06 <small>KT</small></b></div>
        </div>
        <div className="rail-divider" /><div className="panel-kicker">SENSOR SUITE</div>
        <div className="sensor-row"><span className="sensor-dot green-dot" /> EO / IR CAMERA <b>ONLINE</b></div>
        <div className="sensor-row"><span className="sensor-dot green-dot" /> GPS NAVIGATION <b>LOCKED</b></div>
        <div className="sensor-row"><span className="sensor-dot amber-dot" /> DATA LINK <b>SECURE</b></div>
        <div className="rail-divider" /><div className="panel-kicker">MISSION LOG</div>
        <div className="log-line"><time>14:08:12</time> Recon flight initialized</div>
        <div className="log-line"><time>14:09:36</time> Perimeter sweep complete</div>
        <div className="log-line"><time>14:10:04</time> {scans} survey point(s) verified</div>
      </section>

      <section className="right-rail">
        <div className="panel-kicker">OPTICAL SYSTEM</div>
        <div className="mode-tabs">{(['VISUAL', 'NVG', 'FLIR'] as VisionMode[]).map((mode) => <button key={mode} className={vision === mode ? 'active' : ''} onClick={() => changeVision(mode)}>{mode}</button>)}</div>
        <div className="zoom-control"><div className="zoom-head"><span>OPTICAL ZOOM</span><b>{zoom.toFixed(1)}×</b></div>
          <input aria-label="Optical zoom" type="range" min="1" max="10" step="0.5" value={zoom} onChange={(event) => changeZoom(Number(event.target.value))} />
          <div className="zoom-buttons"><button onClick={() => changeZoom(zoom - 0.5)}>−</button><span>1× — 10×</span><button onClick={() => changeZoom(zoom + 0.5)}>+</button></div>
        </div>
        <div className="rail-divider" /><div className="panel-kicker">AIRFRAME STATUS</div>
        <div className="airframe"><div className="airframe-icon">✈</div><div><b>RQ-1 · SENTINEL</b><span>UNARMED RECON PLATFORM</span></div></div>
        <div className="health-line"><span>POWER</span><div><i style={{ width: '92%' }} /></div><b>92%</b></div>
        <div className="health-line"><span>SENSORS</span><div><i style={{ width: '100%' }} /></div><b>100%</b></div>
      </section>

      <div className="bottom-status"><div className="status-message"><span className="status-pulse" />{notice}</div><div className="coords">GRID <b>{Math.abs(target.x).toString().padStart(3, '0')} {target.x < 0 ? 'W' : 'E'} / {Math.abs(target.z).toString().padStart(3, '0')} {target.z < 0 ? 'N' : 'S'}</b></div></div>
      <nav className="control-dock" aria-label="Mission controls">
        <button className="dock-button" onClick={() => setMapOpen(true)}><span>⌖</span><b>TACTICAL MAP</b></button>
        <button className="dock-button" onClick={() => void toggleAudio()}><span>♫</span><b>{audioOn ? 'ENGINE AUDIO ON' : 'ENGINE AUDIO'}</b></button>
        <button className="launch-button" onClick={launch}><span>◉</span><b>RUN SURVEY</b><small>NON-DESTRUCTIVE SIMULATION</small></button>
        <button className="dock-button" onClick={() => setStoreOpen(true)}><span>▤</span><b>HANGAR / STORE</b></button>
      </nav>
      <div className="crosshair"><span /><i /><b /></div><div className="corner-label">CAM 01 · GIMBAL LOCK <span>● REC</span></div>

      {mapOpen && <div className="modal-backdrop map-backdrop" role="dialog" aria-modal="true" aria-label="Tactical survey map">
        <section className="map-window">
          <div className="modal-header"><div><span className="panel-kicker">MISSION PLANNING</span><h2>TACTICAL MAP</h2></div><button className="close-button" onClick={() => setMapOpen(false)}>×</button></div>
          <p className="modal-subtitle">Select a survey coordinate. Route preview is a visual planning aid for this fictional training environment.</p>
          <div className="map-frame"><svg viewBox="0 0 420 300" role="img" aria-label="Fictional terrain map. Click to set a survey point." onClick={onMapClick}>
            <defs><pattern id="grid" width="21" height="21" patternUnits="userSpaceOnUse"><path d="M 21 0 L 0 0 0 21" fill="none" stroke="#5e7c87" strokeWidth=".6" opacity=".35" /></pattern><linearGradient id="mapShade" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#263b42" /><stop offset="1" stopColor="#101e28" /></linearGradient></defs>
            <rect width="420" height="300" fill="url(#mapShade)" /><rect width="420" height="300" fill="url(#grid)" />
            <path d="M0 230 Q90 180 130 220 T250 190 T420 205" fill="none" stroke="#71816e" strokeWidth="20" opacity=".22" /><path d="M0 230 Q90 180 130 220 T250 190 T420 205" fill="none" stroke="#b5a77b" strokeWidth="1.2" opacity=".5" />
            <path d="M30 60 L390 60 L390 88 L30 88 Z" fill="#64717a" opacity=".35" /><path d="M155 30 L180 30 L180 260 L155 260 Z" fill="#7c8991" opacity=".24" />
            <g fill="#8d9da2" opacity=".55"><rect x="62" y="112" width="44" height="28" rx="2" /><rect x="116" y="105" width="30" height="40" rx="2" /><rect x="278" y="115" width="52" height="32" rx="2" /><rect x="340" y="125" width="34" height="22" rx="2" /></g>
            <g fill="#e6b977" opacity=".7"><circle cx="80" cy="126" r="2" /><circle cx="128" cy="124" r="2" /><circle cx="300" cy="130" r="2" /><circle cx="356" cy="136" r="2" /></g>
            <path d={`M210 150 L${markerX} ${markerY}`} stroke="#69d7f2" strokeWidth="1.6" strokeDasharray="5 5" opacity=".8" />
            <circle cx="210" cy="150" r="5" fill="#8be8ff" /><text x="220" y="146" fill="#b8e9f5" fontSize="9">SENTINEL</text>
            <circle cx={markerX} cy={markerY} r="8" fill="none" stroke="#ffc879" strokeWidth="2" /><circle cx={markerX} cy={markerY} r="2.5" fill="#ffc879" />
            <text x="12" y="18" fill="#a9c4ce" fontSize="8">IRON DUNES · TRAINING SECTOR</text>
          </svg></div>
          <div className="map-footer"><span>SELECTED GRID <b>{target.x.toFixed(0)}, {target.z.toFixed(0)}</b></span><button className="primary-small" onClick={() => setMapOpen(false)}>CONFIRM POINT</button></div>
        </section>
      </div>}

      {storeOpen && <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Hangar store">
        <section className="store-window">
          <div className="modal-header"><div><span className="panel-kicker">SENTINEL SUPPORT</span><h2>HANGAR & UPGRADES</h2></div><button className="close-button" onClick={() => setStoreOpen(false)}>×</button></div>
          <div className="store-balance">AVAILABLE CREDITS <b>◈ {credits.toLocaleString()}</b></div>
          <div className="store-grid">
            <article className="upgrade-card"><div className="upgrade-art sensor-art">◎</div><span>SENSOR PACKAGE</span><h3>OPTICS MK II</h3><p>Enhanced simulated image clarity and sensor stability.</p><button onClick={() => purchase(450, 'OPTICS MK II')}>UPGRADE · 450 CR</button></article>
            <article className="upgrade-card"><div className="upgrade-art link-art">⌁</div><span>DATA SYSTEM</span><h3>LINK BOOSTER</h3><p>Improved fictional telemetry and signal visualization.</p><button onClick={() => purchase(300, 'LINK BOOSTER')}>UPGRADE · 300 CR</button></article>
            <article className="upgrade-card"><div className="upgrade-art air-art">✈</div><span>AIRFRAME</span><h3>ENDURANCE KIT</h3><p>Extended recon-session time for the training scenario.</p><button onClick={() => purchase(600, 'ENDURANCE KIT')}>UPGRADE · 600 CR</button></article>
          </div>
          <p className="store-note">Credits are earned by completing non-destructive survey scans. All equipment and locations are fictional.</p>
        </section>
      </div>}
    </main>
  );
}
