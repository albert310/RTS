
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Sky, Stars, SoftShadows } from '@react-three/drei';
import * as THREE from 'three';
import HexMap from './HexMap';
import RTSControls from './RTSControls';
import GameUI from './GameUI'; 
import Enemy from './Enemy';
import Bullet from './Bullet';
import LaserTower from './LaserTower';
import EnemyBase from './EnemyBase';
import CommandCenter from './CommandCenter';
import MineralNode from './MineralNode';
import MiningDrill from './MiningDrill';
import Mortar from './Mortar';
import MissileTower from './MissileTower';
import RangeIndicator from './RangeIndicator';
import EffectsLayer, { EffectsLayerHandle } from './EffectsLayer';
import { CAMERA_CONFIG, BUILDINGS, TICK_DURATION, ENEMY_STATS, HELICOPTER_STATS, TANK_STATS, GRID_RADIUS, INITIAL_RESOURCES, TICK_RATE, COLORS, BLACKOUT_DURATION_TICKS, MISSILE_LIFETIME_SECONDS, FLOCKING_CONFIG, GAME_CONFIG } from '../constants';
import { BuildingEntity, BuildingType, EnemyEntity, BulletEntity, HexCoordinate } from '../types';
import { hexToPixel, getOccupiedHexes } from '../utils/hexMath';

interface ResourcesState {
    minerals: { current: number; rate: number };
    energy: { current: number; rate: number };
}

export type EnergyStatus = 'normal' | 'warning' | 'blackout';

