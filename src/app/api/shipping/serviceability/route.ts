import { NextRequest, NextResponse } from 'next/server';
import { checkPincodeServiceability } from '@/lib/shiprocket/client';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const pincode = searchParams.get('pincode');

    if (!pincode || !/^[1-9][0-9]{5}$/.test(pincode.trim())) {
      return NextResponse.json(
        {
          success: false,
          error: 'Please provide a valid 6-digit Indian postal PIN code.',
        },
        { status: 400 }
      );
    }

    const result = await checkPincodeServiceability(pincode.trim());

    if (!result.serviceable) {
      return NextResponse.json(
        {
          success: false,
          error: result.error || `PIN code ${pincode.trim()} is currently not serviceable.`,
          data: result,
        },
        { status: 422 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        ...result,
        // Format courier names as strings cleanly for PincodeChecker display
        couriers: result.couriers.map((c) => c.courierName),
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Unable to verify serviceability with Shiprocket right now.',
      },
      { status: 503 }
    );
  }
}
