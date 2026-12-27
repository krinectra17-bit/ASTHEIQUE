import nodemailer from 'nodemailer';
import { Order } from '@/types';
import { formatPrice } from '@/lib/utils';

export type OrderEmailEventType =
  | 'ORDER_CONFIRMED'
  | 'PREPAID_PAYMENT_SUCCESS'
  | 'COD_ORDER_CONFIRMED'
  | 'PAYMENT_FAILED'
  | 'SHIPMENT_BOOKED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED';

export interface EmailSendResult {
  sent: boolean;
  reason?: string;
  messageId?: string;
}

const BUSINESS_MAILBOX = 'info@aesthique.in';

export function isSmtpConfigured(): boolean {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  return Boolean(
    host &&
      user &&
      pass &&
      !host.includes('your_') &&
      !user.includes('your_') &&
      !pass.includes('your_')
  );
}

function getSmtpTransporter() {
  if (!isSmtpConfigured()) return null;

  const port = Number(process.env.SMTP_PORT || 465);
  const secure =
    process.env.SMTP_SECURE !== undefined
      ? process.env.SMTP_SECURE === 'true'
      : port === 465;

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST!.trim(),
    port,
    secure,
    auth: {
      user: process.env.SMTP_USER!.trim(),
      pass: process.env.SMTP_PASS!.trim(),
    },
  });
}

