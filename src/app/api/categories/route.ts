import { NextResponse } from 'next/server';
import { getCategories } from '@/lib/data/catalog-service';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const categories = await getCategories();
    return NextResponse.json({
      success: true,
      data: categories,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load categories' },
      { status: 500 }
    );
  }
}
