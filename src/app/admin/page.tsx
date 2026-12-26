import React from 'react';
import Link from 'next/link';
import { checkAdminAuth, getAdminKpis, getAdminOrders } from './actions';
import { formatPrice, formatDate } from '@/lib/utils';
import {
  TrendingUp,
  ShoppingBag,
  Package,
  AlertTriangle,
  ArrowRight,
  Plus,
  Users,
  Activity,
  BarChart3,
  Inbox,
} from 'lucide-react';

export const metadata = {
  title: 'Executive Overview | AESTHIQUE Admin',
};

export default async function AdminDashboardPage() {
  const auth = await checkAdminAuth();
  if (!auth.authenticated) {
    return null;
  }

  const [kpis, orders] = await Promise.all([getAdminKpis(), getAdminOrders()]);
  const recentOrders = orders.slice(0, 6);
  const maxSaleDay = Math.max(...kpis.salesByDay.map((s) => s.amount), 1);
  const hasAnySales = kpis.salesByDay.some((s) => s.amount > 0);

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-aesthique-beige pb-6">
        <div>
          <span className="text-[10px] uppercase tracking-[0.25em] text-aesthique-copper font-semibold block">
            Executive Summary
          </span>
          <h1 className="font-editorial text-3xl font-bold text-aesthique-espresso">
            Dashboard Overview
          </h1>
          <p className="text-xs text-aesthique-espresso/70 mt-1">
            Live database performance metrics, inventory levels, verified revenue, and customer orders.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/admin/products"
            className="inline-flex items-center gap-1.5 bg-aesthique-espresso text-aesthique-ivory text-xs uppercase tracking-wider font-semibold px-4 py-2.5 hover:bg-black transition-colors"
          >
            <Plus className="w-3.5 h-3.5 text-aesthique-gold" />
            <span>Add Product</span>
          </Link>
          <Link
            href="/admin/orders"
            className="inline-flex items-center gap-1.5 bg-white border border-aesthique-beige text-aesthique-espresso text-xs uppercase tracking-wider font-semibold px-4 py-2.5 hover:border-aesthique-gold transition-colors"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-aesthique-copper" />
            <span>Manage Orders</span>
          </Link>
        </div>
      </div>

      {/* KPI Cards Grid (100% Real Data) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Total Revenue */}
        <div className="bg-white border border-aesthique-beige p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase tracking-wider text-aesthique-espresso/60 font-medium">
              Verified Revenue
            </span>
            <div className="w-8 h-8 rounded-full bg-aesthique-gold/15 text-aesthique-gold flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="space-y-0.5">
            <div className="text-2xl font-bold font-editorial text-aesthique-espresso">
              {formatPrice(kpis.totalRevenue)}
            </div>
            <div className="text-[11px] text-aesthique-espresso/60 font-medium">
              {kpis.totalOrders > 0 ? `Avg. ${formatPrice(kpis.averageOrderValue)} / paid order` : 'No sales yet'}
            </div>
          </div>
        </div>

        {/* Total Orders */}
        <div className="bg-white border border-aesthique-beige p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase tracking-wider text-aesthique-espresso/60 font-medium">
              Total Orders
            </span>
            <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center">
              <ShoppingBag className="w-4 h-4" />
            </div>
          </div>
          <div className="space-y-0.5">
            <div className="text-2xl font-bold font-editorial text-aesthique-espresso">
              {kpis.totalOrders}
            </div>
            <div className="text-[11px] text-aesthique-espresso/60 font-medium flex flex-wrap items-center gap-1.5">
              <span>{kpis.pendingOrders} pending</span>
              <span>•</span>
              <span>{kpis.processingOrders} active</span>
              <span>•</span>
              <span>{kpis.completedOrders} done</span>
            </div>
          </div>
        </div>

        {/* Customers */}
        <div className="bg-white border border-aesthique-beige p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase tracking-wider text-aesthique-espresso/60 font-medium">
              Customers
            </span>
            <div className="w-8 h-8 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="space-y-0.5">
            <div className="text-2xl font-bold font-editorial text-aesthique-espresso">
              {kpis.totalCustomers}
            </div>
            <Link
              href="/admin/customers"
              className="text-[11px] text-aesthique-copper hover:underline font-medium block"
            >
              {kpis.totalCustomers > 0 ? 'Registered accounts →' : 'No customers yet'}
            </Link>
          </div>
        </div>

        {/* Total Products */}
        <div className="bg-white border border-aesthique-beige p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase tracking-wider text-aesthique-espresso/60 font-medium">
              Active Products
            </span>
            <div className="w-8 h-8 rounded-full bg-purple-100 text-purple-800 flex items-center justify-center">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <div className="space-y-0.5">
            <div className="text-2xl font-bold font-editorial text-aesthique-espresso">
              {kpis.totalProducts}
            </div>
            <div className="text-[11px] text-aesthique-espresso/60 font-medium">
              Across {kpis.totalCategories} active categories
            </div>
          </div>
        </div>

        {/* Low Stock */}
        <div className="bg-white border border-aesthique-beige p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase tracking-wider text-aesthique-espresso/60 font-medium">
              Low Stock Alerts
            </span>
            <div className="w-8 h-8 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="space-y-0.5">
            <div className="text-2xl font-bold font-editorial text-amber-900">
              {kpis.lowStockCount}
            </div>
            <Link
              href="/admin/inventory"
              className="text-[11px] text-aesthique-copper hover:underline font-semibold block"
            >
              Inspect Stock Levels →
            </Link>
          </div>
        </div>
      </div>

      {/* Visual Analytics & Real Activity Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 7-Day Real Sales Chart */}
        <div className="bg-white border border-aesthique-beige p-6 shadow-sm lg:col-span-2 space-y-6">
          <div className="flex items-center justify-between border-b border-aesthique-beige/60 pb-4">
            <div>
              <span className="text-[10px] uppercase tracking-wider text-aesthique-copper font-semibold block">
                Revenue Trajectory (Trailing 7 Days)
              </span>
              <h2 className="font-editorial text-lg font-bold text-aesthique-espresso">
                Daily Sales Overview
              </h2>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-aesthique-espresso/60">
              <BarChart3 className="w-4 h-4 text-aesthique-gold" />
              <span>Actual Database Orders Only</span>
            </div>
          </div>

          {!hasAnySales ? (
            <div className="h-48 flex flex-col items-center justify-center text-center space-y-2 text-aesthique-espresso/60">
              <Inbox className="w-7 h-7 text-aesthique-copper/50" />
              <p className="text-xs font-semibold text-aesthique-espresso">No sales yet</p>
              <p className="text-[11px] max-w-sm">
                Verified paid or completed customer orders placed over the last 7 days will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="h-48 flex items-end justify-between gap-3 pt-6 px-2">
              {kpis.salesByDay.map((day, idx) => {
                const heightPct = day.amount > 0 ? Math.max(8, Math.round((day.amount / maxSaleDay) * 100)) : 2;
                return (
                  <div key={`${day.date}-${idx}`} className="flex-1 flex flex-col items-center gap-2 group">
                    <div className="text-[10px] font-mono text-aesthique-espresso/70">
                      {day.amount > 0 ? formatPrice(day.amount) : '₹0'}
                    </div>
                    <div className="w-full bg-aesthique-beige/40 rounded-t-sm h-32 flex items-end overflow-hidden">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className="w-full bg-gradient-to-t from-aesthique-espresso to-aesthique-copper transition-all"
                      />
                    </div>
                    <span className="text-xs font-semibold text-aesthique-espresso/70">
                      {day.date}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Real Activity Stream */}
        <div className="bg-white border border-aesthique-beige p-6 shadow-sm space-y-4">
          <div className="border-b border-aesthique-beige/60 pb-3 flex items-center justify-between">
            <h2 className="font-editorial text-lg font-bold text-aesthique-espresso">
              Recent Store Activity
            </h2>
            <Activity className="w-4 h-4 text-aesthique-gold" />
          </div>

          {kpis.recentActivity.length === 0 ? (
            <div className="py-10 text-center text-xs text-aesthique-espresso/60 space-y-1">
              <p className="font-semibold text-aesthique-espresso">No activity yet</p>
              <p className="text-[11px]">Orders and inventory movements will appear here as they happen.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {kpis.recentActivity.map((act) => (
                <div key={act.id} className="flex items-start gap-3 text-xs">
                  <div className="w-2 h-2 rounded-full bg-aesthique-copper mt-1.5 flex-shrink-0" />
                  <div className="space-y-0.5 flex-1">
                    <p className="font-medium text-aesthique-espresso leading-snug">
                      {act.title}
                    </p>
                    <span className="text-[10px] text-aesthique-espresso/50 font-mono block">
                      {formatDate(act.timestamp)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="pt-3 border-t border-aesthique-beige/60 text-center">
            <Link
              href="/admin/orders"
              className="text-xs uppercase tracking-wider font-semibold text-aesthique-copper hover:underline"
            >
              View Transaction Logs →
            </Link>
          </div>
        </div>
      </div>

      {/* Real Best-Selling Products Table */}
      <div className="bg-white border border-aesthique-beige shadow-sm overflow-hidden">
        <div className="p-6 border-b border-aesthique-beige flex items-center justify-between">
          <div>
            <h2 className="font-editorial text-lg font-bold text-aesthique-espresso">
              Best-Selling Products
            </h2>
            <p className="text-xs text-aesthique-espresso/60">
              Ranked dynamically from actual non-cancelled customer orders.
            </p>
          </div>
          <Link
            href="/admin/products"
            className="text-xs uppercase tracking-wider font-semibold text-aesthique-copper hover:underline flex items-center gap-1"
          >
            <span>Manage Products</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {kpis.bestSellers.length === 0 ? (
          <div className="p-10 text-center text-xs text-aesthique-espresso/60 space-y-1">
            <p className="font-semibold text-aesthique-espresso">No sales yet</p>
            <p className="text-[11px]">Once customers complete orders, your top-selling items will appear here.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF7F2] text-aesthique-espresso/70 uppercase tracking-wider text-[10px] font-semibold border-b border-aesthique-beige">
                <tr>
                  <th className="py-3 px-6">Product</th>
                  <th className="py-3 px-6">SKU</th>
                  <th className="py-3 px-6">Unit Price</th>
                  <th className="py-3 px-6">Units Sold</th>
                  <th className="py-3 px-6 text-right">Total Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-aesthique-beige/50">
                {kpis.bestSellers.map((item) => (
                  <tr key={item.productId} className="hover:bg-[#FDFBF7] transition-colors">
                    <td className="py-3.5 px-6 font-semibold text-aesthique-espresso">
                      {item.productName}
                    </td>
                    <td className="py-3.5 px-6 font-mono text-[11px] text-aesthique-espresso/60">
                      {item.sku}
                    </td>
                    <td className="py-3.5 px-6 font-semibold text-aesthique-espresso">
                      {formatPrice(item.unitPrice)}
                    </td>
                    <td className="py-3.5 px-6 font-mono font-semibold text-aesthique-copper">
                      {item.unitsSold} units
                    </td>
                    <td className="py-3.5 px-6 font-editorial font-bold text-aesthique-espresso text-right">
                      {formatPrice(item.revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Real Recent Orders */}
      <div className="bg-white border border-aesthique-beige shadow-sm overflow-hidden">
        <div className="p-6 border-b border-aesthique-beige flex items-center justify-between">
          <div>
            <h2 className="font-editorial text-lg font-bold text-aesthique-espresso">
              Recent Orders
            </h2>
            <p className="text-xs text-aesthique-espresso/60">
              Latest verified orders from your database.
            </p>
          </div>
          <Link
            href="/admin/orders"
            className="text-xs uppercase tracking-wider font-semibold text-aesthique-copper hover:underline flex items-center gap-1"
          >
            <span>View All Orders</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {recentOrders.length === 0 ? (
          <div className="p-10 text-center text-xs text-aesthique-espresso/60 space-y-1">
            <p className="font-semibold text-aesthique-espresso">No orders yet</p>
            <p className="text-[11px]">Customer orders will be listed here once placed.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF7F2] text-aesthique-espresso/70 uppercase tracking-wider text-[10px] font-semibold border-b border-aesthique-beige">
                <tr>
                  <th className="py-3 px-6">Order Number</th>
                  <th className="py-3 px-6">Customer</th>
                  <th className="py-3 px-6">Date</th>
                  <th className="py-3 px-6">Method</th>
                  <th className="py-3 px-6">Payment</th>
                  <th className="py-3 px-6">Status</th>
                  <th className="py-3 px-6 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-aesthique-beige/50">
                {recentOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-[#FDFBF7] transition-colors">
                    <td className="py-4 px-6 font-mono font-bold text-aesthique-espresso">
                      <Link
                        href={`/account/track/${o.orderNumber}`}
                        target="_blank"
                        className="hover:text-aesthique-copper underline"
                      >
                        {o.orderNumber}
                      </Link>
                    </td>
                    <td className="py-4 px-6">
                      <span className="font-semibold block text-aesthique-espresso">
                        {o.shippingAddress?.fullName || 'Customer'}
                      </span>
                      <span className="text-[11px] text-aesthique-espresso/60 block">
                        {o.customerEmail}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-aesthique-espresso/70">
                      {formatDate(o.createdAt)}
                    </td>
                    <td className="py-4 px-6">
                      <span className="font-semibold uppercase text-[10px] tracking-wider text-aesthique-copper">
                        {o.paymentMethod}
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          o.paymentStatus === 'PAID'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {o.paymentStatus}
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-aesthique-ivory text-aesthique-espresso">
                        {o.status}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-right font-mono font-bold text-aesthique-espresso">
                      {formatPrice(o.totalAmount)}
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
