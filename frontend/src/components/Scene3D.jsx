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

// A soft radial sprite generated at runtime, so glow costs no image request.
function useGlowTexture() {
  const texture = useMemo(() => {
    const size = 128;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.22, "rgba(255,255,255,0.55)");
    gradient.addColorStop(0.55, "rgba(255,255,255,0.12)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
    const canvasTexture = new THREE.CanvasTexture(canvas);
    canvasTexture.needsUpdate = true;
    return canvasTexture;
  }, []);

  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

function Sun() {
  const glow = useGlowTexture();
  return (
    <group>
      <mesh>
        <sphereGeometry args={[2.1, 48, 48]} />
        <meshBasicMaterial color="#ffe9c0" />
      </mesh>
      <sprite scale={[26, 26, 1]}>
        <spriteMaterial map={glow} color="#ffb257" transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
      <sprite scale={[7, 7, 1]}>
        <spriteMaterial map={glow} color="#fff3d6" transparent opacity={0.9} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
      <pointLight intensity={2.4} distance={0} decay={0} color="#ffe9c4" />
    </group>
  );
}

function Starfield({ count = 2400 }) {
  const geometry = useMemo(() => {
    const random = mulberry32(20260503);
    const positions = new Float32Array(count * 3);
    const tint = new Float32Array(count * 3);
    for (let index = 0; index < count; index += 1) {
      const radius = 900 + random() * 1100;
      const theta = random() * Math.PI * 2;
      const phi = Math.acos(2 * random() - 1);
      positions[index * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[index * 3 + 1] = radius * Math.cos(phi);
      positions[index * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
      // Cool blue-white through to a warm tint, the way a real field photographs.
      const warmth = random();
      tint[index * 3] = 0.72 + warmth * 0.28;
      tint[index * 3 + 1] = 0.78 + warmth * 0.18;
      tint[index * 3 + 2] = 0.95 - warmth * 0.1;
    }
    const buffer = new THREE.BufferGeometry();
    buffer.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    buffer.setAttribute("color", new THREE.BufferAttribute(tint, 3));
    return buffer;
  }, [count]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <points geometry={geometry}>
      <pointsMaterial
        size={2.1}
        sizeAttenuation
        vertexColors
        transparent
        opacity={0.85}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

// Main-belt density, drawn from the classic 2.1–3.3 AU band. It is a schematic
// distribution, not the catalogue page: the console says so in the scene hint.
function MainBelt({ count = 2600 }) {
  const geometry = useMemo(() => {
    const random = mulberry32(70021);
    const positions = new Float32Array(count * 3);
    for (let index = 0; index < count; index += 1) {
      const radius = (2.1 + random() * 1.2) * AU_SCALE;
      const angle = random() * Math.PI * 2;
      const lift = (random() - 0.5) * 0.9;
      positions[index * 3] = Math.cos(angle) * radius;
      positions[index * 3 + 1] = lift;
      positions[index * 3 + 2] = Math.sin(angle) * radius;
    }
    const buffer = new THREE.BufferGeometry();
    buffer.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return buffer;
  }, [count]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <points geometry={geometry}>
      <pointsMaterial color="#8e9db4" size={0.7} sizeAttenuation transparent opacity={0.45} depthWrite={false} />
    </points>
  );
}

// Rects, in viewport coordinates, that the scene's DOM labels must stay out of.
const reservedLabels = { current: [] };

// Screen-space collision avoidance for the scene's DOM labels: if a label's
// projected box would fall under the HUD or the controls, hide it rather than
// letting a fragment of the word show past a panel edge.
function SceneLabel({ worldPosition, text, className }) {
  const ref = useRef();
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const gl = useThree((state) => state.gl);
  const projected = useMemo(() => new THREE.Vector3(), []);

  useFrame(() => {
    const el = ref.current;
    if (!el) return;
    projected.set(worldPosition[0], worldPosition[1], worldPosition[2]).project(camera);
    if (projected.z > 1) {
      el.style.visibility = "hidden";
      return;
    }
    const canvas = gl.domElement.getBoundingClientRect();
    const x = (projected.x * 0.5 + 0.5) * size.width + canvas.left;
    const y = (-projected.y * 0.5 + 0.5) * size.height + canvas.top;
    const width = el.offsetWidth || 48;
    const height = el.offsetHeight || 14;
    const box = { left: x - width / 2, right: x + width / 2, top: y - height / 2, bottom: y + height / 2 };
    const rects = reservedLabels.current;
    const blocked = rects.some(
      (r) => !(box.right < r.left || box.left > r.right || box.bottom < r.top || box.top > r.bottom)
    );
    el.style.visibility = blocked ? "hidden" : "visible";
  });

  return (
    <Html position={worldPosition} center zIndexRange={[3, 0]}>
      <span ref={ref} className={className}>
        {text}
      </span>
    </Html>
  );
}

function ReferenceRings() {
  const rings = useMemo(
    () =>
      REFERENCE_RINGS.map((radius) => {
        const points = [];
        const segments = 180;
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
            <lineBasicMaterial color="#2c3d55" transparent opacity={0.45} depthWrite={false} />
          </line>
          <SceneLabel
            worldPosition={[Math.cos(-0.85) * ring.radius * AU_SCALE, 0, Math.sin(-0.85) * ring.radius * AU_SCALE]}
            text={`${ring.radius} AU`}
            className="scene-label"
          />
        </group>
      ))}
      <SceneLabel
        worldPosition={[0, 0.4, 2.7 * AU_SCALE]}
        text="main belt (schematic)"
        className="scene-label scene-label--faint"
      />
    </group>
  );
}

function PlanetMarkers() {
  const glow = useGlowTexture();
  return (
    <group>
      {PLANETS.map((planet, index) => {
        const angle = index * 0.78 + 0.35;
        const distance = planet.a * AU_SCALE;
        return (
          <SceneLabel
            key={`label-${planet.name}`}
            worldPosition={[Math.cos(angle) * distance, 1.05, Math.sin(angle) * distance]}
            text={planet.name}
            className="scene-label scene-label--planet"
          />
        );
      })}
      {PLANETS.map((planet, index) => {
        const angle = index * 0.78 + 0.35;
        const distance = planet.a * AU_SCALE;
        const position = [Math.cos(angle) * distance, 0, Math.sin(angle) * distance];
        return (
          <group key={planet.name} position={position}>
            <mesh>
              <sphereGeometry args={[0.42, 20, 20]} />
              <meshBasicMaterial color={planet.color} />
            </mesh>
            <sprite scale={[2.4, 2.4, 1]}>
              <spriteMaterial
                map={glow}
                color={planet.color}
                transparent
                opacity={0.4}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
              />
            </sprite>

          </group>
        );
      })}
    </group>
  );
}

function OrbitLine({ record, selected, onSelect }) {
  const geometry = useMemo(() => {
    const points = orbitPoints(record, 200).map((point) => {
      const [x, y, z] = toScenePosition(point, AU_SCALE);
      return new THREE.Vector3(x, y, z);
    });
    return new THREE.BufferGeometry().setFromPoints(points);
  }, [record]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  const color = selected ? "#dff3ff" : classColor(record.orbit_class);

  return (
    <group>
      <line geometry={geometry} onClick={onSelect}>
        <lineBasicMaterial color={color} transparent opacity={selected ? 0.95 : 0.34} depthWrite={false} />
      </line>
      {selected ? (
        <line geometry={geometry}>
          <lineBasicMaterial
            color={classColor(record.orbit_class)}
            transparent
            opacity={0.35}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </line>
      ) : null}
    </group>
  );
}

function AsteroidField({ records, selectedId, onSelect, timeRate, reducedMotion }) {
  const meshRef = useRef();
  const glowRef = useRef();
  const selectedRef = useRef();
  const selectedLabelRef = useRef();
  const gl = useThree((state) => state.gl);
  const size = useThree((state) => state.size);
  const projected = useMemo(() => new THREE.Vector3(), []);
  const daysRef = useRef(0);
  const recordsRef = useRef(records);
  const glow = useGlowTexture();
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
      if (glowRef.current) {
        dummy.scale.setScalar((sizes[index] || 0.35) * 3.4);
        dummy.updateMatrix();
        glowRef.current.setMatrixAt(index, dummy.matrix);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.count = current.length;
    if (glowRef.current) {
      glowRef.current.instanceMatrix.needsUpdate = true;
      glowRef.current.count = current.length;
    }
  };

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    const halo = glowRef.current;
    if (!mesh) return;
    markers.forEach((record, index) => {
      const color = new THREE.Color(classColor(record.orbit_class));
      mesh.setColorAt(index, color);
      if (halo) halo.setColorAt(index, color);
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    if (halo && halo.instanceColor) halo.instanceColor.needsUpdate = true;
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
        const label = selectedLabelRef.current;
        if (label) {
          selectedRef.current.getWorldPosition(projected);
          projected.project(state.camera);
          const canvas = gl.domElement.getBoundingClientRect();
          const px = (projected.x * 0.5 + 0.5) * size.width + canvas.left;
          const py = (-projected.y * 0.5 + 0.5) * size.height + canvas.top;
          const w = label.offsetWidth || 90;
          const h = label.offsetHeight || 18;
          const box = { left: px - w / 2, right: px + w / 2, top: py - h / 2, bottom: py + h / 2 };
          const blocked = reservedLabels.current.some(
            (r) => !(box.right < r.left || box.left > r.right || box.bottom < r.top || box.top > r.bottom)
          );
          label.style.visibility = blocked ? "hidden" : "visible";
        }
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
        <icosahedronGeometry args={[1, 1]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>

      <instancedMesh ref={glowRef} args={[undefined, undefined, MAX_MARKERS]} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          map={glow}
          transparent
          opacity={0.22}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          side={THREE.DoubleSide}
        />
      </instancedMesh>

      <group ref={selectedRef} visible={false}>
        <mesh>
          <sphereGeometry args={[1.7, 20, 20]} />
          <meshBasicMaterial color="#dff3ff" transparent opacity={0.16} depthWrite={false} />
        </mesh>
        <sprite scale={[9, 9, 1]}>
          <spriteMaterial map={glow} color="#9fe8ff" transparent opacity={0.5} depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
        {selected ? (
          <Html center zIndexRange={[6, 0]}>
            <span ref={selectedLabelRef} className="scene-label scene-label--selected">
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

// Keeps the reserved-rect list in step with the overlay panels without reading
// layout on every frame.
function ReservedRegions() {
  useEffect(() => {
    const measure = () => {
      const rects = [];
      for (const selector of [".hud", ".stage__controls", ".stage__legend", ".stage__hint"]) {
        const el = document.querySelector(selector);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (r.width > 2 && r.height > 2) {
          const margin = 6;
          rects.push({ left: r.left - margin, right: r.right + margin, top: r.top - margin, bottom: r.bottom + margin });
        }
      }
      reservedLabels.current = rects;
    };
    measure();
    const timer = setInterval(measure, 400);
    window.addEventListener("resize", measure);
    return () => {
      clearInterval(timer);
      window.removeEventListener("resize", measure);
    };
  }, []);
  return null;
}

function Scene({ records, selectedId, onSelect, timeRate, reducedMotion, focus, autoRotate, showPlanets, fitToken }) {
  const orbits = useMemo(() => records.slice(0, MAX_ORBITS), [records]);

  return (
    <>
      <ReservedRegions />
      <color attach="background" args={["#04060c"]} />
      <fog attach="fog" args={["#04060c", 900, 2600]} />
      <ambientLight intensity={0.7} />
      <Starfield />
      <Sun />
      <MainBelt />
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
            WebGL may be unavailable or blocked in this browser. The catalogue and classifier still work.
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

function FirstFrame({ onReady }) {
  const done = useRef(false);
  useFrame(() => {
    if (done.current) return;
    done.current = true;
    if (onReady) onReady();
  });
  return null;
}

export default function Scene3D(props) {
  const { onStats, onReady } = props;
  const [hidden, setHidden] = useState(typeof document !== "undefined" ? document.hidden : false);

  // Stop drawing when the tab is not visible: a 3D scene on a hidden tab is
  // pure battery cost.
  useEffect(() => {
    const onChange = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, []);
  // Phones get a lower pixel-ratio cap: the canvas is small, and rendering it
  // at 1.75x costs fill rate that the device does not have to spare.
  const smallScreen = typeof window !== "undefined" && window.matchMedia("(max-width: 1023px)").matches;
  const dpr = smallScreen ? [1, 1.25] : [1, 1.75];

  useEffect(() => {
    if (onStats) {
      onStats({
        orbits: Math.min(props.records.length, MAX_ORBITS),
        markers: Math.min(props.records.length, MAX_MARKERS),
      });
    }
  }, [props.records.length, onStats]);

  return (
    <SceneErrorBoundary>
      <Canvas
        dpr={dpr}
        frameloop={hidden ? "never" : "always"}
        camera={{ position: [0, 46, 82], fov: 48, near: 0.1, far: 12000 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
      >
        <Scene {...props} />
        <FirstFrame onReady={onReady} />
      </Canvas>
    </SceneErrorBoundary>
  );
}
