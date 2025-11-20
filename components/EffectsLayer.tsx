
import React, { useRef, useImperativeHandle, forwardRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { EFFECTS_CONFIG } from '../constants';

export interface EffectsLayerHandle {
    triggerExplosion: (position: [number, number, number], withShockwave?: boolean) => void;
}

const EffectsLayer = forwardRef<EffectsLayerHandle, {}>((props, ref) => {
    const sphereMeshRef = useRef<THREE.InstancedMesh>(null);
    const ringMeshRef = useRef<THREE.InstancedMesh>(null);

    // Store active explosions
    // { pos, age, maxAge, hasShockwave }
    const explosions = useRef<{ pos: THREE.Vector3; age: number; maxAge: number; hasShockwave: boolean }[]>([]);
    const dummy = useMemo(() => new THREE.Object3D(), []);
    const color = useMemo(() => new THREE.Color(), []);

    useImperativeHandle(ref, () => ({
        triggerExplosion: (pos: [number, number, number], withShockwave: boolean = true) => {
            if (explosions.current.length < EFFECTS_CONFIG.maxExplosions) {
                explosions.current.push({
                    pos: new THREE.Vector3(...pos),
                    age: 0,
                    maxAge: EFFECTS_CONFIG.explosionDuration, // seconds duration
                    hasShockwave: withShockwave
                });
            }
        }
    }));

    useFrame((state, delta) => {
        if (explosions.current.length === 0) {
             if (sphereMeshRef.current) sphereMeshRef.current.count = 0;
             if (ringMeshRef.current) ringMeshRef.current.count = 0;
             return;
        }

        // Update Ages
        for (let i = explosions.current.length - 1; i >= 0; i--) {
            explosions.current[i].age += delta;
            if (explosions.current[i].age >= explosions.current[i].maxAge) {
                explosions.current.splice(i, 1);
            }
        }

        const count = explosions.current.length;

        // Update Sphere (Fireball)
        if (sphereMeshRef.current) {
            sphereMeshRef.current.count = count;
            explosions.current.forEach((ex, i) => {
                const progress = ex.age / ex.maxAge;
                // Grow quickly then slow down
                // Start at 0.2 scale, grow to 2.5
                const scale = 0.2 + (Math.sin(progress * Math.PI / 2) * 2.5); 
                
                dummy.position.copy(ex.pos);
                dummy.scale.set(scale, scale, scale);
                dummy.rotation.set(0,0,0);
                dummy.updateMatrix();
                sphereMeshRef.current!.setMatrixAt(i, dummy.matrix);

                // Color fade: Yellow -> Orange -> Red -> Dark
                const alpha = 1.0 - Math.pow(progress, 2); // Fade out squared
                
                if (progress < 0.2) color.setHex(0xffffaa); // Bright Yellow/White
                else if (progress < 0.5) color.setHex(0xff8800); // Orange
                else color.setHex(0xff2200); // Red

                // Simulate opacity by darkening the additive color
                color.multiplyScalar(alpha);
                sphereMeshRef.current!.setColorAt(i, color);
            });
            sphereMeshRef.current.instanceMatrix.needsUpdate = true;
            if (sphereMeshRef.current.instanceColor) sphereMeshRef.current.instanceColor.needsUpdate = true;
        }

        // Update Ring (Shockwave)
        if (ringMeshRef.current) {
            ringMeshRef.current.count = count;
            explosions.current.forEach((ex, i) => {
                if (!ex.hasShockwave) {
                    dummy.scale.set(0, 0, 0);
                    dummy.updateMatrix();
                    ringMeshRef.current!.setMatrixAt(i, dummy.matrix);
                    return;
                }

                const progress = ex.age / ex.maxAge;
                // Expands further than fireball, reduced by half
                // Was: 0.5 + (progress * 6.0)
                const scale = 0.25 + (progress * 3.0); 
                
                dummy.position.copy(ex.pos);
                // Keep slightly above ground or align to impact
                dummy.scale.set(scale, scale, scale);
                // Rotate flat to face up
                dummy.rotation.set(-Math.PI / 2, 0, 0); 
                dummy.updateMatrix();
                ringMeshRef.current!.setMatrixAt(i, dummy.matrix);

                const alpha = Math.max(0, 1.0 - progress * 1.2); // Fade out faster
                color.setHex(0xffffff); // White ring
                color.multiplyScalar(alpha * 0.5); // Not too bright
                ringMeshRef.current!.setColorAt(i, color);
            });
            ringMeshRef.current.instanceMatrix.needsUpdate = true;
            if (ringMeshRef.current.instanceColor) ringMeshRef.current.instanceColor.needsUpdate = true;
        }
    });

    return (
        <group>
            {/* Fireball Mesh */}
            <instancedMesh ref={sphereMeshRef} args={[undefined, undefined, EFFECTS_CONFIG.maxExplosions]}>
                <sphereGeometry args={[0.5, 16, 16]} />
                <meshBasicMaterial 
                    toneMapped={false}
                    transparent
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                />
            </instancedMesh>

            {/* Shockwave Mesh */}
            <instancedMesh ref={ringMeshRef} args={[undefined, undefined, EFFECTS_CONFIG.maxExplosions]}>
                 <ringGeometry args={[0.8, 1.0, 32]} />
                 <meshBasicMaterial 
                    toneMapped={false}
                    transparent
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                    side={THREE.DoubleSide}
                />
            </instancedMesh>
        </group>
    );
});

export default EffectsLayer;