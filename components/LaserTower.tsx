
import React, { useRef, useState, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line, Billboard } from '@react-three/drei';
import * as THREE from 'three';
import { BuildingEntity, EnemyEntity } from '../types';
import { BUILDINGS, COLORS } from '../constants';

interface LaserTowerProps {
  data?: BuildingEntity; // Optional if used as a ghost
  position: [number, number, number];
  enemies?: EnemyEntity[];
  isGhost?: boolean;
  isPowered?: boolean;
}

const LaserTower: React.FC<LaserTowerProps> = ({ data, position, enemies = [], isGhost = false, isPowered = true }) => {
  const turretRef = useRef<THREE.Group>(null);
  const [target, setTarget] = useState<THREE.Vector3 | null>(null);
  
  // Model Colors
  const baseColor = isGhost ? '#ffffff' : '#4b5563'; // gray-600
  const turretColor = isGhost ? '#ffffff' : '#1f2937'; // gray-800
  const barrelColor = isGhost ? '#ffffff' : '#06b6d4'; // cyan-500
  const opacity = isGhost ? 0.5 : 1;
  
  // Disable raycasting for ghost to allow placement clicks to pass through to grid
  const meshProps = isGhost ? { raycast: () => null } : {};

  useFrame(() => {
    if (isGhost || !turretRef.current) return;

    if (!isPowered) {
        // If power is out, stop tracking (freeze at current or reset?)
        // We can just setTarget(null) to stop drawing laser, and not update lookAt
        setTarget(null);
        return;
    }

    let closestEnemy: EnemyEntity | null = null;
    let minDistSq = Infinity;
    const rangeSq = BUILDINGS.LASER_TOWER.range * BUILDINGS.LASER_TOWER.range;
    const myPos = new THREE.Vector3(position[0], position[1], position[2]);

    // Simple linear search for closest enemy
    enemies.forEach(enemy => {
      const enemyPos = new THREE.Vector3(enemy.position[0], enemy.position[1], enemy.position[2]);
      const distSq = myPos.distanceToSquared(enemyPos);
      if (distSq < rangeSq && distSq < minDistSq) {
        minDistSq = distSq;
        closestEnemy = enemy;
      }
    });

    if (closestEnemy) {
      const enemyPos = new THREE.Vector3(
        (closestEnemy as EnemyEntity).position[0],
        (closestEnemy as EnemyEntity).position[1] + 0.25, 
        (closestEnemy as EnemyEntity).position[2]
      );
      
      setTarget(enemyPos);
      
      // Rotate turret to face enemy (lookAt works in World Space)
      turretRef.current.lookAt(enemyPos);
    } else {
      setTarget(null);
    }
  });

  const laserPoints = useMemo(() => {
    if (!target || isGhost || !isPowered) return null;

    const towerPos = new THREE.Vector3(position[0], position[1], position[2]);
    
    const direction = new THREE.Vector3().subVectors(target, towerPos).normalize();
    const startLocal = new THREE.Vector3(0, 0.6, 0).add(direction.clone().multiplyScalar(0.7));
    const endLocal = new THREE.Vector3().subVectors(target, towerPos);

    return [startLocal, endLocal] as [THREE.Vector3, THREE.Vector3];
  }, [target, position, isGhost, isPowered]);

  // Health Bar Calculation
  const hp = data ? data.hp : 0;
  const maxHp = data ? data.maxHp : 1;
  const hpPct = Math.max(0, hp / maxHp);

  return (
    <group position={position}>
      {/* Base */}
      <mesh position={[0, 0.15, 0]} {...meshProps}>
        <cylinderGeometry args={[0.4, 0.5, 0.3, 6]} />
        <meshStandardMaterial color={baseColor} transparent={isGhost} opacity={opacity} />
      </mesh>

      {/* Rotating Turret Head */}
      <group ref={turretRef} position={[0, 0.4, 0]}>
        {/* Head Sphere */}
        <mesh position={[0, 0.2, 0]} {...meshProps}>
          <sphereGeometry args={[0.35]} />
          <meshStandardMaterial color={turretColor} transparent={isGhost} opacity={opacity} />
        </mesh>
        
        {/* Barrel */}
        <mesh position={[0, 0.2, 0.4]} rotation={[Math.PI / 2, 0, 0]} {...meshProps}>
          <cylinderGeometry args={[0.08, 0.08, 0.6]} />
          <meshStandardMaterial color={barrelColor} transparent={isGhost} opacity={opacity} />
        </mesh>
      </group>

      {/* Laser Beam */}
      {laserPoints && (
        <Line 
            points={laserPoints} 
            color={COLORS.laser} 
            lineWidth={3} 
            transparent 
            opacity={0.7} 
        />
      )}

      {/* Health Bar - Visible only for placed buildings when damaged */}
      {!isGhost && data && data.hp < data.maxHp && (
        <Billboard position={[0, 1.3, 0]}>
            {/* Background / Border (Dark) */}
            <mesh position={[0, 0, -0.01]}>
                <planeGeometry args={[1.04, 0.14]} />
                <meshBasicMaterial color="#111827" />
            </mesh>

            {/* Health Bar Container - Anchored Left */}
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

export default LaserTower;
