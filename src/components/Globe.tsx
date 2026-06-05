import { memo, Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { OrbitControls, Stars } from "@react-three/drei";
import * as THREE from "three";
import earthDayMap from "@/assets/earth-daymap.jpg";
import { usePrefersReducedMotion } from "@/hooks/use-reduced-motion";

function configureEarthTexture(tex: THREE.Texture, maxAnisotropy = 16) {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// Device-based quality tier — measured once per session. Determines DPR cap,
// star count, and sphere segment density so low-end devices stay smooth.
export type QualityTier = "low" | "medium" | "high";
function detectQuality(): QualityTier {
  if (typeof window === "undefined") return "medium";
  const nav = navigator as Navigator & { deviceMemory?: number; hardwareConcurrency?: number };
  const mem = nav.deviceMemory ?? 4;
  const cores = nav.hardwareConcurrency ?? 4;
  const dpr = window.devicePixelRatio ?? 1;
  const mobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
  if (mem <= 2 || cores <= 2 || (mobile && dpr > 2.5)) return "low";
  if (mem >= 8 && cores >= 8 && !mobile) return "high";
  return "medium";
}

// Memoized starfield — geometry/positions only generated once per app session.
const MemoStars = memo(function MemoStars({ count }: { count: number }) {
  return <Stars radius={50} depth={30} count={count} factor={3} fade speed={0.25} />;
});

function latLonToVec3(lat: number, lon: number, r = 1) {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -r * Math.sin(phi) * Math.cos(theta),
    r * Math.cos(phi),
    r * Math.sin(phi) * Math.sin(theta),
  );
}

const atmosphereVert = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vPos;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    vPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const atmosphereFrag = /* glsl */ `
  varying vec3 vNormal;
  void main() {
    float fresnel = 1.0 - max(dot(normalize(vNormal), vec3(0.0, 0.0, 1.0)), 0.0);
    float intensity = pow(fresnel, 4.0) * 0.38;
    vec3 glow = vec3(0.16, 0.55, 1.0) * intensity;
    gl_FragColor = vec4(glow, intensity);
  }
`;

// Day/night computed from UV geography (equirectangular → lat/lon) so it is
// completely independent of mesh rotation — the correct hemisphere is always lit.
const earthVert = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const earthFrag = /* glsl */ `
  uniform sampler2D dayMap;
  uniform float sunLat; // subsolar latitude  in radians
  uniform float sunLon; // subsolar longitude in radians
  varying vec2 vUv;
  #define PI 3.14159265358979
  void main() {
    vec3 col = texture2D(dayMap, vUv).rgb;
    // Equirectangular UV → geographic position in radians
    float lon = (vUv.x - 0.5) * 2.0 * PI;
    float lat = (vUv.y - 0.5) * PI;
    // Spherical law of cosines: cosine of angular distance to the subsolar point.
    // Positive = day side, negative = night side, 0 = on the terminator.
    float lambert = sin(lat) * sin(sunLat) + cos(lat) * cos(sunLat) * cos(lon - sunLon);
    // Wide, soft terminator — ~80-degree blend zone for a subtle transition
    float dayMix = smoothstep(-0.4, 0.4, lambert);
    // Night: moonlit — bright enough to read continents, blue-grey tint
    vec3 night = col * vec3(0.15, 0.18, 0.26) + vec3(0.006, 0.010, 0.018);
    // Narrow warm glow right at the terminator
    float term = smoothstep(-0.12, 0.0, lambert) * (1.0 - smoothstep(0.0, 0.15, lambert));
    vec3 sunset = vec3(1.0, 0.42, 0.10) * term * 0.10;
    // Day: bright diffuse — peaks at 1.65x texture at subsolar point
    float sun = max(lambert, 0.0);
    vec3 lit = col * clamp(1.0 + sun * 0.65, 0.0, 1.65) + vec3(0.04, 0.06, 0.08) * sun;
    gl_FragColor = vec4(mix(night, lit, dayMix) + sunset, 1.0);
  }
`;

function normalizeDegrees(degrees: number) {
  return ((((degrees + 180) % 360) + 360) % 360) - 180;
}

// Subsolar point on the earth texture from a given Date. This uses the sun's
// apparent right ascension against Greenwich sidereal time, so the daylight
// band follows real UTC time instead of the viewer/camera rotation.
function subsolarPointAt(date: Date) {
  const jd = date.getTime() / 86400000 + 2440587.5;
  const t = (jd - 2451545.0) / 36525;
  const meanLongitude = normalizeDegrees(280.46646 + t * (36000.76983 + t * 0.0003032));
  const meanAnomaly = (357.52911 + t * (35999.05029 - 0.0001537 * t)) * (Math.PI / 180);
  const center =
    (1.914602 - t * (0.004817 + 0.000014 * t)) * Math.sin(meanAnomaly) +
    (0.019993 - 0.000101 * t) * Math.sin(2 * meanAnomaly) +
    0.000289 * Math.sin(3 * meanAnomaly);
  const trueLongitude = meanLongitude + center;
  const omega = 125.04 - 1934.136 * t;
  const apparentLongitude =
    (trueLongitude - 0.00569 - 0.00478 * Math.sin(omega * (Math.PI / 180))) * (Math.PI / 180);
  const obliquity =
    (23.439291 - 0.0130042 * t + 0.00256 * Math.cos(omega * (Math.PI / 180))) * (Math.PI / 180);
  const rightAscension =
    Math.atan2(Math.cos(obliquity) * Math.sin(apparentLongitude), Math.cos(apparentLongitude)) *
    (180 / Math.PI);
  const lat = Math.asin(Math.sin(obliquity) * Math.sin(apparentLongitude)) * (180 / Math.PI);
  const gmst = normalizeDegrees(
    280.46061837 + 360.98564736629 * (jd - 2451545.0) + t * t * (0.000387933 - t / 38710000),
  );
  const lon = normalizeDegrees(rightAscension - gmst);
  return { lat, lon };
}

function showcaseRotationY(date: Date) {
  const { lon: subsolarLon } = subsolarPointAt(date);
  const focusLon = subsolarLon + 38;
  return -(focusLon + 90) * (Math.PI / 180);
}

function Earth({
  marker,
  autoRotate,
  segments,
  reducedMotion,
}: {
  marker: { lat: number; lon: number } | null;
  autoRotate: boolean;
  segments: number;
  reducedMotion: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const shaderMatRef = useRef<THREE.ShaderMaterial>(null);
  const lastSunUpdateRef = useRef(0);
  const controlsActiveRef = useRef(false);
  const { gl } = useThree();
  const loadedTexture = useLoader(THREE.TextureLoader, earthDayMap);
  const fullResolutionTexture = useMemo(
    () => configureEarthTexture(loadedTexture, gl.capabilities.getMaxAnisotropy()),
    [gl, loadedTexture],
  );
  const initialRotationY = useMemo(
    () => (autoRotate ? showcaseRotationY(new Date()) : 0),
    [autoRotate],
  );
  const earthUniforms = useMemo(() => {
    const { lat, lon } = subsolarPointAt(new Date());
    return {
      dayMap: { value: fullResolutionTexture },
      sunLat: { value: lat * (Math.PI / 180) },
      sunLon: { value: lon * (Math.PI / 180) },
    };
  }, [fullResolutionTexture]);

  useEffect(() => {
    const dom = gl.domElement;
    const markActive = () => {
      controlsActiveRef.current = true;
    };
    const markInactive = () => {
      controlsActiveRef.current = false;
    };
    dom.addEventListener("pointerdown", markActive);
    window.addEventListener("pointerup", markInactive);
    window.addEventListener("pointercancel", markInactive);
    return () => {
      dom.removeEventListener("pointerdown", markActive);
      window.removeEventListener("pointerup", markInactive);
      window.removeEventListener("pointercancel", markInactive);
    };
  }, [gl]);

  useFrame((state, delta) => {
    if (autoRotate && groupRef.current && !controlsActiveRef.current) {
      groupRef.current.rotation.y += delta * 0.05;
    }
    // Re-sync subsolar point from real UTC every 10 s (works on both pages)
    if (shaderMatRef.current && state.clock.elapsedTime - lastSunUpdateRef.current > 10) {
      lastSunUpdateRef.current = state.clock.elapsedTime;
      const { lat, lon } = subsolarPointAt(new Date());
      shaderMatRef.current.uniforms.sunLat.value = lat * (Math.PI / 180);
      shaderMatRef.current.uniforms.sunLon.value = lon * (Math.PI / 180);
    }
  });

  return (
    <group>
      {/* Atmosphere — outside the rotating group so it stays oriented to camera */}
      <mesh scale={1.08}>
        <sphereGeometry args={[1, segments, segments]} />
        <shaderMaterial
          vertexShader={atmosphereVert}
          fragmentShader={atmosphereFrag}
          blending={THREE.AdditiveBlending}
          side={THREE.BackSide}
          transparent
          depthWrite={false}
        />
      </mesh>
      {/* Rotating group — earth + marker rotate together so marker stays on the right country */}
      <group ref={groupRef} rotation={[0, initialRotationY, 0]}>
        <mesh>
          <sphereGeometry args={[1, segments, segments]} />
          <shaderMaterial
            ref={shaderMatRef}
            key="earth-uv-geo-lighting"
            uniforms={earthUniforms}
            vertexShader={earthVert}
            fragmentShader={earthFrag}
            toneMapped={false}
          />
        </mesh>
        {marker && <Marker lat={marker.lat} lon={marker.lon} reducedMotion={reducedMotion} />}
      </group>
    </group>
  );
}

function Marker({ lat, lon, reducedMotion }: { lat: number; lon: number; reducedMotion: boolean }) {
  const pulseRef = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);
  const pos = useMemo(() => latLonToVec3(lat, lon, 1.001), [lat, lon]);
  const quat = useMemo(() => {
    const up = new THREE.Vector3(0, 1, 0);
    const dir = pos.clone().normalize();
    return new THREE.Quaternion().setFromUnitVectors(up, dir);
  }, [pos]);

  useFrame((state) => {
    if (reducedMotion) return;
    const tt = state.clock.elapsedTime;
    if (pulseRef.current) {
      const t = (tt % 2.2) / 2.2;
      pulseRef.current.scale.setScalar(0.6 + t * 3.2);
      (pulseRef.current.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - t);
    }
    if (ring2Ref.current) {
      const t = ((tt + 1.1) % 2.2) / 2.2;
      ring2Ref.current.scale.setScalar(0.6 + t * 3.2);
      (ring2Ref.current.material as THREE.MeshBasicMaterial).opacity = 0.45 * (1 - t);
    }
  });

  return (
    <group position={pos} quaternion={quat}>
      {/* Glowing dot on the surface */}
      <mesh>
        <sphereGeometry args={[0.012, 20, 20]} />
        <meshBasicMaterial color="#7df9ff" toneMapped={false} />
      </mesh>
      {/* Soft halo */}
      <mesh>
        <sphereGeometry args={[0.022, 20, 20]} />
        <meshBasicMaterial
          color="#7df9ff"
          transparent
          opacity={0.35}
          toneMapped={false}
          depthWrite={false}
        />
      </mesh>
      {/* Flat ring sitting on the surface, oriented tangent to it */}
      <mesh ref={pulseRef} rotation={[Math.PI / 2, 0, 0]} visible={!reducedMotion}>
        <ringGeometry args={[0.018, 0.024, 48]} />
        <meshBasicMaterial
          color="#7df9ff"
          transparent
          opacity={0.55}
          toneMapped={false}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh ref={ring2Ref} rotation={[Math.PI / 2, 0, 0]} visible={!reducedMotion}>
        <ringGeometry args={[0.018, 0.024, 48]} />
        <meshBasicMaterial
          color="#7df9ff"
          transparent
          opacity={0.45}
          toneMapped={false}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}

function CameraRig({ target }: { target: { lat: number; lon: number } | null }) {
  const { camera } = useThree();
  const destRef = useRef<THREE.Vector3 | null>(null);

  useEffect(() => {
    if (!target) return;
    destRef.current = latLonToVec3(target.lat, target.lon, 2.6);
  }, [target]);

  useFrame((_state, delta) => {
    if (!destRef.current) return;
    // Critically-damped style smoothing — fast but never jittery
    const k = 1 - Math.exp(-delta * 4.5);
    camera.position.lerp(destRef.current, k);
    camera.lookAt(0, 0, 0);
    if (camera.position.distanceTo(destRef.current) < 0.002) {
      destRef.current = null;
    }
  });

  return null;
}

function ResponsiveCamera() {
  const { camera, size } = useThree();
  useEffect(() => {
    const persp = camera as THREE.PerspectiveCamera;
    const aspect = size.width / size.height;
    const fovRad = (persp.fov * Math.PI) / 180;
    // Distance so a sphere of radius 1.08 (includes atmosphere) fits both axes.
    const margin = 1.18;
    const distV = 1.08 / Math.tan(fovRad / 2);
    const distH = 1.08 / (Math.tan(fovRad / 2) * aspect);
    const dist = Math.max(distV, distH) * margin;
    const dir = persp.position.clone();
    if (dir.lengthSq() === 0) dir.set(0, 0, 1);
    dir.normalize().multiplyScalar(dist);
    persp.position.copy(dir);
    persp.lookAt(0, 0, 0);
    persp.updateProjectionMatrix();
  }, [camera, size.width, size.height]);
  return null;
}

export default function Globe({
  location,
  interactive = true,
  className,
}: {
  location: { lat: number; lon: number } | null;
  interactive?: boolean;
  className?: string;
}) {
  const quality = useMemo<QualityTier>(() => detectQuality(), []);
  const reducedMotion = usePrefersReducedMotion();
  const dprCap = quality === "low" ? 1.25 : quality === "medium" ? 1.5 : 2;
  const starCount = quality === "low" ? 150 : quality === "medium" ? 400 : 700;
  const segments = quality === "low" ? 48 : quality === "medium" ? 64 : 96;

  return (
    <div className={className} style={{ width: "100%", height: "100%", position: "relative" }}>
      <Canvas
        camera={{ position: [0, 0, 3], fov: 45 }}
        dpr={[1, dprCap]}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          background: "transparent",
        }}
      >
        <ambientLight intensity={0.08} />
        <directionalLight position={[-5, 2, 4]} intensity={3.8} />
        <Suspense fallback={null}>
          <MemoStars count={starCount} />
        </Suspense>
        <Suspense fallback={null}>
          <Earth
            marker={location}
            autoRotate={!location && !reducedMotion}
            segments={segments}
            reducedMotion={reducedMotion}
          />
        </Suspense>
        <CameraRig target={location} />
        <ResponsiveCamera />
        {interactive && (
          <OrbitControls
            enablePan={false}
            enableZoom
            zoomSpeed={0.6}
            enableDamping
            dampingFactor={0.08}
            rotateSpeed={0.7}
            minDistance={1.4}
            maxDistance={4}
          />
        )}
      </Canvas>
    </div>
  );
}
