'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Order } from '@/types';
import { updateOrderStatus } from '../actions';
import { formatPrice, formatDate } from '@/lib/utils';
import {
  Truck,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Search,
  Inbox,
  RefreshCw,
  AlertTriangle,
  FileText,
  CreditCard,
} from 'lucide-react';

interface OrdersClientProps {
  initialOrders: Order[];
}

export function OrdersClient({ initialOrders }: OrdersClientProps) {
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [isProcessingShipment, setIsProcessingShipment] = useState<string | null>(null);
  const [shipmentFeedback, setShipmentFeedback] = useState<
    Record<string, { type: 'success' | 'error'; message: string }>
  >({});
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  const filteredOrders = orders.filter((o) => {
    const matchesStatus = selectedStatus === 'ALL' || o.status === selectedStatus;
    if (!matchesStatus) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      o.orderNumber.toLowerCase().includes(q) ||
      o.id.toLowerCase().includes(q) ||
      (o.razorpayOrderId || '').toLowerCase().includes(q) ||
      (o.razorpayPaymentId || '').toLowerCase().includes(q) ||
      (o.shipment?.awbCode || '').toLowerCase().includes(q) ||
      o.customerEmail.toLowerCase().includes(q) ||
      o.customerPhone.includes(q) ||
      (o.shippingAddress?.fullName || '').toLowerCase().includes(q)
    );
  });

  const handleStatusChange = async (orderId: string, newStatus: Order['status']) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o))
    );
    await updateOrderStatus(orderId, newStatus);
  };

  const handleSaveNotes = async (order: Order) => {
    const notes = noteDrafts[order.id] ?? order.notes ?? '';
    await updateOrderStatus(order.id, order.status, notes);
    setOrders((prev) =>
      prev.map((o) => (o.id === order.id ? { ...o, notes } : o))
    );
  };

  const handleGenerateShipment = async (order: Order, isRetry = false) => {
    setIsProcessingShipment(order.id);
    setShipmentFeedback((prev) => {
      const next = { ...prev };
      delete next[order.id];
      return next;
    });
    try {
      const res = await fetch('/api/shipping/create-shipment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: order.id, retry: isRetry }),
      });

      const data = await res.json();
      if (res.ok && data.success && data.shipment) {
        setOrders((prev) =>
          prev.map((o) =>
            o.id === order.id
              ? {
                  ...o,
                  status: data.shipment.awbCode ? 'SHIPPED' : o.status === 'PENDING' ? 'PROCESSING' : o.status,
                  fulfillmentStatus: 'PROCESSING',
                  shippingCourier: data.shipment.courierName || o.shippingCourier,
                  shipment: {
                    id: data.shipment.id,
                    shiprocketOrderId: data.shipment.shiprocketOrderId,
                    shiprocketShipmentId: data.shipment.shiprocketShipmentId,
                    courierName: data.shipment.courierName,
                    awbCode: data.shipment.awbCode,
                    status: data.shipment.status,
                    pickupStatus: data.shipment.pickupStatus,
                    pickupTokenNumber: data.shipment.pickupTokenNumber,
                    pickupError: data.shipment.pickupError,
                    labelUrl: data.shipment.labelUrl,
                    trackingUrl: data.shipment.trackingUrl,
                    lastError: undefined,
                    retryCount: data.shipment.retryCount ?? o.shipment?.retryCount ?? 0,
                  },
                }
              : o
          )
        );
        setShipmentFeedback((prev) => ({
          ...prev,
          [order.id]: {
            type: 'success',
            message: data.alreadyBooked
              ? `Shipment already booked (AWB: ${data.shipment.awbCode || 'Pending'})`
              : `Shipment booked${data.shipment.awbCode ? ` • AWB: ${data.shipment.awbCode}` : ''}`,
          },
        }));
      } else {
        const errMsg = data?.error || `Failed to create shipment (HTTP ${res.status})`;
        setOrders((prev) =>
          prev.map((o) =>
            o.id === order.id
              ? {
                  ...o,
                  shipment: {
                    ...(o.shipment || {}),
                    status: o.shipment?.awbCode ? o.shipment.status : 'FAILED',
                    lastError: errMsg,
                  },
                }
              : o
          )
        );
        setShipmentFeedback((prev) => ({
          ...prev,
          [order.id]: { type: 'error', message: errMsg },
        }));
      }
    } catch (err: any) {
      setShipmentFeedback((prev) => ({
        ...prev,
        [order.id]: {
          type: 'error',
          message: err?.message || 'Network error while contacting Shiprocket endpoint.',
        },
      }));
    } finally {
      setIsProcessingShipment(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Search + Status Filter Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-aesthique-beige pb-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-aesthique-espresso/40 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by order #, name, email or phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-white border border-aesthique-beige text-xs text-aesthique-espresso focus:outline-none focus:border-aesthique-gold"
          />
        </div>

        <div className="flex flex-wrap gap-2 text-xs font-semibold uppercase tracking-wider">
          {['ALL', 'PENDING', 'PROCESSING', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'].map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setSelectedStatus(status)}
              className={`px-3 py-1.5 transition-colors ${
                selectedStatus === status
                  ? 'bg-aesthique-espresso text-aesthique-ivory shadow-sm'
                  : 'bg-white text-aesthique-espresso/70 border border-aesthique-beige hover:border-aesthique-gold'
              }`}
            >
              {status} ({orders.filter((o) => status === 'ALL' || o.status === status).length})
            </button>
          ))}
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white border border-aesthique-beige shadow-sm overflow-hidden">
        {filteredOrders.length === 0 ? (
          <div className="p-12 text-center text-xs text-aesthique-espresso/60 space-y-1.5">
            <Inbox className="w-7 h-7 mx-auto text-aesthique-copper/50 mb-1" />
            <p className="font-semibold text-aesthique-espresso">No orders yet</p>
            <p className="text-[11px]">Real customer orders placed on the storefront will appear here with GST and shipping breakdowns.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-aesthique-ivory/60 text-aesthique-espresso/70 uppercase tracking-wider text-[10px] font-semibold border-b border-aesthique-beige">
                <tr>
                  <th className="py-3 px-6">Order</th>
                  <th className="py-3 px-6">Customer</th>
                  <th className="py-3 px-6">Date</th>
                  <th className="py-3 px-6">Payment</th>
                  <th className="py-3 px-6">Status</th>
                  <th className="py-3 px-6">Total</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-aesthique-beige/50">
                {filteredOrders.map((o) => {
                  const isExpanded = expandedOrderId === o.id;
                  return (
                    <React.Fragment key={o.id}>
                      <tr
                        onClick={() => setExpandedOrderId(isExpanded ? null : o.id)}
                        className={`hover:bg-aesthique-ivory/30 transition-colors cursor-pointer ${
                          isExpanded ? 'bg-aesthique-ivory/20' : ''
                        }`}
                      >
                        <td className="py-4 px-6 font-mono font-bold text-aesthique-espresso">
                          {o.orderNumber}
                        </td>
                        <td className="py-4 px-6">
                          <span className="font-semibold block text-aesthique-espresso">
                            {o.shippingAddress?.fullName || 'Customer'}
                          </span>
                          <span className="text-[11px] text-aesthique-espresso/60 block">
                            {o.customerPhone}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-aesthique-espresso/70">
                          {formatDate(o.createdAt)}
                        </td>
                        <td className="py-4 px-6">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                              o.paymentStatus === 'PAID'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {o.paymentStatus} ({o.paymentMethod})
                          </span>
                        </td>
                        <td className="py-4 px-6">
                          <select
                            value={o.status}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => void handleStatusChange(o.id, e.target.value as Order['status'])}
                            className="bg-aesthique-ivory border border-aesthique-beige px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-aesthique-espresso focus:outline-none focus:border-aesthique-gold"
                          >
                            <option value="PENDING">PENDING</option>
                            <option value="PROCESSING">PROCESSING</option>
                            <option value="SHIPPED">SHIPPED</option>
                            <option value="OUT_FOR_DELIVERY">OUT FOR DELIVERY</option>
                            <option value="DELIVERED">DELIVERED</option>
                            <option value="CANCELLED">CANCELLED</option>
                            <option value="REFUNDED">REFUNDED</option>
                          </select>
                        </td>
                        <td className="py-4 px-6 font-mono font-bold text-aesthique-espresso">
                          {formatPrice(o.totalAmount)}
                        </td>
                        <td className="py-4 px-6 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedOrderId(isExpanded ? null : o.id);
                            }}
                            className="inline-flex items-center gap-1 text-aesthique-copper hover:text-aesthique-espresso uppercase tracking-wider text-[11px] font-semibold"
                          >
                            <span>{isExpanded ? 'Hide' : 'Details'}</span>
                            {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          </button>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-aesthique-cream/30">
                          <td colSpan={7} className="p-6 border-b border-aesthique-beige space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
                              {/* Line Items with Preserved Per-Item GST */}
                              <div className="md:col-span-2 space-y-3">
                                <h4 className="font-editorial text-sm font-bold text-aesthique-espresso uppercase tracking-wider">
                                  Order Items &amp; GST Breakdown ({o.items?.length || 0})
                                </h4>
                                <div className="bg-white border border-aesthique-beige divide-y divide-aesthique-beige">
                                  {o.items?.map((item, idx) => (
                                    <div key={idx} className="p-3 flex items-center justify-between gap-4">
                                      <div className="flex items-center gap-3">
                                        <div className="relative w-10 h-10 rounded bg-aesthique-ivory border border-aesthique-beige overflow-hidden flex-shrink-0">
                                          <Image src={item.imageUrl} alt={item.productName} fill className="object-cover" />
                                        </div>
                                        <div>
                                          <span className="font-semibold block text-aesthique-espresso">
                                            {item.productName}
                                          </span>
                                          {item.variantName && (
                                            <span className="inline-block mt-0.5 text-[11px] font-semibold text-aesthique-espresso bg-aesthique-ivory border border-aesthique-beige px-2 py-0.5 rounded">
                                              {item.variantName}
                                            </span>
                                          )}
                                          <span className="text-[10px] text-aesthique-copper block font-mono mt-0.5">
                                            {item.sku} • GST: {item.gstRate ?? 18}%
                                            {item.taxAmount !== undefined ? ` (${formatPrice(item.taxAmount)} incl.)` : ''}
                                          </span>
                                        </div>
                                      </div>
                                      <div className="text-right">
                                        <span className="font-mono font-bold block text-aesthique-espresso">
                                          {formatPrice(item.totalPrice)}
                                        </span>
                                        <span className="text-[10px] text-aesthique-espresso/60 block">
                                          Qty: {item.quantity} × {formatPrice(item.unitPrice)}
                                        </span>
                                      </div>
                                    </div>
                                  ))}
                                </div>

                                {/* Order Totals & Payment Identifiers Summary */}
                                <div className="bg-white border border-aesthique-beige p-3.5 space-y-3 text-[11px]">
                                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                                    <div>
                                      <span className="text-aesthique-espresso/60 block">Subtotal</span>
                                      <strong className="font-mono text-aesthique-espresso">{formatPrice(o.subtotalAmount)}</strong>
                                    </div>
                                    <div>
                                      <span className="text-aesthique-espresso/60 block">Discount</span>
                                      <strong className="font-mono text-emerald-700">-{formatPrice(o.discountAmount)}</strong>
                                    </div>
                                    <div>
                                      <span className="text-aesthique-espresso/60 block">Shipping Fee</span>
                                      <strong className="font-mono text-aesthique-espresso">
                                        {o.shippingFee === 0 ? 'FREE' : formatPrice(o.shippingFee)}
                                      </strong>
                                    </div>
                                    <div>
                                      <span className="text-aesthique-espresso/60 block">COD Handling</span>
                                      <strong className="font-mono text-aesthique-espresso">
                                        {o.codCharge ? formatPrice(o.codCharge) : '₹0'}
                                      </strong>
                                    </div>
                                    <div>
                                      <span className="text-aesthique-espresso/60 block">Total GST (Incl.)</span>
                                      <strong className="font-mono text-aesthique-copper">{formatPrice(o.taxAmount)}</strong>
                                    </div>
                                  </div>

                                  <div className="pt-2.5 border-t border-aesthique-beige/60 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[10px]">
                                    <div className="flex items-center gap-1.5 text-aesthique-espresso/70">
                                      <CreditCard className="w-3.5 h-3.5 text-aesthique-copper flex-shrink-0" />
                                      <span>Supabase Order ID:</span>
                                      <code className="font-mono text-aesthique-espresso break-all">{o.id}</code>
                                    </div>
                                    <div className="text-aesthique-espresso/70">
                                      <span>Method: </span>
                                      <strong className="text-aesthique-espresso">{o.paymentMethod}</strong>
                                      {' • '}
                                      <span>Status: </span>
                                      <strong className="text-aesthique-espresso">{o.paymentStatus}</strong>
                                    </div>
                                    {o.razorpayOrderId && (
                                      <div className="text-aesthique-espresso/70">
                                        <span>Razorpay Order ID: </span>
                                        <code className="font-mono text-aesthique-espresso break-all">{o.razorpayOrderId}</code>
                                      </div>
                                    )}
                                    {o.razorpayPaymentId && (
                                      <div className="text-aesthique-espresso/70">
                                        <span>Razorpay Payment ID: </span>
                                        <code className="font-mono text-emerald-700 break-all">{o.razorpayPaymentId}</code>
                                      </div>
                                    )}
                                  </div>
                                </div>

                                {/* Internal Notes */}
                                <div className="flex gap-2">
                                  <input
                                    type="text"
                                    placeholder="Add internal order note..."
                                    value={noteDrafts[o.id] ?? o.notes ?? ''}
                                    onChange={(e) => setNoteDrafts({ ...noteDrafts, [o.id]: e.target.value })}
                                    className="flex-1 bg-white border border-aesthique-beige px-3 py-2 text-xs text-aesthique-espresso focus:outline-none focus:border-aesthique-gold"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => void handleSaveNotes(o)}
                                    className="px-4 py-2 bg-aesthique-espresso text-white text-[11px] uppercase tracking-wider font-semibold hover:bg-black"
                                  >
                                    Save Note
                                  </button>
                                </div>
                              </div>

                              {/* Shipping Address & Dispatch */}
                              <div className="space-y-4 bg-white border border-aesthique-beige p-4">
                                <div>
                                  <h4 className="font-editorial text-sm font-bold text-aesthique-espresso uppercase tracking-wider mb-2">
                                    Delivery Address
                                  </h4>
                                  <div className="space-y-0.5 text-aesthique-espresso/80">
                                    <div className="font-semibold text-aesthique-espresso">{o.shippingAddress?.fullName}</div>
                                    <div>{o.shippingAddress?.houseNumber}, {o.shippingAddress?.street}</div>
                                    <div>
                                      {o.shippingAddress?.city}, {o.shippingAddress?.state} -{' '}
                                      <strong className="font-mono">{o.shippingAddress?.pincode}</strong>
                                    </div>
                                    <div className="text-[11px] pt-1 text-aesthique-espresso/60">
                                      Phone: {o.customerPhone}
                                    </div>
                                  </div>
                                </div>

                                <div className="pt-3 border-t border-aesthique-beige space-y-2.5">
                                  <div className="flex items-center justify-between">
                                    <h5 className="text-[10px] uppercase font-bold tracking-wider text-aesthique-copper">
                                      Shiprocket Fulfillment
                                    </h5>
                                    {o.shipment?.status && (
                                      <span
                                        className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                                          o.shipment.status === 'FAILED'
                                            ? 'bg-red-100 text-red-700'
                                            : o.shipment.status === 'DELIVERED'
                                              ? 'bg-emerald-100 text-emerald-800'
                                              : 'bg-aesthique-ivory text-aesthique-espresso border border-aesthique-beige'
                                        }`}
                                      >
                                        {o.shipment.status}
                                      </span>
                                    )}
                                  </div>

                                  {o.shipment && (o.shipment.awbCode || o.shipment.shiprocketOrderId || o.shipment.shiprocketShipmentId) ? (
                                    <div className="bg-aesthique-ivory p-3 border border-aesthique-beige text-[11px] space-y-1.5">
                                      <div className="grid grid-cols-2 gap-1.5">
                                        <div>
                                          <span className="text-[10px] text-aesthique-espresso/60 block">Courier</span>
                                          <strong className="text-aesthique-espresso">
                                            {o.shipment.courierName || o.shippingCourier || 'Auto-assigned'}
                                          </strong>
                                        </div>
                                        <div>
                                          <span className="text-[10px] text-aesthique-espresso/60 block">Pickup Status</span>
                                          <strong className="text-aesthique-espresso">
                                            {o.shipment.pickupStatus || 'NOT_SCHEDULED'}
                                          </strong>
                                        </div>
                                      </div>

                                      {o.shipment.awbCode && (
                                        <div>
                                          <span className="text-[10px] text-aesthique-espresso/60 block">AWB Number</span>
                                          <span className="font-mono font-bold text-aesthique-espresso">
                                            {o.shipment.awbCode}
                                          </span>
                                        </div>
                                      )}

                                      {o.shipment.shiprocketOrderId && (
                                        <div className="text-[10px] text-aesthique-espresso/70">
                                          SR Order: <code className="font-mono">{o.shipment.shiprocketOrderId}</code>
                                          {o.shipment.shiprocketShipmentId && (
                                            <> • Shipment: <code className="font-mono">{o.shipment.shiprocketShipmentId}</code></>
                                          )}
                                        </div>
                                      )}

                                      {o.shipment.pickupTokenNumber && (
                                        <div className="text-[10px] text-emerald-700">
                                          Pickup Token: <code className="font-mono">{o.shipment.pickupTokenNumber}</code>
                                        </div>
                                      )}

                                      {o.shipment.pickupError && (
                                        <div className="text-[10px] text-amber-800 bg-amber-50 border border-amber-200 px-2 py-1">
                                          Pickup Note: {o.shipment.pickupError}
                                        </div>
                                      )}

                                      <div className="flex flex-wrap items-center gap-3 pt-1">
                                        {o.shipment.trackingUrl && (
                                          <a
                                            href={o.shipment.trackingUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1 text-[11px] text-aesthique-copper hover:underline font-semibold"
                                          >
                                            <span>Shiprocket Tracking</span>
                                            <ExternalLink className="w-3 h-3" />
                                          </a>
                                        )}
                                        <Link
                                          href={`/account/track/${o.orderNumber}`}
                                          target="_blank"
                                          className="inline-flex items-center gap-1 text-[11px] text-aesthique-espresso/80 hover:underline font-semibold"
                                        >
                                          <span>Order Tracker</span>
                                          <ExternalLink className="w-3 h-3" />
                                        </Link>
                                        {o.shipment.labelUrl && (
                                          <a
                                            href={o.shipment.labelUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1 text-[11px] text-aesthique-espresso hover:underline font-semibold"
                                          >
                                            <FileText className="w-3 h-3 text-aesthique-gold" />
                                            <span>Download Label</span>
                                          </a>
                                        )}
                                      </div>
                                    </div>
                                  ) : null}

                                  {o.shipment?.lastError && (
                                    <div className="bg-red-50 border border-red-200 p-2.5 text-[11px] text-red-700 flex items-start gap-2">
                                      <AlertTriangle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                                      <div>
                                        <span className="font-semibold block">
                                          Shipment Error {o.shipment.retryCount ? `(Retries: ${o.shipment.retryCount})` : ''}
                                        </span>
                                        <span>{o.shipment.lastError}</span>
                                      </div>
                                    </div>
                                  )}

                                  {shipmentFeedback[o.id] && (
                                    <div
                                      className={`p-2 text-[11px] border ${
                                        shipmentFeedback[o.id].type === 'success'
                                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                          : 'bg-red-50 border-red-200 text-red-700'
                                      }`}
                                    >
                                      {shipmentFeedback[o.id].message}
                                    </div>
                                  )}

                                  {!o.shipment?.awbCode && (
                                    <>
                                      {o.paymentMethod === 'RAZORPAY' && o.paymentStatus !== 'PAID' ? (
                                        <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 px-3 py-2">
                                          Awaiting verified Razorpay payment capture before shipment booking.
                                        </p>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            void handleGenerateShipment(
                                              o,
                                              Boolean(o.shipment?.status === 'FAILED' || o.shipment?.id)
                                            )
                                          }
                                          disabled={isProcessingShipment === o.id || o.status === 'CANCELLED'}
                                          className="w-full inline-flex items-center justify-center gap-2 bg-aesthique-espresso text-aesthique-ivory py-2.5 px-4 uppercase tracking-wider text-xs font-semibold hover:bg-black disabled:opacity-50 transition-colors"
                                        >
                                          {o.shipment?.status === 'FAILED' ? (
                                            <RefreshCw className="w-3.5 h-3.5 text-aesthique-gold" />
                                          ) : (
                                            <Truck className="w-3.5 h-3.5 text-aesthique-gold" />
                                          )}
                                          <span>
                                            {isProcessingShipment === o.id
                                              ? 'Allocating Courier...'
                                              : o.shipment?.status === 'FAILED'
                                                ? 'Retry Shipment Booking'
                                                : 'Book Shiprocket Courier'}
                                          </span>
                                        </button>
                                      )}
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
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
