'use client';

import React, { useState } from 'react';
import { ProductReview } from '@/types';
import { moderateReview } from '../actions';
import { Star, CheckCircle2, EyeOff, MessageSquare, ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/utils';

export function ReviewsClient({ initialReviews }: { initialReviews: ProductReview[] }) {
  const [reviews, setReviews] = useState<ProductReview[]>(initialReviews);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleToggleReview = async (rev: ProductReview) => {
    setTogglingId(rev.id);
    setMessage(null);
    const res = await moderateReview(rev.id, !rev.isApproved);
    setTogglingId(null);

    if (res.success) {
      setReviews((prev) =>
        prev.map((r) => (r.id === rev.id ? { ...r, isApproved: !r.isApproved } : r))
      );
      setMessage({
        type: 'success',
        text: `Review by ${rev.authorName} ${!rev.isApproved ? 'approved & published' : 'hidden from storefront'}.`,
      });
    } else {
      setMessage({ type: 'error', text: res.error || 'Could not update review status.' });
    }
  };

  return (
    <div className="space-y-6">
      {message && (
        <div
          className={cn(
            'p-3.5 rounded-xl border text-xs font-medium',
            message.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          )}
        >
          {message.text}
        </div>
      )}

      {reviews.length === 0 ? (
        <div className="bg-white border border-[#E9DFD2] rounded-2xl py-16 px-6 text-center space-y-3 shadow-sm">
          <div className="w-12 h-12 mx-auto rounded-full bg-[#F8F4ED] border border-[#E9DFD2] flex items-center justify-center text-[#B97852]">
            <MessageSquare className="w-6 h-6" />
          </div>
          <h3 className="font-editorial text-lg font-bold text-[#30251F]">
            No customer reviews yet
          </h3>
          <p className="text-xs text-[#30251F]/60 max-w-sm mx-auto">
            Verified customer reviews submitted on product pages will appear here for moderation.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {reviews.map((r) => (
            <div
              key={r.id}
              className="bg-white border border-[#E9DFD2] rounded-2xl p-6 space-y-4 shadow-sm flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="font-bold text-sm text-[#30251F] block">
                      {r.authorName}
                    </span>
                    <div className="flex items-center gap-1 mt-1 text-[#C99A68]">
                      {[...Array(5)].map((_, i) => (
                        <Star
                          key={i}
                          className={cn(
                            'w-3.5 h-3.5',
                            i < r.rating ? 'fill-[#C99A68]' : 'text-[#E9DFD2] fill-[#E9DFD2]'
                          )}
                        />
                      ))}
                    </div>
                  </div>
                  <span
                    className={cn(
                      'text-[9px] uppercase font-bold tracking-widest px-2.5 py-0.5 rounded-full border',
                      r.isApproved
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-rose-50 text-rose-800 border-rose-200'
                    )}
                  >
                    {r.isApproved ? 'Published' : 'Hidden'}
                  </span>
                </div>

                {r.headline && (
                  <h4 className="font-editorial text-sm font-bold text-[#30251F]">
                    &ldquo;{r.headline}&rdquo;
                  </h4>
                )}
                <p className="text-xs text-[#30251F]/80 leading-relaxed italic">
                  {r.reviewText}
                </p>

                {r.isVerifiedPurchase && (
                  <div className="flex items-center gap-1 text-[10px] text-emerald-800 font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Verified Purchase</span>
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-[#E9DFD2] flex items-center justify-between text-xs">
                <span className="text-[11px] text-[#30251F]/50">
                  {new Date(r.createdAt).toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
                <button
                  disabled={togglingId === r.id}
                  onClick={() => handleToggleReview(r)}
                  className={cn(
                    'px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 transition-colors border text-xs',
                    r.isApproved
                      ? 'bg-rose-50 border-rose-200 text-rose-800 hover:bg-rose-100'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                  )}
                >
                  {r.isApproved ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>Hide Review</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Approve</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
