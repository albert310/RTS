
import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard } from '@react-three/drei';
import * as THREE from 'three';
import { BuildingEntity, EnemyEntity } from '../types';
import { BUILDINGS, COLORS } from '../constants';

interface MissileTowerProps {
  data?: BuildingEntity;
  position: [number, number, number];
  enemies?: EnemyEntity[];
  isGhost?: boolean;
  isPowered?: boolean;
}

const MissileTower: React.FC<MissileTowerProps> = ({ data, position, enemies = [], isGhost = false, isPowered = true }) => {
  const turretRef = useRef<THREE.Group>(null);
  const launcherRef = useRef<THREE.Group>(null);
  const opacity = isGhost ? 0.5 : 1;
  const meshProps = isGhost ? { raycast: () => null } : {};

  useFrame(() => {
    if (isGhost || !turretRef.current || !launcherRef.current) return;

    if (!isPowered) return;

    const rangeSq = BUILDINGS.MISSILE_TOWER.range * BUILDINGS.MISSILE_TOWER.range;
    const myPos = new THREE.Vector3(position[0], position[1], position[2]);

    let closestEnemy: EnemyEntity | null = null;
    let minDistSq = Infinity;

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
        (closestEnemy as EnemyEntity).position[1], // Target ground level for yaw
        (closestEnemy as EnemyEntity).position[2]
      );
      
      // 1. Rotate Turret Base (Yaw) to face target
      const lookTarget = new THREE.Vector3(enemyPos.x, turretRef.current.position.y, enemyPos.z);
      turretRef.current.lookAt(lookTarget);

      // 2. Rotate Launcher (Pitch) to 45 degrees up (matches missile initial launch angle)
      // -Math.PI / 4 is 45 degrees upward tilt in standard ThreeJS orientation if Z is forward
      launcherRef.current.rotation.x = -Math.PI / 4; 
    } else {
        // Idle: Level out
        launcherRef.current.rotation.x = 0;
    }
  });

  const hp = data ? data.hp : 0;
  const maxHp = data ? data.maxHp : 1;
  const hpPct = Math.max(0, hp / maxHp);

  // Create 4 missile tubes visual
  const tubes = [-0.2, 0.2].flatMap(x => [-0.2, 0.2].map(z => ({ x, z })));

  return (
    <group position={position}>
      {/* Base */}
      <mesh position={[0, 0.1, 0]} {...meshProps}>
        <boxGeometry args={[0.7, 0.2, 0.7]} />
        <meshStandardMaterial color="#1f2937" transparent={isGhost} opacity={opacity} />
      </mesh>
      
      {/* Turret Mount */}
      <mesh position={[0, 0.3, 0]} {...meshProps}>
        <cylinderGeometry args={[0.3, 0.4, 0.3, 8]} />
        <meshStandardMaterial color="#374151" transparent={isGhost} opacity={opacity} />
      </mesh>

      {/* Rotating Head Base (Yaw) */}
      <group ref={turretRef} position={[0, 0.6, 0]}>
        {/* Rotating Launcher (Pitch) */}
        <group ref={launcherRef}>
            {/* Main Box */}
            <mesh position={[0, 0, -0.1]} {...meshProps}>
                <boxGeometry args={[0.6, 0.4, 0.7]} />
                <meshStandardMaterial color={COLORS.missileTower} transparent={isGhost} opacity={opacity} />
            </mesh>
            
            {/* Missile Tubes */}
            {tubes.map((t, i) => (
                <mesh key={i} position={[t.x, 0.1, t.z - 0.1]} rotation={[Math.PI/2, 0, 0]} {...meshProps}>
                    <cylinderGeometry args={[0.08, 0.08, 0.4]} />
                    <meshStandardMaterial color="#000000" transparent={isGhost} opacity={opacity} />
                    {/* Rocket Tips if loaded? */}
                    <mesh position={[0, 0.2, 0]}>
                        <coneGeometry args={[0.07, 0.1, 8]} />
                        <meshStandardMaterial color={COLORS.missile} transparent={isGhost} opacity={opacity} />
                    </mesh>
                </mesh>
            ))}
        </group>
      </group>

      {/* Health Bar - Visible only for placed buildings when damaged */}
      {!isGhost && data && data.hp < data.maxHp && (
        <Billboard position={[0, 1.6, 0]}>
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

export default MissileTower;
