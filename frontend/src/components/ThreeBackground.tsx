import { useRef, useMemo, useState, useCallback, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

function Particles({ count = 200 }: { count?: number }) {
  const mesh = useRef<THREE.Points>(null);

  const [positions, colors] = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 20;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 20;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 10;
      const t = Math.random();
      col[i * 3] = 0.4 + t * 0.3;
      col[i * 3 + 1] = 0.2 + t * 0.4;
      col[i * 3 + 2] = 0.8 + t * 0.2;
    }
    return [pos, col];
  }, [count]);

  useFrame((state) => {
    if (!mesh.current) return;
    mesh.current.rotation.y = state.clock.elapsedTime * 0.03;
    mesh.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.02) * 0.1;
  });

  return (
    <points ref={mesh}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.06} vertexColors transparent opacity={0.6} sizeAttenuation />
    </points>
  );
}

function BurstParticles({ trigger }: { trigger: number }) {
  const mesh = useRef<THREE.Points>(null);
  const startTime = useRef(0);
  const velocities = useRef<Float32Array>(new Float32Array(0));

  const count = 120;

  const [positions, colors] = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const vel = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      pos[i * 3] = 0;
      pos[i * 3 + 1] = 0;
      pos[i * 3 + 2] = 0;

      // Random direction for burst
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 2 + Math.random() * 4;
      vel[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
      vel[i * 3 + 1] = Math.sin(phi) * Math.sin(theta) * speed;
      vel[i * 3 + 2] = Math.cos(phi) * speed;

      // Bright colors: purple, cyan, pink, gold
      const colorChoice = Math.random();
      if (colorChoice < 0.25) { col[i*3]=0.49; col[i*3+1]=0.36; col[i*3+2]=0.99; } // purple
      else if (colorChoice < 0.5) { col[i*3]=0.0; col[i*3+1]=0.85; col[i*3+2]=0.85; } // cyan
      else if (colorChoice < 0.75) { col[i*3]=0.95; col[i*3+1]=0.3; col[i*3+2]=0.6; } // pink
      else { col[i*3]=1.0; col[i*3+1]=0.8; col[i*3+2]=0.2; } // gold
    }

    velocities.current = vel;
    return [pos, col];
  }, [trigger]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    startTime.current = 0;
  }, [trigger]);

  useFrame((state, delta) => {
    if (!mesh.current || trigger === 0) return;
    const geo = mesh.current.geometry;
    const posAttr = geo.getAttribute('position');
    if (!posAttr) return;

    startTime.current += delta;
    const t = startTime.current;
    const life = 2.5; // seconds

    if (t > life) {
      // Hide after life
      (mesh.current.material as THREE.PointsMaterial).opacity = 0;
      return;
    }

    const progress = t / life;
    (mesh.current.material as THREE.PointsMaterial).opacity = 1 - progress;
    (mesh.current.material as THREE.PointsMaterial).size = 0.12 * (1 - progress * 0.5);

    const posArray = posAttr.array as Float32Array;
    const vel = velocities.current;

    for (let i = 0; i < count; i++) {
      posArray[i * 3] += vel[i * 3] * delta * (1 - progress * 0.7);
      posArray[i * 3 + 1] += vel[i * 3 + 1] * delta * (1 - progress * 0.7) - delta * 0.5; // gravity
      posArray[i * 3 + 2] += vel[i * 3 + 2] * delta * (1 - progress * 0.7);
    }
    posAttr.needsUpdate = true;
  });

  if (trigger === 0) return null;

  return (
    <points ref={mesh}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.12} vertexColors transparent opacity={1} sizeAttenuation depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
  );
}

function WireframeChart() {
  const mesh = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (!mesh.current) return;
    mesh.current.rotation.y = state.clock.elapsedTime * 0.3;
    mesh.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.5) * 0.2;
  });

  return (
    <mesh ref={mesh} position={[0, 0, 0]}>
      <icosahedronGeometry args={[2, 1]} />
      <meshBasicMaterial color="#7c5cfc" wireframe transparent opacity={0.3} />
    </mesh>
  );
}

export default function ThreeBackground({ showWireframe = false, burstTrigger = 0 }: { showWireframe?: boolean; burstTrigger?: number }) {
  return (
    <div className="absolute inset-0 -z-10">
      <Canvas camera={{ position: [0, 0, 8], fov: 60 }} dpr={[1, 1.5]} gl={{ antialias: true, alpha: true }}>
        <ambientLight intensity={0.5} />
        <Particles count={150} />
        {showWireframe && <WireframeChart />}
        <BurstParticles trigger={burstTrigger} />
      </Canvas>
    </div>
  );
}
