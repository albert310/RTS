
import React, { useMemo } from 'react';
import { COLORS } from '../constants';
import { BuildingEntity } from '../types';

interface MineralNodeProps {
  data?: BuildingEntity;
  position: [number, number, number];
  isGhost?: boolean;
}

const MineralNode: React.FC<MineralNodeProps> = ({ data, position, isGhost = false }) => {
  const opacity = isGhost ? 0.5 : 1;
  const meshProps = isGhost ? { raycast: () => null } : {};

  // Generate random crystal shapes
  const crystals = useMemo(() => {
    const items = [];
    const count = 12; // Increased from 4 to 12 for a richer look
    for (let i = 0; i < count; i++) {
      // Larger scale range: 0.5 to 1.1
      const scale = 0.5 + Math.random() * 0.6;
      
      // Distributed around center
      const radius = Math.random() * 0.7;
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      
      const rotX = (Math.random() - 0.5) * 0.8;
      const rotZ = (Math.random() - 0.5) * 0.8;
      const rotY = Math.random() * Math.PI * 2;
      
      items.push({ 
        position: [x, scale * 0.4, z], 
        scale: [scale * 0.8, scale * 1.2, scale * 0.8], 
        rotation: [rotX, rotY, rotZ] 
      });
    }
    return items;
  }, []);

  return (
    <group position={position}>
      {crystals.map((c, i) => (
        <mesh key={i} position={c.position as [number, number, number]} rotation={c.rotation as [number, number, number]} scale={c.scale as [number, number, number]} {...meshProps}>
          {/* Tetrahedron geometry: Radius, Detail (0) */}
          <tetrahedronGeometry args={[0.5, 0]} />
          <meshStandardMaterial 
            color={COLORS.mineral} 
            roughness={0.2}
            metalness={0.1}
            transparent={isGhost} 
            opacity={opacity} 
            flatShading
          />
        </mesh>
      ))}
    </group>
  );
};

export default MineralNode;
