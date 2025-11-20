
export const HEX_SIZE = 1.0;
export const GRID_RADIUS = 15; // Size of the map

// Game Loop Constants
export const TICK_RATE = 20; // Ticks per second
export const TICK_DURATION = 1 / TICK_RATE; // Seconds per tick (0.05s)
export const BLACKOUT_DURATION_TICKS = 5 * TICK_RATE; // 5 seconds
export const MISSILE_LIFETIME_SECONDS = 5; 

export const INITIAL_RESOURCES = {
    minerals: 10000,
    energy: 10000
};

export const GAME_CONFIG = {
    manualSpawnRadius: 12,
    patrolRadius: 8.0,
    missileSearchRadius: 20.0,
    resourceSmoothingAlpha: 0.1,
};

export const EFFECTS_CONFIG = {
    maxExplosions: 50,
    explosionDuration: 0.8,
    maxTrailParticles: 200,
    trailDecaySpeed: 0.5,
    bulletParticleSpawnRate: 3,
};

export const FLOCKING_CONFIG = {
    separationWeight: 0.8, // Reduced from 4.0 to 0.8 (5x smaller)
    alignmentWeight: 1.0,
    cohesionWeight: 1.0,
    goalWeight: 3.0,      // Strong urge to go to target
    viewRadius: 5.0,      // How far they see neighbors
    separationRadius: 1.5 // Personal space (collision bubble)
};

export const COLORS = {
  ground: '#CCCCCC', // 80% brightness (approx #ccc)
  gridLines: '#808080', // 50% brightness (approx #808080)
  cursor: '#60a5fa', // blue-400: The selection cursor
  cursorOpacity: 0.5,
  enemy: '#ef4444', // red-500
  enemyGun: '#1f2937', // gray-800
  enemyBase: '#4c1d95', // violet-900
  laser: '#06b6d4', // cyan-500
  bullet: '#fbbf24', // amber-400
  mortarShell: '#1f2937', // gray-800
  commandCenter: '#2563eb', // blue-600
  mineral: '#a855f7', // purple-500
  drill: '#f97316', // orange-500
  mortar: '#4b5563', // gray-600
  missileTower: '#15803d', // green-700
  missile: '#ef4444', // red-500
  helicopterBody: '#7f1d1d', // dark red
  helicopterRotor: '#111827', // dark gray
  tankBody: '#3f6212', // olive-800 (Dark Green/Brown)
  tankTurret: '#14532d', // green-900
  tankTreads: '#000000', // black
};

export const CAMERA_CONFIG = {
  moveSpeed: 15.0,
  rotateSpeed: 0.002,
  zoomSpeed: 1.0,
  minHeight: 5,
  maxHeight: 30,
  startPosition: [0, 15, 15] as [number, number, number],
};

export const BUILDINGS = {
  LASER_TOWER: {
    name: 'Laser Tower',
    cost: { minerals: 100, energy: 0 },
    range: 8.0, // Radius in world units
    minRange: 0,
    damage: 1,   // 1 damage per attack
    cooldownTicks: 2, // Attacks every 2 ticks (0.1s) => 10 DPS
    maxHp: 1000,
    energyIdle: 1, // Energy/sec
    energyActive: 10, // Energy/sec
  },
  MORTAR: {
    name: 'Mortar',
    cost: { minerals: 200, energy: 0 },
    range: 20.0,     // Increased range
    minRange: 5.0,   // Increased min range
    damage: 10, // High damage
    aoeRadius: 3.25, // Increased to match new shockwave size (approx 3.25 visual radius)
    cooldownTicks: 60, // 3 seconds fire rate
    maxHp: 800,
    energyIdle: 1,
    energyActive: 5,
  },
  MISSILE_TOWER: {
    name: 'Missile Tower',
    cost: { minerals: 300, energy: 0 },
    range: 18.0,
    minRange: 0,
    damage: 30,
    aoeRadius: 1.5, // Reduced by half from 3.0
    cooldownTicks: 40, // 2 seconds
    maxHp: 1200,
    energyIdle: 2,
    energyActive: 15,
    bulletSpeed: 6.0 // Increased to 6.0
  },
  ENEMY_BASE: {
    name: 'Enemy Base',
    cost: { minerals: 0, energy: 0 },
    range: 0,
    minRange: 0,
    damage: 0,
    cooldownTicks: 20, // Spawns SOLDIER every 1 second (20 ticks)
    heliSpawnTicks: 100, // Spawns HELICOPTER every 3 seconds (60 ticks)
    tankSpawnTicks: 200, // Spawns TANK every 10 seconds (200 ticks)
    maxHp: 2000,
  },
  COMMAND_CENTER: {
    name: 'Command Center',
    cost: { minerals: 0, energy: 0 },
    range: 10.0,
    minRange: 0,
    damage: 1,
    cooldownTicks: 2, // Fast fire rate per turret
    maxHp: 5000,
    energyProduction: 20, // Energy/sec
  },
  MINERAL_NODE: {
    name: 'Mineral Crystal',
    cost: { minerals: 0, energy: 0 },
    range: 0,
    minRange: 0,
    damage: 0,
    cooldownTicks: 0,
    maxHp: 10000, // Very hard to destroy
  },
  MINING_DRILL: {
    name: 'Mining Drill',
    cost: { minerals: 50, energy: 0 },
    range: 0,
    minRange: 0,
    damage: 0,
    cooldownTicks: 0,
    maxHp: 500,
    energyConsumption: 5, // Energy/sec
    mineralProduction: 20, // Minerals/sec
  }
};

export const ENEMY_STATS = {
    speed: 2.0, // Units per second
    range: 3.0, // Attack range
    damage: 10, 
    attackCooldownTicks: 20, // 1 second at 20 TPS
    bulletSpeed: 8.0,
    maxHp: 20
};

export const HELICOPTER_STATS = {
    speed: 4.0, // 2x Speed
    range: 5.0, 
    damage: 10,
    attackCooldownTicks: 4, // 5x Fire Rate (20 / 5 = 4 ticks)
    bulletSpeed: 12.0,
    maxHp: 100 // 5x HP
};

export const TANK_STATS = {
    speed: 1.0, // Slow speed
    range: 12.0, // Long range
    damage: 50, // High damage
    attackCooldownTicks: 60, // Slow fire rate (3 seconds)
    bulletSpeed: 50.0, // High velocity shell
    maxHp: 500 // Very High HP
};