function buildOrderSummaryHtml(order: Order, heading: string, intro: string): string {
  const itemsHtml = (order.items || [])
    .map(
      (item) => `
      <tr>
        <td style="padding:10px 8px;border-bottom:1px solid #F2D5DB;font-size:13px;color:#30251F;">
          <strong>${escapeHtml(item.productName)}</strong>
          ${
            item.variantName
              ? `<div style="font-size:11px;color:#9C573A;margin-top:2px;">${escapeHtml(
                  item.variantName
                )}</div>`
              : ''
          }
        </td>
        <td style="padding:10px 8px;border-bottom:1px solid #F2D5DB;font-size:13px;color:#30251F;text-align:center;">
          ${item.quantity}
        </td>
        <td style="padding:10px 8px;border-bottom:1px solid #F2D5DB;font-size:13px;color:#30251F;text-align:right;">
          ${formatPrice(item.totalPrice)}
        </td>
      </tr>`
    )
    .join('');

  const trackingBlock = order.shipment?.awbCode
    ? `
    <div style="margin:18px 0;padding:14px 16px;background:#FFF4F6;border:1px solid #F2D5DB;border-radius:12px;">
      <p style="margin:0 0 6px;font-size:12px;font-weight:bold;color:#9C573A;text-transform:uppercase;">
        Shipment &amp; Tracking Details
      </p>
      <p style="margin:0;font-size:13px;color:#30251F;">
        <strong>Courier:</strong> ${escapeHtml(order.shipment.courierName || 'Shiprocket Partner')}<br/>
        <strong>AWB Number:</strong> ${escapeHtml(order.shipment.awbCode)}
      </p>
      ${
        order.shipment.trackingUrl
          ? `<p style="margin:10px 0 0;"><a href="${escapeHtml(
              order.shipment.trackingUrl
            )}" style="display:inline-block;background:#9C573A;color:#FFFFFF;text-decoration:none;padding:8px 16px;border-radius:999px;font-size:12px;font-weight:600;">Track Shipment</a></p>`
          : ''
      }
    </div>`
    : '';

  return `
  <div style="font-family:'Helvetica Neue',Arial,sans-serif;max-width:600px;margin:0 auto;background:#FFF9F7;border:1px solid #F2D5DB;border-radius:18px;overflow:hidden;color:#30251F;">
    <div style="background:#9C573A;color:#FFF9F7;padding:22px 24px;text-align:center;">
      <h1 style="margin:0;font-family:Georgia,serif;font-size:22px;letter-spacing:0.14em;">AESTHIQUE</h1>
      <p style="margin:4px 0 0;font-size:11px;color:#FCD9D0;">The cutest things, just a click away</p>
    </div>

    <div style="padding:24px;">
      <h2 style="margin:0 0 8px;font-family:Georgia,serif;font-size:20px;color:#30251F;">${escapeHtml(
        heading
      )}</h2>
      <p style="margin:0 0 16px;font-size:13px;line-height:1.6;color:#4D3D35;">${escapeHtml(
        intro
      )}</p>

      <div style="padding:12px 14px;background:#FFFFFF;border:1px solid #F2D5DB;border-radius:12px;margin-bottom:16px;font-size:12px;">
        <strong>Order Number:</strong> ${escapeHtml(order.orderNumber)}<br/>
        <strong>Payment Method:</strong> ${order.paymentMethod === 'COD' ? 'Cash on Delivery (COD)' : 'Razorpay Online'}<br/>
        <strong>Payment Status:</strong> ${escapeHtml(order.paymentStatus)}
      </div>

      ${trackingBlock}

      <table style="width:100%;border-collapse:collapse;background:#FFFFFF;border:1px solid #F2D5DB;border-radius:10px;">
        <thead>
          <tr style="background:#FFF0F3;">
            <th style="padding:10px 8px;text-align:left;font-size:11px;text-transform:uppercase;color:#9C573A;">Item</th>
            <th style="padding:10px 8px;text-align:center;font-size:11px;text-transform:uppercase;color:#9C573A;">Qty</th>
            <th style="padding:10px 8px;text-align:right;font-size:11px;text-transform:uppercase;color:#9C573A;">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${itemsHtml}
        </tbody>
      </table>

      <div style="margin-top:16px;padding:12px 14px;background:#FFFFFF;border:1px solid #F2D5DB;border-radius:12px;font-size:12px;line-height:1.8;">
        <div style="display:flex;justify-content:space-between;"><span>Subtotal:</span> <strong>${formatPrice(order.subtotalAmount)}</strong></div>
        ${
          order.discountAmount > 0
            ? `<div style="display:flex;justify-content:space-between;color:#047857;"><span>Discount:</span> <strong>-${formatPrice(order.discountAmount)}</strong></div>`
            : ''
        }
        <div style="display:flex;justify-content:space-between;"><span>Shipping:</span> <strong>${order.shippingFee === 0 ? 'FREE' : formatPrice(order.shippingFee)}</strong></div>
        ${
          (order.codCharge || 0) > 0
            ? `<div style="display:flex;justify-content:space-between;"><span>COD Handling Charge:</span> <strong>+${formatPrice(order.codCharge || 0)}</strong></div>`
            : ''
        }
        <div style="display:flex;justify-content:space-between;border-top:1px solid #F2D5DB;margin-top:6px;padding-top:6px;font-size:14px;">
          <span><strong>Total ${order.paymentMethod === 'COD' ? 'Payable on Delivery' : 'Paid'}:</strong></span>
          <strong style="color:#9C573A;">${formatPrice(order.totalAmount)}</strong>
        </div>
        <div style="font-size:10px;color:#7D7065;">Includes ₹${Number(order.taxAmount || 0).toFixed(2)} inclusive GST</div>
      </div>

      <p style="margin:20px 0 0;font-size:11px;color:#7D7065;text-align:center;">
        Need help? Call or WhatsApp Customer Care at <strong>7852030852</strong> or reply to ${BUSINESS_MAILBOX}.
      </p>
    </div>
  </div>`;
}

function escapeHtml(val: string): string {
  return String(val || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildOrderEmailContent(
  event: OrderEmailEventType,
  order: Order
): { subject: string; html: string } {
  switch (event) {
    case 'PREPAID_PAYMENT_SUCCESS':
      return {
        subject: `Payment Confirmed & Order Placed (${order.orderNumber}) — AESTHIQUE`,
        html: buildOrderSummaryHtml(
          order,
          'Thank you! Your payment is confirmed',
          `We have received your payment for order ${order.orderNumber}. Our studio team is preparing your cutest finds for dispatch.`
        ),
      };
    case 'COD_ORDER_CONFIRMED':
      return {
        subject: `COD Order Confirmed (${order.orderNumber}) — AESTHIQUE`,
        html: buildOrderSummaryHtml(
          order,
          'Your Cash on Delivery order is confirmed',
          `Thank you for shopping with AESTHIQUE! Please keep ${formatPrice(
            order.totalAmount
          )} ready (cash or UPI QR) when our delivery partner arrives.`
        ),
      };
    case 'PAYMENT_FAILED':
      return {
        subject: `Payment Incomplete for Order ${order.orderNumber} — AESTHIQUE`,
        html: buildOrderSummaryHtml(
          order,
          'Payment could not be completed',
          `Your payment attempt for order ${order.orderNumber} was cancelled or declined, and no amount has been confirmed. Reserved items have been released — you may retry checkout anytime.`
        ),
      };
    case 'SHIPMENT_BOOKED':
      return {
        subject: `Shipment Booked (${order.orderNumber}) • AWB ${
          order.shipment?.awbCode || ''
        } — AESTHIQUE`,
        html: buildOrderSummaryHtml(
          order,
          'Your parcel has been booked for dispatch!',
          `Great news! Your order ${order.orderNumber} is booked with ${
            order.shipment?.courierName || 'our courier partner'
          }. Track its journey using your AWB number below.`
        ),
      };
    case 'OUT_FOR_DELIVERY':
      return {
        subject: `Out for Delivery (${order.orderNumber}) — AESTHIQUE`,
        html: buildOrderSummaryHtml(
          order,
          'Out for Delivery today!',
          `Your AESTHIQUE parcel (${order.orderNumber}) is out for delivery with our courier partner today.`
        ),
      };
    case 'DELIVERED':
      return {
        subject: `Delivered (${order.orderNumber}) — AESTHIQUE`,
        html: buildOrderSummaryHtml(
          order,
          'Delivered with care!',
          `Your order ${order.orderNumber} has been marked delivered. We hope your cute essentials bring a smile!`
        ),
      };
    case 'ORDER_CONFIRMED':
    default:
      return {
        subject: `Order Received (${order.orderNumber}) — AESTHIQUE`,
        html: buildOrderSummaryHtml(
          order,
          'Order Received',
          `We received your order ${order.orderNumber} and will send updates shortly.`
        ),
      };
  }
}

/**
 * Sends a transactional email safely via configured SMTP (`info@aesthique.in`).
 * Never exposes credentials or blocks order flows on transient SMTP failures.
 */
export async function sendOrderLifecycleEmail(
  event: OrderEmailEventType,
  order: Order,
  customTransport?: {
    sendMail: (mail: any) => Promise<{ messageId?: string }>;
  }
): Promise<EmailSendResult> {
  if (!order.customerEmail || !order.customerEmail.includes('@')) {
    return { sent: false, reason: 'Missing valid customer email address' };
  }

  const transporter = customTransport || getSmtpTransporter();
  if (!transporter) {
    return {
      sent: false,
      reason: 'SMTP credentials are not configured on the server',
    };
  }

  const fromAddress =
    process.env.SMTP_FROM?.trim() || `AESTHIQUE <${BUSINESS_MAILBOX}>`;
  const { subject, html } = buildOrderEmailContent(event, order);

  try {
    const info = await transporter.sendMail({
      from: fromAddress,
      replyTo: BUSINESS_MAILBOX,
      to: order.customerEmail,
      subject,
      html,
    });
    return {
      sent: true,
      messageId: info?.messageId,
    };
  } catch (err: any) {
    return {
      sent: false,
      reason: err?.message || 'SMTP transport error',
    };
  }
}
