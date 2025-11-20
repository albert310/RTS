
import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard } from '@react-three/drei';
import * as THREE from 'three';
import { COLORS, BUILDINGS } from '../constants';
import { BuildingEntity } from '../types';

interface MiningDrillProps {
  data?: BuildingEntity;
  position: [number, number, number];
  isGhost?: boolean;
  isActive?: boolean; // To control animation if we want
  isPowered?: boolean;
}

const MiningDrill: React.FC<MiningDrillProps> = ({ data, position, isGhost = false, isActive = true, isPowered = true }) => {
  const drillRef = useRef<THREE.Mesh>(null);
  const opacity = isGhost ? 0.5 : 1;
  const meshProps = isGhost ? { raycast: () => null } : {};

  useFrame((state, delta) => {
    if (drillRef.current && isActive && isPowered) {
      drillRef.current.rotation.y += delta * 5; // Rotate speed
    }
  });

  // Health Bar Calculation
  const hp = data ? data.hp : 0;
  const maxHp = data ? data.maxHp : 1;
  const hpPct = Math.max(0, hp / maxHp);

  return (
    <group position={position}>
      {/* Base Platform */}
      <mesh position={[0, 0.1, 0]} {...meshProps}>
        <boxGeometry args={[0.8, 0.2, 0.8]} />
        <meshStandardMaterial color="#374151" transparent={isGhost} opacity={opacity} />
      </mesh>

      {/* Drill Support Frame */}
      <mesh position={[0, 0.6, 0]} {...meshProps}>
         <boxGeometry args={[0.6, 0.8, 0.6]} />
         <meshStandardMaterial color="#4b5563" transparent={isGhost} opacity={opacity} />
      </mesh>

      {/* The Drill Bit */}
      <mesh ref={drillRef} position={[0, 0.5, 0]} rotation={[Math.PI, 0, 0]} {...meshProps}>
        {/* Cone pointing down */}
        <coneGeometry args={[0.25, 1.2, 8]} />
        <meshStandardMaterial 
            color={COLORS.drill} 
            roughness={0.6} 
            metalness={0.6} 
            transparent={isGhost} 
            opacity={opacity} 
            flatShading
        />
        {/* Spiral texture hint via wireframe overlay or just structure? Let's add a small ring to make it look mechanical */}
        <mesh position={[0, -0.4, 0]}>
            <torusGeometry args={[0.15, 0.05, 8, 16]} />
            <meshStandardMaterial color="#1f2937" />
        </mesh>
      </mesh>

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

export default MiningDrill;
