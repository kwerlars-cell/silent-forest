import { Backpack, Hammer, X } from 'lucide-react';
import { ITEM_DEFS, RECIPES } from '../game/constants';
import type { ItemId } from '../game/types';

interface Props {
  inventory: Record<ItemId, number>;
  carriedLogs: number;
  onConsume: (id: ItemId) => void;
  onCraft: (id: ItemId) => void;
  onClose: () => void;
}

export function InventoryModal({ inventory, carriedLogs, onConsume, onCraft, onClose }: Props) {
  const items = Object.values(ITEM_DEFS).filter((def) => (inventory[def.id] || 0) > 0 || (def.id === 'log' && carriedLogs > 0));

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
      <div className="glass-panel flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Backpack className="h-5 w-5 text-emerald-400" />
            <h2 className="font-display text-lg font-bold text-white">الحقيبة والصناعة</h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-stone-300 hover:bg-white/10 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="custom-scroll grid flex-1 grid-cols-1 gap-5 overflow-y-auto p-5 md:grid-cols-2">
          {/* Inventory */}
          <div>
            <h3 className="mb-3 text-sm font-bold text-emerald-300">الموارد والأغراض</h3>
            {items.length === 0 ? (
              <p className="rounded-xl border border-white/5 bg-white/5 p-4 text-sm text-stone-400">الحقيبة فارغة حالياً.</p>
            ) : (
              <div className="space-y-2">
                {items.map((def) => {
                  const qty = def.id === 'log' ? inventory.log + carriedLogs : inventory[def.id];
                  return (
                    <div
                      key={def.id}
                      className="flex items-center justify-between rounded-xl border border-white/8 bg-white/5 px-3 py-2.5"
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-xl">{def.icon}</span>
                        <div>
                          <div className="text-sm font-bold text-stone-100">
                            {def.name} <span className="font-mono-num text-xs text-emerald-300">×{qty}</span>
                          </div>
                          <div className="text-xs text-stone-400">{def.desc}</div>
                        </div>
                      </div>
                      {def.consumable && inventory[def.id] > 0 && (
                        <button
                          onClick={() => onConsume(def.id)}
                          className="rounded-lg bg-emerald-600/80 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
                        >
                          استخدام
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Crafting */}
          <div>
            <div className="mb-3 flex items-center gap-1.5 text-sm font-bold text-amber-300">
              <Hammer className="h-4 w-4" />
              <span>الصناعة اليدوية</span>
            </div>
            <div className="space-y-2.5">
              {RECIPES.map((rec) => {
                const canCraft = Object.entries(rec.cost).every(([k, q]) => (inventory[k as ItemId] || 0) >= (q || 0));
                return (
                  <div
                    key={rec.id}
                    className="rounded-xl border border-white/8 bg-white/5 p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-white">{rec.name}</div>
                        <div className="mt-0.5 text-xs text-stone-400">{rec.desc}</div>
                      </div>
                      <button
                        disabled={!canCraft}
                        onClick={() => onCraft(rec.id)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                          canCraft
                            ? 'bg-amber-600 text-white hover:bg-amber-500'
                            : 'cursor-not-allowed bg-white/10 text-stone-500'
                        }`}
                      >
                        صناعة
                      </button>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {Object.entries(rec.cost).map(([k, q]) => {
                        const have = inventory[k as ItemId] || 0;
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
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
