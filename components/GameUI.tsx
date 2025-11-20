
import React from 'react';
import { BUILDINGS } from '../constants';
import { BuildingType, BuildingEntity } from '../types';
import { EnergyStatus } from './GameScene';

// SVG Icons for Resources
const MineralsIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-full h-full">
    <path fillRule="evenodd" d="M12 2.25c.646 0 1.274.19 1.806.546l7.962 5.308c1.122.748 1.46 2.243.756 3.412l-5.665 9.426c-.518.862-1.44 1.393-2.445 1.408H9.586c-1.005-.015-1.927-.546-2.445-1.408L1.476 11.516c-.704-1.169-.366-2.664.756-3.412l7.962-5.308A3.247 3.247 0 0112 2.25zM9.75 12a2.25 2.25 0 114.5 0 2.25 2.25 0 01-4.5 0z" clipRule="evenodd" />
  </svg>
);

const EnergyIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-full h-full">
    <path fillRule="evenodd" d="M14.615 1.595a.75.75 0 01.359.852L12.982 9.75h7.268a.75.75 0 01.548 1.262l-10.5 11.25a.75.75 0 01-1.272-.71l1.992-7.302H3.75a.75.75 0 01-.548-1.262l10.5-11.25a.75.75 0 01.914-.143z" clipRule="evenodd" />
  </svg>
);

const DrillIcon = () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M12 2l-3 5h6l-3-5z" />
        <path d="M9 7v10l3 5 3-5V7" />
        <path d="M9 12h6" />
        <path d="M9 15h6" />
    </svg>
);

const MortarIcon = () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="6" y="18" width="12" height="4" rx="1" />
        <path d="M8 18l3-10" />
        <path d="M16 18l-3-10" />
        <path d="M12 8v-4" strokeWidth="3" />
    </svg>
);

const MissileIcon = () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M12 2l-2 6h4l-2-6z" fill="currentColor" fillOpacity="0.2"/>
        <path d="M12 2l3 9h-6l3-9z" />
        <rect x="10" y="11" width="4" height="8" />
        <path d="M10 19l-2 3" />
        <path d="M14 19l2 3" />
        <path d="M12 19v3" />
    </svg>
);

interface ResourceDisplayProps {
  icon: React.ReactNode;
  current: number;
  rate: number;
  color: string;
}

const ResourceDisplay: React.FC<ResourceDisplayProps> = ({ icon, current, rate, color }) => {
  const rateSign = rate >= 0 ? '+' : '';
  const rateColor = rate > 0 ? 'text-green-400' : rate < 0 ? 'text-red-400' : 'text-gray-400';

  return (
    <div className="flex items-center h-12 bg-gray-900/80 backdrop-blur-md border border-gray-700/50 rounded-md px-4 shadow-lg select-none pointer-events-auto">
      <div className={`w-6 h-6 mr-3 ${color}`}>{icon}</div>
      <div className="flex items-baseline gap-2 font-mono">
        <span className="text-white text-xl font-bold tracking-wide">{Math.floor(current)}</span>
        <span className={`text-sm font-semibold ${rateColor}`}>{rateSign}{Math.round(rate)}</span>
      </div>
    </div>
  );
};

interface GameUIProps {
    onSelectBuilding?: (type: BuildingType) => void;
    placementMode?: BuildingType | null;
    onSpawnEnemy?: () => void;
    onSpawnHelicopter?: () => void;
    onSpawnTank?: () => void;
    hasCommandCenter?: boolean;
    resources?: {
        minerals: { current: number; rate: number };
        energy: { current: number; rate: number };
    };
    energyStatus?: EnergyStatus;
}

