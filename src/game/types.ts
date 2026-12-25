export type WeatherState = 'clear' | 'mist' | 'overcast' | 'rain';
export type QualityLevel = 'low' | 'medium' | 'high' | 'ultra';
export type ToolId = 'axe' | 'stone_axe' | 'spear' | 'torch' | 'lighter';
export type SurfaceType = 'soil' | 'gravel' | 'wood' | 'water';

export type ItemId =
  | 'stick'
  | 'stone'
  | 'log'
  | 'cloth'
  | 'rope'
  | 'berries'
  | 'mushroom'
  | 'raw_meat'
  | 'cooked_meat'
  | 'soda'
  | 'canned_food'
  | 'bandage'
  | 'torch'
  | 'spear'
  | 'stone_axe';

export type BlueprintId =
  | 'campfire'
  | 'shelter'
  | 'cabin'
  | 'log_wall'
  | 'drying_rack'
  | 'water_collector';

export interface ItemDef {
  id: ItemId;
  name: string;
  desc: string;
  category: 'resource' | 'food' | 'medical' | 'tool';
  icon: string;
  consumable?: boolean;
  effects?: {
    health?: number;
    energy?: number;
    hunger?: number;
    thirst?: number;
    warmth?: number;
  };
}

export interface BlueprintDef {
  id: BlueprintId;
  name: string;
  desc: string;
  cost: Partial<Record<ItemId, number>>;
  radius: number;
  interactText?: string;
}

export interface RecipeDef {
  id: ItemId;
  name: string;
  desc: string;
  cost: Partial<Record<ItemId, number>>;
  outputQty: number;
}

export interface GameSettings {
  quality: QualityLevel;
  masterVolume: number;
  sfxVolume: number;
  fov: number;
  sensitivity: number;
  invertY: boolean;
  showFps: boolean;
}

export interface PlayerStats {
  health: number;
  energy: number;
  hunger: number;
  thirst: number;
  warmth: number;
}

export interface BuiltStructureData {
  id: string;
  blueprintId: BlueprintId;
  x: number;
  y: number;
  z: number;
  rotY: number;
  lit?: boolean;
}

export interface SaveData {
  version: number;
  day: number;
  timeOfDay: number;
  weather: WeatherState;
  player: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
  };
  stats: PlayerStats;
  inventory: Record<ItemId, number>;
  carriedLogs: number;
  equippedTool: ToolId;
  lighterOn: boolean;
  choppedTreeIds: number[];
  collectedLandmarkIds: string[];
  builtStructures: BuiltStructureData[];
}

export interface HudSnapshot {
  started: boolean;
  paused: boolean;
  dead: boolean;
  deathReason: string;
  day: number;
  timeOfDay: number;
  weather: WeatherState;
  zone: string;
  stats: PlayerStats;
  inventory: Record<ItemId, number>;
  carriedLogs: number;
  maxLogs: number;
  equippedTool: ToolId;
  lighterOn: boolean;
  activeBlueprint: BlueprintId | null;
  blueprintValid: boolean;
  interactPrompt: string | null;
  toast: string | null;
  fps: number;
  isNearFire: boolean;
  isInWater: boolean;
  isCrouching: boolean;
  treesChopped: number;
  animalsHunted: number;
  settings: GameSettings;
  loadingProgress?: number;
  loadingLabel?: string;
  hasSave?: boolean;
}

export interface QualityPreset {
  pixelRatioScale: number;
  shadows: boolean;
  shadowMapSize: number;
  viewDistance: number;
  grassDensity: number;
  ambientParticles: boolean;
  fogDensityScale: number;
}
