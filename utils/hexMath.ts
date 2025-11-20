
import { HEX_SIZE } from '../constants';
import { HexCoordinate } from '../types';

/**
 * Calculates the world position (x, z) for a given hex coordinate (q, r).
 * Using Pointy-topped hexagon orientation.
 */
export const hexToPixel = (q: number, r: number): { x: number; z: number } => {
  const x = HEX_SIZE * Math.sqrt(3) * (q + r / 2);
  const z = HEX_SIZE * (3 / 2) * r;
  return { x, z };
};

/**
 * Converts world pixel coordinates (x, z) to fractional hex coordinates.
 */
export const pixelToHex = (x: number, z: number): { q: number; r: number } => {
  const q = (Math.sqrt(3) / 3 * x - 1 / 3 * z) / HEX_SIZE;
  const r = (2 / 3 * z) / HEX_SIZE;
  return hexRound(q, r);
};

/**
 * Rounds fractional hex coordinates to the nearest valid integer hex coordinate.
 * Uses cube coordinate rounding algorithm.
 */
export const hexRound = (fracQ: number, fracR: number): { q: number; r: number } => {
  let fracS = -fracQ - fracR;
  
  let q = Math.round(fracQ);
  let r = Math.round(fracR);
  let s = Math.round(fracS);

  const qDiff = Math.abs(q - fracQ);
  const rDiff = Math.abs(r - fracR);
  const sDiff = Math.abs(s - fracS);

  if (qDiff > rDiff && qDiff > sDiff) {
    q = -r - s;
  } else if (rDiff > sDiff) {
    r = -q - s;
  } else {
    s = -q - r;
  }

  return { q, r };
};

/**
 * Generates a hexagonal map within a given radius (in hex steps).
 */
export const generateHexGrid = (radius: number) => {
  const hexes = [];
  let idCounter = 0;

  for (let q = -radius; q <= radius; q++) {
    const r1 = Math.max(-radius, -q - radius);
    const r2 = Math.min(radius, -q + radius);

    for (let r = r1; r <= r2; r++) {
      const { x, z } = hexToPixel(q, r);
      
      hexes.push({
        q,
        r,
        s: -q - r,
        x,
        z,
        id: idCounter++,
        type: 'grass' // Default type, visual differentiation removed for now
      });
    }
  }
  return hexes;
};

/**
 * Returns the center hex + 6 neighbors
 */
export const getOccupiedHexes = (center: HexCoordinate): HexCoordinate[] => {
    const directions = [
        { q: 1, r: 0, s: -1 }, { q: 1, r: -1, s: 0 }, { q: 0, r: -1, s: 1 },
        { q: -1, r: 0, s: 1 }, { q: -1, r: 1, s: 0 }, { q: 0, r: 1, s: -1 }
    ];
    
    const results = [{ ...center }];
    for (const dir of directions) {
        results.push({
            q: center.q + dir.q,
            r: center.r + dir.r,
            s: center.s + dir.s
        });
    }
    return results;
};
