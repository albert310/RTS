
import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard } from '@react-three/drei';
import * as THREE from 'three';
import { COLORS } from '../constants';
import { EnemyEntity } from '../types';

interface EnemyProps {
  data: EnemyEntity;
}

const Enemy: React.FC<EnemyProps> = ({ data }) => {
  const hpPct = Math.max(0, data.hp / data.maxHp);
  const isTank = data.enemyType === 'TANK';
  const barWidth = data.isAir || isTank ? 0.8 : 0.5; 
  const barHeight = 0.08;
  const barYOffset = data.isAir ? 0.8 : (isTank ? 1.2 : 0.8);
  
  // Ref for the inner group to handle bouncing animation
  const bodyRef = useRef<THREE.Group>(null);
  const rotorRef = useRef<THREE.Mesh>(null);
  const tailRotorRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    // Ground unit bouncing (Soldier only, tank is heavy)
    if (bodyRef.current && !data.isAir && !isTank) {
      if (data.isMoving) {
          const bounceHeight = 0.2;
          const bounceSpeed = 15;
          const yOffset = Math.abs(Math.sin(state.clock.getElapsedTime() * bounceSpeed)) * bounceHeight;
          bodyRef.current.position.y = yOffset;
      } else {
          bodyRef.current.position.y = 0;
      }
    }

    // Tank rumble (very subtle vibration)
    if (bodyRef.current && isTank && data.isMoving) {
         const rumble = Math.sin(state.clock.getElapsedTime() * 30) * 0.02;
         bodyRef.current.position.y = rumble;
    }

    // Helicopter rotor rotation
    if (data.isAir) {
        if (rotorRef.current) {
            rotorRef.current.rotation.y += 0.4; // High speed rotation
        }
        if (tailRotorRef.current) {
            tailRotorRef.current.rotation.x += 0.4;
        }
        // Slight hover wobble for air units
        if (bodyRef.current) {
             const hover = Math.sin(state.clock.getElapsedTime() * 2) * 0.1;
             bodyRef.current.position.y = hover;
             // Slight tilt forward when moving
             if (data.isMoving) {
                 bodyRef.current.rotation.x = 0.15;
             } else {
                 bodyRef.current.rotation.x = 0;
             }
        }
    }
  });

  const renderSoldier = () => (
    <group ref={bodyRef}>
        {/* Body: Vertical Box */}
        <mesh position={[0, 0.25, 0]}>
          <boxGeometry args={[0.2, 0.5, 0.2]} />
          <meshStandardMaterial color={COLORS.enemy} />
        </mesh>

        {/* Gun: Small cylinder sticking out */}
        <mesh position={[0.15, 0.3, 0.1]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.05, 0.05, 0.4]} />
          <meshStandardMaterial color={COLORS.enemyGun} />
        </mesh>
    </group>
  );

  const renderHelicopter = () => (
    <group ref={bodyRef}>
        {/* Main Cockpit/Body */}
        <mesh position={[0, 0, 0]}>
            <sphereGeometry args={[0.3, 16, 16]} />
            <meshStandardMaterial color={COLORS.helicopterBody} />
        </mesh>
        {/* Tail Boom */}
        <mesh position={[0, 0.1, -0.4]} rotation={[Math.PI/2, 0, 0]}>
            <cylinderGeometry args={[0.05, 0.1, 0.6]} />
            <meshStandardMaterial color={COLORS.helicopterBody} />
        </mesh>
        {/* Vertical Stabilizer */}
        <mesh position={[0, 0.2, -0.7]}>
             <boxGeometry args={[0.05, 0.3, 0.2]} />
             <meshStandardMaterial color={COLORS.helicopterBody} />
        </mesh>
        
        {/* Main Rotor Blade */}
        <mesh ref={rotorRef} position={[0, 0.35, 0]}>
             <boxGeometry args={[1.8, 0.02, 0.15]} />
             <meshStandardMaterial color={COLORS.helicopterRotor} />
        </mesh>
        {/* Rotor Shaft */}
        <mesh position={[0, 0.3, 0]}>
             <cylinderGeometry args={[0.05, 0.05, 0.1]} />
             <meshStandardMaterial color="#374151" />
        </mesh>

        {/* Tail Rotor */}
        <mesh ref={tailRotorRef} position={[0.1, 0.1, -0.7]}>
            <boxGeometry args={[0.02, 0.4, 0.05]} />
            <meshStandardMaterial color={COLORS.helicopterRotor} />
        </mesh>

        {/* Landing Skids */}
        <group position={[0, -0.3, 0]}>
            <mesh position={[0.2, 0, 0]}>
                <boxGeometry args={[0.05, 0.05, 0.6]} />
                <meshStandardMaterial color="#374151" />
            </mesh>
            <mesh position={[-0.2, 0, 0]}>
                <boxGeometry args={[0.05, 0.05, 0.6]} />
                <meshStandardMaterial color="#374151" />
            </mesh>
            {/* Struts */}
            <mesh position={[0.2, 0.15, 0.15]} rotation={[0, 0, -0.3]}>
                <cylinderGeometry args={[0.02, 0.02, 0.3]} />
                <meshStandardMaterial color="#374151" />
            </mesh>
            <mesh position={[-0.2, 0.15, 0.15]} rotation={[0, 0, 0.3]}>
                <cylinderGeometry args={[0.02, 0.02, 0.3]} />
                <meshStandardMaterial color="#374151" />
            </mesh>
        </group>
    </group>
  );

  const renderTank = () => (
      <group ref={bodyRef}>
          {/* Main Chassis */}
          <mesh position={[0, 0.3, 0]}>
              <boxGeometry args={[0.7, 0.3, 1.0]} />
              <meshStandardMaterial color={COLORS.tankBody} />
          </mesh>

          {/* Treads (Left and Right) */}
          <mesh position={[0.4, 0.15, 0]}>
              <boxGeometry args={[0.2, 0.3, 1.1]} />
              <meshStandardMaterial color={COLORS.tankTreads} />
          </mesh>
          <mesh position={[-0.4, 0.15, 0]}>
              <boxGeometry args={[0.2, 0.3, 1.1]} />
              <meshStandardMaterial color={COLORS.tankTreads} />
          </mesh>

          {/* Turret Base */}
          <mesh position={[0, 0.5, 0]}>
               <cylinderGeometry args={[0.25, 0.3, 0.2]} />
               <meshStandardMaterial color={COLORS.tankTurret} />
          </mesh>
          {/* Turret Head */}
          <mesh position={[0, 0.7, 0]}>
              <boxGeometry args={[0.4, 0.3, 0.5]} />
              <meshStandardMaterial color={COLORS.tankTurret} />
          </mesh>
          
          {/* Barrel */}
          <mesh position={[0, 0.7, 0.5]} rotation={[Math.PI/2, 0, 0]}>
               <cylinderGeometry args={[0.06, 0.06, 0.8]} />
               <meshStandardMaterial color="#0f172a" />
          </mesh>
          <mesh position={[0, 0.7, 0.9]} rotation={[Math.PI/2, 0, 0]}>
               <cylinderGeometry args={[0.08, 0.08, 0.15]} />
               <meshStandardMaterial color="#0f172a" />
          </mesh>
      </group>
  );

  return (
    <group position={data.position} rotation={[0, data.rotation || 0, 0]}>
      
      {data.isAir ? renderHelicopter() : (isTank ? renderTank() : renderSoldier())}
      
      {/* Health Bar - Using Billboard to always face camera, only when damaged */}
      {data.hp < data.maxHp && (
          <Billboard position={[0, barYOffset, 0]}>
              <mesh position={[0, 0, -0.01]}>
                <planeGeometry args={[barWidth + 0.04, barHeight + 0.04]} />
                <meshBasicMaterial color="#111827" />
              </mesh>

              <group position={[-barWidth / 2, 0, 0]} scale={[hpPct, 1, 1]}>
                <mesh position={[barWidth / 2, 0, 0]}>
                    <planeGeometry args={[barWidth, barHeight]} />
                    {/* Red health bar for enemies */}
                    <meshBasicMaterial color="#ef4444" toneMapped={false} /> 
                </mesh>
              </group>
          </Billboard>
      )}
    </group>
  );
};

export default Enemy;
