import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_COOKIE_NAME, verifyAdminSessionToken } from '@/lib/admin/auth';
import { bookShipmentForOrder } from '@/lib/shiprocket/fulfillment';

export async function POST(request: NextRequest) {
  try {
    // Strictly require authenticated Admin session on manual / retry shipment endpoint
    const adminToken = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
    const { valid } = await verifyAdminSessionToken(adminToken);

    if (!valid) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized administrative access' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const orderId = String(body?.orderId || '').trim();
    const isRetry = Boolean(body?.retry);

    if (!orderId) {
      return NextResponse.json(
        { success: false, error: 'Missing required orderId parameter' },
        { status: 400 }
      );
    }

    const outcome = await bookShipmentForOrder(orderId, { isRetry });

    if (!outcome.success) {
      return NextResponse.json(
        {
          success: false,
          error: outcome.error || 'Failed to create Shiprocket shipment',
        },
        { status: 422 }
      );
    }

    return NextResponse.json({
      success: true,
      alreadyBooked: Boolean(outcome.alreadyBooked),
      shipment: outcome.shipment,
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Failed to generate shipment manifest',
      },
      { status: 500 }
    );
  }
}
