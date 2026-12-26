'use client';

import React, { useState } from 'react';
import { AdminInventoryItem, AdminInventoryMovement, adjustAdminStock } from '../actions';
import { Boxes, AlertTriangle, Search, RefreshCw, Check, History } from 'lucide-react';
import { formatDate } from '@/lib/utils';

interface InventoryClientProps {
  initialItems: AdminInventoryItem[];
  movements?: AdminInventoryMovement[];
}

export function InventoryClient({ initialItems, movements = [] }: InventoryClientProps) {
  const [items, setItems] = useState<AdminInventoryItem[]>(initialItems);
  const [searchQuery, setSearchQuery] = useState('');
  const [adjustingItem, setAdjustingItem] = useState<AdminInventoryItem | null>(null);
  const [adjustDelta, setAdjustDelta] = useState<number>(10);
  const [adjustReason, setAdjustReason] = useState<string>('Stock restock adjustment');
  const [isSuccess, setIsSuccess] = useState(false);

  const filteredItems = items.filter((p) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return p.productName.toLowerCase().includes(q) || p.productSku.toLowerCase().includes(q);
  });

  const lowStockItems = items.filter((p) => p.availableStock <= p.lowStockThreshold);

  const handleApplyAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustingItem) return;

    const newStock = Math.max(0, adjustingItem.stockQuantity + adjustDelta);

    setItems((prev) =>
      prev.map((p) =>
        p.inventoryId === adjustingItem.inventoryId
          ? {
              ...p,
              stockQuantity: newStock,
              availableStock: Math.max(0, newStock - p.reservedQuantity),
            }
          : p
      )
    );

    setIsSuccess(true);
    await adjustAdminStock(adjustingItem.productId, newStock, adjustReason);
    setTimeout(() => {
      setIsSuccess(false);
      setAdjustingItem(null);
      setAdjustDelta(10);
    }, 800);
  };

  return (
    <div className="space-y-6">
      {lowStockItems.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 p-4 flex items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center flex-shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <h4 className="font-editorial text-sm font-bold text-amber-950">
                Low Stock Alert ({lowStockItems.length} item{lowStockItems.length > 1 ? 's' : ''})
              </h4>
              <p className="text-xs text-amber-800/80">
                Available units are at or below threshold. Restock recommended.
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white p-4 border border-aesthique-beige shadow-sm flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 text-aesthique-espresso/40 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search inventory by title or SKU..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-aesthique-ivory/60 border border-aesthique-beige pl-9 pr-4 py-2 text-xs text-aesthique-espresso focus:outline-none focus:border-aesthique-gold"
          />
        </div>
        <div className="text-xs text-aesthique-espresso/60">
          Tracking <strong className="text-aesthique-espresso">{items.length}</strong> live stock records
        </div>
      </div>

      <div className="bg-white border border-aesthique-beige shadow-sm overflow-hidden">
        {filteredItems.length === 0 ? (
          <div className="p-12 text-center text-xs text-aesthique-espresso/60 space-y-1">
            <Boxes className="w-7 h-7 mx-auto text-aesthique-copper/50 mb-1" />
            <p className="font-semibold text-aesthique-espresso">No inventory records yet</p>
            <p className="text-[11px]">Inventory rows appear automatically when products are created in Admin.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-aesthique-ivory/60 text-aesthique-espresso/70 uppercase tracking-wider text-[10px] font-semibold border-b border-aesthique-beige">
                <tr>
                  <th className="py-3 px-6">Product</th>
                  <th className="py-3 px-4">SKU</th>
                  <th className="py-3 px-4">On Hand</th>
                  <th className="py-3 px-4">Reserved</th>
                  <th className="py-3 px-4">Available</th>
                  <th className="py-3 px-4">Health</th>
                  <th className="py-3 px-6 text-right">Adjust</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-aesthique-beige/50">
                {filteredItems.map((p) => {
                  const isLow = p.availableStock <= p.lowStockThreshold;
                  return (
                    <tr key={p.inventoryId} className="hover:bg-aesthique-ivory/30 transition-colors">
                      <td className="py-4 px-6 font-semibold text-aesthique-espresso">
                        {p.productName}
                        {p.variantName && (
                          <span className="block text-[10px] text-aesthique-copper">{p.variantName}</span>
                        )}
                      </td>
                      <td className="py-4 px-4 font-mono text-aesthique-espresso/80">{p.productSku}</td>
                      <td className="py-4 px-4 font-mono font-semibold">{p.stockQuantity}</td>
                      <td className="py-4 px-4 font-mono text-amber-800">{p.reservedQuantity}</td>
                      <td className="py-4 px-4 font-mono font-bold text-aesthique-espresso">{p.availableStock}</td>
                      <td className="py-4 px-4">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            isLow ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {isLow ? 'Low Stock' : 'Healthy'}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-right">
                        <button
                          type="button"
                          onClick={() => setAdjustingItem(p)}
                          className="inline-flex items-center gap-1 text-xs uppercase tracking-wider font-semibold text-aesthique-copper hover:underline"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Adjust</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Audit History */}
      <div className="bg-white border border-aesthique-beige shadow-sm overflow-hidden">
        <div className="p-4 border-b border-aesthique-beige flex items-center gap-2 bg-[#FAF7F2]">
          <History className="w-4 h-4 text-aesthique-copper" />
          <h3 className="font-editorial text-sm font-bold text-aesthique-espresso">
            Inventory Movement History
          </h3>
        </div>
        {movements.length === 0 ? (
          <div className="p-8 text-center text-xs text-aesthique-espresso/60">
            No stock movements recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-aesthique-ivory/40 text-aesthique-espresso/60 uppercase tracking-wider text-[10px] font-semibold border-b border-aesthique-beige">
                <tr>
                  <th className="py-2.5 px-4">Action</th>
                  <th className="py-2.5 px-4">Delta</th>
                  <th className="py-2.5 px-4">Reason</th>
                  <th className="py-2.5 px-4">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-aesthique-beige/50">
                {movements.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2.5 px-4 font-mono uppercase text-[11px] text-aesthique-copper">{m.actionType}</td>
                    <td className={`py-2.5 px-4 font-mono font-bold ${m.changeQuantity >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {m.changeQuantity >= 0 ? `+${m.changeQuantity}` : m.changeQuantity}
                    </td>
                    <td className="py-2.5 px-4 text-aesthique-espresso/80">{m.reason || '—'}</td>
                    <td className="py-2.5 px-4 text-[11px] text-aesthique-espresso/60">{formatDate(m.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {adjustingItem && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-aesthique-beige shadow-2xl max-w-md w-full p-6 space-y-5">
            <div>
              <span className="text-[10px] uppercase font-bold tracking-wider text-aesthique-copper block">
                Stock Audit Adjustment
              </span>
              <h3 className="font-editorial text-lg font-bold text-aesthique-espresso">
                {adjustingItem.productName}
              </h3>
              <span className="text-xs font-mono text-aesthique-espresso/60">
                SKU: {adjustingItem.productSku} • Current On Hand: {adjustingItem.stockQuantity}
              </span>
            </div>

            {isSuccess ? (
              <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 font-semibold">
                <Check className="w-4 h-4 text-emerald-600" />
                <span>Stock level updated &amp; logged in inventory audit trail.</span>
              </div>
            ) : (
              <form onSubmit={handleApplyAdjustment} className="space-y-4 text-xs">
                <div className="space-y-1">
                  <label className="uppercase tracking-wider font-semibold text-aesthique-espresso block">
                    Quantity Change (+/- units)
                  </label>
                  <input
                    type="number"
                    required
                    value={adjustDelta}
                    onChange={(e) => setAdjustDelta(Number(e.target.value))}
                    className="w-full bg-aesthique-ivory/60 border border-aesthique-beige p-2.5 font-mono text-sm font-bold text-aesthique-espresso focus:outline-none focus:border-aesthique-gold"
                  />
                  <span className="text-[11px] text-aesthique-copper font-medium block pt-1">
                    New Target Stock: {Math.max(0, adjustingItem.stockQuantity + adjustDelta)} units
                  </span>
                </div>

                <div className="space-y-1">
                  <label className="uppercase tracking-wider font-semibold text-aesthique-espresso block">
                    Reason / Audit Note
                  </label>
                  <input
                    type="text"
                    required
                    value={adjustReason}
                    onChange={(e) => setAdjustReason(e.target.value)}
                    className="w-full bg-aesthique-ivory/60 border border-aesthique-beige p-2.5 text-xs text-aesthique-espresso focus:outline-none focus:border-aesthique-gold"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-aesthique-beige">
                  <button
                    type="button"
                    onClick={() => setAdjustingItem(null)}
                    className="px-4 py-2 uppercase tracking-wider font-semibold text-aesthique-espresso"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="bg-aesthique-espresso text-aesthique-ivory px-6 py-2 uppercase tracking-wider font-semibold hover:bg-black"
                  >
                    Apply Adjustment
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
