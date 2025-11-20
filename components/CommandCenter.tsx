
import React, { useRef, useState, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line, Billboard } from '@react-three/drei';
import * as THREE from 'three';
import { BuildingEntity, EnemyEntity } from '../types';
import { BUILDINGS, COLORS } from '../constants';

interface CommandCenterProps {
  data?: BuildingEntity;
  position: [number, number, number];
  enemies?: EnemyEntity[];
  isGhost?: boolean;
}

const CommandCenter: React.FC<CommandCenterProps> = ({ data, position, enemies = [], isGhost = false }) => {
  // We need two independent turret refs
  const turret1Ref = useRef<THREE.Group>(null);
  const turret2Ref = useRef<THREE.Group>(null);
  const radarRef = useRef<THREE.Group>(null);
  
  const [target1, setTarget1] = useState<THREE.Vector3 | null>(null);
  const [target2, setTarget2] = useState<THREE.Vector3 | null>(null);

  const opacity = isGhost ? 0.5 : 1;
  const meshProps = isGhost ? { raycast: () => null } : {};

  // Offset for turrets relative to center
  const t1Offset = useMemo(() => new THREE.Vector3(-0.8, 0.8, 0.5), []);
  const t2Offset = useMemo(() => new THREE.Vector3(0.8, 0.8, -0.5), []);

  useFrame((state, delta) => {
    if (isGhost) return;
    
    // Rotate Radar
    if (radarRef.current) {
        radarRef.current.rotation.y += delta * 2.0;
    }

    const rangeSq = BUILDINGS.COMMAND_CENTER.range * BUILDINGS.COMMAND_CENTER.range;
    const centerPos = new THREE.Vector3(...position);
    
    // Simple Dual Targeting Logic
    // Ideally this should match the GameTickManager logic, but visual approximation is fine.
    // We just find the two closest enemies.
    
    let closest = null;
    let secondClosest = null;
    let dist1 = Infinity;
    let dist2 = Infinity;

    enemies.forEach(enemy => {
        const ePos = new THREE.Vector3(...enemy.position);
        const distSq = centerPos.distanceToSquared(ePos);
        if (distSq < rangeSq) {
            if (distSq < dist1) {
                // Push current closest down to second
                dist2 = dist1;
                secondClosest = closest;
                dist1 = distSq;
                closest = enemy;
            } else if (distSq < dist2) {
                dist2 = distSq;
                secondClosest = enemy;
            }
        }
    });

    // Turret 1 tracks closest
    if (closest && turret1Ref.current) {
        const ePos = new THREE.Vector3(closest.position[0], closest.position[1] + 0.25, closest.position[2]);
        setTarget1(ePos);
        turret1Ref.current.lookAt(ePos);
    } else {
        setTarget1(null);
    }

    // Turret 2 tracks second closest (or closest if only 1 exists)
    const targetEnemy2 = secondClosest || closest;
    if (targetEnemy2 && turret2Ref.current) {
         const ePos = new THREE.Vector3(targetEnemy2.position[0], targetEnemy2.position[1] + 0.25, targetEnemy2.position[2]);
         setTarget2(ePos);
         turret2Ref.current.lookAt(ePos);
    } else {
        setTarget2(null);
    }
  });

  const renderLaser = (turretOffset: THREE.Vector3, target: THREE.Vector3 | null) => {
      if (!target || isGhost) return null;
      
      // Calculate start point in World Space then convert to Local space of the PARENT group
      
      const startLocal = turretOffset.clone().add(new THREE.Vector3(0, 0.4, 0)); // Raise slightly
      const endLocal = new THREE.Vector3().subVectors(target, new THREE.Vector3(...position));
      
      return (
        <Line 
            points={[startLocal, endLocal]} 
            color={COLORS.laser} 
            lineWidth={3} 
            transparent 
            opacity={0.7} 
        />
      );
  };

  const hp = data ? data.hp : 0;
  const maxHp = data ? data.maxHp : 1;
  const hpPct = Math.max(0, hp / maxHp);

  return (
    <group position={position}>
      {/* --- Base Model --- */}
      
      {/* Main Platform (Large Hexagon) */}
      <mesh position={[0, 0.2, 0]} rotation={[0, Math.PI/6, 0]} {...meshProps}>
        <cylinderGeometry args={[1.7, 1.8, 0.4, 6]} />
        <meshStandardMaterial color="#1e293b" transparent={isGhost} opacity={opacity} />
      </mesh>

      {/* Central Hub */}
      <mesh position={[0, 0.8, 0]} {...meshProps}>
        <boxGeometry args={[1.2, 1.0, 1.2]} />
        <meshStandardMaterial color={COLORS.commandCenter} transparent={isGhost} opacity={opacity} />
      </mesh>

      {/* Glowing Core */}
      <mesh position={[0, 1.4, 0]} {...meshProps}>
         <cylinderGeometry args={[0.3, 0.3, 0.2, 8]} />
         <meshBasicMaterial color="#60a5fa" toneMapped={false} transparent={isGhost} opacity={opacity} />
      </mesh>

      {/* Antenna / Radar Base */}
      <mesh position={[0, 1.8, 0]} {...meshProps}>
         <cylinderGeometry args={[0.1, 0.1, 0.8]} />
         <meshStandardMaterial color="#64748b" transparent={isGhost} opacity={opacity} />
      </mesh>

      {/* Rotating Radar Dish */}
      <group ref={radarRef} position={[0, 2.2, 0]}>
         {/* The Dish */}
         <mesh rotation={[0.3, 0, 0]} position={[0, 0.2, 0]} {...meshProps}>
            <cylinderGeometry args={[0.6, 0.1, 0.1, 8]} />
            <meshStandardMaterial color="#94a3b8" side={THREE.DoubleSide} transparent={isGhost} opacity={opacity} />
         </mesh>
         {/* Detail on Dish */}
         <mesh rotation={[0.3, 0, 0]} position={[0, 0.25, 0]} {...meshProps}>
            <cylinderGeometry args={[0.1, 0.1, 0.1, 8]} />
            <meshStandardMaterial color="#cbd5e1" transparent={isGhost} opacity={opacity} />
         </mesh>
      </group>

      {/* --- Turret 1 (Left Front) --- */}
      <group position={t1Offset}>
         {/* Mount */}
         <mesh position={[0, 0, 0]} {...meshProps}>
            <cylinderGeometry args={[0.3, 0.4, 0.2]} />
            <meshStandardMaterial color="#334155" transparent={isGhost} opacity={opacity} />
         </mesh>
         {/* Rotating Head */}
         <group ref={turret1Ref}>
             <mesh position={[0, 0.2, 0]} {...meshProps}>
                <boxGeometry args={[0.3, 0.3, 0.5]} />
                <meshStandardMaterial color="#475569" transparent={isGhost} opacity={opacity} />
             </mesh>
             <mesh position={[0, 0.2, 0.4]} rotation={[Math.PI/2, 0, 0]} {...meshProps}>
                <cylinderGeometry args={[0.05, 0.05, 0.6]} />
                <meshStandardMaterial color={COLORS.laser} transparent={isGhost} opacity={opacity} />
             </mesh>
         </group>
      </group>

      {/* --- Turret 2 (Right Back) --- */}
      <group position={t2Offset}>
         {/* Mount */}
         <mesh position={[0, 0, 0]} {...meshProps}>
            <cylinderGeometry args={[0.3, 0.4, 0.2]} />
            <meshStandardMaterial color="#334155" transparent={isGhost} opacity={opacity} />
         </mesh>
         {/* Rotating Head */}
         <group ref={turret2Ref}>
             <mesh position={[0, 0.2, 0]} {...meshProps}>
                <boxGeometry args={[0.3, 0.3, 0.5]} />
                <meshStandardMaterial color="#475569" transparent={isGhost} opacity={opacity} />
             </mesh>
             <mesh position={[0, 0.2, 0.4]} rotation={[Math.PI/2, 0, 0]} {...meshProps}>
                <cylinderGeometry args={[0.05, 0.05, 0.6]} />
                <meshStandardMaterial color={COLORS.laser} transparent={isGhost} opacity={opacity} />
             </mesh>
         </group>
      </group>

      {/* Lasers */}
      {renderLaser(t1Offset, target1)}
      {renderLaser(t2Offset, target2)}

      {/* Health Bar - Visible only for placed buildings when damaged */}
      {!isGhost && data && data.hp < data.maxHp && (
        <Billboard position={[0, 3.5, 0]}>
            <mesh position={[0, 0, -0.01]}>
                <planeGeometry args={[2.04, 0.24]} />
                <meshBasicMaterial color="#111827" />
            </mesh>
            <group position={[-1.0, 0, 0]} scale={[hpPct, 1, 1]}>
                <mesh position={[1.0, 0, 0]}>
                    <planeGeometry args={[2.0, 0.2]} />
                    <meshBasicMaterial color="#22c55e" toneMapped={false} />
                </mesh>
            </group>
        </Billboard>
      )}
    </group>
  );
};

export default CommandCenter;
