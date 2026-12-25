import { useEffect, useRef, useState } from 'react';
import {
  Axe,
  Backpack,
  BookOpen,
  CloudRain,
  Compass,
  Droplets,
  Flame,
  Heart,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Sun,
  Thermometer,
  Trees,
  Utensils,
  Zap,
} from 'lucide-react';
import { SurvivalEngine } from './game/engine';
import { DEFAULT_SETTINGS, INITIAL_INVENTORY, TOOL_LABELS, WEATHER_LABELS } from './game/constants';
import type { HudSnapshot, ToolId } from './game/types';
import { MobileControls } from './components/MobileControls';
import { InventoryModal } from './components/InventoryModal';
import { SurvivalGuideModal } from './components/SurvivalGuideModal';
import { SettingsModal } from './components/SettingsModal';

const INITIAL_HUD: HudSnapshot = {
  started: false,
  paused: false,
  dead: false,
  deathReason: '',
  day: 1,
  timeOfDay: 9.2,
  weather: 'clear',
  zone: 'ساحة البداية',
  stats: { health: 100, energy: 100, hunger: 92, thirst: 90, warmth: 85 },
  inventory: { ...INITIAL_INVENTORY },
  carriedLogs: 0,
  maxLogs: 2,
  equippedTool: 'axe',
  lighterOn: false,
  activeBlueprint: null,
  blueprintValid: true,
  interactPrompt: null,
  toast: null,
  fps: 60,
  isNearFire: false,
  isInWater: false,
  isCrouching: false,
  treesChopped: 0,
  animalsHunted: 0,
  settings: { ...DEFAULT_SETTINGS },
};

