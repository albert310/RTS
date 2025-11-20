
import React, { useRef } from 'react';
import { Billboard } from '@react-three/drei';
import { BuildingEntity } from '../types';
import { COLORS } from '../constants';

interface EnemyBaseProps {
  data?: BuildingEntity;
  position: [number, number, number];
  isGhost?: boolean;
}

const EnemyBase: React.FC<EnemyBaseProps> = ({ data, position, isGhost = false }) => {
  const opacity = isGhost ? 0.5 : 1;
  
  const meshProps = isGhost ? { raycast: () => null } : {};
  
  // Health Bar Calculation
  const hp = data ? data.hp : 0;
  const maxHp = data ? data.maxHp : 1;
  const hpPct = Math.max(0, hp / maxHp);

  return (
    <group position={position}>
      {/* Base Structure: A dark pyramid */}
      <mesh position={[0, 0.75, 0]} {...meshProps}>
        <coneGeometry args={[0.8, 1.5, 4]} />
        <meshStandardMaterial 
            color={COLORS.enemyBase} 
            transparent={isGhost} 
            opacity={opacity} 
            flatShading
        />
      </mesh>

      {/* Glowing Core */}
      <mesh position={[0, 0.5, 0]} {...meshProps}>
        <octahedronGeometry args={[0.3]} />
        <meshBasicMaterial color="#ef4444" wireframe transparent={isGhost} opacity={opacity} />
      </mesh>

      {/* Health Bar - Visible only for placed buildings when damaged */}
      {!isGhost && data && data.hp < data.maxHp && (
        <Billboard position={[0, 2.0, 0]}>
            {/* Background / Border (Dark) */}
            <mesh position={[0, 0, -0.01]}>
                <planeGeometry args={[1.04, 0.14]} />
                <meshBasicMaterial color="#111827" />
            </mesh>

            {/* Health Bar Container - Anchored Left */}
            <group position={[-0.5, 0, 0]} scale={[hpPct, 1, 1]}>
                <mesh position={[0.5, 0, 0]}>
                    <planeGeometry args={[1.0, 0.1]} />
                    {/* Red health bar for enemies */}
                    <meshBasicMaterial color="#ef4444" toneMapped={false} />
                </mesh>
            </group>
        </Billboard>
      )}
    </group>
  );
};

export default EnemyBase;
