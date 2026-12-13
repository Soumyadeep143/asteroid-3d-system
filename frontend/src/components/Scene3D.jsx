import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { AU_SCALE, PLANETS, REFERENCE_RINGS, classColor, classLabel } from "../constants";
import { orbitPoints, positionAtDays, toScenePosition } from "../scene/kepler";

const MAX_ORBITS = 60;
const MAX_MARKERS = 400;

function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function markerSize(absoluteMagnitude) {
  if (typeof absoluteMagnitude !== "number" || Number.isNaN(absoluteMagnitude)) return 0.45;
  // Brighter objects (smaller H) get a larger marker. Purely a visual encoding.
  return THREE.MathUtils.clamp(0.8 - (absoluteMagnitude - 12) * 0.028, 0.2, 0.75);
}

function Sun() {
  return (
    <group>
      <mesh>
        <sphereGeometry args={[2.4, 48, 48]} />
        <meshBasicMaterial color="#ffdca8" />
      </mesh>
      <mesh scale={2.4}>
        <sphereGeometry args={[2.4, 32, 32]} />
        <meshBasicMaterial color="#ff9d2e" transparent opacity={0.1} side={THREE.BackSide} />
      </mesh>
      <pointLight intensity={2.6} distance={0} decay={0} color="#ffe9c4" />
    </group>
  );
}

