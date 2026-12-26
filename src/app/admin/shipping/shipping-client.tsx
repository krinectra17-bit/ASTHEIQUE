'use client';

import React, { useState } from 'react';
import { AdminShipmentRecord } from '../actions';
import { Truck, Search, ExternalLink, PackageCheck, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';

export function ShippingClient({
  initialShipments,
  shiprocketConfigured = false,
}: {
  initialShipments: AdminShipmentRecord[];
  shiprocketConfigured?: boolean;
}) {
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = initialShipments.filter(
    (s) =>
      s.orderNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.awbCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.courierName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Honest Integration Status */}
      <div
        className={cn(
          'border rounded-2xl p-5 flex items-center justify-between gap-4 shadow-sm',
          shiprocketConfigured
            ? 'bg-emerald-50/70 border-emerald-200'
            : 'bg-amber-50/80 border-amber-200'
        )}
      >
        <div className="flex items-start gap-3">
          {shiprocketConfigured ? (
            <Truck className="w-5 h-5 text-emerald-700 mt-0.5" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-amber-700 mt-0.5" />
          )}
          <div>
            <h3 className="font-editorial font-bold text-sm text-[#30251F]">
              {shiprocketConfigured
                ? 'Shiprocket API Connected'
                : 'Shiprocket Credentials Not Configured'}
            </h3>
            <p className="text-xs text-[#30251F]/70 mt-0.5">
              {shiprocketConfigured
                ? 'Automated AWB creation and live courier webhook sync are active.'
                : 'Add SHIPROCKET_EMAIL and SHIPROCKET_PASSWORD in environment variables to enable live automated AWB generation.'}
            </p>
          </div>
        </div>
        <span
          className={cn(
            'text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full border shrink-0',
            shiprocketConfigured
              ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
              : 'bg-amber-100 text-amber-800 border-amber-300'
          )}
        >
          {shiprocketConfigured ? 'Live Connected' : 'Manual Mode'}
        </span>
      </div>

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-[#30251F]/40 absolute left-3.5 top-3" />
        <input
          type="text"
          placeholder="Search by Order #, AWB or Courier..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full bg-white border border-[#E9DFD2] rounded-xl pl-10 pr-4 py-2.5 text-xs text-[#30251F] focus:outline-none focus:border-[#C99A68]"
        />
      </div>

      {/* Shipments Table or Empty State */}
      <div className="bg-white border border-[#E9DFD2] rounded-2xl overflow-hidden shadow-sm">
        {filtered.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-3">
            <div className="w-12 h-12 mx-auto rounded-full bg-[#F8F4ED] border border-[#E9DFD2] flex items-center justify-center text-[#B97852]">
              <Truck className="w-6 h-6" />
            </div>
            <h3 className="font-editorial text-lg font-bold text-[#30251F]">
              {searchQuery ? 'No matching shipments found' : 'No shipments recorded yet'}
            </h3>
            <p className="text-xs text-[#30251F]/60 max-w-sm mx-auto">
              Real shipment dispatches and tracking records appear here when customer orders are fulfilled.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E9DFD2] text-[10px] uppercase tracking-wider text-[#30251F]/60 bg-[#FAF7F2]">
                  <th className="py-3.5 px-4 font-semibold">Order #</th>
                  <th className="py-3.5 px-4 font-semibold">Courier</th>
                  <th className="py-3.5 px-4 font-semibold">AWB Tracking Number</th>
                  <th className="py-3.5 px-4 font-semibold">Mode</th>
                  <th className="py-3.5 px-4 font-semibold">Status</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Tracking</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9DFD2]/50 text-xs text-[#30251F]">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-[#FAF7F2]/60 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-[#30251F]">
                      {s.orderNumber}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-[#30251F]">
                      {s.courierName}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[11px] text-[#B97852]">
                      {s.awbCode}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={cn(
                          'text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded border',
                          s.isRealApi
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-stone-50 text-stone-700 border-stone-200'
                        )}
                      >
                        {s.isRealApi ? 'Shiprocket API' : 'Manual / Pending'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center gap-1 bg-indigo-50 text-indigo-800 border border-indigo-200 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider">
                        <PackageCheck className="w-3 h-3" />
                        <span>{s.status.replace('_', ' ')}</span>
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {s.trackingUrl ? (
                        <a
                          href={s.trackingUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-[#B97852] hover:text-[#30251F] font-semibold"
                        >
                          <span>Track</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-[11px] text-[#30251F]/40">Not assigned</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
