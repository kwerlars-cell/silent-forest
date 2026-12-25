import { Settings, X } from 'lucide-react';
import type { GameSettings, QualityLevel } from '../game/types';

interface Props {
  settings: GameSettings;
  onChange: (partial: Partial<GameSettings>) => void;
  onClose: () => void;
}

const QUALITIES: Array<{ id: QualityLevel; label: string }> = [
  { id: 'low', label: 'منخفض (جوال اقتصادي)' },
  { id: 'medium', label: 'متوسط (متوازن)' },
  { id: 'high', label: 'عالٍ' },
  { id: 'ultra', label: 'فائق' },
];

export function SettingsModal({ settings, onChange, onClose }: Props) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="glass-panel w-full max-w-md rounded-2xl p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-emerald-400" />
            <h2 className="font-display text-lg font-bold text-white">الإعدادات</h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-stone-300 hover:bg-white/10 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 text-sm">
          <div>
            <label className="mb-1.5 block text-stone-300">جودة الرسومات</label>
            <div className="grid grid-cols-2 gap-2">
              {QUALITIES.map((q) => (
                <button
                  key={q.id}
                  onClick={() => onChange({ quality: q.id })}
                  className={`rounded-lg border px-2.5 py-2 text-xs font-bold transition ${
                    settings.quality === q.id
                      ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                      : 'border-white/10 bg-white/5 text-stone-300 hover:bg-white/10'
                  }`}
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs text-stone-300">
              <span>مستوى الصوت العام</span>
              <span className="font-mono-num">{Math.round(settings.masterVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.masterVolume}
              onChange={(e) => onChange({ masterVolume: Number(e.target.value) })}
              className="w-full accent-emerald-500"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs text-stone-300">
              <span>مجال الرؤية (FOV)</span>
              <span className="font-mono-num">{settings.fov}°</span>
            </div>
            <input
              type="range"
              min={55}
              max={90}
              step={1}
              value={settings.fov}
              onChange={(e) => onChange({ fov: Number(e.target.value) })}
              className="w-full accent-emerald-500"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs text-stone-300">
              <span>حساسية الكاميرا</span>
              <span className="font-mono-num">{settings.sensitivity.toFixed(1)}×</span>
            </div>
            <input
              type="range"
              min={0.4}
              max={2.2}
              step={0.1}
              value={settings.sensitivity}
              onChange={(e) => onChange({ sensitivity: Number(e.target.value) })}
              className="w-full accent-emerald-500"
            />
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3 py-2">
            <span className="text-xs text-stone-200">إظهار عداد الإطارات (FPS)</span>
            <input
              type="checkbox"
              checked={settings.showFps}
              onChange={(e) => onChange({ showFps: e.target.checked })}
              className="h-4 w-4 accent-emerald-500"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