// Game Logic Component handling the fixed tick loop
const GameTickManager: React.FC<{
    buildings: BuildingEntity[];
    setBuildings: React.Dispatch<React.SetStateAction<BuildingEntity[]>>;
    enemies: EnemyEntity[];
    setEnemies: React.Dispatch<React.SetStateAction<EnemyEntity[]>>;
    bullets: BulletEntity[];
    setBullets: React.Dispatch<React.SetStateAction<BulletEntity[]>>;
    resourcesRef: React.MutableRefObject<ResourcesState>;
    setResources: React.Dispatch<React.SetStateAction<ResourcesState>>;
    buildingPlacementQueue: React.MutableRefObject<{building: BuildingEntity, removeId?: string}[]>;
    setEnergyStatus: React.Dispatch<React.SetStateAction<EnergyStatus>>;
    onExplosion?: (position: [number, number, number], type: 'missile' | 'mortar') => void;
}> = ({ buildings, setBuildings, enemies, setEnemies, bullets, setBullets, resourcesRef, setResources, buildingPlacementQueue, setEnergyStatus, onExplosion }) => {
    
    // State Refs
    const enemiesRef = useRef(enemies);
    const buildingsRef = useRef(buildings);
    const bulletsRef = useRef(bullets);
    
    // Blackout State
    const blackoutTimerRef = useRef(0);

    useEffect(() => { enemiesRef.current = enemies; }, [enemies]);
    useEffect(() => { buildingsRef.current = buildings; }, [buildings]);
    useEffect(() => { bulletsRef.current = bullets; }, [bullets]);

    // Logic State
    const currentTickRef = useRef(0);
    const accumulatorRef = useRef(0);
    const lastTowerFireTickRef = useRef<{[id: string]: number}>({});
    const lastBaseSpawnTickRef = useRef<{[id: string]: number}>({});
    const lastBaseHeliSpawnTickRef = useRef<{[id: string]: number}>({}); 
    const lastBaseTankSpawnTickRef = useRef<{[id: string]: number}>({}); // New ref for Tank
    const lastCCFireTickRef = useRef<{[id: string]: {t1: number, t2: number}}>({});
    const lastEnemyAttackTickRef = useRef<{[id: string]: number}>({});

    // Smoothing Ref for UI Rate
    const smoothEnergyRateRef = useRef(0);
    const smoothMineralRateRef = useRef(0);

    useFrame((state, delta) => {
        accumulatorRef.current += delta;
        if (accumulatorRef.current > 0.25) accumulatorRef.current = 0.25;

        let stateChanged = false;
        let activeEnemies = [...enemiesRef.current];
        let activeBuildings = [...buildingsRef.current];
        let activeBullets = [...bulletsRef.current];
        
        // Process Placement Queue: Add new buildings safely at start of frame processing
        if (buildingPlacementQueue.current.length > 0) {
            buildingPlacementQueue.current.forEach(item => {
                if (item.removeId) {
                    activeBuildings = activeBuildings.filter(b => b.id !== item.removeId);
                }
                activeBuildings.push(item.building);
            });
            buildingPlacementQueue.current = [];
            stateChanged = true;
        }
        
        // Accumulate resources in local variables during the sub-steps
        // Initialize with current ref values
        let currentEnergy = resourcesRef.current.energy.current;
        
        let frameEnergyDelta = 0;
        let frameMineralDelta = 0;
        let isBlackoutFrame = false;

        while (accumulatorRef.current >= TICK_DURATION) {
            accumulatorRef.current -= TICK_DURATION;
            currentTickRef.current++;
            const currentTick = currentTickRef.current;

            stateChanged = true; 
            
            let tickEnergyDelta = 0;
            let tickMineralDelta = 0;

            // Handle Blackout Timer
            if (blackoutTimerRef.current > 0) {
                blackoutTimerRef.current--;
                isBlackoutFrame = true;
            } else {
                isBlackoutFrame = false;
            }

            // 1. Building Logic
            activeBuildings.forEach(b => {
                if (b.hp <= 0) return;

                // If Blackout, only process non-electrical updates
                const isElectrical = b.type === 'LASER_TOWER' || b.type === 'MINING_DRILL' || b.type === 'MORTAR' || b.type === 'MISSILE_TOWER';
                
                if (isBlackoutFrame && isElectrical) {
                    return; // Skip logic for this building (it's tripped)
                }

                const lastFireTick = lastTowerFireTickRef.current[b.id] || -999;
                let isActive = false;

                // A. Laser Tower
                if (b.type === 'LASER_TOWER') {
                    const stats = BUILDINGS.LASER_TOWER;
                    const towerPos = new THREE.Vector3(...b.position);
                    let hasTarget = false;
                    
                    for (const e of activeEnemies) {
                        if (e.hp <= 0) continue;
                        if (towerPos.distanceToSquared(new THREE.Vector3(...e.position)) <= stats.range * stats.range) {
                            hasTarget = true;
                            break;
                        }
                    }
                    
                    if (currentTick - lastFireTick >= stats.cooldownTicks && hasTarget) {
                        let targetIndex = -1;
                        let minDistSq = stats.range * stats.range;

                        activeEnemies.forEach((e, i) => {
                            if (e.hp <= 0) return; 
                            const distSq = towerPos.distanceToSquared(new THREE.Vector3(...e.position));
                            if (distSq < minDistSq) {
                                minDistSq = distSq;
                                targetIndex = i;
                            }
                        });

                        if (targetIndex !== -1) {
                            const requiredEnergy = stats.energyActive * TICK_DURATION;
                            if (currentEnergy + tickEnergyDelta >= requiredEnergy) {
                                isActive = true;
                                const target = activeEnemies[targetIndex];
                                activeEnemies[targetIndex] = { ...target, hp: target.hp - stats.damage };
                                lastTowerFireTickRef.current[b.id] = currentTick;
                            }
                        }
                    }
                    const consumptionPerSec = isActive ? stats.energyActive : stats.energyIdle;
                    tickEnergyDelta -= consumptionPerSec * TICK_DURATION;
                }
                // B. Command Center
                else if (b.type === 'COMMAND_CENTER') {
                    const stats = BUILDINGS.COMMAND_CENTER;
                    if ((stats.energyProduction || 0) > 0) {
                        tickEnergyDelta += stats.energyProduction! * TICK_DURATION;
                    }

                    if (!lastCCFireTickRef.current[b.id]) {
                        lastCCFireTickRef.current[b.id] = { t1: -999, t2: -999 };
                    }
                    const fireState = lastCCFireTickRef.current[b.id];
                    
                    const centerPos = new THREE.Vector3(...b.position);
                    let closestIdx = -1;
                    let secondClosestIdx = -1;
                    let dist1 = Infinity;
                    let dist2 = Infinity;
                    const rangeSq = stats.range * stats.range;

                    activeEnemies.forEach((e, i) => {
                        if (e.hp <= 0) return;
                        const distSq = centerPos.distanceToSquared(new THREE.Vector3(...e.position));
                        if (distSq < rangeSq) {
                            if (distSq < dist1) {
                                dist2 = dist1;
                                secondClosestIdx = closestIdx;
                                dist1 = distSq;
                                closestIdx = i;
                            } else if (distSq < dist2) {
                                dist2 = distSq;
                                secondClosestIdx = i;
                            }
                        }
                    });

                    if (currentTick - fireState.t1 >= stats.cooldownTicks && closestIdx !== -1) {
                        const target = activeEnemies[closestIdx];
                        activeEnemies[closestIdx] = { ...target, hp: target.hp - stats.damage };
                        fireState.t1 = currentTick;
                    }

                    const target2Idx = secondClosestIdx !== -1 ? secondClosestIdx : closestIdx;
                    if (currentTick - fireState.t2 >= stats.cooldownTicks && target2Idx !== -1) {
                        const target = activeEnemies[target2Idx];
                        if (target.hp > 0) {
                             activeEnemies[target2Idx] = { ...target, hp: target.hp - stats.damage };
                             fireState.t2 = currentTick;
                        }
                    }
                }
                // C. Mining Drill
                else if (b.type === 'MINING_DRILL') {
                    const stats = BUILDINGS.MINING_DRILL;
                    const energyCost = stats.energyConsumption * TICK_DURATION;
                    tickEnergyDelta -= energyCost;
                    tickMineralDelta += stats.mineralProduction * TICK_DURATION;
                }
                // D. Mortar
                else if (b.type === 'MORTAR') {
                    const stats = BUILDINGS.MORTAR;
                    const mortarPos = new THREE.Vector3(...b.position);
                    const rangeSq = stats.range * stats.range;
                    const minRangeSq = stats.minRange * stats.minRange;

                    let hasTarget = false;
                    for (const e of activeEnemies) {
                        if (e.hp <= 0) continue;
                        if (e.isAir) continue; // Mortar cannot target air units
                        const d2 = mortarPos.distanceToSquared(new THREE.Vector3(...e.position));
                        if (d2 >= minRangeSq && d2 <= rangeSq) {
                            hasTarget = true;
                            break;
                        }
                    }

                    if (currentTick - lastFireTick >= stats.cooldownTicks && hasTarget) {
                        let targetIndex = -1;
                        let minDistSq = Infinity;

                        activeEnemies.forEach((e, i) => {
                            if (e.hp <= 0 || e.isAir) return; // Skip air
                            const distSq = mortarPos.distanceToSquared(new THREE.Vector3(...e.position));
                            if (distSq >= minRangeSq && distSq <= rangeSq) {
                                if (distSq < minDistSq) {
                                    minDistSq = distSq;
                                    targetIndex = i;
                                }
                            }
                        });

                        if (targetIndex !== -1) {
                            const required = stats.energyActive * TICK_DURATION;
                            if (currentEnergy + tickEnergyDelta >= required) {
                                isActive = true;
                                const target = activeEnemies[targetIndex];
                                const dist = Math.sqrt(minDistSq);
                                
                                const minR = stats.minRange;
                                const maxR = stats.range;
                                const ratio = Math.max(0, Math.min(1, (dist - minR) / (maxR - minR)));
                                
                                const maxAngle = 75 * (Math.PI / 180); 
                                const minAngle = 45 * (Math.PI / 180); 
                                const angle = maxAngle - (ratio * (maxAngle - minAngle));
                                const arcHeight = (dist * Math.tan(angle)) / 4;

                                const startHeight = 1.2; 
                                const startPos = new THREE.Vector3(b.position[0], b.position[1] + startHeight, b.position[2]);

                                activeBullets.push({
                                    id: `shell_${b.id}_${currentTick}`,
                                    type: 'ARC',
                                    position: [startPos.x, startPos.y, startPos.z],
                                    startPos: [startPos.x, startPos.y, startPos.z],
                                    targetPos: [...target.position],
                                    damage: stats.damage,
                                    speed: 4.0, // Slower 
                                    arcHeight: arcHeight,
                                    progress: 0,
                                    aoeRadius: stats.aoeRadius
                                });

                                lastTowerFireTickRef.current[b.id] = currentTick;
                            }
                        }
                    }
                    const consumptionPerSec = isActive ? stats.energyActive : stats.energyIdle;
                    tickEnergyDelta -= consumptionPerSec * TICK_DURATION;
                }
                // E. Missile Tower
                else if (b.type === 'MISSILE_TOWER') {
                    const stats = BUILDINGS.MISSILE_TOWER;
                    const towerPos = new THREE.Vector3(...b.position);
                    const rangeSq = stats.range * stats.range;

                    let hasTarget = false;
                    let targetIndex = -1;
                    
                    // Missile Tower Priority: Air > Ground
                    // 1. Find all valid targets in range
                    const validTargets: { idx: number, distSq: number, isAir: boolean }[] = [];
                    activeEnemies.forEach((e, i) => {
                        if (e.hp <= 0) return;
                        const distSq = towerPos.distanceToSquared(new THREE.Vector3(...e.position));
                        if (distSq <= rangeSq) {
                            validTargets.push({ idx: i, distSq, isAir: e.isAir });
                        }
                    });

                    if (validTargets.length > 0) {
                        hasTarget = true;
                        
                        // Filter for air first
                        const airTargets = validTargets.filter(t => t.isAir);
                        
                        if (airTargets.length > 0) {
                            // Pick closest air target
                            airTargets.sort((a, b) => a.distSq - b.distSq);
                            targetIndex = airTargets[0].idx;
                        } else {
                            // Pick closest ground target
                            validTargets.sort((a, b) => a.distSq - b.distSq);
                            targetIndex = validTargets[0].idx;
                        }
                    }

                    if (currentTick - lastFireTick >= stats.cooldownTicks && hasTarget && targetIndex !== -1) {
                         const required = stats.energyActive * TICK_DURATION;
                         if (currentEnergy + tickEnergyDelta >= required) {
                             isActive = true;
                             const target = activeEnemies[targetIndex];
                             
                             // Spawn Missile
                             const startPos = new THREE.Vector3(...b.position).add(new THREE.Vector3(0, 1.5, 0));
                             const targetPos = new THREE.Vector3(...target.position);
                             const dir = new THREE.Vector3().subVectors(targetPos, startPos).normalize();
                             const initialVel = dir.add(new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar(stats.bulletSpeed * TICK_DURATION);

                             activeBullets.push({
                                 id: `msl_${b.id}_${currentTick}`,
                                 type: 'MISSILE',
                                 position: [startPos.x, startPos.y, startPos.z],
                                 targetId: target.id,
                                 targetPos: [...target.position],
                                 damage: stats.damage,
                                 speed: stats.bulletSpeed,
                                 aoeRadius: stats.aoeRadius,
                                 velocity: [initialVel.x, initialVel.y, initialVel.z],
                                 createdAtTick: currentTick
                             });

                             lastTowerFireTickRef.current[b.id] = currentTick;
                         }
                    }
                    const consumptionPerSec = isActive ? stats.energyActive : stats.energyIdle;
                    tickEnergyDelta -= consumptionPerSec * TICK_DURATION;
                }
                // F. Enemy Base
                else if (b.type === 'ENEMY_BASE') {
                    const stats = BUILDINGS.ENEMY_BASE;
                    
                    // Spawn Soldier Logic
                    if (lastBaseSpawnTickRef.current[b.id] === undefined) {
                        lastBaseSpawnTickRef.current[b.id] = currentTick;
                    }
                    if (currentTick - lastBaseSpawnTickRef.current[b.id] >= stats.cooldownTicks) {
                        const spawnPos: [number, number, number] = [b.position[0], b.position[1], b.position[2]];
                        const newEnemy: EnemyEntity = {
                            id: `e_base_${b.id}_${currentTick}`,
                            enemyType: 'SOLDIER',
                            isAir: false,
                            position: spawnPos, 
                            spawnPosition: spawnPos,
                            hp: ENEMY_STATS.maxHp,
                            maxHp: ENEMY_STATS.maxHp,
                            isMoving: false,
                            rotation: 0,
                            waitTicks: 0
                        };
                        activeEnemies.push(newEnemy);
                        lastBaseSpawnTickRef.current[b.id] = currentTick;
                    }

                    // Spawn Helicopter Logic
                    if (lastBaseHeliSpawnTickRef.current[b.id] === undefined) {
                        lastBaseHeliSpawnTickRef.current[b.id] = currentTick;
                    }
                    const heliInterval = stats.heliSpawnTicks || 60;
                    if (currentTick - lastBaseHeliSpawnTickRef.current[b.id] >= heliInterval) {
                         const spawnPos: [number, number, number] = [b.position[0], 2.5, b.position[2]]; // Spawn in air
                         const newHeli: EnemyEntity = {
                            id: `e_heli_${b.id}_${currentTick}`,
                            enemyType: 'HELICOPTER',
                            isAir: true,
                            position: spawnPos,
                            spawnPosition: spawnPos,
                            hp: HELICOPTER_STATS.maxHp,
                            maxHp: HELICOPTER_STATS.maxHp,
                            isMoving: false,
                            rotation: 0,
                            waitTicks: 0
                         };
                         activeEnemies.push(newHeli);
                         lastBaseHeliSpawnTickRef.current[b.id] = currentTick;
                    }

                    // Spawn Tank Logic
                    if (lastBaseTankSpawnTickRef.current[b.id] === undefined) {
                        lastBaseTankSpawnTickRef.current[b.id] = currentTick;
                    }
                    const tankInterval = stats.tankSpawnTicks || 200;
                    if (currentTick - lastBaseTankSpawnTickRef.current[b.id] >= tankInterval) {
                        const spawnPos: [number, number, number] = [b.position[0], b.position[1], b.position[2]];
                        const newTank: EnemyEntity = {
                            id: `e_tank_${b.id}_${currentTick}`,
                            enemyType: 'TANK',
                            isAir: false,
                            position: spawnPos,
                            spawnPosition: spawnPos,
                            hp: TANK_STATS.maxHp,
                            maxHp: TANK_STATS.maxHp,
                            isMoving: false,
                            rotation: 0,
                            waitTicks: 0
                        };
                        activeEnemies.push(newTank);
                        lastBaseTankSpawnTickRef.current[b.id] = currentTick;
                    }
                }
            });

            // 2. Enemy Logic
            activeEnemies.forEach((e, idx) => {
                if (e.hp <= 0) return;
                const enemyPos = new THREE.Vector3(...e.position);
                let closestBuilding: BuildingEntity | null = null;
                let minBuildDistSq = Infinity;

                // Determine stats based on type
                let unitStats;
                if (e.enemyType === 'HELICOPTER') unitStats = HELICOPTER_STATS;
                else if (e.enemyType === 'TANK') unitStats = TANK_STATS;
                else unitStats = ENEMY_STATS;

                const flightHeight = e.isAir ? 2.5 : 0;

                activeBuildings.forEach(b => {
                    if (b.hp <= 0 || b.faction === 'ENEMY' || b.faction === 'NEUTRAL' || b.type === 'MINERAL_NODE') return;
                    const bPos = new THREE.Vector3(...b.position);
                    // Ground units calculate distance in 2D (XZ), Air units in 3D usually but standard behavior matches
                    const distSq = enemyPos.distanceToSquared(bPos);
                    if (distSq < minBuildDistSq) {
                        minBuildDistSq = distSq;
                        closestBuilding = b;
                    }
                });

                if (closestBuilding) {
                    // Check attack range
                    const dist = Math.sqrt(minBuildDistSq);
                    const targetRadius = closestBuilding.type === 'COMMAND_CENTER' ? 1.5 : 0; 
                    
                    if (dist <= unitStats.range + targetRadius) {
                        // Attacking State
                        // Face the target
                        const buildingPos = new THREE.Vector3(...closestBuilding.position);
                        const dirToTarget = new THREE.Vector3().subVectors(buildingPos, enemyPos);
                        dirToTarget.y = 0; // Keep horizontal
                        let rotation = e.rotation || 0;
                        if (dirToTarget.lengthSq() > 0.001) {
                            dirToTarget.normalize();
                            rotation = Math.atan2(dirToTarget.x, dirToTarget.z);
                        }

                        activeEnemies[idx] = { 
                            ...e, 
                            isMoving: false,
                            rotation: rotation,
                            patrolTarget: undefined, 
                            waitTicks: 0 
                        };

                        const lastAttack = lastEnemyAttackTickRef.current[e.id] || -999;
                        if (currentTick - lastAttack >= unitStats.attackCooldownTicks) {
                            lastEnemyAttackTickRef.current[e.id] = currentTick;
                            activeBullets.push({
                                id: `bul_${currentTick}_${e.id}`,
                                type: e.enemyType === 'TANK' ? 'TANK_SHELL' : 'DIRECT',
                                position: [...e.position],
                                targetId: closestBuilding.id,
                                damage: unitStats.damage,
                                speed: unitStats.bulletSpeed
                            });
                        }
                    } else {
                        // Moving State - Apply Flocking
                        
                        // 1. Goal Vector (Towards building)
                        const buildingPos = new THREE.Vector3(...closestBuilding.position);
                        const goalVector = new THREE.Vector3().subVectors(buildingPos, enemyPos).normalize();

                        // 2. Flocking Vectors
                        const separation = new THREE.Vector3();
                        const cohesion = new THREE.Vector3();
                        let neighborCount = 0;

                        const viewRadiusSq = FLOCKING_CONFIG.viewRadius * FLOCKING_CONFIG.viewRadius;
                        const sepRadiusSq = FLOCKING_CONFIG.separationRadius * FLOCKING_CONFIG.separationRadius;

                        activeEnemies.forEach((other) => {
                             if (other.id === e.id || other.hp <= 0) return;
                             const otherPos = new THREE.Vector3(...other.position);
                             const d2 = enemyPos.distanceToSquared(otherPos);

                             if (d2 < viewRadiusSq) {
                                 neighborCount++;
                                 
                                 cohesion.add(otherPos);

                                 if (d2 < sepRadiusSq) {
                                     const push = new THREE.Vector3().subVectors(enemyPos, otherPos);
                                     const dist = Math.sqrt(d2) || 0.01;
                                     push.normalize().divideScalar(dist); 
                                     separation.add(push);
                                 }
                             }
                        });

                        if (neighborCount > 0) {
                             cohesion.divideScalar(neighborCount).sub(enemyPos).normalize();
                        }

                        // 3. Combine Forces
                        const moveDirection = new THREE.Vector3()
                             .add(goalVector.multiplyScalar(FLOCKING_CONFIG.goalWeight))
                             .add(separation.multiplyScalar(FLOCKING_CONFIG.separationWeight))
                             .add(cohesion.multiplyScalar(FLOCKING_CONFIG.cohesionWeight))
                             .normalize();
                        
                        // 4. Apply Movement
                        // Ensure we stay on correct height plane
                        moveDirection.y = 0;
                        if (moveDirection.lengthSq() > 0) moveDirection.normalize();

                        const moveDist = unitStats.speed * TICK_DURATION;
                        const newPos = enemyPos.add(moveDirection.multiplyScalar(moveDist));
                        
                        // Calculate Rotation
                        let rotation = e.rotation || 0;
                        if (moveDirection.lengthSq() > 0.001) {
                            rotation = Math.atan2(moveDirection.x, moveDirection.z);
                        }

                        // Enforce height
                        activeEnemies[idx] = { 
                            ...e, 
                            position: [newPos.x, flightHeight, newPos.z], 
                            isMoving: true, 
                            rotation: rotation,
                            patrolTarget: undefined, 
                            waitTicks: 0 
                        };
                    }
                } else {
                    // No building target found - Idle/Patrol Logic
                    const currentWait = e.waitTicks || 0;
                    if (currentWait > 0) {
                        activeEnemies[idx] = { ...e, waitTicks: currentWait - 1, isMoving: false };
                    } else if (e.patrolTarget) {
                        const targetPos = new THREE.Vector3(...e.patrolTarget);
                        // Adjust patrol target y for air units
                        targetPos.y = flightHeight;

                        const goalVector = new THREE.Vector3().subVectors(targetPos, enemyPos).normalize();
                        
                        const separation = new THREE.Vector3();
                        const sepRadiusSq = FLOCKING_CONFIG.separationRadius * FLOCKING_CONFIG.separationRadius;
                        
                        activeEnemies.forEach((other) => {
                             if (other.id === e.id || other.hp <= 0) return;
                             const otherPos = new THREE.Vector3(...other.position);
                             const d2 = enemyPos.distanceToSquared(otherPos);
                             if (d2 < sepRadiusSq) {
                                 const push = new THREE.Vector3().subVectors(enemyPos, otherPos);
                                 const dist = Math.sqrt(d2) || 0.01;
                                 push.normalize().divideScalar(dist); 
                                 separation.add(push);
                             }
                        });

                        const moveDirection = new THREE.Vector3()
                             .add(goalVector.multiplyScalar(1.0))
                             .add(separation.multiplyScalar(FLOCKING_CONFIG.separationWeight)) 
                             .normalize();
                        
                        moveDirection.y = 0;
                        if (moveDirection.lengthSq() > 0) moveDirection.normalize();

                        const moveDist = unitStats.speed * TICK_DURATION;
                        const distToTarget = new THREE.Vector3(enemyPos.x, flightHeight, enemyPos.z).distanceTo(new THREE.Vector3(targetPos.x, flightHeight, targetPos.z));

                        // Calculate Rotation
                        let rotation = e.rotation || 0;
                        if (moveDirection.lengthSq() > 0.001) {
                            rotation = Math.atan2(moveDirection.x, moveDirection.z);
                        }

                        if (distToTarget <= moveDist) {
                            const randomWait = Math.floor(Math.random() * 40) + 20;
                            activeEnemies[idx] = { 
                                ...e, 
                                position: [e.patrolTarget[0], flightHeight, e.patrolTarget[2]], 
                                patrolTarget: undefined, 
                                waitTicks: randomWait, 
                                isMoving: false,
                                rotation: rotation
                            };
                        } else {
                            const newPos = enemyPos.add(moveDirection.multiplyScalar(moveDist));
                            activeEnemies[idx] = { 
                                ...e, 
                                position: [newPos.x, flightHeight, newPos.z], 
                                isMoving: true,
                                rotation: rotation
                            };
                        }
                    } else {
                        const patrolRadius = GAME_CONFIG.patrolRadius; 
                        const spawnPos = new THREE.Vector3(...e.spawnPosition);
                        const angle = Math.random() * Math.PI * 2;
                        const r = Math.sqrt(Math.random()) * patrolRadius;
                        const tx = spawnPos.x + Math.cos(angle) * r;
                        const tz = spawnPos.z + Math.sin(angle) * r;
                        activeEnemies[idx] = { ...e, patrolTarget: [tx, flightHeight, tz], isMoving: true };
                    }
                }
            });

            // 3. Bullet Logic
            const remainingBullets: BulletEntity[] = [];
            
            activeBullets.forEach(bul => {
                if (bul.type === 'DIRECT' || bul.type === 'TANK_SHELL') {
                    // Standard Direct Fire Logic
                    const target = activeBuildings.find(b => b.id === bul.targetId);
                    if (!target || target.hp <= 0) return;
                    const bulPos = new THREE.Vector3(...bul.position);
                    const targetPos = new THREE.Vector3(target.position[0], target.position[1] + 0.5, target.position[2]);
                    const dist = bulPos.distanceTo(targetPos);
                    const moveDist = bul.speed * TICK_DURATION;
                    if (dist <= moveDist) {
                        const bIndex = activeBuildings.findIndex(b => b.id === target.id);
                        if (bIndex !== -1) {
                            activeBuildings[bIndex] = { ...activeBuildings[bIndex], hp: activeBuildings[bIndex].hp - bul.damage };
                            
                            // Trigger explosion for TANK_SHELL
                            if (bul.type === 'TANK_SHELL' && onExplosion) {
                                onExplosion([targetPos.x, targetPos.y, targetPos.z], 'missile');
                            }
                        }
                    } else {
                        const dir = new THREE.Vector3().subVectors(targetPos, bulPos).normalize();
                        const newPos = bulPos.add(dir.multiplyScalar(moveDist));
                        // Store velocity/direction so renderer can orient the shell
                        remainingBullets.push({ 
                            ...bul, 
                            position: [newPos.x, newPos.y, newPos.z],
                            velocity: [dir.x, dir.y, dir.z]
                        });
                    }
                } else if (bul.type === 'ARC') {
                    // Parabolic Arc Logic
                    if (!bul.startPos || !bul.targetPos || bul.progress === undefined || bul.arcHeight === undefined) return;

                    const speed = 1.0 / bul.speed; // Inverse duration
                    let nextProgress = bul.progress + (speed * TICK_DURATION);
                    
                    if (nextProgress >= 1.0) {
                        // Impact
                        const impactPos = new THREE.Vector3(...bul.targetPos);
                        const radiusSq = (bul.aoeRadius || 0) * (bul.aoeRadius || 0);
                        
                        // AOE Damage to Enemies
                        activeEnemies.forEach((e, idx) => {
                            if (e.hp <= 0) return;
                            if (e.isAir) return; // Mortar AOE does not hit air
                            const ePos = new THREE.Vector3(...e.position);
                            if (impactPos.distanceToSquared(ePos) <= radiusSq) {
                                activeEnemies[idx] = { ...e, hp: e.hp - bul.damage };
                            }
                        });
                        
                        if (onExplosion) {
                             onExplosion([impactPos.x, impactPos.y, impactPos.z], 'mortar');
                        }
                    } else {
                        // Move
                        const start = new THREE.Vector3(...bul.startPos);
                        const end = new THREE.Vector3(...bul.targetPos);
                        
                        const currentPos = new THREE.Vector3().lerpVectors(start, end, nextProgress);
                        currentPos.y = start.y + (end.y - start.y) * nextProgress + (4 * bul.arcHeight * nextProgress * (1 - nextProgress));

                        remainingBullets.push({ ...bul, progress: nextProgress, position: [currentPos.x, currentPos.y, currentPos.z] });
                    }
                } else if (bul.type === 'MISSILE') {
                    // Missile Logic
                    const age = currentTick - (bul.createdAtTick || 0);
                    if (age > MISSILE_LIFETIME_SECONDS * TICK_RATE) {
                        return; 
                    }

                    const currentPos = new THREE.Vector3(...bul.position);
                    let velocity = new THREE.Vector3(...(bul.velocity || [0, 1, 0]));
                    
                    let targetEntity = activeEnemies.find(e => e.id === bul.targetId);
                    
                    if (!targetEntity || targetEntity.hp <= 0) {
                        // Retarget Logic
                        let bestTarget: EnemyEntity | null = null;
                        let bestDistSq = Infinity;
                        const searchRangeSq = GAME_CONFIG.missileSearchRadius * GAME_CONFIG.missileSearchRadius; 

                        // Filter valid targets in search range
                        const potentialTargets = activeEnemies.filter(e => {
                             if (e.hp <= 0) return false;
                             return currentPos.distanceToSquared(new THREE.Vector3(...e.position)) < searchRangeSq;
                        });

                        if (potentialTargets.length > 0) {
                             // Prioritize Air for retargeting too
                             const airTargets = potentialTargets.filter(t => t.isAir);
                             if (airTargets.length > 0) {
                                 // Find closest air
                                 airTargets.forEach(e => {
                                     const d2 = currentPos.distanceToSquared(new THREE.Vector3(...e.position));
                                     if (d2 < bestDistSq) {
                                         bestDistSq = d2;
                                         bestTarget = e;
                                     }
                                 });
                             } else {
                                 // Find closest ground
                                 potentialTargets.forEach(e => {
                                     const d2 = currentPos.distanceToSquared(new THREE.Vector3(...e.position));
                                     if (d2 < bestDistSq) {
                                         bestDistSq = d2;
                                         bestTarget = e;
                                     }
                                 });
                             }
                        }
                        
                        if (bestTarget) {
                            targetEntity = bestTarget;
                            bul.targetId = bestTarget.id;
                        }
                    }

                    let targetPos = new THREE.Vector3(...(bul.targetPos || [0,0,0]));
                    
                    if (targetEntity && targetEntity.hp > 0) {
                        targetPos = new THREE.Vector3(...targetEntity.position).add(new THREE.Vector3(0, 0.5, 0));
                        bul.targetPos = [targetPos.x, targetPos.y, targetPos.z];
                    }
                    
                    const dirToTarget = new THREE.Vector3().subVectors(targetPos, currentPos).normalize();
                    velocity = dirToTarget;
                    
                    const speed = bul.speed;
                    const moveDist = speed * TICK_DURATION;
                    
                    const nextPos = currentPos.clone().add(velocity.clone().multiplyScalar(moveDist));
                    const nextVel: [number, number, number] = [velocity.x * moveDist, velocity.y * moveDist, velocity.z * moveDist];

                    const distToTarget = currentPos.distanceTo(targetPos);
                    
                    if (distToTarget < moveDist + 0.5) {
                         const impactPos = nextPos;
                         const radiusSq = (bul.aoeRadius || 0) * (bul.aoeRadius || 0);
                         
                         activeEnemies.forEach((e, idx) => {
                            if (e.hp <= 0) return;
                            // Missile hits air and ground in AOE
                            const ePos = new THREE.Vector3(...e.position);
                            if (impactPos.distanceToSquared(ePos) <= radiusSq) {
                                activeEnemies[idx] = { ...e, hp: e.hp - bul.damage };
                            }
                        });
                        
                        if (onExplosion) {
                             onExplosion([impactPos.x, impactPos.y, impactPos.z], 'missile');
                        }

                    } else {
                        remainingBullets.push({ 
                            ...bul, 
                            position: [nextPos.x, nextPos.y, nextPos.z],
                            velocity: nextVel
                        });
                    }
                }
            });
            activeBullets = remainingBullets;

            // Resources Accumulation/Depletion
            currentEnergy += tickEnergyDelta; 

            if (!isBlackoutFrame) {
                if (currentEnergy <= 0 && tickEnergyDelta < 0) {
                    currentEnergy = 0;
                    blackoutTimerRef.current = BLACKOUT_DURATION_TICKS;
                    isBlackoutFrame = true;
                }
                frameEnergyDelta += tickEnergyDelta;
                frameMineralDelta += tickMineralDelta;
            } else {
                frameEnergyDelta += tickEnergyDelta;
            }

        } // End While

        // Update State
        if (stateChanged) {
             const nextEnemies = activeEnemies.filter(e => e.hp > 0);
            if (nextEnemies.length !== enemiesRef.current.length || activeEnemies.some((e, i) => e !== enemiesRef.current[i])) {
                setEnemies(nextEnemies);
            }
            const nextBuildings = activeBuildings.filter(b => b.hp > 0);
            if (nextBuildings.length !== buildingsRef.current.length || activeBuildings.some((b, i) => b !== buildingsRef.current[i])) {
                setBuildings(nextBuildings);
            }
            setBullets(activeBullets);
            
            // Calculate Rates (Smoothed)
            const alpha = GAME_CONFIG.resourceSmoothingAlpha; 
            
            smoothEnergyRateRef.current = smoothEnergyRateRef.current * (1 - alpha) + (frameEnergyDelta * TICK_RATE) * alpha;
            smoothMineralRateRef.current = smoothMineralRateRef.current * (1 - alpha) + (frameMineralDelta * TICK_RATE) * alpha;

            resourcesRef.current.minerals.current += frameMineralDelta;
            resourcesRef.current.energy.current = currentEnergy;

            setResources({
                minerals: { current: resourcesRef.current.minerals.current, rate: smoothMineralRateRef.current }, 
                energy: { current: currentEnergy, rate: smoothEnergyRateRef.current }
            });
            
            if (blackoutTimerRef.current > 0) {
                setEnergyStatus('blackout');
            } else if (smoothEnergyRateRef.current < 0) {
                const secondsLeft = currentEnergy / Math.abs(smoothEnergyRateRef.current);
                if (secondsLeft <= 10) {
                    setEnergyStatus('warning');
                } else {
                    setEnergyStatus('normal');
                }
            } else {
                setEnergyStatus('normal');
            }
        }
    });

    return null;
};

const GameScene: React.FC = () => {
  const [placementMode, setPlacementMode] = useState<BuildingType | null>(null);
  const [buildings, setBuildings] = useState<BuildingEntity[]>([]);
  const [enemies, setEnemies] = useState<EnemyEntity[]>([]);
  const [bullets, setBullets] = useState<BulletEntity[]>([]);
  
  const [hoveredHex, setHoveredHex] = useState<HexCoordinate | null>(null);

  const [resources, setResources] = useState<ResourcesState>({
      minerals: { current: INITIAL_RESOURCES.minerals, rate: 0 },
      energy: { current: INITIAL_RESOURCES.energy, rate: 0 }
  });
  const [energyStatus, setEnergyStatus] = useState<EnergyStatus>('normal');
  
  const resourcesRef = useRef<ResourcesState>(resources);
  const buildingPlacementQueue = useRef<{building: BuildingEntity, removeId?: string}[]>([]);
  
  const effectsRef = useRef<EffectsLayerHandle>(null);

  const hasCommandCenter = buildings.some(b => b.type === 'COMMAND_CENTER');
  const isBlackout = energyStatus === 'blackout';

  const hoveredBuilding = useMemo(() => {
      if (!hoveredHex || placementMode) return null;
      const directMatch = buildings.find(b => b.q === hoveredHex.q && b.r === hoveredHex.r);
      if (directMatch) return directMatch;

      const ccs = buildings.filter(b => b.type === 'COMMAND_CENTER');
      for (const cc of ccs) {
          const occupied = getOccupiedHexes({q: cc.q, r: cc.r, s: -cc.q-cc.r});
          if (occupied.some(h => h.q === hoveredHex.q && h.r === hoveredHex.r)) {
              return cc;
          }
      }
      return null;
  }, [hoveredHex, buildings, placementMode]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
            setPlacementMode(null);
        }
    };
    const handleMouseDown = (e: MouseEvent) => {
        if (e.button === 2) {
            setPlacementMode(null);
        }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('mousedown', handleMouseDown);

    return () => {
        window.removeEventListener('keydown', handleKeyDown);
        window.removeEventListener('mousedown', handleMouseDown);
    };
  }, []);

  const handleSpawnEnemy = useCallback(() => {
    const id = `e_${Date.now()}`;
    const angle = Math.random() * Math.PI * 2;
    const radius = GAME_CONFIG.manualSpawnRadius; 
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const spawnPos: [number, number, number] = [x, 0, z];
    
    // Calculate initial rotation facing inward (to 0,0,0)
    // atan2(targetX - x, targetZ - z) => atan2(-x, -z)
    const rotation = Math.atan2(-x, -z);

    const newEnemy: EnemyEntity = {
        id, 
        enemyType: 'SOLDIER',
        isAir: false,
        position: spawnPos, 
        spawnPosition: spawnPos, 
        rotation: rotation,
        hp: ENEMY_STATS.maxHp, 
        maxHp: ENEMY_STATS.maxHp, 
        isMoving: false, 
        waitTicks: 0
    };
    setEnemies(prev => [...prev, newEnemy]);
  }, []);

  const handleSpawnHelicopter = useCallback(() => {
    const id = `e_heli_${Date.now()}`;
    const angle = Math.random() * Math.PI * 2;
    const radius = GAME_CONFIG.manualSpawnRadius; 
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const spawnPos: [number, number, number] = [x, 2.5, z];

    const rotation = Math.atan2(-x, -z);

    const newEnemy: EnemyEntity = {
        id, 
        enemyType: 'HELICOPTER',
        isAir: true,
        position: spawnPos, 
        spawnPosition: spawnPos, 
        rotation: rotation,
        hp: HELICOPTER_STATS.maxHp, 
        maxHp: HELICOPTER_STATS.maxHp, 
        isMoving: false, 
        waitTicks: 0
    };
    setEnemies(prev => [...prev, newEnemy]);
  }, []);
  
  const handleSpawnTank = useCallback(() => {
      const id = `e_tank_${Date.now()}`;
      const angle = Math.random() * Math.PI * 2;
      const radius = GAME_CONFIG.manualSpawnRadius;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const spawnPos: [number, number, number] = [x, 0, z];

      const rotation = Math.atan2(-x, -z);

      const newEnemy: EnemyEntity = {
          id,
          enemyType: 'TANK',
          isAir: false,
          position: spawnPos,
          spawnPosition: spawnPos,
          rotation: rotation,
          hp: TANK_STATS.maxHp,
          maxHp: TANK_STATS.maxHp,
          isMoving: false,
          waitTicks: 0
      };
      setEnemies(prev => [...prev, newEnemy]);
  }, []);

  const handlePlaceBuilding = useCallback((hex: HexCoordinate, isShiftHeld: boolean = false) => {
    if (!placementMode) return;
    const { x, z } = hexToPixel(hex.q, hex.r);
    const stats = BUILDINGS[placementMode];
    const faction = placementMode === 'ENEMY_BASE' ? 'ENEMY' : (placementMode === 'MINERAL_NODE' ? 'NEUTRAL' : 'PLAYER');

    let requiredHexes = [hex];
    if (placementMode === 'COMMAND_CENTER') {
        requiredHexes = getOccupiedHexes(hex);
        if (buildings.some(b => b.type === 'COMMAND_CENTER')) { setPlacementMode(null); return; }
    }

    let blocked = false;

    for (const h of requiredHexes) {
        if (Math.abs(h.q) > GRID_RADIUS || Math.abs(h.r) > GRID_RADIUS || Math.abs(h.s) > GRID_RADIUS) {
             blocked = true; 
             break;
        }

        const buildingsAtHex = buildings.filter(b => {
             if (b.type === 'COMMAND_CENTER') {
                 const occupied = getOccupiedHexes({q: b.q, r: b.r, s: -b.q-b.r});
                 return occupied.some(occ => occ.q === h.q && occ.r === h.r);
             } else {
                 return b.q === h.q && b.r === h.r;
             }
        });

        if (placementMode === 'MINING_DRILL') {
             const hasNode = buildingsAtHex.some(b => b.type === 'MINERAL_NODE');
             const hasDrill = buildingsAtHex.some(b => b.type === 'MINING_DRILL');
             const hasOther = buildingsAtHex.some(b => b.type !== 'MINERAL_NODE' && b.type !== 'MINING_DRILL');

             if (!hasNode || hasDrill || hasOther) {
                 blocked = true;
             }
        } else {
             if (buildingsAtHex.length > 0) {
                 blocked = true;
             }
        }
    }
    
    if (blocked) return;

    if (resourcesRef.current.minerals.current < stats.cost.minerals) return;
    resourcesRef.current.minerals.current -= stats.cost.minerals;

    const newBuilding: BuildingEntity = {
      id: `b_${Date.now()}`,
      type: placementMode,
      faction: faction,
      q: hex.q,
      r: hex.r,
      position: [x, 0, z],
      hp: stats.maxHp,
      maxHp: stats.maxHp,
    };

    buildingPlacementQueue.current.push({ building: newBuilding });

    if (!isShiftHeld) {
        setPlacementMode(null); 
    }
  }, [buildings, placementMode]);

  const togglePlacement = (type: BuildingType) => {
    setPlacementMode(current => current === type ? null : type);
  };

  return (
    <div className="w-full h-full relative">
        <GameUI 
          onSelectBuilding={togglePlacement} 
          placementMode={placementMode}
          onSpawnEnemy={handleSpawnEnemy}
          onSpawnHelicopter={handleSpawnHelicopter}
          onSpawnTank={handleSpawnTank}
          hasCommandCenter={hasCommandCenter}
          resources={resources}
          energyStatus={energyStatus}
        />

        <Canvas
            shadows
            camera={{
                position: CAMERA_CONFIG.startPosition,
                fov: 45,
                near: 0.1,
                far: 1000
            }}
            className="w-full h-full bg-gray-900"
        >
            <SoftShadows size={10} samples={8} />
            <ambientLight intensity={0.4} />
            <directionalLight
                position={[50, 50, 25]}
                intensity={1.5}
                castShadow
                shadow-mapSize={[2048, 2048]}
            />

            <Sky sunPosition={[50, 50, 25]} />
            <Stars radius={100} depth={50} count={5000} factor={4} saturation={0} fade speed={1} />

            <group>
                <HexMap 
                  placementMode={placementMode}
                  onPlaceBuilding={handlePlaceBuilding}
                  onHoverChange={setHoveredHex}
                />
                {buildings.map(b => {
                    if (b.type === 'LASER_TOWER') return <LaserTower key={b.id} data={b} position={b.position} enemies={enemies} isPowered={!isBlackout} />;
                    else if (b.type === 'ENEMY_BASE') return <EnemyBase key={b.id} data={b} position={b.position} />;
                    else if (b.type === 'COMMAND_CENTER') return <CommandCenter key={b.id} data={b} position={b.position} enemies={enemies} />;
                    else if (b.type === 'MINERAL_NODE') return <MineralNode key={b.id} data={b} position={b.position} />;
                    else if (b.type === 'MINING_DRILL') return <MiningDrill key={b.id} data={b} position={b.position} isPowered={!isBlackout} />;
                    else if (b.type === 'MORTAR') return <Mortar key={b.id} data={b} position={b.position} enemies={enemies} isPowered={!isBlackout} />;
                    else if (b.type === 'MISSILE_TOWER') return <MissileTower key={b.id} data={b} position={b.position} enemies={enemies} isPowered={!isBlackout} />;
                    return null;
                })}
                
                {hoveredBuilding && BUILDINGS[hoveredBuilding.type].range > 0 && (
                     <RangeIndicator 
                        position={hoveredBuilding.position} 
                        range={BUILDINGS[hoveredBuilding.type].range}
                        minRange={BUILDINGS[hoveredBuilding.type].minRange} 
                        color={hoveredBuilding.faction === 'ENEMY' ? COLORS.enemy : COLORS.cursor}
                     />
                )}

                {enemies.map(e => ( <Enemy key={e.id} data={e} /> ))}
                {bullets.map(b => ( <Bullet key={b.id} data={b} /> ))}

                {/* VFX Layer */}
                <EffectsLayer ref={effectsRef} />
            </group>
            
            <GameTickManager 
                buildings={buildings} 
                setBuildings={setBuildings}
                enemies={enemies} 
                setEnemies={setEnemies} 
                bullets={bullets}
                setBullets={setBullets}
                resourcesRef={resourcesRef}
                setResources={setResources}
                buildingPlacementQueue={buildingPlacementQueue}
                setEnergyStatus={setEnergyStatus}
                onExplosion={(pos, type) => effectsRef.current?.triggerExplosion(pos, type === 'mortar')}
            />

            <RTSControls />
        </Canvas>
    </div>
  );
};

export default GameScene;
