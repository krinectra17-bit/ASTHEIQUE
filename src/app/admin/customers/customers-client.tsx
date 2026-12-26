'use client';

import React, { useState } from 'react';
import { AdminCustomerProfile } from '../actions';
import { formatPrice } from '@/lib/utils';
import { Users, Mail, Phone, ShoppingBag, Calendar, Search } from 'lucide-react';

export function CustomersClient({
  initialCustomers,
}: {
  initialCustomers: AdminCustomerProfile[];
}) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredCustomers = initialCustomers.filter((c) => {
    const q = searchQuery.toLowerCase();
    return (
      (c.firstName || '').toLowerCase().includes(q) ||
      (c.lastName || '').toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      (c.phone || '').includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-[#30251F]/40 absolute left-3.5 top-3" />
        <input
          type="text"
          placeholder="Search customer by name, email or mobile..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full bg-white border border-[#E9DFD2] rounded-xl pl-10 pr-4 py-2.5 text-xs text-[#30251F] focus:outline-none focus:border-[#C99A68]"
        />
      </div>

      <div className="bg-white border border-[#E9DFD2] rounded-2xl overflow-hidden shadow-sm">
        {filteredCustomers.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-3">
            <div className="w-12 h-12 mx-auto rounded-full bg-[#F8F4ED] border border-[#E9DFD2] flex items-center justify-center text-[#B97852]">
              <Users className="w-6 h-6" />
            </div>
            <h3 className="font-editorial text-lg font-bold text-[#30251F]">
              {searchQuery ? 'No matching customers found' : 'No registered customers yet'}
            </h3>
            <p className="text-xs text-[#30251F]/60 max-w-sm mx-auto">
              {searchQuery
                ? 'Try clearing your search filter to view all registered accounts.'
                : 'Customer profiles will appear here automatically once shoppers create accounts or complete orders.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E9DFD2] text-[10px] uppercase tracking-wider text-[#30251F]/60 bg-[#FAF7F2]">
                  <th className="py-3.5 px-4 font-semibold">Customer</th>
                  <th className="py-3.5 px-4 font-semibold">Contact Details</th>
                  <th className="py-3.5 px-4 font-semibold text-center">Orders</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Total Spend</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9DFD2]/50 text-xs text-[#30251F]">
                {filteredCustomers.map((c) => (
                  <tr key={c.id} className="hover:bg-[#FAF7F2]/60 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-[#F8F4ED] border border-[#E9DFD2] flex items-center justify-center font-editorial font-bold text-[#B97852] uppercase">
                          {(c.firstName || c.email).charAt(0)}
                        </div>
                        <div>
                          <span className="font-semibold text-[#30251F] block">
                            {c.firstName || c.lastName
                              ? `${c.firstName || ''} ${c.lastName || ''}`.trim()
                              : 'Guest Customer'}
                          </span>
                          <span className="text-[10px] text-[#30251F]/50 font-mono">
                            ID: {c.id.substring(0, 8)}...
                          </span>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 space-y-1">
                      <div className="flex items-center gap-1.5 text-[11px] text-[#30251F]/80">
                        <Mail className="w-3 h-3 text-[#C99A68]" />
                        <span>{c.email}</span>
                      </div>
                      {c.phone && (
                        <div className="flex items-center gap-1.5 text-[11px] text-[#30251F]/70">
                          <Phone className="w-3 h-3 text-[#C99A68]" />
                          <span>{c.phone}</span>
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <span className="inline-flex items-center gap-1 bg-[#F8F4ED] border border-[#E9DFD2] px-2.5 py-1 rounded-full text-[11px] font-semibold">
                        <ShoppingBag className="w-3 h-3 text-[#B97852]" />
                        <span>{c.orderCount}</span>
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-right font-bold text-[#B97852]">
                      {formatPrice(c.totalSpent)}
                    </td>

                    <td className="py-3.5 px-4 text-right text-[11px] text-[#30251F]/60">
                      <div className="inline-flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        <span>
                          {new Date(c.createdAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </div>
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
