import { Html, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";

type AssetKey = "wind" | "solar" | "substation" | "thermal" | "town" | "transmission";

const ASSET_DETAILS: Record<AssetKey, { title: string; detail: string; output: string }> = {
  wind: { title: "Wind farm", detail: "Three turbines convert local wind into renewable generation.", output: "Renewable generation" },
  solar: { title: "Solar array", detail: "A ground-mounted photovoltaic array follows the daytime sun.", output: "Renewable generation" },
  substation: { title: "Grid substation", detail: "Transformers step voltage between the transmission and distribution network.", output: "Grid connection" },
  thermal: { title: "Thermal plant", detail: "A conventional generating station with cooling towers supports dispatchable supply.", output: "Dispatchable generation" },
  town: { title: "Connected town", detail: "Homes and community buildings represent local electricity demand.", output: "Regional demand" },
  transmission: { title: "Transmission network", detail: "High-voltage lines connect generators and the regional grid.", output: "Power transmission" },
};

const COOLING_TOWER_GEOMETRY = new THREE.LatheGeometry(
  [
    new THREE.Vector2(0.52, 0),
    new THREE.Vector2(0.7, 0.35),
    new THREE.Vector2(0.78, 0.95),
    new THREE.Vector2(0.68, 1.5),
    new THREE.Vector2(0.58, 1.9),
  ],
  20,
);

function InteractiveGroup({
  asset,
  active,
  setActive,
  children,
}: {
  asset: AssetKey;
  active: string | null;
  setActive: (asset: AssetKey) => void;
  children: ReactNode;
}) {
  const [hovered, setHovered] = useState(false);
  return (
    <group
      scale={hovered ? 1.035 : 1}
      onPointerOver={(event) => { event.stopPropagation(); setHovered(true); document.body.style.cursor = "pointer"; }}
      onPointerOut={(event) => { event.stopPropagation(); setHovered(false); document.body.style.cursor = ""; }}
      onClick={(event) => { event.stopPropagation(); setActive(asset); }}
    >
      {children}
      {active === asset && <Html position={[0, 0.2, 0]} center distanceFactor={17} style={{ pointerEvents: "none" }}><span className="scene-hover-label">{ASSET_DETAILS[asset].title}</span></Html>}
    </group>
  );
}

function Turbine({
  position,
  active,
  setActive,
}: {
  position: [number, number, number];
  active: string | null;
  setActive: (asset: AssetKey) => void;
}) {
  const rotor = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (rotor.current) rotor.current.rotation.z += delta * 1.15;
  });

  return (
    <InteractiveGroup asset="wind" active={active} setActive={setActive}>
      <group position={position}>
        <mesh position={[0, 1.65, 0]} castShadow><cylinderGeometry args={[0.08, 0.15, 3.3, 10]} /><meshStandardMaterial color="#f4f7f5" roughness={0.75} /></mesh>
        <mesh ref={rotor} position={[0, 3.34, 0]} castShadow>
          <group>
            <mesh><sphereGeometry args={[0.15, 14, 14]} /><meshStandardMaterial color="#f7faf8" /></mesh>
            {[0, 1, 2].map((blade) => <mesh key={blade} position={[0, 0.86, 0]} rotation={[0, 0, (blade * Math.PI * 2) / 3]} castShadow>
              <boxGeometry args={[0.095, 1.7, 0.055]} /><meshStandardMaterial color="#f7faf8" roughness={0.5} />
            </mesh>)}
          </group>
        </mesh>
      </group>
    </InteractiveGroup>
  );
}

function Tree({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.4, 0]} castShadow><cylinderGeometry args={[0.09, 0.13, 0.8, 7]} /><meshStandardMaterial color="#76553c" /></mesh>
      <mesh position={[0, 1.1, 0]} castShadow><coneGeometry args={[0.58, 1.45, 8]} /><meshStandardMaterial color="#397a55" roughness={0.9} /></mesh>
      <mesh position={[0, 1.64, 0]} castShadow><coneGeometry args={[0.38, 1.05, 8]} /><meshStandardMaterial color="#4d9464" roughness={0.9} /></mesh>
    </group>
  );
}

