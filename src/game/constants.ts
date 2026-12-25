import type { BlueprintDef, BlueprintId, GameSettings, ItemDef, ItemId, QualityLevel, QualityPreset, RecipeDef, ToolId, WeatherState } from './types';

export const WORLD_SIZE = 104;
export const PLAYABLE_RADIUS = 42;
export const WATER_LEVEL = -1.2;
export const PLAYER_HEIGHT = 1.72;
export const CROUCH_HEIGHT = 1.05;
export const MAX_CARRIED_LOGS = 2;

export const LAKE_CENTER = { x: -12, z: -10 };
export const LAKE_RADIUS = { x: 14.5, z: 11.5 };
export const WATERFALL_POS = { x: -24, z: -24 };
export const CAMP_POS = { x: 12, z: 6 };
export const CABIN_POS = { x: 18, z: -14 };
export const SPAWN_POS = { x: 4, z: 16 };

export const SAVE_KEY = 'quiet_forest_survival_save_v1';
export const SETTINGS_KEY = 'quiet_forest_survival_settings_v1';

export const WEATHER_LABELS: Record<WeatherState, string> = {
  clear: 'صحو',
  mist: 'ضبابي',
  overcast: 'غائم',
  rain: 'ممطر',
};

export const TOOL_LABELS: Record<ToolId, string> = {
  axe: 'فأس البقاء',
  stone_axe: 'فأس حجري',
  spear: 'رمح الصيد',
  torch: 'شعلة',
  lighter: 'قداحة',
};

export const QUALITY_PRESETS: Record<QualityLevel, QualityPreset> = {
  low: {
    pixelRatioScale: 0.72,
    shadows: false,
    shadowMapSize: 512,
    viewDistance: 85,
    grassDensity: 0.35,
    ambientParticles: false,
    fogDensityScale: 1.15,
  },
  medium: {
    pixelRatioScale: 0.85,
    shadows: true,
    shadowMapSize: 1024,
    viewDistance: 105,
    grassDensity: 0.65,
    ambientParticles: true,
    fogDensityScale: 1.0,
  },
  high: {
    pixelRatioScale: 1.0,
    shadows: true,
    shadowMapSize: 1024,
    viewDistance: 130,
    grassDensity: 0.88,
    ambientParticles: true,
    fogDensityScale: 0.92,
  },
  ultra: {
    pixelRatioScale: 1.0,
    shadows: true,
    shadowMapSize: 2048,
    viewDistance: 160,
    grassDensity: 1.0,
    ambientParticles: true,
    fogDensityScale: 0.85,
  },
};

export const DEFAULT_SETTINGS: GameSettings = {
  quality: typeof window !== 'undefined' && window.innerWidth < 768 ? 'medium' : 'high',
  masterVolume: 0.8,
  sfxVolume: 0.85,
  fov: 70,
  sensitivity: 1.0,
  invertY: false,
  showFps: false,
};

export const INITIAL_INVENTORY: Record<ItemId, number> = {
  stick: 6,
  stone: 5,
  log: 0,
  cloth: 3,
  rope: 1,
  berries: 4,
  mushroom: 2,
  raw_meat: 1,
  cooked_meat: 1,
  soda: 2,
  canned_food: 1,
  bandage: 1,
  torch: 1,
  spear: 1,
  stone_axe: 0,
};