function Starfield({ count = 1800 }) {
  const geometry = useMemo(() => {
    const random = mulberry32(20260503);
    const positions = new Float32Array(count * 3);
    for (let index = 0; index < count; index += 1) {
      const radius = 900 + random() * 900;
      const theta = random() * Math.PI * 2;
      const phi = Math.acos(2 * random() - 1);
      positions[index * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[index * 3 + 1] = radius * Math.cos(phi);
      positions[index * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
    }
    const buffer = new THREE.BufferGeometry();
    buffer.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return buffer;
  }, [count]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <points geometry={geometry}>
      <pointsMaterial color="#93a4b8" size={1.6} sizeAttenuation transparent opacity={0.55} />
    </points>
  );
}

function ReferenceRings() {
  const rings = useMemo(
    () =>
      REFERENCE_RINGS.map((radius) => {
        const points = [];
        const segments = 160;
        for (let step = 0; step <= segments; step += 1) {
          const angle = (step / segments) * Math.PI * 2;
          points.push(new THREE.Vector3(Math.cos(angle) * radius * AU_SCALE, 0, Math.sin(angle) * radius * AU_SCALE));
        }
        return { radius, geometry: new THREE.BufferGeometry().setFromPoints(points) };
      }),
    []
  );

  useEffect(() => () => rings.forEach((ring) => ring.geometry.dispose()), [rings]);

  return (
    <group>
      {rings.map((ring) => (
        <group key={ring.radius}>
          <line geometry={ring.geometry}>
            <lineBasicMaterial color="#2b3a4d" transparent opacity={0.55} />
          </line>
          <Html
            position={[
              Math.cos(-0.7) * ring.radius * AU_SCALE,
              0,
              Math.sin(-0.7) * ring.radius * AU_SCALE,
            ]}
            center
            zIndexRange={[10, 0]}
          >
            <span className="scene-label">{ring.radius} AU</span>
          </Html>
        </group>
      ))}
    </group>
  );
}

function PlanetMarkers() {
  return (
    <group>
      {PLANETS.map((planet, index) => {
        const angle = index * 0.78 + 0.35;
        const distance = planet.a * AU_SCALE;
        const position = [Math.cos(angle) * distance, 0, Math.sin(angle) * distance];
        return (
          <group key={planet.name} position={position}>
            <mesh>
              <sphereGeometry args={[0.45, 16, 16]} />
              <meshBasicMaterial color={planet.color} />
            </mesh>
            <Html position={[0, 1.1, 0]} center zIndexRange={[10, 0]}>
              <span className="scene-label scene-label--planet">{planet.name}</span>
            </Html>
          </group>
        );
      })}
    </group>
  );
}

function OrbitLine({ record, selected, onSelect }) {
  const geometry = useMemo(() => {
    const points = orbitPoints(record, 180).map((point) => {
      const [x, y, z] = toScenePosition(point, AU_SCALE);
      return new THREE.Vector3(x, y, z);
    });
    return new THREE.BufferGeometry().setFromPoints(points);
  }, [record]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <line geometry={geometry} onClick={onSelect}>
      <lineBasicMaterial
        color={selected ? "#e6edf3" : classColor(record.orbit_class)}
        transparent
        opacity={selected ? 0.85 : 0.32}
      />
    </line>
  );
}

function AsteroidField({ records, selectedId, onSelect, timeRate, reducedMotion }) {
  const meshRef = useRef();
  const selectedRef = useRef();
  const daysRef = useRef(0);
  const recordsRef = useRef(records);
  recordsRef.current = records;

  const markers = useMemo(() => records.slice(0, MAX_MARKERS), [records]);
  const sizes = useMemo(() => markers.map((record) => markerSize(record.H)), [markers]);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const applyPositions = (days) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const current = recordsRef.current.slice(0, MAX_MARKERS);
    for (let index = 0; index < current.length; index += 1) {
      const record = current[index];
      const [x, y, z] = toScenePosition(positionAtDays(record, days), AU_SCALE);
      dummy.position.set(x, y, z);
      dummy.scale.setScalar(sizes[index] || 0.35);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.count = current.length;
  };

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    markers.forEach((record, index) => {
      mesh.setColorAt(index, new THREE.Color(classColor(record.orbit_class)));
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    applyPositions(daysRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markers, sizes]);

  useFrame((state, delta) => {
    if (!reducedMotion && timeRate !== 0) {
      daysRef.current += delta * timeRate;
      applyPositions(daysRef.current);
    }
    const selected = recordsRef.current.find((record) => record.id === selectedId);
    if (selectedRef.current) {
      if (selected) {
        const [x, y, z] = toScenePosition(positionAtDays(selected, daysRef.current), AU_SCALE);
        selectedRef.current.position.set(x, y, z);
        selectedRef.current.visible = true;
      } else {
        selectedRef.current.visible = false;
      }
    }
    state.invalidate();
  });

  const selected = records.find((record) => record.id === selectedId);

  return (
    <group>
      <instancedMesh
        ref={meshRef}
        args={[undefined, undefined, MAX_MARKERS]}
        frustumCulled={false}
        onPointerDown={(event) => {
          if (event.instanceId === undefined) return;
          event.stopPropagation();
          const record = records[event.instanceId];
          if (record) onSelect(record.id);
        }}
      >
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial roughness={0.85} metalness={0.05} />
      </instancedMesh>

      <group ref={selectedRef} visible={false}>
        <mesh>
          <sphereGeometry args={[1.9, 20, 20]} />
          <meshBasicMaterial color="#e6edf3" transparent opacity={0.22} />
        </mesh>
        {selected ? (
          <Html center zIndexRange={[20, 0]}>
            <span className="scene-label scene-label--selected">
              #{selected.id} · {classLabel(selected.orbit_class)}
            </span>
          </Html>
        ) : null}
      </group>
    </group>
  );
}

function CameraFit({ records, fitToken }) {
  const camera = useThree((state) => state.camera);
  const controls = useThree((state) => state.controls);
  const applied = useRef(null);

  useEffect(() => {
    if (!controls || records.length === 0) return;
    if (applied.current === fitToken) return;
    const extents = records
      .map((record) => Math.abs(record.a || 0) * AU_SCALE * (1 + Math.abs(record.e || 0)))
      .sort((left, right) => left - right);
    const p90 = extents[Math.floor(extents.length * 0.9)] || 40;
    const distance = THREE.MathUtils.clamp(p90 * 2.6, 26, 1400);
    camera.position.set(distance * 0.55, distance * 0.5, distance * 0.78);
    controls.target.set(0, 0, 0);
    controls.update();
    applied.current = fitToken;
  }, [records, controls, camera, fitToken]);

  return null;
}

function CameraRig({ focus, reducedMotion }) {
  const controls = useThree((state) => state.controls);
  const camera = useThree((state) => state.camera);
  const [target, setTarget] = useState(null);
  const goal = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    if (focus && focus.position) {
      goal.set(focus.position[0], focus.position[1], focus.position[2]);
      setTarget(goal.clone());
    }
  }, [focus, goal]);

  useFrame(() => {
    if (!target || !controls) return;
    const distance = Math.max(14, target.length() * 0.5);
    const desired = target.clone().add(new THREE.Vector3(distance * 0.55, distance * 0.45, distance * 0.75));
    const speed = reducedMotion ? 1 : 0.09;
    camera.position.lerp(desired, speed);
    controls.target.lerp(target, speed);
    controls.update();
    if (camera.position.distanceTo(desired) < 0.6 && controls.target.distanceTo(target) < 0.6) {
      setTarget(null);
    }
  });

  return null;
}

function Scene({ records, selectedId, onSelect, timeRate, reducedMotion, focus, autoRotate, showPlanets, fitToken }) {
  const orbits = useMemo(() => records.slice(0, MAX_ORBITS), [records]);

  return (
    <>
      <color attach="background" args={["#05070a"]} />
      <ambientLight intensity={0.55} />
      <Starfield />
      <Sun />
      <ReferenceRings />
      {showPlanets ? <PlanetMarkers /> : null}
      {orbits.map((record) => (
        <OrbitLine
          key={`orbit-${record.id}`}
          record={record}
          selected={record.id === selectedId}
          onSelect={() => onSelect(record.id)}
        />
      ))}
      <AsteroidField
        records={records}
        selectedId={selectedId}
        onSelect={onSelect}
        timeRate={timeRate}
        reducedMotion={reducedMotion}
      />
      <CameraFit records={records} fitToken={fitToken} />
      <CameraRig focus={focus} reducedMotion={reducedMotion} />
      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        autoRotate={autoRotate && !reducedMotion}
        autoRotateSpeed={0.35}
        minDistance={3}
        maxDistance={6000}
      />
    </>
  );
}

class SceneErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <div className="scene-fallback">
          <p className="state__title">The 3D renderer could not start</p>
          <p className="state__detail">
            WebGL may be unavailable or blocked in this browser. The catalog and classifier panels still work.
          </p>
          <button type="button" className="btn" onClick={() => this.setState({ failed: false })}>
            Retry renderer
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function Scene3D(props) {
  const { onStats } = props;

  useEffect(() => {
    if (onStats) {
      onStats({ orbits: Math.min(props.records.length, MAX_ORBITS), markers: Math.min(props.records.length, MAX_MARKERS) });
    }
  }, [props.records.length, onStats]);

  return (
    <SceneErrorBoundary>
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [0, 46, 82], fov: 48, near: 0.1, far: 12000 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
      >
        <Scene {...props} />
      </Canvas>
    </SceneErrorBoundary>
  );
}
