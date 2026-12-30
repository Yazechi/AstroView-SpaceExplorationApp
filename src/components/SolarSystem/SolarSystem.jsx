import { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DEFAULT_LAYERS, DWARF_PLANETS, PLANETS } from './solarSystemData';
import { createSimulationState } from './useSimulationStore';
import SpaceBackground from './SpaceBackground';
import SunSystem from './SunSystem';
import PlanetSystem from './PlanetSystem';
import SmallBodies from './SmallBodies';
import DeepSpaceProbes from './DeepSpaceProbes';
import CameraRig, { DEFAULT_CAMERA_POS } from './CameraRig';
import SolarSystemHUD from './SolarSystemHUD';
import WebGLErrorBoundary from './WebGLErrorBoundary';
import './SolarSystem.css';

function SimulationClock({ simRef }) {
  useFrame((_, rawDelta) => {
    if (!simRef.current.playing) return;
    const delta = Math.min(rawDelta, 0.05);
    simRef.current.time += delta * simRef.current.speed;
  });
  return null;
}

function SolarSystemScene({
  simRef,
  layers,
  selectedId,
  resetToken,
  onSelect,
  objectMapRef,
}) {
  const sharedPlanetGeo = useMemo(() => new THREE.SphereGeometry(1, 48, 36), []);
  const sharedMoonGeo = useMemo(() => new THREE.SphereGeometry(1, 24, 18), []);

  useEffect(() => {
    return () => {
      sharedPlanetGeo.dispose();
      sharedMoonGeo.dispose();
    };
  }, [sharedPlanetGeo, sharedMoonGeo]);

  return (
    <>
      <SimulationClock simRef={simRef} />
      <SpaceBackground />
      <SunSystem
        simRef={simRef}
        selectedId={selectedId}
        showLabels={layers.labels}
        onSelect={onSelect}
        objectMapRef={objectMapRef}
      />

      {PLANETS.map((planet) => (
        <PlanetSystem
          key={planet.id}
          body={planet}
          simRef={simRef}
          selectedId={selectedId}
          showOrbits={layers.orbits}
          showLabels={layers.labels}
          showMoons={layers.moons}
          onSelect={onSelect}
          objectMapRef={objectMapRef}
          sharedPlanetGeo={sharedPlanetGeo}
          sharedMoonGeo={sharedMoonGeo}
        />
      ))}

      {layers.dwarfs &&
        DWARF_PLANETS.map((dwarf) => (
          <PlanetSystem
            key={dwarf.id}
            body={dwarf}
            simRef={simRef}
            selectedId={selectedId}
            showOrbits={layers.orbits}
            showLabels={layers.labels}
            showMoons={layers.moons}
            onSelect={onSelect}
            objectMapRef={objectMapRef}
            sharedPlanetGeo={sharedPlanetGeo}
            sharedMoonGeo={sharedMoonGeo}
            isDwarf
          />
        ))}

      <SmallBodies
        simRef={simRef}
        layers={layers}
        selectedId={selectedId}
        onSelect={onSelect}
        objectMapRef={objectMapRef}
      />

      {layers.probes && (
        <DeepSpaceProbes
          simRef={simRef}
          selectedId={selectedId}
          showLabels={layers.labels}
          onSelect={onSelect}
          objectMapRef={objectMapRef}
        />
      )}

      <CameraRig
        selectedId={selectedId}
        resetToken={resetToken}
        objectMapRef={objectMapRef}
      />
    </>
  );
}

export default function SolarSystem() {
  const containerRef = useRef(null);
  const simRef = useRef(createSimulationState());
  const objectMapRef = useRef(new Map());

  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [layers, setLayers] = useState(DEFAULT_LAYERS);
  const [selectedId, setSelectedId] = useState(null);
  const [resetToken, setResetToken] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  const handleTogglePlay = useCallback(() => {
    setPlaying((prev) => {
      const next = !prev;
      simRef.current.playing = next;
      return next;
    });
  }, []);

  const handleSpeedChange = useCallback((nextSpeed) => {
    const clamped = Math.min(100, Math.max(0.1, nextSpeed));
    simRef.current.speed = clamped;
    setSpeed(clamped);
  }, []);

  const handleToggleLayer = useCallback((key) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const handleResetView = useCallback(() => {
    setSelectedId(null);
    setResetToken((n) => n + 1);
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.code === 'Escape') {
        setSelectedId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay]);

  return (
    <div
      ref={containerRef}
      className={`ss-container ${isFullscreen ? 'ss-fullscreen' : ''}`}
    >
      <WebGLErrorBoundary>
        {contextLost ? (
          <div className="ss-webgl-fallback">
            <div className="ss-webgl-fallback-card">
              <h3>WebGL Context Lost</h3>
              <p>The graphics context was interrupted. Reload to restore the 3D Solar System.</p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => window.location.reload()}
              >
                Restore View
              </button>
            </div>
          </div>
        ) : (
          <Canvas
            dpr={[1, 2]}
            camera={{
              position: [DEFAULT_CAMERA_POS.x, DEFAULT_CAMERA_POS.y, DEFAULT_CAMERA_POS.z],
              fov: 46,
              near: 0.1,
              far: 650,
            }}
            gl={{
              antialias: true,
              powerPreference: 'high-performance',
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.08,
            }}
            onCreated={({ gl }) => {
              const canvas = gl.domElement;
              const onLost = (e) => {
                e.preventDefault();
                setContextLost(true);
              };
              canvas.addEventListener('webglcontextlost', onLost, false);
            }}
            onPointerMissed={() => setSelectedId(null)}
          >
            <SolarSystemScene
              simRef={simRef}
              layers={layers}
              selectedId={selectedId}
              resetToken={resetToken}
              onSelect={setSelectedId}
              objectMapRef={objectMapRef}
            />
          </Canvas>
        )}
      </WebGLErrorBoundary>

      <SolarSystemHUD
        simRef={simRef}
        playing={playing}
        speed={speed}
        layers={layers}
        selectedId={selectedId}
        isFullscreen={isFullscreen}
        onTogglePlay={handleTogglePlay}
        onSpeedChange={handleSpeedChange}
        onToggleLayer={handleToggleLayer}
        onSelect={setSelectedId}
        onResetView={handleResetView}
        onToggleFullscreen={handleToggleFullscreen}
      />
    </div>
  );
}
