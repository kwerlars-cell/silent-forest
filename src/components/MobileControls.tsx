import { useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Axe, Flame, Hand, RotateCw, Trash2, X } from 'lucide-react';
import type { SurvivalEngine } from '../game/engine';

interface Props {
  engine: SurvivalEngine | null;
  hasBlueprint: boolean;
  carriedLogs: number;
  hasInteract: boolean;
  isCrouching: boolean;
}

export function MobileControls({ engine, hasBlueprint, carriedLogs, hasInteract, isCrouching }: Props) {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const joyOrigin = useRef<{ x: number; y: number } | null>(null);
  const lookLast = useRef<{ x: number; y: number } | null>(null);

  const onJoyStart = (e: React.TouchEvent) => {
    const t = e.changedTouches[0];
    joyOrigin.current = { x: t.clientX, y: t.clientY };
  };

  const onJoyMove = (e: React.TouchEvent) => {
    if (!joyOrigin.current || !engine) return;
    const t = e.changedTouches[0];
    const maxR = 46;
    const dx = t.clientX - joyOrigin.current.x;
    const dy = t.clientY - joyOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, dist);
    const ang = Math.atan2(dy, dx);
    const kx = Math.cos(ang) * clamped;
    const ky = Math.sin(ang) * clamped;
    setKnob({ x: kx, y: ky });
    const nx = kx / maxR;
    const ny = -ky / maxR;
    engine.setMobileMove(nx, ny, ny > 0.85);
  };

  const onJoyEnd = () => {
    joyOrigin.current = null;
    setKnob({ x: 0, y: 0 });
    engine?.setMobileMove(0, 0, false);
  };

  const onLookStart = (e: React.TouchEvent) => {
    const t = e.changedTouches[0];
    lookLast.current = { x: t.clientX, y: t.clientY };
  };

  const onLookMove = (e: React.TouchEvent) => {
    if (!lookLast.current || !engine) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - lookLast.current.x;
    const dy = t.clientY - lookLast.current.y;
    lookLast.current = { x: t.clientX, y: t.clientY };
    engine.addLookDelta(dx * 1.8, dy * 1.8);
  };

  const onLookEnd = () => {
    lookLast.current = null;
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 md:hidden">
      {/* Right half touch look area */}
      <div
        className="pointer-events-auto absolute top-16 bottom-36 right-0 w-1/2"
        onTouchStart={onLookStart}
        onTouchMove={onLookMove}
        onTouchEnd={onLookEnd}
        onTouchCancel={onLookEnd}
      />

      {/* Movement Joystick (Bottom Left) */}
      <div
        className="pointer-events-auto absolute bottom-6 left-6 h-28 w-28 rounded-full border border-white/20 bg-black/30 backdrop-blur-sm"
        onTouchStart={onJoyStart}
        onTouchMove={onJoyMove}
        onTouchEnd={onJoyEnd}
        onTouchCancel={onJoyEnd}
      >
        <div
          className="absolute top-1/2 left-1/2 h-12 w-12 -translate-x-1/2 -translate-y-1/2 rounded-full border border-emerald-300/60 bg-emerald-400/35 shadow-lg"
          style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }}
        />
      </div>

      {/* Action Buttons (Bottom Right) */}
      <div className="pointer-events-auto absolute bottom-6 right-5 flex flex-col items-end gap-3">
        {hasBlueprint && (
          <div className="flex gap-2">
            <button
              onClick={() => engine?.rotateBlueprint()}
              className="flex h-11 w-11 items-center justify-center rounded-full glass-pill text-amber-200 active:scale-90"
            >
              <RotateCw className="h-5 w-5" />
            </button>
            <button
              onClick={() => engine?.selectBlueprint(null)}
              className="flex h-11 w-11 items-center justify-center rounded-full glass-pill text-rose-300 active:scale-90"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        )}

        <div className="flex items-center gap-2.5">
          {carriedLogs > 0 && (
            <button
              onClick={() => engine?.dropLog()}
              className="flex h-11 w-11 items-center justify-center rounded-full glass-pill text-amber-300 active:scale-90"
              title="إسقاط الجذع"
            >
              <Trash2 className="h-5 w-5" />
            </button>
          )}
          <button
            onClick={() => engine?.toggleLighter()}
            className="flex h-11 w-11 items-center justify-center rounded-full glass-pill text-orange-300 active:scale-90"
          >
            <Flame className="h-5 w-5" />
          </button>
          <button
            onClick={() => engine?.toggleCrouch()}
            className={`flex h-11 w-11 items-center justify-center rounded-full glass-pill active:scale-90 ${
              isCrouching ? 'border-emerald-400/70 text-emerald-300' : 'text-stone-200'
            }`}
          >
            <ArrowDown className="h-5 w-5" />
          </button>
          <button
            onClick={() => engine?.triggerJump()}
            className="flex h-12 w-12 items-center justify-center rounded-full glass-pill text-stone-100 active:scale-90"
          >
            <ArrowUp className="h-5 w-5" />
          </button>
        </div>

        <div className="flex items-center gap-3">
          {hasInteract && (
            <button
              onClick={() => engine?.triggerInteract()}
              className="flex h-14 w-14 items-center justify-center rounded-full border border-amber-300/60 bg-amber-500/35 text-amber-100 shadow-lg active:scale-90"
            >
              <Hand className="h-6 w-6" />
            </button>
          )}
          <button
            onClick={() => engine?.triggerPrimaryAction()}
            className="flex h-16 w-16 items-center justify-center rounded-full border border-emerald-300/70 bg-emerald-600/45 text-white shadow-xl active:scale-90"
          >
            <Axe className="h-7 w-7" />
          </button>
        </div>
      </div>
    </div>
  );
}
