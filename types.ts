
export interface HexCoordinate {
  q: number;
  r: number;
  s: number;
}

export interface HexData extends HexCoordinate {
  x: number;
  z: number;
  id: number;
  type: 'grass' | 'water' | 'stone';
}

export interface CameraConfig {
  moveSpeed: number;
  rotateSpeed: number;
  zoomSpeed: number;
  minHeight: number;
  maxHeight: number;
}

// New Types
export type BuildingType = 'LASER_TOWER' | 'ENEMY_BASE' | 'COMMAND_CENTER' | 'MINERAL_NODE' | 'MINING_DRILL' | 'MORTAR' | 'MISSILE_TOWER';
export type Faction = 'PLAYER' | 'ENEMY' | 'NEUTRAL';

export interface BuildingEntity {
  id: string;
  type: BuildingType;
  faction: Faction;
  q: number;
  r: number;
  position: [number, number, number];
  hp: number;
  maxHp: number;
}

export type EnemyType = 'SOLDIER' | 'HELICOPTER' | 'TANK';

export interface EnemyEntity {
  id: string;
  enemyType: EnemyType;
  isAir: boolean;
  position: [number, number, number];
  rotation?: number; // Yaw angle in radians
  hp: number;
  maxHp: number;
  isMoving?: boolean;
  spawnPosition: [number, number, number]; // Center point for patrol
  patrolTarget?: [number, number, number]; // Current random destination
  waitTicks?: number; // How long to wait before moving again
}

export type BulletType = 'DIRECT' | 'ARC' | 'MISSILE' | 'TANK_SHELL';

export interface BulletEntity {
  id: string;
  type: BulletType;
  position: [number, number, number];
  targetId?: string; // For direct targeting or homing missile
  damage: number;
  speed: number; // For ARC, this determines duration
  
  // Arc specific
  startPos?: [number, number, number];
  targetPos?: [number, number, number]; // The destination coordinates
  arcHeight?: number;
  progress?: number; // 0.0 to 1.0
  aoeRadius?: number;
  
  // Missile/Direct specific
  velocity?: [number, number, number];
  createdAtTick?: number;
}
