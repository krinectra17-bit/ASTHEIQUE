'use client';

import React, { useState, useRef } from 'react';
import Image from 'next/image';
import {
  AdminBanner,
  createAdminBanner,
  toggleBannerActive,
  deleteAdminBanner,
} from '../actions';
import { Button } from '@/components/ui/button';
import { uploadAdminProductImage } from '@/lib/utils/image-upload';
import {
  Image as ImageIcon,
  Plus,
  ExternalLink,
  ToggleLeft,
  ToggleRight,
  Trash2,
  Upload,
  Link2,
  Loader2,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export function BannersClient({ initialBanners }: { initialBanners: AdminBanner[] }) {
  const [banners, setBanners] = useState<AdminBanner[]>(initialBanners);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [confirmDeleteBanner, setConfirmDeleteBanner] = useState<AdminBanner | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState({
    bannerType: 'promo' as 'hero' | 'promo' | 'announcement',
    title: '',
    subtitle: '',
    imageUrl: '',
    linkUrl: '/shop',
    buttonText: 'Shop Now',
    displayOrder: banners.length + 1,
  });

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    setFeedback(null);
    try {
      const uploaded = await uploadAdminProductImage(file, 'banners');
      setFormData((p) => ({ ...p, imageUrl: uploaded.url }));
      if (uploaded.warning) {
        setFeedback({ type: 'success', text: `Uploaded (${uploaded.warning})` });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Failed to upload banner image.' });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleCreateBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      setFeedback({ type: 'error', text: 'Banner headline is required.' });
      return;
    }
    setIsSaving(true);
    const res = await createAdminBanner(formData);
    setIsSaving(false);

    if (res.success && res.banner) {
      setBanners((prev) =>
        [...prev, res.banner!].sort((a, b) => a.displayOrder - b.displayOrder)
      );
      setIsModalOpen(false);
      setFormData({
        bannerType: 'promo',
        title: '',
        subtitle: '',
        imageUrl: '',
        linkUrl: '/shop',
        buttonText: 'Shop Now',
        displayOrder: banners.length + 2,
      });
      setFeedback({ type: 'success', text: 'Banner added and synced to storefront.' });
    } else {
      setFeedback({ type: 'error', text: res.error || 'Failed to create banner.' });
    }
  };

  const handleToggle = async (b: AdminBanner) => {
    const res = await toggleBannerActive(b.id, !b.isActive);
    if (res.success) {
      setBanners((prev) =>
        prev.map((item) => (item.id === b.id ? { ...item, isActive: !item.isActive } : item))
      );
      setFeedback({
        type: 'success',
        text: `Banner "${b.title}" ${!b.isActive ? 'activated' : 'deactivated'}.`,
      });
    } else {
      setFeedback({ type: 'error', text: res.error || 'Could not toggle banner status.' });
    }
  };

  const handleDelete = async (banner: AdminBanner) => {
    const res = await deleteAdminBanner(banner.id);
    setConfirmDeleteBanner(null);
    if (res.success) {
      setBanners((prev) => prev.filter((item) => item.id !== banner.id));
      setFeedback({ type: 'success', text: `Banner "${banner.title}" removed.` });
    } else {
      setFeedback({ type: 'error', text: res.error || 'Could not delete banner.' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-xs text-[#30251F]/70">
          Manage hero banners, pastel promotional cards, and CTA links displayed on the storefront homepage.
        </p>
        <Button
          variant="primary"
          size="sm"
          onClick={() => setIsModalOpen(true)}
          className="rounded-xl flex items-center gap-2 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Banner</span>
        </Button>
      </div>

      {feedback && (
        <div
          className={cn(
            'p-3.5 rounded-xl border text-xs font-medium',
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          )}
        >
          {feedback.text}
        </div>
      )}

      {banners.length === 0 ? (
        <div className="bg-white border border-[#E9DFD2] rounded-2xl py-16 px-6 text-center space-y-3 shadow-sm">
          <div className="w-12 h-12 mx-auto rounded-full bg-[#F8F4ED] border border-[#E9DFD2] flex items-center justify-center text-[#B97852]">
            <ImageIcon className="w-6 h-6" />
          </div>
          <h3 className="font-editorial text-lg font-bold text-[#30251F]">
            No custom banners created in database yet
          </h3>
          <p className="text-xs text-[#30251F]/60 max-w-sm mx-auto">
            Add promotional banners or hero campaign slides above to customize homepage visuals directly.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {banners.map((b) => (
            <div
              key={b.id}
              className="bg-white border border-[#E9DFD2] rounded-2xl overflow-hidden shadow-sm flex flex-col justify-between group"
            >
              <div className="relative h-48 bg-[#F8F4ED] border-b border-[#E9DFD2]">
                {b.imageUrl ? (
                  <Image
                    src={b.imageUrl}
                    alt={b.title}
                    fill
                    className="object-cover"
                    sizes="350px"
                  />
                ) : (
                  <div className="h-full flex items-center justify-center text-[#30251F]/30">
                    <ImageIcon className="w-10 h-10" />
                  </div>
                )}

                <span className="absolute top-3 left-3 bg-[#1C1613] text-[#F8F4ED] text-[9px] uppercase font-bold tracking-widest px-2.5 py-0.5 rounded shadow">
                  {b.bannerType} #{b.displayOrder}
                </span>

                <button
                  onClick={() => handleToggle(b)}
                  className="absolute top-3 right-3 bg-white/95 p-1.5 rounded-lg border border-[#E9DFD2] shadow hover:scale-105 transition-all"
                  title={b.isActive ? 'Deactivate banner' : 'Activate banner'}
                >
                  {b.isActive ? (
                    <ToggleRight className="w-5 h-5 text-emerald-700" />
                  ) : (
                    <ToggleLeft className="w-5 h-5 text-[#30251F]/40" />
                  )}
                </button>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-editorial text-base font-bold text-[#30251F] line-clamp-1">
                      {b.title}
                    </h3>
                    <span
                      className={cn(
                        'text-[9px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full border shrink-0',
                        b.isActive
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-rose-50 text-rose-800 border-rose-200'
                      )}
                    >
                      {b.isActive ? 'Active' : 'Hidden'}
                    </span>
                  </div>
                  {b.subtitle && (
                    <p className="text-xs text-[#30251F]/70 mt-1 line-clamp-2">{b.subtitle}</p>
                  )}
                </div>

                <div className="pt-3 border-t border-[#E9DFD2] flex items-center justify-between text-xs">
                  <span className="font-mono text-[11px] text-[#B97852] flex items-center gap-1 truncate max-w-[140px]">
                    <ExternalLink className="w-3 h-3 shrink-0" />
                    <span className="truncate">{b.linkUrl}</span>
                  </span>
                  <div className="flex items-center gap-2">
                    {b.buttonText && (
                      <span className="bg-[#F8F4ED] border border-[#E9DFD2] px-2.5 py-1 rounded text-[10px] font-semibold uppercase tracking-wider text-[#30251F]">
                        {b.buttonText}
                      </span>
                    )}
                    <button
                      onClick={() => setConfirmDeleteBanner(b)}
                      className="p-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                      title="Delete banner"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Banner Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setIsModalOpen(false)}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />
          <form
            onSubmit={handleCreateBanner}
            className="relative w-full max-w-lg bg-white rounded-2xl border border-[#E9DFD2] shadow-2xl p-6 space-y-4 z-10 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-[#E9DFD2] pb-3">
              <h3 className="font-editorial text-xl font-bold text-[#30251F]">
                Add Homepage Banner
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-[#F8F4ED]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block uppercase text-[10px] font-semibold text-[#30251F]/70 mb-1">
                  Banner Placement
                </label>
                <select
                  value={formData.bannerType}
                  onChange={(e) =>
                    setFormData((p) => ({
                      ...p,
                      bannerType: e.target.value as 'hero' | 'promo' | 'announcement',
                    }))
                  }
                  className="w-full bg-[#F8F4ED] border border-[#E9DFD2] rounded-xl p-2.5 text-xs"
                >
                  <option value="hero">Hero Slide</option>
                  <option value="promo">Promotional Card</option>
                  <option value="announcement">Announcement</option>
                </select>
              </div>
              <div>
                <label className="block uppercase text-[10px] font-semibold text-[#30251F]/70 mb-1">
                  Display Order
                </label>
                <input
                  type="number"
                  min={1}
                  value={formData.displayOrder}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, displayOrder: Number(e.target.value) || 1 }))
                  }
                  className="w-full bg-[#F8F4ED] border border-[#E9DFD2] rounded-xl p-2.5 text-xs"
                />
              </div>
            </div>

            <div className="text-xs">
              <label className="block uppercase text-[10px] font-semibold text-[#30251F]/70 mb-1">
                Banner Headline *
              </label>
              <input
                required
                placeholder="e.g. Gifts Under ₹499"
                value={formData.title}
                onChange={(e) => setFormData((p) => ({ ...p, title: e.target.value }))}
                className="w-full bg-[#F8F4ED] border border-[#E9DFD2] rounded-xl p-2.5 text-xs"
              />
            </div>

            <div className="text-xs">
              <label className="block uppercase text-[10px] font-semibold text-[#30251F]/70 mb-1">
                Subtitle / Description
              </label>
              <input
                placeholder="e.g. Cute treats for every occasion"
                value={formData.subtitle}
                onChange={(e) => setFormData((p) => ({ ...p, subtitle: e.target.value }))}
                className="w-full bg-[#F8F4ED] border border-[#E9DFD2] rounded-xl p-2.5 text-xs"
              />
            </div>

            <div className="space-y-2 text-xs">
              <label className="block uppercase text-[10px] font-semibold text-[#30251F]/70">
                Banner Image (Upload or URL)
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleUploadImage}
                className="hidden"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-2 rounded-xl border border-dashed border-[#B97852] bg-[#FAF7F2] text-xs font-semibold text-[#30251F] flex items-center gap-1.5 hover:border-[#30251F]"
                >
                  {isUploading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5 text-[#B97852]" />
                  )}
                  <span>{isUploading ? 'Uploading...' : 'Upload Image'}</span>
                </button>
                <div className="flex-1 relative">
                  <Link2 className="w-3.5 h-3.5 text-[#30251F]/40 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="or paste image URL..."
                    value={formData.imageUrl}
                    onChange={(e) => setFormData((p) => ({ ...p, imageUrl: e.target.value }))}
                    className="w-full bg-[#F8F4ED] border border-[#E9DFD2] rounded-xl pl-8 pr-3 py-2 text-xs"
                  />
                </div>
              </div>
              {formData.imageUrl && (
                <div className="relative h-28 rounded-xl overflow-hidden border border-[#E9DFD2]">
                  <Image
                    src={formData.imageUrl}
                    alt="Banner preview"
                    fill
                    className="object-cover"
                    sizes="400px"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block uppercase text-[10px] font-semibold text-[#30251F]/70 mb-1">
                  Target Link URL
                </label>
                <input
                  value={formData.linkUrl}
                  onChange={(e) => setFormData((p) => ({ ...p, linkUrl: e.target.value }))}
                  className="w-full bg-[#F8F4ED] border border-[#E9DFD2] rounded-xl p-2.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block uppercase text-[10px] font-semibold text-[#30251F]/70 mb-1">
                  CTA Button Label
                </label>
                <input
                  value={formData.buttonText}
                  onChange={(e) => setFormData((p) => ({ ...p, buttonText: e.target.value }))}
                  className="w-full bg-[#F8F4ED] border border-[#E9DFD2] rounded-xl p-2.5 text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E9DFD2]">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setIsModalOpen(false)}
                className="rounded-xl"
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" isLoading={isSaving} className="rounded-xl">
                Save Banner
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete Modal */}
      {confirmDeleteBanner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setConfirmDeleteBanner(null)}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />
          <div className="relative w-full max-w-md bg-white rounded-2xl border border-[#E9DFD2] p-6 space-y-4 z-10 shadow-2xl">
            <h3 className="font-editorial text-lg font-bold text-[#30251F]">Delete Banner?</h3>
            <p className="text-xs text-[#30251F]/70">
              Remove &ldquo;<strong>{confirmDeleteBanner.title}</strong>&rdquo; permanently from homepage banners?
            </p>
            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setConfirmDeleteBanner(null)}
                className="rounded-xl"
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => handleDelete(confirmDeleteBanner)}
                className="rounded-xl bg-rose-700 hover:bg-rose-800 text-white"
              >
                Delete Banner
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
