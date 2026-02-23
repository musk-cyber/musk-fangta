export enum GameState {
  START = 'START',
  PLAYING = 'PLAYING',
  WON = 'WON',
  LOST = 'LOST'
}

export interface Point {
  x: number;
  y: number;
}

export interface Entity {
  id: string;
  pos: Point;
}

export interface Rocket extends Entity {
  start: Point;
  target: Point;
  speed: number;
  progress: number; // 0 to 1
  color: string;
  shape: 'cylinder' | 'triangle' | 'diamond';
}

export interface Missile extends Entity {
  start: Point;
  target: Point;
  speed: number;
  progress: number; // 0 to 1
  batteryIndex: number;
}

export interface Explosion extends Entity {
  radius: number;
  maxRadius: number;
  growthRate: number;
  isShrinking: boolean;
}

export interface Debris extends Entity {
  vel: Point;
  life: number;
  color: string;
  size: number;
}

export interface Battery {
  id: number;
  pos: Point;
  ammo: number;
  maxAmmo: number;
  isDestroyed: boolean;
}

export interface City {
  id: number;
  pos: Point;
  isDestroyed: boolean;
}

export type Language = 'en' | 'zh';