const GameUI: React.FC<GameUIProps> = ({ onSelectBuilding, placementMode, onSpawnEnemy, onSpawnHelicopter, onSpawnTank, hasCommandCenter, resources, energyStatus = 'normal' }) => {
  // Default fallback if resources are not yet loaded
  const res = resources || { minerals: { current: 100, rate: 0 }, energy: { current: 1000, rate: 0 } };

  const ccCost = BUILDINGS.COMMAND_CENTER.cost.minerals;
  const laserCost = BUILDINGS.LASER_TOWER.cost.minerals;
  const drillCost = BUILDINGS.MINING_DRILL.cost.minerals;
  const mortarCost = BUILDINGS.MORTAR.cost.minerals;
  const missileCost = BUILDINGS.MISSILE_TOWER.cost.minerals;

  const canAffordCC = res.minerals.current >= ccCost;
  const canAffordLaser = res.minerals.current >= laserCost;
  const canAffordDrill = res.minerals.current >= drillCost;
  const canAffordMortar = res.minerals.current >= mortarCost;
  const canAffordMissile = res.minerals.current >= missileCost;

  return (
    <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-4 z-10">
      
      {/* Warning Overlays */}
      {energyStatus === 'warning' && (
        <div className="absolute inset-0 flex flex-col items-center pt-20 bg-yellow-500/10 pointer-events-none z-0 animate-pulse">
             <div className="text-yellow-500 text-4xl font-black tracking-widest opacity-70 border-4 border-yellow-500 p-4 rounded bg-black/40 shadow-lg shadow-yellow-900/20">
                 LOW ENERGY
             </div>
        </div>
      )}

      {energyStatus === 'blackout' && (
        <div className="absolute inset-0 flex flex-col items-center pt-20 bg-red-900/30 pointer-events-none z-0">
             <div className="text-red-500 text-5xl font-black tracking-widest opacity-90 border-4 border-red-500 p-6 rounded bg-black/80 animate-bounce shadow-2xl shadow-red-900/50">
                 SYSTEM FAILURE
                 <div className="text-xl mt-2 text-center font-mono text-red-400">REBOOTING...</div>
             </div>
        </div>
      )}

      {/* Top Left: Resources */}
      <div className="flex flex-col gap-2 items-start pointer-events-auto relative z-10">
        <ResourceDisplay icon={<MineralsIcon />} current={res.minerals.current} rate={res.minerals.rate} color="text-amber-400" />
        <ResourceDisplay icon={<EnergyIcon />} current={res.energy.current} rate={res.energy.rate} color="text-cyan-400" />
      </div>

      {/* Right Side: Debug Controls */}
      <div className="absolute right-4 top-1/2 -translate-y-1/2 flex flex-col gap-2 pointer-events-auto z-10">
        <div className="bg-gray-900/80 backdrop-blur p-2 rounded border border-gray-700">
            <div className="text-xs text-gray-400 mb-2 font-mono uppercase text-center">Debug</div>
            <button 
                onClick={onSpawnEnemy}
                className="px-4 py-2 mb-2 bg-red-600 hover:bg-red-500 text-white text-sm font-bold rounded shadow active:scale-95 transition-transform w-full"
            >
                Spawn Soldier
            </button>
            
            <button 
                onClick={onSpawnHelicopter}
                className="px-4 py-2 mb-2 bg-red-800 hover:bg-red-700 text-white text-sm font-bold rounded shadow active:scale-95 transition-transform w-full"
            >
                Spawn Helicopter
            </button>

            <button 
                onClick={onSpawnTank}
                className="px-4 py-2 mb-2 bg-green-900 hover:bg-green-800 text-white text-sm font-bold rounded shadow active:scale-95 transition-transform w-full"
            >
                Spawn Tank
            </button>

            <div className="h-px bg-gray-700 my-2"></div>
            
            <button 
                onClick={() => onSelectBuilding && onSelectBuilding('ENEMY_BASE')}
                className={`px-4 py-2 mb-2 w-full text-sm font-bold rounded shadow active:scale-95 transition-transform ${
                    placementMode === 'ENEMY_BASE' 
                    ? 'bg-violet-600 text-white ring-2 ring-violet-400' 
                    : 'bg-gray-700 hover:bg-gray-600 text-gray-200'
                }`}
            >
                Place Enemy Base
            </button>

            <button 
                onClick={() => onSelectBuilding && onSelectBuilding('MINERAL_NODE')}
                className={`px-4 py-2 w-full text-sm font-bold rounded shadow active:scale-95 transition-transform ${
                    placementMode === 'MINERAL_NODE' 
                    ? 'bg-purple-600 text-white ring-2 ring-purple-400' 
                    : 'bg-gray-700 hover:bg-gray-600 text-gray-200'
                }`}
            >
                Place Mineral
            </button>
        </div>
      </div>

      {/* Bottom: Building Bar */}
      <div className="w-full flex justify-center pb-2 pointer-events-auto relative z-10">
        <div className="flex items-center justify-center gap-4 px-6 min-w-[600px] h-24 bg-gray-900/90 backdrop-blur-md border-t border-x border-gray-700/50 rounded-t-xl shadow-2xl">
          
          {/* Command Center Button */}
          <button 
            onClick={() => !hasCommandCenter && canAffordCC && onSelectBuilding && onSelectBuilding('COMMAND_CENTER')}
            disabled={hasCommandCenter || !canAffordCC}
            className={`
                relative group flex flex-col items-center justify-center w-16 h-16 rounded-lg border-2 transition-all duration-150
                ${hasCommandCenter || !canAffordCC 
                    ? 'opacity-50 cursor-not-allowed border-gray-700 bg-gray-800 grayscale' 
                    : placementMode === 'COMMAND_CENTER' 
                        ? 'border-blue-400 bg-blue-900/30 scale-110' 
                        : 'border-gray-600 bg-gray-800 hover:border-gray-400 hover:bg-gray-700'}
            `}
          >
            <div className={`text-blue-400 mb-1 ${(hasCommandCenter || !canAffordCC) ? 'text-gray-500' : ''}`}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
                </svg>
            </div>
            <span className="text-[10px] font-mono text-gray-300 uppercase">HQ</span>
             {!hasCommandCenter && (
                <div className="absolute bottom-full mb-2 hidden group-hover:block w-32 p-2 bg-black/90 text-xs text-white rounded border border-gray-600 pointer-events-none">
                    <div className="font-bold text-blue-400">{BUILDINGS.COMMAND_CENTER.name}</div>
                    <div className={canAffordCC ? "text-amber-400" : "text-red-500"}>Min: {BUILDINGS.COMMAND_CENTER.cost.minerals}</div>
                </div>
             )}
          </button>

          {/* Mining Drill Button */}
          <button 
            onClick={() => canAffordDrill && onSelectBuilding && onSelectBuilding('MINING_DRILL')}
            disabled={!canAffordDrill}
            className={`
                relative group flex flex-col items-center justify-center w-16 h-16 rounded-lg border-2 transition-all duration-150
                ${!canAffordDrill 
                    ? 'opacity-50 cursor-not-allowed border-gray-700 bg-gray-800 grayscale' 
                    : placementMode === 'MINING_DRILL' 
                        ? 'border-orange-400 bg-orange-900/30 scale-110' 
                        : 'border-gray-600 bg-gray-800 hover:border-gray-400 hover:bg-gray-700'}
            `}
          >
            <div className={`text-orange-400 mb-1 ${!canAffordDrill ? 'text-gray-500' : ''}`}>
                <DrillIcon />
            </div>
            <span className="text-[10px] font-mono text-gray-300 uppercase">Drill</span>
            
            {/* Tooltip */}
            <div className="absolute bottom-full mb-2 hidden group-hover:block w-36 p-2 bg-black/90 text-xs text-white rounded border border-gray-600 pointer-events-none">
                <div className="font-bold text-orange-400">{BUILDINGS.MINING_DRILL.name}</div>
                <div className={canAffordDrill ? "text-amber-400" : "text-red-500"}>Min: {BUILDINGS.MINING_DRILL.cost.minerals}</div>
                <div className="text-gray-400 text-[10px] mt-1">Requires Mineral Node</div>
                <div className="text-cyan-300 text-[10px]">-5 Energy/s</div>
                <div className="text-amber-300 text-[10px]">+20 Minerals/s</div>
            </div>
          </button>

          {/* Laser Tower Button */}
          <button 
            onClick={() => canAffordLaser && onSelectBuilding && onSelectBuilding('LASER_TOWER')}
            disabled={!canAffordLaser}
            className={`
                relative group flex flex-col items-center justify-center w-16 h-16 rounded-lg border-2 transition-all duration-150
                ${!canAffordLaser 
                    ? 'opacity-50 cursor-not-allowed border-gray-700 bg-gray-800 grayscale' 
                    : placementMode === 'LASER_TOWER' 
                        ? 'border-cyan-400 bg-cyan-900/30 scale-110' 
                        : 'border-gray-600 bg-gray-800 hover:border-gray-400 hover:bg-gray-700'}
            `}
          >
            <div className={`text-cyan-400 mb-1 ${!canAffordLaser ? 'text-gray-500' : ''}`}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M12 2V22" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                    <circle cx="12" cy="12" r="6" stroke="currentColor" strokeWidth="2"/>
                </svg>
            </div>
            <span className="text-[10px] font-mono text-gray-300 uppercase">Tower</span>
            
            {/* Tooltip */}
            <div className="absolute bottom-full mb-2 hidden group-hover:block w-32 p-2 bg-black/90 text-xs text-white rounded border border-gray-600 pointer-events-none">
                <div className="font-bold text-cyan-400">{BUILDINGS.LASER_TOWER.name}</div>
                <div className={canAffordLaser ? "text-amber-400" : "text-red-500"}>Min: {BUILDINGS.LASER_TOWER.cost.minerals}</div>
            </div>
          </button>

          {/* Mortar Button */}
          <button 
            onClick={() => canAffordMortar && onSelectBuilding && onSelectBuilding('MORTAR')}
            disabled={!canAffordMortar}
            className={`
                relative group flex flex-col items-center justify-center w-16 h-16 rounded-lg border-2 transition-all duration-150
                ${!canAffordMortar 
                    ? 'opacity-50 cursor-not-allowed border-gray-700 bg-gray-800 grayscale' 
                    : placementMode === 'MORTAR' 
                        ? 'border-gray-400 bg-gray-700/30 scale-110' 
                        : 'border-gray-600 bg-gray-800 hover:border-gray-400 hover:bg-gray-700'}
            `}
          >
            <div className={`text-gray-300 mb-1 ${!canAffordMortar ? 'text-gray-500' : ''}`}>
                <MortarIcon />
            </div>
            <span className="text-[10px] font-mono text-gray-300 uppercase">Mortar</span>
            
            {/* Tooltip */}
            <div className="absolute bottom-full mb-2 hidden group-hover:block w-32 p-2 bg-black/90 text-xs text-white rounded border border-gray-600 pointer-events-none">
                <div className="font-bold text-gray-300">{BUILDINGS.MORTAR.name}</div>
                <div className={canAffordMortar ? "text-amber-400" : "text-red-500"}>Min: {BUILDINGS.MORTAR.cost.minerals}</div>
                <div className="text-gray-400 text-[10px] mt-1">Long Range AOE</div>
            </div>
          </button>

          {/* Missile Button */}
          <button 
            onClick={() => canAffordMissile && onSelectBuilding && onSelectBuilding('MISSILE_TOWER')}
            disabled={!canAffordMissile}
            className={`
                relative group flex flex-col items-center justify-center w-16 h-16 rounded-lg border-2 transition-all duration-150
                ${!canAffordMissile 
                    ? 'opacity-50 cursor-not-allowed border-gray-700 bg-gray-800 grayscale' 
                    : placementMode === 'MISSILE_TOWER' 
                        ? 'border-green-500 bg-green-900/30 scale-110' 
                        : 'border-gray-600 bg-gray-800 hover:border-gray-400 hover:bg-gray-700'}
            `}
          >
            <div className={`text-green-500 mb-1 ${!canAffordMissile ? 'text-gray-500' : ''}`}>
                <MissileIcon />
            </div>
            <span className="text-[10px] font-mono text-gray-300 uppercase">Missile</span>
            
            {/* Tooltip */}
            <div className="absolute bottom-full mb-2 hidden group-hover:block w-32 p-2 bg-black/90 text-xs text-white rounded border border-gray-600 pointer-events-none">
                <div className="font-bold text-green-500">{BUILDINGS.MISSILE_TOWER.name}</div>
                <div className={canAffordMissile ? "text-amber-400" : "text-red-500"}>Min: {BUILDINGS.MISSILE_TOWER.cost.minerals}</div>
                <div className="text-gray-400 text-[10px] mt-1">Homing + AOE (Air Priority)</div>
            </div>
          </button>

        </div>
      </div>
    </div>
  );
};

export default GameUI;