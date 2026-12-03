import React from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils';

export interface BrandMarkProps {
  /** Use 'dark' on light/cream backgrounds and 'light' on dark espresso backgrounds. */
  tone?: 'dark' | 'light';
  /** Display size preset matching the cropped 286x221 emblem proportions. */
  size?: 'sm' | 'md' | 'lg';
  priority?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandMarkProps['size']>, string> = {
  sm: 'w-9 h-[28px]',
  md: 'w-10 h-[31px] sm:w-11 sm:h-[34px]',
  lg: 'w-14 h-[43px]',
};

const SIZE_PX: Record<NonNullable<BrandMarkProps['size']>, string> = {
  sm: '36px',
  md: '(max-width: 640px) 40px, 44px',
  lg: '56px',
};

/**
 * Renders the transparent, theme-blended AESTHIQUE emblem mark without opaque
 * square or sticker cutouts on either cream/white or dark espresso surfaces.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({
  tone = 'dark',
  size = 'md',
  priority = false,
  className,
}) => {
  const src =
    tone === 'light'
      ? '/brand/aesthique-mark-light.png'
      : '/brand/aesthique-mark.png';

  return (
    <div
      className={cn(
        'relative aspect-[286/221] select-none',
        SIZE_CLASSES[size],
        className
      )}
    >
      <Image
        src={src}
        alt="AESTHIQUE Emblem"
        fill
        priority={priority}
        className="object-contain"
        sizes={SIZE_PX[size]}
      />
    </div>
  );
};