export const ITEM_DEFS: Record<ItemId, ItemDef> = {
  stick: { id: 'stick', name: 'غصن خشب', desc: 'يُستخدم في البناء وصناعة النار والأدوات.', category: 'resource', icon: '🌿' },
  stone: { id: 'stone', name: 'حجر', desc: 'حجر صلب للنار والفؤوس.', category: 'resource', icon: '🪨' },
  log: { id: 'log', name: 'جذع شجرة', desc: 'يُستخدم لبناء المأوى والأكواخ والسياج.', category: 'resource', icon: '🪵' },
  cloth: { id: 'cloth', name: 'قماش', desc: 'للضمادات والشعلة والحبال.', category: 'resource', icon: '🧵' },
  rope: { id: 'rope', name: 'حبل', desc: 'مهم لصناعة الفأس الحجري ومنشر اللحم.', category: 'resource', icon: '🪢' },
  berries: {
    id: 'berries', name: 'توت بري', desc: 'يروي العطش ويسد الجوع قليلاً.', category: 'food', icon: '🫐', consumable: true,
    effects: { hunger: 10, thirst: 12, health: 3 },
  },
  mushroom: {
    id: 'mushroom', name: 'فطر غابة', desc: 'يمنح طاقة ويسد الجوع.', category: 'food', icon: '🍄', consumable: true,
    effects: { hunger: 14, energy: 10 },
  },
  raw_meat: {
    id: 'raw_meat', name: 'لحم نيئ', desc: 'الأفضل شويه على النار قبل الأكل!', category: 'food', icon: '🥩', consumable: true,
    effects: { hunger: 12, health: -8 },
  },
  cooked_meat: {
    id: 'cooked_meat', name: 'لحم مشوي', desc: 'غني بالبروتين والدفء والصحة.', category: 'food', icon: '🍖', consumable: true,
    effects: { hunger: 46, health: 22, warmth: 18 },
  },
  soda: {
    id: 'soda', name: 'مشروب بارد', desc: 'يروي العطش ويرفع الطاقة سريعاً.', category: 'food', icon: '🥤', consumable: true,
    effects: { thirst: 36, energy: 35 },
  },
  canned_food: {
    id: 'canned_food', name: 'طعام معلب', desc: 'وجبة بقاء ممتازة.', category: 'food', icon: '🥫', consumable: true,
    effects: { hunger: 55, health: 10 },
  },
  bandage: {
    id: 'bandage', name: 'ضمادة', desc: 'تستعيد كمية كبيرة من الصحة.', category: 'medical', icon: '🩹', consumable: true,
    effects: { health: 48 },
  },
  torch: { id: 'torch', name: 'شعلة', desc: 'تنير الظلام وتمنح دفئاً.', category: 'tool', icon: '🔥' },
  spear: { id: 'spear', name: 'رمح صيد', desc: 'فعال جداً في صيد الغزلان والأرانب.', category: 'tool', icon: '🗡️' },
  stone_axe: { id: 'stone_axe', name: 'فأس حجري', desc: 'فأس مصنوع يدوياً لقطع الأشجار.', category: 'tool', icon: '🪓' },
};

export const BLUEPRINTS: Record<BlueprintId, BlueprintDef> = {
  campfire: {
    id: 'campfire', name: 'نار المخيم', desc: 'دفء وإضاءة وشوي اللحم النيئ.',
    cost: { stick: 4, stone: 4 }, radius: 1.3, interactText: 'شوي لحم / تدفئة',
  },
  shelter: {
    id: 'shelter', name: 'مأوى مؤقت', desc: 'مأوى للنوم وحفظ التقدم.',
    cost: { log: 2, stick: 5, cloth: 1 }, radius: 2.3, interactText: 'نوم وحفظ',
  },
  cabin: {
    id: 'cabin', name: 'كوخ خشبي', desc: 'حماية قوية من المطر والبرد.',
    cost: { log: 5, stick: 6, stone: 3 }, radius: 3.1, interactText: 'راحة وحفظ',
  },
  log_wall: {
    id: 'log_wall', name: 'سياج خشبي', desc: 'جدار دفاعي لتنظيم المخيم.',
    cost: { log: 2, stick: 2 }, radius: 1.6,
  },
  drying_rack: {
    id: 'drying_rack', name: 'منشر لحم', desc: 'لتعليق وتجهيز اللحم.',
    cost: { stick: 4, rope: 1 }, radius: 1.2, interactText: 'تجفيف لحم',
  },
  water_collector: {
    id: 'water_collector', name: 'مجمع ماء', desc: 'يجمع ماء المطر النظيف.',
    cost: { stick: 4, cloth: 2 }, radius: 1.2, interactText: 'شرب ماء',
  },
};

export const RECIPES: RecipeDef[] = [
  { id: 'bandage', name: 'ضمادة طبية', desc: 'تعالج الجروح (+48 صحة).', cost: { cloth: 2 }, outputQty: 1 },
  { id: 'rope', name: 'حبل متين', desc: 'لصناعة الفأس الحجري ومنشر اللحم.', cost: { cloth: 2 }, outputQty: 1 },
  { id: 'torch', name: 'شعلة يدوية', desc: 'إضاءة ودفء أثناء الليل.', cost: { stick: 2, cloth: 1 }, outputQty: 1 },
  { id: 'spear', name: 'رمح صيد', desc: 'يضاعف ضرر الصيد.', cost: { stick: 3, stone: 1 }, outputQty: 1 },
  { id: 'stone_axe', name: 'فأس حجري', desc: 'يقطع الأشجار بسرعة.', cost: { stick: 2, stone: 2, rope: 1 }, outputQty: 1 },
];
