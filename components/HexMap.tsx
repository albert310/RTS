
import React, { useMemo, useState, useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import { ThreeEvent } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import { generateHexGrid, pixelToHex, hexToPixel } from '../utils/hexMath';
import { HEX_SIZE, COLORS, GRID_RADIUS, BUILDINGS } from '../constants';
import { BuildingType, HexCoordinate } from '../types';
import LaserTower from './LaserTower';
import EnemyBase from './EnemyBase';
import CommandCenter from './CommandCenter';
import MineralNode from './MineralNode';
import MiningDrill from './MiningDrill';
import Mortar from './Mortar';
import MissileTower from './MissileTower';
import RangeIndicator from './RangeIndicator';

interface HexMapProps {
  placementMode?: BuildingType | null;
  onPlaceBuilding?: (hex: HexCoordinate, isShiftHeld: boolean) => void;
  onHoverChange?: (hex: HexCoordinate | null) => void;
}

const HexMap: React.FC<HexMapProps> = ({ placementMode, onPlaceBuilding, onHoverChange }) => {
  // Generate logical grid data
  const hexData = useMemo(() => generateHexGrid(GRID_RADIUS), []);
  
  const [hoveredHex, setHoveredHex] = useState<{q: number, r: number} | null>(null);
  const [cursorPos, setCursorPos] = useState<[number, number, number]>([0, -999, 0]);
  
  // Refs for InstancedMesh
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const objectDummy = useMemo(() => new THREE.Object3D(), []);

  // Update InstancedMesh matrices
  useLayoutEffect(() => {
    if (!meshRef.current) return;
    
    hexData.forEach((hex, i) => {
      objectDummy.position.set(hex.x, 0, hex.z);
      objectDummy.rotation.set(-Math.PI / 2, 0, Math.PI / 6); 
      objectDummy.updateMatrix();
      meshRef.current!.setMatrixAt(i, objectDummy.matrix);
    });
    meshRef.current.instanceMatrix.needsUpdate = true;
  }, [hexData, objectDummy]);

  // Create Deduplicated Grid Lines
  const gridPoints = useMemo(() => {
    const points: THREE.Vector3[] = [];
    const edgeSet = new Set<string>();
    const angles = [0, 60, 120, 180, 240, 300];
    
    hexData.forEach((hex) => {
      for (let i = 0; i < 6; i++) {
        const angleRad = (angles[i] + 30) * (Math.PI / 180);
        const nextAngleRad = (angles[(i + 1) % 6] + 30) * (Math.PI / 180);
        const x1 = hex.x + HEX_SIZE * Math.cos(angleRad);
        const z1 = hex.z + HEX_SIZE * Math.sin(angleRad);
        const x2 = hex.x + HEX_SIZE * Math.cos(nextAngleRad);
        const z2 = hex.z + HEX_SIZE * Math.sin(nextAngleRad);
        
        const p1 = { x: Math.round(x1 * 1000), z: Math.round(z1 * 1000) };
        const p2 = { x: Math.round(x2 * 1000), z: Math.round(z2 * 1000) };

        let key = '';
        if (p1.x < p2.x || (p1.x === p2.x && p1.z < p2.z)) key = `${p1.x},${p1.z}_${p2.x},${p2.z}`;
        else key = `${p2.x},${p2.z}_${p1.x},${p1.z}`;

        if (!edgeSet.has(key)) {
            edgeSet.add(key);
            points.push(new THREE.Vector3(x1, 0.02, z1));
            points.push(new THREE.Vector3(x2, 0.02, z2));
        }
      }
    });
    return points;
  }, [hexData]);

  // Standard Cursor Geometry
  const cursorGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    const r = HEX_SIZE * 0.9;
    for (let i = 0; i < 6; i++) {
        const angleRad = ((i * 60) + 30) * (Math.PI / 180);
        const x = r * Math.cos(angleRad);
        const y = r * Math.sin(angleRad);
        if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
    }
    shape.closePath();
    return new THREE.ShapeGeometry(shape);
  }, []);

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const point = e.point;
    const hexCoords = pixelToHex(point.x, point.z);
    
    if (Math.abs(hexCoords.q) <= GRID_RADIUS && Math.abs(hexCoords.r) <= GRID_RADIUS && Math.abs(hexCoords.q + hexCoords.r) <= GRID_RADIUS) {
        if (!hoveredHex || hoveredHex.q !== hexCoords.q || hoveredHex.r !== hexCoords.r) {
            setHoveredHex(hexCoords);
            const pixelPos = hexToPixel(hexCoords.q, hexCoords.r);
            setCursorPos([pixelPos.x, 0.05, pixelPos.z]);
            document.body.style.cursor = placementMode ? 'crosshair' : 'pointer';
            if (onHoverChange) onHoverChange({ ...hexCoords, s: -hexCoords.q - hexCoords.r });
        }
    } else {
        setHoveredHex(null);
        setCursorPos([0, -999, 0]);
        document.body.style.cursor = 'auto';
        if (onHoverChange) onHoverChange(null);
    }
  };

  const handlePointerOut = () => {
    setHoveredHex(null);
    setCursorPos([0, -999, 0]);
    document.body.style.cursor = 'auto';
    if (onHoverChange) onHoverChange(null);
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (placementMode && hoveredHex && onPlaceBuilding) {
        onPlaceBuilding({ ...hoveredHex, s: -hoveredHex.q - hoveredHex.r }, e.shiftKey);
    }
  };

  const renderGhost = () => {
    if (!placementMode || cursorPos[1] < -50) return null;
    
    const stats = BUILDINGS[placementMode];
    const range = stats.range;
    const minRange = stats.minRange || 0;

    return (
        <group>
            {/* Range Indicator for Ghost */}
            {range > 0 && (
                <RangeIndicator position={cursorPos} range={range} minRange={minRange} color={COLORS.cursor} />
            )}

            {placementMode === 'LASER_TOWER' && <LaserTower position={cursorPos} isGhost={true} />}
            {placementMode === 'ENEMY_BASE' && <EnemyBase position={cursorPos} isGhost={true} />}
            {placementMode === 'COMMAND_CENTER' && <CommandCenter position={cursorPos} isGhost={true} />}
            {placementMode === 'MINERAL_NODE' && <MineralNode position={cursorPos} isGhost={true} />}
            {placementMode === 'MINING_DRILL' && <MiningDrill position={cursorPos} isGhost={true} />}
            {placementMode === 'MORTAR' && <Mortar position={cursorPos} isGhost={true} />}
            {placementMode === 'MISSILE_TOWER' && <MissileTower position={cursorPos} isGhost={true} />}
        </group>
    );
  };

  return (
    <group>
        <instancedMesh 
            ref={meshRef} 
            args={[undefined, undefined, hexData.length]}
            receiveShadow
            onPointerMove={handlePointerMove}
            onPointerOut={handlePointerOut}
            onClick={handleClick}
        >
            <circleGeometry args={[HEX_SIZE, 6]} /> 
            <meshStandardMaterial color={COLORS.ground} roughness={0.9} side={THREE.DoubleSide} />
        </instancedMesh>

        <Line points={gridPoints} color={COLORS.gridLines} lineWidth={2} segments />

        {/* Render Ghost Building */}
        {placementMode ? (
            renderGhost()
        ) : (
            // Show Normal Selection Hex Cursor
            <mesh 
                position={cursorPos} 
                rotation={[-Math.PI / 2, 0, 0]}
                geometry={cursorGeometry}
            >
                <meshBasicMaterial color={COLORS.cursor} transparent opacity={COLORS.cursorOpacity} depthTest={false} />
            </mesh>
        )}
    </group>
  );
};

export default HexMap;
