
import React from 'react';

interface RangeIndicatorProps {
  position: [number, number, number];
  range: number;
  minRange?: number;
  color?: string;
}

const RangeIndicator: React.FC<RangeIndicatorProps> = ({ position, range, minRange = 0, color = '#ffffff' }) => {
  if (range <= 0) return null;

  // Ensure inner radius is slightly smaller than outer if they are close, but mostly handle logic
  // If minRange is 0, we want a solid disk (effectively). 
  // ringGeometry(innerRadius, outerRadius, thetaSegments)
  
  const innerR = Math.max(0, minRange);
  const outerR = range;

  return (
    <group position={position}>
      {/* Main Range Area */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.08, 0]}>
        <ringGeometry args={[innerR, outerR, 64]} />
        <meshBasicMaterial color={color} transparent opacity={0.1} depthWrite={false} side={2} />
      </mesh>

      {/* Outer Border */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.1, 0]}>
        <ringGeometry args={[outerR - 0.1, outerR, 64]} />
        <meshBasicMaterial color={color} transparent opacity={0.6} side={2} />
      </mesh>

      {/* Inner Border (Only if minRange > 0) */}
      {innerR > 0 && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.1, 0]}>
             <ringGeometry args={[innerR, innerR + 0.1, 64]} />
             <meshBasicMaterial color={color} transparent opacity={0.4} side={2} />
        </mesh>
      )}
    </group>
  );
};

export default RangeIndicator;