function formatTime(hours: number): string {
  const h = Math.floor(hours) % 24;
  const m = Math.floor((hours - Math.floor(hours)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SurvivalEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [showInv, setShowInv] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showCredits, setShowCredits] = useState(false);
  const [lang, setLang] = useState<'ar' | 'en'>('ar');

  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new SurvivalEngine(mountRef.current, (snap) => setHud(snap));
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!hud.started || hud.dead) return;
      if (e.code === 'KeyI' || e.code === 'Tab') {
        e.preventDefault();
        setShowInv((v) => !v);
        setShowGuide(false);
      }
      if (e.code === 'KeyB') {
        setShowGuide((v) => !v);
        setShowInv(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hud.started, hud.dead]);

  const anyModal = showInv || showGuide || showSettings;

  const statItems = [
    { key: 'health', label: 'الصحة', val: hud.stats.health, color: 'bg-rose-500', icon: Heart },
    { key: 'energy', label: 'الطاقة', val: hud.stats.energy, color: 'bg-amber-400', icon: Zap },
    { key: 'hunger', label: 'الجوع', val: hud.stats.hunger, color: 'bg-orange-400', icon: Utensils },
    { key: 'thirst', label: 'العطش', val: hud.stats.thirst, color: 'bg-sky-400', icon: Droplets },
    { key: 'warmth', label: 'الدفء', val: hud.stats.warmth, color: 'bg-emerald-400', icon: Thermometer },
  ];

  const tools: Array<{ id: ToolId; key: string; icon: string }> = [
    { id: 'axe', key: '1', icon: '🪓' },
    { id: 'lighter', key: '2', icon: '🔥' },
    { id: 'spear', key: '3', icon: '🗡️' },
    { id: 'torch', key: '4', icon: '🪵' },
  ];

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#090e0b]" dir="rtl">
      {/* Live 3D World Canvas */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Premium Survival Game Main Menu */}
      {!hud.started && (
        <div
          className="absolute inset-0 z-30 flex flex-col justify-between bg-gradient-to-l from-black/75 via-black/30 to-black/15 p-8 sm:p-14"
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
        >
          {/* Top bar: subtle language switch */}
          <div className="flex items-center justify-between">
            <span className="font-mono-num text-[11px] tracking-[0.28em] text-stone-300/75 uppercase">
              BUILD 3.0 · CC0 PBR
            </span>
            <button
              onClick={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
              className="border border-white/20 bg-black/30 px-3 py-1 font-mono-num text-[11px] tracking-widest text-stone-200 backdrop-blur-sm transition hover:border-white/50 hover:bg-white/10"
            >
              {lang === 'ar' ? 'ENGLISH' : 'العربية'}
            </button>
          </div>

          {/* Center-side menu block */}
          <div className="my-auto max-w-md">
            <div className="mb-2 h-[1px] w-14 bg-amber-300/70" />
            <h1 className="font-display text-4xl font-extrabold tracking-[0.06em] text-stone-50 drop-shadow-2xl sm:text-6xl">
              FRONTIER
            </h1>
            <p className="mt-1 font-mono-num text-xs tracking-[0.38em] text-amber-200/85 uppercase sm:text-sm">
              {lang === 'ar' ? 'الغابة الصامتة · UNDISCOVERED' : 'UNDISCOVERED'}
            </p>

            <nav className="mt-10 flex flex-col items-start gap-2.5">
              <button
                onClick={() => engineRef.current?.startGame()}
                className="group relative w-64 border-s-2 border-amber-300/80 bg-black/35 px-5 py-3 text-start text-sm font-bold tracking-[0.18em] text-stone-50 uppercase backdrop-blur-sm transition duration-200 hover:bg-amber-300/15 hover:ps-7"
              >
                {lang === 'ar' ? 'لعبة جديدة — NEW GAME' : 'NEW GAME'}
              </button>

              <button
                disabled={!hud.hasSave}
                onClick={() => engineRef.current?.startGame()}
                className={`w-64 border-s-2 px-5 py-3 text-start text-sm font-bold tracking-[0.18em] uppercase backdrop-blur-sm transition duration-200 ${
                  hud.hasSave
                    ? 'border-white/30 bg-black/25 text-stone-200 hover:border-amber-200 hover:bg-white/10 hover:ps-7'
                    : 'cursor-not-allowed border-white/10 bg-black/15 text-stone-500'
                }`}
              >
                {lang === 'ar' ? 'متابعة — CONTINUE' : 'CONTINUE'}
              </button>

              <button
                onClick={() => setShowSettings(true)}
                className="w-64 border-s-2 border-white/30 bg-black/25 px-5 py-3 text-start text-sm font-bold tracking-[0.18em] text-stone-200 uppercase backdrop-blur-sm transition duration-200 hover:border-amber-200 hover:bg-white/10 hover:ps-7"
              >
                {lang === 'ar' ? 'الإعدادات — SETTINGS' : 'SETTINGS'}
              </button>

              <button
                onClick={() => setShowCredits(true)}
                className="w-64 border-s-2 border-white/30 bg-black/25 px-5 py-3 text-start text-sm font-bold tracking-[0.18em] text-stone-200 uppercase backdrop-blur-sm transition duration-200 hover:border-amber-200 hover:bg-white/10 hover:ps-7"
              >
                {lang === 'ar' ? 'الاعتمادات — CREDITS' : 'CREDITS'}
              </button>
            </nav>
          </div>

          {/* Bottom non-blocking real CC0 loading bar */}
          <div className="flex flex-col gap-1.5">
            {(hud.loadingProgress ?? 0) < 100 && (
              <div className="max-w-sm">
                <div className="mb-1 flex justify-between text-[11px] text-stone-300/85">
                  <span>{hud.loadingLabel || 'جاري تحميل الأصول...'}</span>
                  <span className="font-mono-num">{hud.loadingProgress ?? 0}%</span>
                </div>
                <div className="h-[2px] w-full overflow-hidden bg-white/15">
                  <div
                    className="h-full bg-amber-300/90 transition-all duration-300"
                    style={{ width: `${hud.loadingProgress ?? 0}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Credits Modal */}
      {showCredits && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-panel w-full max-w-md border border-white/15 p-6 text-start">
            <h2 className="font-display text-lg font-bold tracking-widest text-amber-200 uppercase">
              {lang === 'ar' ? 'الاعتمادات ومصادر الأصول' : 'CREDITS & ASSETS'}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-stone-300">
              {lang === 'ar'
                ? 'تم تطوير اللعبة باستخدام أصول ثلاثية الأبعاد وخامات PBR حقيقية مرخصة تحت المشاع الإبداعي CC0 1.0 من Poly Haven.'
                : 'Built with real CC0 1.0 photoscanned 3D models and PBR textures sourced from Poly Haven.'}
            </p>
            <ul className="mt-3 space-y-1 font-mono-num text-[11px] text-stone-400">
              <li>Models: rock_moss_set_01, fern_02, tree_stump_01</li>
              <li>Props: wooden_crate_02, wooden_bucket_01, wooden_lantern_01</li>
              <li>PBR: forest_floor, brown_mud_leaves_01, dry_river_pebbles</li>
              <li>PBR: cliff_side, weathered_planks, bark_brown_02</li>
            </ul>
            <button
              onClick={() => setShowCredits(false)}
              className="mt-5 w-full border border-white/20 bg-white/10 py-2 text-xs font-bold tracking-widest text-white uppercase hover:bg-white/20"
            >
              {lang === 'ar' ? 'إغلاق' : 'CLOSE'}
            </button>
          </div>
        </div>
      )}

      {/* Active HUD */}
      {hud.started && !hud.dead && (
        <>
          {/* Top 3-zone HUD */}
          <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-start justify-between gap-2 p-3 sm:p-4">
            {/* Right: Zone, Day & Weather */}
            <div className="glass-pill flex flex-col gap-1 rounded-2xl px-3.5 py-2 text-xs">
              <div className="flex items-center gap-1.5 font-bold text-emerald-300">
                <Compass className="h-3.5 w-3.5" />
                <span>{hud.zone}</span>
              </div>
              <div className="flex items-center gap-2.5 text-stone-200">
                <span className="font-mono-num">اليوم {hud.day}</span>
                <span className="font-mono-num">{formatTime(hud.timeOfDay)}</span>
                <span className="inline-flex items-center gap-1 text-amber-200">
                  {hud.weather === 'rain' ? <CloudRain className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
                  {WEATHER_LABELS[hud.weather]}
                </span>
              </div>
              {hud.settings.showFps && <div className="font-mono-num text-[10px] text-stone-400">FPS: {hud.fps}</div>}
            </div>

            {/* Center: Carried logs & Toast */}
            <div className="flex flex-col items-center gap-2">
              {hud.carriedLogs > 0 && (
                <div className="glass-pill rounded-full px-3.5 py-1 text-xs font-bold text-amber-300">
                  🪵 الجذوع المحمولة: {hud.carriedLogs}/{hud.maxLogs}
                </div>
              )}
              {hud.toast && (
                <div className="glass-panel animate-fade-in rounded-xl px-4 py-1.5 text-xs font-bold text-white shadow-lg">
                  {hud.toast}
                </div>
              )}
            </div>

            {/* Left: Quick Buttons */}
            <div className="pointer-events-auto flex items-center gap-1.5">
              <button
                onClick={() => {
                  setShowInv(true);
                  setShowGuide(false);
                }}
                className="glass-pill flex h-10 w-10 items-center justify-center rounded-xl text-stone-100 hover:bg-white/15"
                title="الحقيبة (I)"
              >
                <Backpack className="h-4 w-4" />
              </button>
              <button
                onClick={() => {
                  setShowGuide(true);
                  setShowInv(false);
                }}
                className="glass-pill flex h-10 w-10 items-center justify-center rounded-xl text-amber-200 hover:bg-white/15"
                title="البناء (B)"
              >
                <BookOpen className="h-4 w-4" />
              </button>
              <button
                onClick={() => engineRef.current?.setPaused(!hud.paused)}
                className="glass-pill flex h-10 w-10 items-center justify-center rounded-xl text-stone-100 hover:bg-white/15"
                title="إيقاف (Esc)"
              >
                <Pause className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Center Crosshair */}
          {!anyModal && !hud.paused && (
            <div className="pointer-events-none fixed left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
              <div className="h-1.5 w-1.5 rounded-full bg-white/80 shadow-[0_0_6px_rgba(0,0,0,0.9)]" />
            </div>
          )}

          {/* Interact Prompt */}
          {hud.interactPrompt && !anyModal && !hud.paused && (
            <div className="pointer-events-none fixed left-1/2 top-[58%] z-20 -translate-x-1/2">
              <div className="glass-panel rounded-xl border-amber-300/40 px-4 py-1.5 text-xs font-bold text-amber-200 shadow-lg">
                {hud.interactPrompt}
              </div>
            </div>
          )}

          {/* Desktop Bottom Stats & Hotbar */}
          <div className="pointer-events-none fixed bottom-4 left-4 right-4 z-20 hidden items-end justify-between md:flex">
            {/* Stats */}
            <div className="glass-pill flex flex-col gap-1.5 rounded-2xl p-3">
              {statItems.map(({ key, label, val, color, icon: Icon }) => (
                <div key={key} className="flex items-center gap-2 text-[11px]">
                  <Icon className="h-3.5 w-3.5 text-stone-300" />
                  <span className="w-10 text-stone-300">{label}</span>
                  <div className="h-2 w-28 overflow-hidden rounded-full bg-white/10">
                    <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${Math.round(val)}%` }} />
                  </div>
                  <span className="font-mono-num w-7 text-left text-stone-200">{Math.round(val)}</span>
                </div>
              ))}
            </div>

            {/* Tool Hotbar */}
            <div className="pointer-events-auto glass-pill flex items-center gap-1.5 rounded-2xl p-2">
              {tools.map((t) => {
                const active = hud.equippedTool === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => engineRef.current?.equipTool(t.id)}
                    className={`flex flex-col items-center rounded-xl border px-3 py-1.5 text-xs transition ${
                      active
                        ? 'border-emerald-400/70 bg-emerald-500/25 text-white'
                        : 'border-white/5 bg-white/5 text-stone-300 hover:bg-white/10'
                    }`}
                  >
                    <span className="text-lg">{t.icon}</span>
                    <span className="text-[10px]">{TOOL_LABELS[t.id]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mobile compact status bar + touch controls */}
          <div className="pointer-events-none fixed left-3 top-20 z-20 flex flex-col gap-1 md:hidden">
            {statItems.map(({ key, val, color, icon: Icon }) => (
              <div key={key} className="glass-pill flex items-center gap-1.5 rounded-full px-2 py-1">
                <Icon className="h-3 w-3 text-stone-200" />
                <div className="h-1.5 w-16 overflow-hidden rounded-full bg-white/15">
                  <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.round(val)}%` }} />
                </div>
              </div>
            ))}
          </div>

          {!anyModal && !hud.paused && (
            <MobileControls
              engine={engineRef.current}
              hasBlueprint={!!hud.activeBlueprint}
              carriedLogs={hud.carriedLogs}
              hasInteract={!!hud.interactPrompt}
              isCrouching={hud.isCrouching}
            />
          )}

          {/* Fire warmth badge */}
          {hud.isNearFire && (
            <div className="pointer-events-none fixed bottom-24 left-1/2 z-20 -translate-x-1/2 rounded-full border border-orange-400/40 bg-orange-500/20 px-3 py-1 text-[11px] font-bold text-orange-200">
              <Flame className="mr-1 inline h-3 w-3" /> تتدفأ قرب النار
            </div>
          )}
        </>
      )}

      {/* Modals */}
      {showInv && (
        <InventoryModal
          inventory={hud.inventory}
          carriedLogs={hud.carriedLogs}
          onConsume={(id) => engineRef.current?.consumeItem(id)}
          onCraft={(id) => engineRef.current?.craftRecipe(id)}
          onClose={() => setShowInv(false)}
        />
      )}

      {showGuide && (
        <SurvivalGuideModal
          inventory={hud.inventory}
          carriedLogs={hud.carriedLogs}
          onSelectBlueprint={(id) => engineRef.current?.selectBlueprint(id)}
          onClose={() => setShowGuide(false)}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={hud.settings}
          onChange={(p) => engineRef.current?.updateSettings(p)}
          onClose={() => setShowSettings(false)}
        />
      )}

      {/* Pause Overlay */}
      {hud.started && hud.paused && !hud.dead && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="glass-panel flex w-full max-w-xs flex-col gap-3 rounded-2xl p-6 text-center shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-white">إيقاف مؤقت</h2>
            <div className="flex justify-around rounded-xl bg-white/5 py-2 text-xs text-stone-300">
              <span>أشجار مقطوعة: <b className="text-emerald-300">{hud.treesChopped}</b></span>
              <span>صيد: <b className="text-amber-300">{hud.animalsHunted}</b></span>
            </div>
            <button
              onClick={() => engineRef.current?.setPaused(false)}
              className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white hover:bg-emerald-500"
            >
              <Play className="h-4 w-4 fill-current" /> متابعة
            </button>
            <button
              onClick={() => setShowSettings(true)}
              className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-2.5 text-sm font-bold text-stone-100 hover:bg-white/10"
            >
              <Settings className="h-4 w-4" /> الإعدادات
            </button>
            <button
              onClick={() => engineRef.current?.restartGame()}
              className="flex items-center justify-center gap-2 rounded-xl border border-rose-400/30 bg-rose-500/15 py-2.5 text-sm font-bold text-rose-200 hover:bg-rose-500/25"
            >
              <RotateCcw className="h-4 w-4" /> بداية جديدة
            </button>
          </div>
        </div>
      )}

      {/* Death Screen */}
      {hud.dead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
          <div className="glass-panel flex w-full max-w-sm flex-col items-center gap-4 rounded-2xl p-6 text-center shadow-2xl">
            <Axe className="h-10 w-10 text-rose-400" />
            <h2 className="font-display text-2xl font-bold text-rose-400">انتهت الرحلة</h2>
            <p className="text-sm text-stone-200">{hud.deathReason}</p>
            <div className="flex gap-4 text-xs text-stone-300">
              <span>الأيام: {hud.day}</span>
              <span>الأشجار: {hud.treesChopped}</span>
              <span>الصيد: {hud.animalsHunted}</span>
            </div>
            <button
              onClick={() => engineRef.current?.restartGame()}
              className="mt-2 flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-emerald-500"
            >
              <RotateCcw className="h-4 w-4" /> إعادة المحاولة
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
