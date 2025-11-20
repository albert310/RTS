
import React, { useRef, useState, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard } from '@react-three/drei';
import * as THREE from 'three';
import { BuildingEntity, EnemyEntity } from '../types';
import { BUILDINGS, COLORS } from '../constants';

interface MortarProps {
  data?: BuildingEntity;
  position: [number, number, number];
  enemies?: EnemyEntity[];
  isGhost?: boolean;
  isPowered?: boolean;
}

const Mortar: React.FC<MortarProps> = ({ data, position, enemies = [], isGhost = false, isPowered = true }) => {
  const turretRef = useRef<THREE.Group>(null);
  const barrelPivotRef = useRef<THREE.Group>(null);
  
  const opacity = isGhost ? 0.5 : 1;
  const meshProps = isGhost ? { raycast: () => null } : {};
  
  useFrame(() => {
    if (isGhost || !turretRef.current || !barrelPivotRef.current) return;

    if (!isPowered) return; // Freeze if unpowered

    const rangeSq = BUILDINGS.MORTAR.range * BUILDINGS.MORTAR.range;
    const minRangeSq = BUILDINGS.MORTAR.minRange * BUILDINGS.MORTAR.minRange;
    const myPos = new THREE.Vector3(position[0], position[1], position[2]);

    // Find closest valid enemy
    let targetEnemy: EnemyEntity | null = null;
    let minDistSq = Infinity;

    enemies.forEach(enemy => {
      const enemyPos = new THREE.Vector3(enemy.position[0], enemy.position[1], enemy.position[2]);
      const distSq = myPos.distanceToSquared(enemyPos);
      
      // Check Min and Max Range
      if (distSq >= minRangeSq && distSq <= rangeSq) {
        if (distSq < minDistSq) {
          minDistSq = distSq;
          targetEnemy = enemy;
        }
      }
    });

    if (targetEnemy) {
      const enemyPos = new THREE.Vector3(
        (targetEnemy as EnemyEntity).position[0],
        (targetEnemy as EnemyEntity).position[1], 
        (targetEnemy as EnemyEntity).position[2]
      );
      
      const dist = myPos.distanceTo(enemyPos);

      // 1. Rotate Turret (Y-axis) to face direction
      const lookTarget = new THREE.Vector3(enemyPos.x, turretRef.current.position.y, enemyPos.z);
      turretRef.current.lookAt(lookTarget);

      // 2. Rotate Barrel (X-axis) for elevation
      // Logic must match GameScene logic for consistent visuals.
      
      const minR = BUILDINGS.MORTAR.minRange;
      const maxR = BUILDINGS.MORTAR.range;
      
      // Ratio 0 (at Min Range) -> Ratio 1 (at Max Range)
      const ratio = Math.max(0, Math.min(1, (dist - minR) / (maxR - minR)));
      
      // Close range = Steep Angle (75 deg)
      // Far range = Flat Angle (45 deg)
      const maxAngle = 75 * (Math.PI / 180);
      const minAngle = 45 * (Math.PI / 180);
      
      // Linear interpolation of angle
      const angle = maxAngle - (ratio * (maxAngle - minAngle));

      // Apply rotation. In Three.js Z-forward RH system:
      // Rotating -X tilts "Up" relative to forward Z.
      barrelPivotRef.current.rotation.x = -angle;
      
    } else {
      // Idle animation: rest at 45 degrees or lower
       barrelPivotRef.current.rotation.x = -Math.PI / 4; 
    }
  });

  const hp = data ? data.hp : 0;
  const maxHp = data ? data.maxHp : 1;
  const hpPct = Math.max(0, hp / maxHp);

  return (
    <group position={position}>
      {/* Base Stand - Scaled Down */}
      <mesh position={[0, 0.15, 0]} {...meshProps}>
        <cylinderGeometry args={[0.5, 0.6, 0.3, 8]} />
        <meshStandardMaterial color="#374151" transparent={isGhost} opacity={opacity} />
      </mesh>

      {/* Rotating Turret Mount - Scaled Down */}
      <group ref={turretRef} position={[0, 0.3, 0]}>
         {/* Turret Body */}
         <mesh position={[0, 0.15, 0]} {...meshProps}>
             <boxGeometry args={[0.5, 0.35, 0.6]} />
             <meshStandardMaterial color={COLORS.mortar} transparent={isGhost} opacity={opacity} />
         </mesh>

         {/* Barrel Pivot Point - Centered on the mount */}
         <group ref={barrelPivotRef} position={[0, 0.25, 0]}>
             {/* Barrel Mesh - Shortened and Thinned */}
             {/* 
                Oriented along Z-axis (Forward).
                Length reduced to 0.8 (was 1.2).
                Position Z = 0.4 (half length) so pivot is at the back.
             */}
             <mesh position={[0, 0, 0.4]} rotation={[Math.PI/2, 0, 0]} {...meshProps}>
                 <cylinderGeometry args={[0.12, 0.16, 0.8]} />
                 <meshStandardMaterial color="#1f2937" transparent={isGhost} opacity={opacity} />
                 {/* Muzzle hole */}
                 <mesh position={[0, 0.4, 0]}>
                     <cylinderGeometry args={[0.08, 0.08, 0.05]} />
                     <meshBasicMaterial color="#000000" />
                 </mesh>
             </mesh>
         </group>
      </group>

      {/* Health Bar - Visible only for placed buildings when damaged */}
      {!isGhost && data && data.hp < data.maxHp && (
        <Billboard position={[0, 1.5, 0]}>
            <mesh position={[0, 0, -0.01]}>
                <planeGeometry args={[1.04, 0.14]} />
                <meshBasicMaterial color="#111827" />
            </mesh>
            <group position={[-0.5, 0, 0]} scale={[hpPct, 1, 1]}>
                <mesh position={[0.5, 0, 0]}>
                    <planeGeometry args={[1.0, 0.1]} />
                    <meshBasicMaterial color="#22c55e" toneMapped={false} />
                </mesh>
            </group>
        </Billboard>
      )}
    </group>
  );
};

export default Mortar;
