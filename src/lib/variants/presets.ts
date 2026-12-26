import { ProductVariant } from '@/types';

export interface ColorPreset {
  name: string;
  hex: string;
}

export const PREDEFINED_COLOR_PALETTE: ColorPreset[] = [
  { name: 'Blush Pink', hex: '#F4B8C8' },
  { name: 'Pastel Rose', hex: '#E87A96' },
  { name: 'Baby Pink', hex: '#FADCE4' },
  { name: 'Soft Peach', hex: '#F7C2A8' },
  { name: 'Warm Ivory', hex: '#F8F4ED' },
  { name: 'Cream', hex: '#FFF6E3' },
  { name: 'Lavender', hex: '#C8B4E3' },
  { name: 'Lilac', hex: '#DFC7EB' },
  { name: 'Mint Green', hex: '#B6E2D3' },
  { name: 'Sky Blue', hex: '#AED6F1' },
  { name: 'Butter Yellow', hex: '#F9E79F' },
  { name: 'Mocha', hex: '#9C6B53' },
  { name: 'Espresso', hex: '#30251F' },
  { name: 'Pure White', hex: '#FFFFFF' },
  { name: 'Classic Black', hex: '#1C1613' },
];

export const COMMON_SIZE_PRESETS: string[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

const HEX_REGEX = /^#[0-9A-Fa-f]{6}$/;

export function normalizeHexCode(input?: string | null): string {
  const cleaned = (input || '').trim();
  if (HEX_REGEX.test(cleaned)) {
    return cleaned.toUpperCase();
  }
  return '#F4B8C8';
}

/**
 * Encodes colour name + hex safely into variant `name` so swatch colour stays
 * intact even if a database environment hasn't run migration 06 (`hex_code`).
 */
export function encodeColorVariantName(colorName: string, hexCode: string): string {
  return `Colour: ${colorName.trim()} [${normalizeHexCode(hexCode)}]`;
}

/**
 * Extracts clean display value and HEX code from a `product_variants` row.
 */
export function extractVariantColorHex(row: {
  variant_value?: string;
  name?: string;
  hex_code?: string | null;
}): string | null {
  if (row.hex_code && HEX_REGEX.test(row.hex_code.trim())) {
    return row.hex_code.trim().toUpperCase();
  }
  const match = String(row.name || '').match(/\[(#[0-9A-Fa-f]{6})\]/);
  if (match) {
    return match[1].toUpperCase();
  }
  const matchedPreset = PREDEFINED_COLOR_PALETTE.find(
    (c) => c.name.toLowerCase() === String(row.variant_value || '').trim().toLowerCase()
  );
  return matchedPreset ? matchedPreset.hex : null;
}

export function splitProductVariants(variants?: ProductVariant[]) {
  const active = (variants || []).filter((v) => v.isActive !== false);
  const colors = active.filter((v) => v.variantType === 'Color');
  const sizes = active.filter((v) => v.variantType === 'Size');
  const others = active.filter((v) => v.variantType !== 'Color' && v.variantType !== 'Size');
  return { colors, sizes, others };
}

export function formatSelectedVariantLabel(selection: {
  colorName?: string | null;
  sizeLabel?: string | null;
  fallbackVariantName?: string | null;
}): string | null {
  const parts: string[] = [];
  if (selection.colorName?.trim()) parts.push(`Colour: ${selection.colorName.trim()}`);
  if (selection.sizeLabel?.trim()) parts.push(`Size: ${selection.sizeLabel.trim()}`);
  if (parts.length > 0) return parts.join(' • ');
  return selection.fallbackVariantName || null;
}