function House({ position, color }: { position: [number, number, number]; color: string }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.42, 0]} castShadow><boxGeometry args={[0.86, 0.82, 0.76]} /><meshStandardMaterial color={color} /></mesh>
      <mesh position={[0, 1.02, 0]} rotation={[0, Math.PI / 4, 0]} castShadow><coneGeometry args={[0.67, 0.6, 4]} /><meshStandardMaterial color="#a95e4a" /></mesh>
      <mesh position={[0.18, 0.4, 0.39]}><boxGeometry args={[0.17, 0.25, 0.02]} /><meshStandardMaterial color="#9dcae4" emissive="#285e77" emissiveIntensity={0.12} /></mesh>
    </group>
  );
}

function SolarArray({ active, setActive }: { active: string | null; setActive: (asset: AssetKey) => void }) {
  return (
    <InteractiveGroup asset="solar" active={active} setActive={setActive}>
      <group position={[3.5, 0.15, -1.5]}>
        {Array.from({ length: 3 }, (_, row) => Array.from({ length: 4 }, (_, column) => (
          <group key={`${row}-${column}`} position={[column * 0.75, 0, row * 0.62]} rotation={[-0.23, 0, 0]}>
            <mesh position={[0, 0.16, 0]} castShadow><boxGeometry args={[0.68, 0.035, 0.48]} /><meshStandardMaterial color="#435a76" metalness={0.45} roughness={0.35} /></mesh>
            <mesh position={[0, 0.183, 0.015]}><boxGeometry args={[0.59, 0.009, 0.4]} /><meshStandardMaterial color="#32658a" metalness={0.35} roughness={0.3} /></mesh>
            <mesh position={[0, 0.04, 0]}><cylinderGeometry args={[0.025, 0.025, 0.26, 6]} /><meshStandardMaterial color="#778794" /></mesh>
          </group>
        )))}
      </group>
    </InteractiveGroup>
  );
}

function ThermalPlant({ active, setActive }: { active: string | null; setActive: (asset: AssetKey) => void }) {
  return (
    <InteractiveGroup asset="thermal" active={active} setActive={setActive}>
      <group position={[-5.5, 0, -1]}>
        <mesh position={[0, 0.68, 0]} castShadow><boxGeometry args={[2.1, 1.36, 1.6]} /><meshStandardMaterial color="#c5cec8" /></mesh>
        <mesh position={[0, 1.39, 0]} castShadow><boxGeometry args={[2.25, 0.12, 1.75]} /><meshStandardMaterial color="#526875" /></mesh>
        {[0, 1].map((index) => <mesh key={index} position={[-0.45 + index * 0.9, 0.25, 0.81]}><boxGeometry args={[0.24, 0.35, 0.04]} /><meshStandardMaterial color="#dcae56" emissive="#654314" emissiveIntensity={0.25} /></mesh>)}
        {[0, 1].map((index) => <mesh key={index} position={[-1.2 + index * 1.28, 0, -1]} geometry={COOLING_TOWER_GEOMETRY} castShadow>
          <meshStandardMaterial color="#e1e4dc" roughness={0.85} />
        </mesh>)}
        {[0, 1].map((index) => <mesh key={index} position={[-1.2 + index * 1.28, 1.92, -1]}><torusGeometry args={[0.59, 0.04, 7, 24]} /><meshStandardMaterial color="#d8ddd6" /></mesh>)}
      </group>
    </InteractiveGroup>
  );
}

function Substation({ active, setActive }: { active: string | null; setActive: (asset: AssetKey) => void }) {
  return (
    <InteractiveGroup asset="substation" active={active} setActive={setActive}>
      <group position={[0.7, 0, -3.1]}>
        <mesh position={[0, 0.11, 0]}><boxGeometry args={[2.8, 0.2, 1.6]} /><meshStandardMaterial color="#d6ddd6" /></mesh>
        {[-0.8, 0, 0.8].map((x) => <group key={x} position={[x, 0.82, 0]}>
          <mesh castShadow><boxGeometry args={[0.49, 1.2, 0.62]} /><meshStandardMaterial color="#c6d1cf" /></mesh>
          <mesh position={[0, 0.63, 0]}><cylinderGeometry args={[0.055, 0.055, 0.37, 8]} /><meshStandardMaterial color="#778b8f" /></mesh>
          <mesh position={[0, 0.86, 0]}><cylinderGeometry args={[0.045, 0.045, 0.28, 8]} /><meshStandardMaterial color="#95a7a5" /></mesh>
        </group>)}
        {[-1.15, 1.15].map((x) => <mesh key={x} position={[x, 1.55, 0]}><cylinderGeometry args={[0.035, 0.035, 1.65, 6]} /><meshStandardMaterial color="#708783" /></mesh>)}
      </group>
    </InteractiveGroup>
  );
}

