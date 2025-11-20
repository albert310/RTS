
import React, { useMemo, useRef, useLayoutEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { COLORS, EFFECTS_CONFIG } from '../constants';
import { BulletEntity } from '../types';

interface BulletProps {
  data: BulletEntity;
}

const Bullet: React.FC<BulletProps> = ({ data }) => {
  const groupRef = useRef<THREE.Group>(null);
  const trailRef = useRef<THREE.InstancedMesh>(null);
  const isMissile = data.type === 'MISSILE';
  const isTankShell = data.type === 'TANK_SHELL';
  
  // Particle system state
  const particles = useRef<{ pos: THREE.Vector3; life: number }[]>([]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  
  // Initialization delay to prevent (0,0,0) artifacts
  const framesRendered = useRef(0);

  useLayoutEffect(() => {
      // Align Tank Shell to direction if velocity is present
      if (isTankShell && groupRef.current && data.velocity) {
          const velocity = new THREE.Vector3(...data.velocity);
          if (velocity.lengthSq() > 0.001) {
               const currentPos = groupRef.current.position.clone();
               const targetPos = currentPos.add(velocity);
               groupRef.current.lookAt(targetPos);
          }
      }
  }, [isTankShell, data.velocity]);

  useFrame((state, delta) => {
    if (isMissile && groupRef.current) {
        // 1. Align missile model to velocity
        if (data.velocity) {
            const velocity = new THREE.Vector3(...data.velocity);
            if (velocity.lengthSq() > 0.001) {
                 const currentPos = groupRef.current.position.clone();
                 const targetPos = currentPos.add(velocity);
                 groupRef.current.lookAt(targetPos);
            }
        }

        // 2. Particle System Logic
        framesRendered.current += 1;
        
        // Only start spawning particles after a few frames to ensure position is stable
        if (framesRendered.current > 2) {
            // Spawn particles per frame based on config
            for (let i = 0; i < EFFECTS_CONFIG.bulletParticleSpawnRate; i++) {
                const jitter = new THREE.Vector3(
                    (Math.random() - 0.5) * 0.05,
                    (Math.random() - 0.5) * 0.05,
                    (Math.random() - 0.5) * 0.05
                );
                particles.current.push({
                    pos: new THREE.Vector3(...data.position).add(jitter), 
                    life: 1.0
                });
            }
        }

        // Update existing particles
        const decaySpeed = EFFECTS_CONFIG.trailDecaySpeed; 
        for (let i = particles.current.length - 1; i >= 0; i--) {
            particles.current[i].life -= delta * decaySpeed;
            if (particles.current[i].life <= 0) {
                particles.current.splice(i, 1);
            }
        }

        // Cap particles to prevent memory issues
        if (particles.current.length > EFFECTS_CONFIG.maxTrailParticles) {
            // Remove oldest
            particles.current.splice(0, particles.current.length - EFFECTS_CONFIG.maxTrailParticles);
        }

        // Update InstancedMesh
        if (trailRef.current) {
            trailRef.current.count = particles.current.length;
            
            particles.current.forEach((p, i) => {
                // 5x smaller: 0.3 / 5 = 0.06
                const scale = p.life * 0.06; 
                dummy.position.copy(p.pos);
                dummy.scale.set(scale, scale, scale);
                dummy.rotation.set(0, 0, 0); // No rotation needed for spheres
                dummy.updateMatrix();
                trailRef.current!.setMatrixAt(i, dummy.matrix);
            });
            
            trailRef.current.instanceMatrix.needsUpdate = true;
        }
    }
  });
  
  if (isMissile) {
      const MissileGeometry = (
        <group>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.06, 0.06, 0.3]} />
                <meshStandardMaterial color="#e5e7eb" />
            </mesh>
            <mesh position={[0, 0, 0.2]} rotation={[Math.PI / 2, 0, 0]}>
                <coneGeometry args={[0.06, 0.15]} />
                <meshStandardMaterial color={COLORS.missile} emissive={COLORS.missile} emissiveIntensity={0.5} />
            </mesh>
            {/* Engine glow */}
            <mesh position={[0, 0, -0.16]}>
                <sphereGeometry args={[0.08]} />
                <meshBasicMaterial color="#fbbf24" />
            </mesh>
        </group>
      );

      return (
        <>
            {/* Missile Model - Moves with data.position */}
            <group position={data.position} ref={groupRef}>
                {MissileGeometry}
            </group>
            
            {/* Trail Particles - Rendered in World Space (identity position) */}
            <instancedMesh ref={trailRef} args={[undefined, undefined, EFFECTS_CONFIG.maxTrailParticles]}>
                <sphereGeometry args={[1, 8, 8]} />
                <meshStandardMaterial 
                    color="#e5e5e5" // 90% white
                    transparent 
                    opacity={0.8} 
                    depthWrite={false}
                />
            </instancedMesh>
        </>
      );
  }

  // Render Tank Shell (Straight line, heavy shell)
  if (isTankShell) {
      return (
          <group position={data.position} ref={groupRef}>
             <group rotation={[Math.PI / 2, 0, 0]}>
                {/* Main Shell Body */}
                <mesh position={[0, -0.1, 0]}>
                    <cylinderGeometry args={[0.05, 0.05, 0.25]} />
                    <meshStandardMaterial color="#334155" roughness={0.3} metalness={0.7} />
                </mesh>
                {/* Nose Cone */}
                <mesh position={[0, 0.075, 0]}>
                    <coneGeometry args={[0.05, 0.1, 16]} />
                    <meshStandardMaterial color="#94a3b8" roughness={0.3} metalness={0.8} />
                </mesh>
                {/* Tracer Glow */}
                <mesh position={[0, -0.225, 0]}>
                    <cylinderGeometry args={[0.03, 0.01, 0.1]} />
                    <meshBasicMaterial color="#fcd34d" transparent opacity={0.8} />
                </mesh>
             </group>
          </group>
      );
  }

  // Render Mortar Shell (ARC type)
  if (data.type === 'ARC') {
      const shellRef = useRef<THREE.Group>(null);
      
      useLayoutEffect(() => {
          if (!shellRef.current || !data.startPos || !data.targetPos || data.arcHeight === undefined || data.progress === undefined) return;
          
          const start = new THREE.Vector3(...data.startPos);
          const end = new THREE.Vector3(...data.targetPos);
          const t = data.progress;
          
          // Calculate derivative of the parabola at time t
          // P(t) = lerp(start, end, t) + (0, 4*h*t*(1-t), 0)
          // P'(t) = (end - start) + (0, 4*h*(1-2t), 0)
          const derivative = new THREE.Vector3().subVectors(end, start);
          derivative.y = (end.y - start.y) + 4 * data.arcHeight * (1 - 2 * t);
          
          // Look at the direction of movement
          const lookTarget = shellRef.current.position.clone().add(derivative);
          shellRef.current.lookAt(lookTarget);
      }, [data.position, data.progress, data.startPos, data.targetPos, data.arcHeight]);

      return (
        <group position={data.position} ref={shellRef}>
             {/* Shell Model Geometry - Aligned to +Z axis */}
             <group rotation={[Math.PI / 2, 0, 0]}>
                 {/* Body (Scaled up 3x from previous small version) */}
                 <mesh position={[0, -0.0375, 0]}>
                    <cylinderGeometry args={[0.045, 0.045, 0.15]} />
                    <meshStandardMaterial color="#1f2937" roughness={0.4} />
                 </mesh>
                 {/* Nose Cone (Scaled up 3x) */}
                 <mesh position={[0, 0.084375, 0]}>
                    <coneGeometry args={[0.045, 0.09375, 16]} />
                    <meshStandardMaterial color="#374151" />
                 </mesh>
                 {/* Tail Section (Scaled up 3x) */}
                 <mesh position={[0, -0.13125, 0]}>
                     <cylinderGeometry args={[0.0375, 0.03, 0.0375, 8]} />
                     <meshStandardMaterial color="#111827" />
                 </mesh>
                 {/* Fins (Scaled up 3x) */}
                 <mesh position={[0, -0.13125, 0]}>
                     <boxGeometry args={[0.15, 0.05625, 0.0075]} />
                     <meshStandardMaterial color="#000000" />
                 </mesh>
                 <mesh position={[0, -0.13125, 0]} rotation={[0, Math.PI/2, 0]}>
                     <boxGeometry args={[0.15, 0.05625, 0.0075]} />
                     <meshStandardMaterial color="#000000" />
                 </mesh>
                 {/* Engine Glow (Scaled up 3x) */}
                 <mesh position={[0, -0.1575, 0]}>
                     <sphereGeometry args={[0.0225]} />
                     <meshBasicMaterial color="#fbbf24" transparent opacity={0.6} />
                 </mesh>
             </group>
        </group>
      );
  }

  // Standard Direct Bullet (Small yellow sphere)
  return (
    <mesh position={data.position}>
      <sphereGeometry args={[0.08, 8, 8]} />
      <meshStandardMaterial 
        color={COLORS.bullet} 
        emissive={COLORS.bullet} 
        emissiveIntensity={0.5} 
      />
    </mesh>
  );
};

export default Bullet;
