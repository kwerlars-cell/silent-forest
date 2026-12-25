import { BookOpen, X } from 'lucide-react';
import { BLUEPRINTS, ITEM_DEFS } from '../game/constants';
import type { BlueprintId, ItemId } from '../game/types';

interface Props {
  inventory: Record<ItemId, number>;
  carriedLogs: number;
  onSelectBlueprint: (id: BlueprintId) => void;
  onClose: () => void;
}

export function SurvivalGuideModal({ inventory, carriedLogs, onSelectBlueprint, onClose }: Props) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
      <div className="glass-panel flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-5 w-5 text-amber-400" />
            <h2 className="font-display text-lg font-bold text-white">دليل البقاء ومخططات البناء</h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-stone-300 hover:bg-white/10 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="custom-scroll grid flex-1 grid-cols-1 gap-3 overflow-y-auto p-5 sm:grid-cols-2">
          {Object.values(BLUEPRINTS).map((bp) => {
            const canBuild = Object.entries(bp.cost).every(([k, q]) => {
              const have = k === 'log' ? inventory.log + carriedLogs : inventory[k as ItemId] || 0;
              return have >= (q || 0);
            });
            return (
              <div key={bp.id} className="flex flex-col justify-between rounded-xl border border-white/10 bg-white/5 p-3.5">
                <div>
                  <h3 className="font-display text-sm font-bold text-white">{bp.name}</h3>
                  <p className="mt-1 text-xs text-stone-400">{bp.desc}</p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {Object.entries(bp.cost).map(([k, q]) => {
                      const have = k === 'log' ? inventory.log + carriedLogs : inventory[k as ItemId] || 0;
                      const ok = have >= (q || 0);
                      return (
                        <span
                          key={k}
                          className={`rounded-md px-2 py-0.5 text-[11px] ${
                            ok ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'
                          }`}
                        >
                          {ITEM_DEFS[k as ItemId].name}: {have}/{q}
                        </span>
                      );
                    })}
                  </div>
                </div>

                <button
                  onClick={() => {
                    onSelectBlueprint(bp.id);
                    onClose();
                  }}
                  className={`mt-3 w-full rounded-lg py-2 text-xs font-bold transition ${
                    canBuild
                      ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                      : 'bg-white/10 text-stone-300 hover:bg-white/15'
                  }`}
                >
                  {canBuild ? 'بدء البناء' : 'معاينة المخطط'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