function Transmission({ active, setActive, highLoad }: { active: string | null; setActive: (asset: AssetKey) => void; highLoad: boolean }) {
  const movingDots = useRef<THREE.Mesh[]>([]);
  const points = [
    new THREE.Vector3(-8, 4.5, 1),
    new THREE.Vector3(-4, 5.2, 1),
    new THREE.Vector3(0, 4.6, 1),
    new THREE.Vector3(4, 5.1, 1),
    new THREE.Vector3(8, 4.4, 1),
  ];
  const curves = [
    new THREE.CatmullRomCurve3(points.map((point) => point.clone().add(new THREE.Vector3(0, 0.1, 0)))),
    new THREE.CatmullRomCurve3(points.map((point) => point.clone().add(new THREE.Vector3(0, -0.3, 0)))),
  ];
  useFrame(({ clock }) => {
    movingDots.current.forEach((dot, index) => {
      if (!dot) return;
      const progress = (clock.elapsedTime * (highLoad ? 0.12 : 0.075) + index / movingDots.current.length) % 1;
      dot.position.copy(curves[index % curves.length].getPoint(progress));
    });
  });

  return (
    <InteractiveGroup asset="transmission" active={active} setActive={setActive}>
      {points.map((point, index) => (
        <group key={index} position={[point.x, 0, point.z]}>
          {[-0.55, 0, 0.55].map((offset) => <mesh key={offset} position={[offset, 2.35, 0]} rotation={[0, 0, offset * 0.36]}><cylinderGeometry args={[0.035, 0.055, 4.7, 5]} /><meshStandardMaterial color="#71838a" /></mesh>)}
          <mesh position={[0, 4.65, 0]}><boxGeometry args={[1.8, 0.07, 0.07]} /><meshStandardMaterial color="#71838a" /></mesh>
          {[-1, 1].map((side) => <mesh key={side} position={[side * 0.46, 4.25, 0]} rotation={[0, 0, side * 0.18]}><cylinderGeometry args={[0.022, 0.035, 0.84, 5]} /><meshStandardMaterial color="#839294" /></mesh>)}
        </group>
      ))}
      {curves.map((curve, index) => <mesh key={index}>
        <tubeGeometry args={[curve, 42, 0.018, 6, false]} />
        <meshStandardMaterial color="#617b7b" metalness={0.25} roughness={0.45} />
      </mesh>)}
      {Array.from({ length: 9 }, (_, index) => <mesh key={index} ref={(element) => { if (element) movingDots.current[index] = element; }}>
        <sphereGeometry args={[0.065, 10, 10]} />
        <meshBasicMaterial color={highLoad ? "#f5a640" : "#4bd39b"} />
      </mesh>)}
    </InteractiveGroup>
  );
}

