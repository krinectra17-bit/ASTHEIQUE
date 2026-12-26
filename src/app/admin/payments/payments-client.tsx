'use client';

import React, { useState } from 'react';
import { AdminPaymentRecord } from '../actions';
import { formatPrice } from '@/lib/utils';
import {
  CreditCard,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Clock,
  Search,
  AlertTriangle,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export function PaymentsClient({
  initialPayments,
  razorpayConfigured = false,
}: {
  initialPayments: AdminPaymentRecord[];
  razorpayConfigured?: boolean;
}) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredPayments = initialPayments.filter(
    (p) =>
      p.orderNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.razorpayPaymentId && p.razorpayPaymentId.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (p.razorpayOrderId && p.razorpayOrderId.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const capturedTotal = initialPayments
    .filter((p) => p.status.toUpperCase() === 'CAPTURED' || p.status.toUpperCase() === 'PAID')
    .reduce((sum, p) => sum + p.amount, 0);

  return (
    <div className="space-y-6">
      {/* Real Summary Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white border border-[#E9DFD2] rounded-2xl p-5 flex items-center justify-between shadow-sm">
          <div>
            <span className="text-[11px] uppercase tracking-wider text-[#30251F]/60 block font-semibold">
              Verified Captured Volume
            </span>
            <span className="font-editorial text-2xl font-bold text-[#30251F] mt-1 block">
              {formatPrice(capturedTotal)}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
            <ShieldCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-[#E9DFD2] rounded-2xl p-5 flex items-center justify-between shadow-sm">
          <div>
            <span className="text-[11px] uppercase tracking-wider text-[#30251F]/60 block font-semibold">
              Gateway Status
            </span>
            <span
              className={cn(
                'font-semibold text-sm mt-1 block',
                razorpayConfigured ? 'text-emerald-700' : 'text-amber-700'
              )}
            >
              {razorpayConfigured ? 'Razorpay Live Keys Connected' : 'Awaiting Razorpay Credentials'}
            </span>
          </div>
          <div
            className={cn(
              'w-10 h-10 rounded-xl border flex items-center justify-center',
              razorpayConfigured
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-amber-50 border-amber-200 text-amber-700'
            )}
          >
            {razorpayConfigured ? (
              <CreditCard className="w-5 h-5" />
            ) : (
              <AlertTriangle className="w-5 h-5" />
            )}
          </div>
        </div>

        <div className="bg-white border border-[#E9DFD2] rounded-2xl p-5 flex items-center justify-between shadow-sm">
          <div>
            <span className="text-[11px] uppercase tracking-wider text-[#30251F]/60 block font-semibold">
              Recorded Transactions
            </span>
            <span className="font-editorial text-2xl font-bold text-[#30251F] mt-1 block">
              {initialPayments.length}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#F8F4ED] border border-[#E9DFD2] flex items-center justify-center text-[#B97852]">
            <Clock className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-[#30251F]/40 absolute left-3.5 top-3" />
        <input
          type="text"
          placeholder="Search by Order # or Razorpay Payment ID..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full bg-white border border-[#E9DFD2] rounded-xl pl-10 pr-4 py-2.5 text-xs text-[#30251F] focus:outline-none focus:border-[#C99A68]"
        />
      </div>

      {/* Ledger Table or Real Empty State */}
      <div className="bg-white border border-[#E9DFD2] rounded-2xl overflow-hidden shadow-sm">
        {filteredPayments.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-3">
            <div className="w-12 h-12 mx-auto rounded-full bg-[#F8F4ED] border border-[#E9DFD2] flex items-center justify-center text-[#B97852]">
              <CreditCard className="w-6 h-6" />
            </div>
            <h3 className="font-editorial text-lg font-bold text-[#30251F]">
              {searchQuery ? 'No matching transactions found' : 'No payments recorded yet'}
            </h3>
            <p className="text-xs text-[#30251F]/60 max-w-sm mx-auto">
              Verified Razorpay signatures and Cash on Delivery ledger records will appear here once customers place orders.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E9DFD2] text-[10px] uppercase tracking-wider text-[#30251F]/60 bg-[#FAF7F2]">
                  <th className="py-3.5 px-4 font-semibold">Order #</th>
                  <th className="py-3.5 px-4 font-semibold">Razorpay Payment ID</th>
                  <th className="py-3.5 px-4 font-semibold">Razorpay Order ID</th>
                  <th className="py-3.5 px-4 font-semibold">Method</th>
                  <th className="py-3.5 px-4 font-semibold">Status</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Amount</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9DFD2]/50 text-xs text-[#30251F]">
                {filteredPayments.map((p) => {
                  const statusUpper = (p.status || '').toUpperCase();
                  return (
                    <tr key={p.id} className="hover:bg-[#FAF7F2]/60 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-[#30251F]">
                        {p.orderNumber}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[11px] text-[#B97852]">
                        {p.razorpayPaymentId || '—'}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[11px] text-[#30251F]/70">
                        {p.razorpayOrderId || '—'}
                      </td>
                      <td className="py-3.5 px-4 uppercase tracking-wider text-[10px] font-semibold">
                        {p.paymentMethod}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border',
                            statusUpper === 'CAPTURED' || statusUpper === 'PAID'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : statusUpper === 'FAILED'
                              ? 'bg-rose-50 text-rose-800 border-rose-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          )}
                        >
                          {statusUpper === 'CAPTURED' || statusUpper === 'PAID' ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : statusUpper === 'FAILED' ? (
                            <XCircle className="w-3 h-3" />
                          ) : (
                            <Clock className="w-3 h-3" />
                          )}
                          <span>{p.status}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-[#30251F]">
                        {formatPrice(p.amount)}
                      </td>
                      <td className="py-3.5 px-4 text-right text-[11px] text-[#30251F]/60">
                        {new Date(p.createdAt).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
