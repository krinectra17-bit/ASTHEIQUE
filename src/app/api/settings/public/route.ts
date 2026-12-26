import { NextResponse } from 'next/server';
import { getStorePublicSettings } from '@/lib/data/catalog-service';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const settings = await getStorePublicSettings();
    return NextResponse.json({
      success: true,
      data: settings,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load store settings' },
      { status: 500 }
    );
  }
}