function Landscape({ highLoad, active, setActive }: { highLoad: boolean; active: string | null; setActive: (asset: AssetKey) => void }) {
  return (
    <>
      <color attach="background" args={["#d7e9f2"]} />
      <fog attach="fog" args={["#d7e9f2", 16, 39]} />
      <ambientLight intensity={0.8} />
      <hemisphereLight args={["#f2f8ff", "#829a62", 1.2]} />
      <directionalLight position={[-8, 12, 7]} intensity={2.2} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-left={-16} shadow-camera-right={16} shadow-camera-top={14} shadow-camera-bottom={-14} />
      <mesh position={[0, -0.12, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[34, 24]} /><meshStandardMaterial color="#8fb67b" roughness={1} />
      </mesh>
      <mesh position={[0, -0.095, 2.2]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[34, 1.45]} /><meshStandardMaterial color="#9aab9e" roughness={1} /></mesh>
      <mesh position={[-1.4, -0.09, 1.9]} rotation={[-Math.PI / 2, 0, -0.18]}><planeGeometry args={[1.05, 11]} /><meshStandardMaterial color="#aab5ac" roughness={1} /></mesh>
      <mesh position={[2.5, -0.085, -1.3]} rotation={[-Math.PI / 2, 0, 0.22]}><planeGeometry args={[0.6, 8]} /><meshStandardMaterial color="#aab5ac" roughness={1} /></mesh>
      {Array.from({ length: 14 }, (_, index) => <Tree key={index} position={[-10 + (index % 7) * 2.1, 0, -5 + Math.floor(index / 7) * 9]} scale={0.72 + (index % 3) * 0.13} />)}
      <Turbine position={[-7, 0, 3.9]} active={active} setActive={setActive} />
      <Turbine position={[-4, 0, 5.2]} active={active} setActive={setActive} />
      <Turbine position={[-1, 0, 4.1]} active={active} setActive={setActive} />
      <SolarArray active={active} setActive={setActive} />
      <ThermalPlant active={active} setActive={setActive} />
      <Substation active={active} setActive={setActive} />
      <InteractiveGroup asset="town" active={active} setActive={setActive}>
        <group position={[6.3, 0, 2.5]}>
          {Array.from({ length: 3 }, (_, row) => Array.from({ length: 3 }, (_, column) => <House key={`${row}-${column}`} position={[column * 1.2, 0, row * 1.15]} color={["#e9e4d8", "#dce6e8", "#eee1d4"][(row + column) % 3]} />))}
          <mesh position={[1.15, 0.015, 1.1]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[2.6, 24]} /><meshStandardMaterial color="#b4cda2" /></mesh>
        </group>
      </InteractiveGroup>
      <Transmission active={active} setActive={setActive} highLoad={highLoad} />
      <OrbitControls makeDefault enableDamping dampingFactor={0.08} minDistance={11} maxDistance={27} maxPolarAngle={Math.PI / 2.03} target={[0, 1, 0]} />
    </>
  );
}

export default function GridLandscape({ compact = false, highLoad = false }: { compact?: boolean; highLoad?: boolean }) {
  const [webglAvailable, setWebglAvailable] = useState<boolean | null>(null);
  const [active, setActive] = useState<AssetKey | null>(null);

  useEffect(() => {
    try {
      const canvas = document.createElement("canvas");
      setWebglAvailable(Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl")));
    } catch {
      setWebglAvailable(false);
    }
  }, []);

  if (webglAvailable === false) {
    return <div className={`webgl-fallback${compact ? " compact-fallback" : ""}`}><CompassIcon /><strong>3D view unavailable</strong><p>Your browser or device does not support WebGL. Use the data and forecast views instead.</p></div>;
  }

  return (
    <div className={`landscape-layout${compact ? " landscape-compact" : ""}`}>
      <div className="landscape-canvas">
        {webglAvailable && <Canvas shadows dpr={[1, 1.5]} camera={{ position: [12, 10, 15], fov: 40 }} onPointerMissed={() => setActive(null)}>
          <Landscape highLoad={highLoad} active={active} setActive={setActive} />
        </Canvas>}
        {!webglAvailable && <div className="canvas-loading" aria-label="Loading 3D grid" />}
      </div>
      {!compact && <aside className="asset-details">
        <span className="eyebrow-small">GRID ASSET</span>
        <div className="asset-detail-icon"><CompassIcon /></div>
        <h2>{active ? ASSET_DETAILS[active].title : "Explore the grid"}</h2>
        <p>{active ? ASSET_DETAILS[active].detail : "Drag to rotate, scroll to zoom, then click any asset in the scene to learn what it does."}</p>
        <div className="asset-type">{active ? ASSET_DETAILS[active].output : "INTERACTIVE 3D MODEL"}</div>
        <div className="asset-legend"><span><i className="legend-green" /> Normal flow</span><span><i className="legend-orange" /> Elevated load</span></div>
        <small>Conceptual visualization · not to scale</small>
      </aside>}
    </div>
  );
}

function CompassIcon() {
  return <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="m15.4 8.6-2.2 4.6-4.6 2.2 2.2-4.6 4.6-2.2z" /></svg>;
}
