'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Product } from '@/types';
import { AdminCategory, createAdminProduct, toggleProductActive } from '../actions';
import { formatPrice } from '@/lib/utils';
import { uploadAdminProductImage } from '@/lib/utils/image-upload';
import {
  Plus,
  Search,
  X,
  Upload,
  Link2,
  ImagePlus,
  Loader2,
  Star,
  AlertCircle,
  CheckCircle2,
  Trash2,
} from 'lucide-react';

interface ProductsClientProps {
  initialProducts: Product[];
  categories?: AdminCategory[];
}

interface DraftMediaItem {
  url: string;
  source: 'gallery' | 'url';
  hasError?: boolean;
}

const DEFAULT_COLLECTION_OPTIONS: Array<{ slug: string; name: string }> = [
  { slug: 'home-and-living', name: 'Home & Living' },
  { slug: 'kitchen-essentials', name: 'Kitchen Essentials' },
  { slug: 'home-decor', name: 'Home Decor' },
  { slug: 'personal-care', name: 'Personal Care' },
  { slug: 'beauty-and-wellness', name: 'Beauty & Wellness' },
  { slug: 'lifestyle-accessories', name: 'Lifestyle Accessories' },
  { slug: 'storage-and-organisation', name: 'Storage & Organisation' },
  { slug: 'daily-essentials', name: 'Daily Essentials' },
  { slug: 'travel-essentials', name: 'Travel Essentials' },
  { slug: 'gifts-and-collections', name: 'Gifts & Collections' },
];

function isValidImageSource(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') || trimmed.startsWith('data:image/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function ProductsClient({ initialProducts, categories = [] }: ProductsClientProps) {
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [pageBanner, setPageBanner] = useState<{
    tone: 'success' | 'warning';
    text: string;
  } | null>(null);

  // Dual image input state: Direct Gallery Upload + Image URL
  const [photoInputMode, setPhotoInputMode] = useState<'gallery' | 'url'>('gallery');
  const [mediaItems, setMediaItems] = useState<DraftMediaItem[]>([]);
  const [urlDraft, setUrlDraft] = useState('');
  const [isUploadingPhotos, setIsUploadingPhotos] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const collectionOptions =
    categories.length > 0
      ? categories.map((c) => ({ slug: c.slug, name: c.name }))
      : DEFAULT_COLLECTION_OPTIONS;

  const [formData, setFormData] = useState({
    name: '',
    categorySlug: collectionOptions[0]?.slug || 'home-decor',
    regularPrice: 1999,
    salePrice: '',
    sku: '',
    shortDescription: '',
    fullDescription: '',
    stockQuantity: 25,
  });

  useEffect(() => {
    if (!isModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        setIsModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isModalOpen, isSubmitting]);

  const filteredProducts = products.filter((p) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      p.categorySlug?.toLowerCase().includes(q) ||
      p.categoryName?.toLowerCase().includes(q)
    );
  });

  const resetModalForm = () => {
    setFormData({
      name: '',
      categorySlug: collectionOptions[0]?.slug || 'home-decor',
      regularPrice: 1999,
      salePrice: '',
      sku: '',
      shortDescription: '',
      fullDescription: '',
      stockQuantity: 25,
    });
    setMediaItems([]);
    setUrlDraft('');
    setFormError(null);
    setUploadNotice(null);
    setPhotoInputMode('gallery');
  };

  const openCreateModal = () => {
    resetModalForm();
    setIsModalOpen(true);
  };

  const handleToggleActive = async (productId: string, currentStatus: boolean) => {
    const nextStatus = !currentStatus;
    setProducts((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, isActive: nextStatus } : p))
    );
    await toggleProductActive(productId, nextStatus);
  };

  const processSelectedFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setFormError(null);
    setIsUploadingPhotos(true);

    try {
      const files = Array.from(fileList);
      const uploaded: DraftMediaItem[] = [];
      let fallbackWarning: string | null = null;

      for (const file of files) {
        if (!file.type.startsWith('image/')) {
          throw new Error(`"${file.name}" is not a supported image file.`);
        }
        const res = await uploadAdminProductImage(file);
        uploaded.push({ url: res.url, source: 'gallery' });
        if (res.warning) {
          fallbackWarning = res.warning;
        }
      }

      setMediaItems((prev) => {
        const existingUrls = new Set(prev.map((m) => m.url));
        const uniqueNew = uploaded.filter((m) => !existingUrls.has(m.url));
        return [...prev, ...uniqueNew];
      });

      if (fallbackWarning) {
        setUploadNotice(fallbackWarning);
      }
    } catch (err: any) {
      setFormError(err?.message || 'Failed to upload photo from gallery.');
    } finally {
      setIsUploadingPhotos(false);
      if (galleryInputRef.current) {
        galleryInputRef.current.value = '';
      }
    }
  };

  const handleAddImageUrl = () => {
    const trimmed = urlDraft.trim();
    if (!trimmed) {
      setFormError('Please paste an image URL first.');
      return;
    }
    if (!isValidImageSource(trimmed)) {
      setFormError('Please enter a valid https:// image URL or local / path.');
      return;
    }

    setFormError(null);
    setMediaItems((prev) => {
      if (prev.some((m) => m.url === trimmed)) return prev;
      return [...prev, { url: trimmed, source: 'url' }];
    });
    setUrlDraft('');
  };

  const handleSetPrimaryMedia = (idx: number) => {
    if (idx === 0) return;
    setMediaItems((prev) => {
      const selected = prev[idx];
      if (!selected) return prev;
      return [selected, ...prev.filter((_, i) => i !== idx)];
    });
  };

  const handleRemoveMedia = (idx: number) => {
    setMediaItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formData.name.trim() || !formData.sku.trim()) {
      setFormError('Please enter a valid product name and SKU code.');
      return;
    }

    // If admin typed an image URL without pressing "Add URL", include it automatically
    const pendingDraftUrl = urlDraft.trim();
    const resolvedMedia = [...mediaItems];
    if (pendingDraftUrl) {
      if (!isValidImageSource(pendingDraftUrl)) {
        setFormError('The pasted Image URL is invalid. Use https://... or remove it.');
        return;
      }
      if (!resolvedMedia.some((m) => m.url === pendingDraftUrl)) {
        resolvedMedia.push({ url: pendingDraftUrl, source: 'url' });
      }
    }

    if (resolvedMedia.length === 0) {
      setFormError(
        'Please upload at least one product photo from your gallery or add an Image URL.'
      );
      return;
    }

    const regularPrice = Number(formData.regularPrice);
    const salePrice = formData.salePrice ? Number(formData.salePrice) : null;
    if (salePrice !== null && salePrice > regularPrice) {
      setFormError('Sale price cannot exceed the regular price.');
      return;
    }

    const orderedUrls = resolvedMedia.map((m) => m.url);

    setIsSubmitting(true);
    try {
      const res = await createAdminProduct({
        name: formData.name,
        categorySlug: formData.categorySlug,
        regularPrice,
        salePrice,
        sku: formData.sku.toUpperCase(),
        shortDescription: formData.shortDescription,
        fullDescription: formData.fullDescription,
        stockQuantity: Number(formData.stockQuantity),
        imageUrl: orderedUrls[0],
        galleryImages: orderedUrls,
      });

      if (!res.success) {
        throw new Error(res.error || 'Failed to create product.');
      }

      if (res.product) {
        setProducts((prev) => [res.product!, ...prev]);
      }

      setPageBanner(
        res.persisted === false && res.warning
          ? { tone: 'warning', text: `${formData.name.trim()} added (${res.warning})` }
          : {
              tone: 'success',
              text: `"${formData.name.trim()}" published with ${orderedUrls.length} photo${orderedUrls.length > 1 ? 's' : ''}.`,
            }
      );

      setIsModalOpen(false);
      resetModalForm();
    } catch (err: any) {
      setFormError(err.message || 'Error creating product.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {pageBanner && (
        <div
          className={`p-3.5 border text-xs flex items-center justify-between gap-3 rounded-sm ${
            pageBanner.tone === 'warning'
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {pageBanner.tone === 'warning' ? (
              <AlertCircle className="w-4 h-4 text-amber-700 flex-shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 flex-shrink-0" />
            )}
            <span>{pageBanner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setPageBanner(null)}
            className="p-1 opacity-70 hover:opacity-100"
            aria-label="Dismiss status message"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Search & Actions Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-white p-4 border border-aesthique-beige shadow-sm">
        <div className="relative flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 text-aesthique-espresso/40 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search products by title, SKU or collection..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-aesthique-ivory/60 border border-aesthique-beige pl-9 pr-4 py-2 text-base sm:text-xs text-aesthique-espresso placeholder:text-aesthique-espresso/40 focus:outline-none focus:border-aesthique-gold"
          />
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-1.5 bg-aesthique-espresso text-aesthique-ivory text-xs uppercase tracking-wider font-semibold px-4 py-2.5 min-h-[44px] sm:min-h-0 hover:bg-black transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add New Product</span>
        </button>
      </div>

      {/* Products Table */}
      <div className="bg-white border border-aesthique-beige shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-aesthique-ivory/60 text-aesthique-espresso/70 uppercase tracking-wider text-[10px] font-semibold border-b border-aesthique-beige">
              <tr>
                <th className="py-3 px-6">Product</th>
                <th className="py-3 px-6">SKU</th>
                <th className="py-3 px-6">Collection</th>
                <th className="py-3 px-6">Price</th>
                <th className="py-3 px-6">Inventory</th>
                <th className="py-3 px-6">Status</th>
                <th className="py-3 px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-aesthique-beige/50">
              {filteredProducts.map((p) => (
                <tr key={p.id} className="hover:bg-aesthique-ivory/30 transition-colors">
                  <td className="py-4 px-6">
                    <div className="flex items-center gap-3">
                      <div className="relative w-11 h-11 rounded bg-aesthique-ivory border border-aesthique-beige flex-shrink-0 overflow-hidden">
                        <Image
                          src={p.primaryImage}
                          alt={p.name}
                          fill
                          className="object-cover"
                          unoptimized={!p.primaryImage.startsWith('/') && !p.primaryImage.includes('unsplash.com') && !p.primaryImage.includes('supabase.co')}
                        />
                        {p.galleryImages && p.galleryImages.length > 1 && (
                          <span className="absolute bottom-0.5 right-0.5 bg-black/70 text-white text-[9px] font-bold px-1 rounded-sm">
                            +{p.galleryImages.length - 1}
                          </span>
                        )}
                      </div>
                      <div>
                        <span className="font-semibold text-aesthique-espresso block line-clamp-1">
                          {p.name}
                        </span>
                        <span className="text-[10px] text-aesthique-copper block font-medium">
                          {p.categoryName}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="py-4 px-6 font-mono font-medium text-aesthique-espresso/80">
                    {p.sku}
                  </td>
                  <td className="py-4 px-6 capitalize text-aesthique-espresso/70">
                    {p.categorySlug?.replace(/-/g, ' ')}
                  </td>
                  <td className="py-4 px-6 font-mono font-bold text-aesthique-espresso">
                    {formatPrice(p.salePrice ?? p.regularPrice)}
                    {p.salePrice && (
                      <span className="block text-[10px] font-normal line-through text-aesthique-espresso/40">
                        {formatPrice(p.regularPrice)}
                      </span>
                    )}
                  </td>
                  <td className="py-4 px-6">
                    <span
                      className={`inline-flex items-center gap-1 font-bold ${
                        p.stockQuantity <= 5 ? 'text-amber-700' : 'text-emerald-800'
                      }`}
                    >
                      {p.stockQuantity} in stock
                    </span>
                  </td>
                  <td className="py-4 px-6">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        p.isActive
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {p.isActive ? 'Active' : 'Archived'}
                    </span>
                  </td>
                  <td className="py-4 px-6 text-right">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(p.id, p.isActive)}
                      className={`text-xs uppercase tracking-wider font-semibold hover:underline ${
                        p.isActive ? 'text-rose-700' : 'text-emerald-700'
                      }`}
                    >
                      {p.isActive ? 'Deactivate' : 'Publish'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Product Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSubmitting) {
              setIsModalOpen(false);
            }
          }}
        >
          <div className="bg-white border border-aesthique-beige shadow-2xl max-w-2xl w-full rounded-t-2xl sm:rounded-none p-5 sm:p-8 space-y-5 max-h-[92svh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-aesthique-beige pb-4">
              <div>
                <h3 className="font-editorial text-xl font-bold text-aesthique-espresso">
                  Add New Lifestyle Essential
                </h3>
                <p className="text-xs text-aesthique-espresso/60">
                  Upload photos directly from your gallery or paste image URLs alongside pricing and stock.
                </p>
              </div>
              <button
                type="button"
                onClick={() => !isSubmitting && setIsModalOpen(false)}
                className="w-10 h-10 -mr-2 flex items-center justify-center text-aesthique-espresso/60 hover:text-aesthique-espresso"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleCreateProduct} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="uppercase tracking-wider font-semibold text-aesthique-espresso block">
                    Product Title *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Artisanal Stone Pitcher"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full bg-aesthique-ivory/60 border border-aesthique-beige p-2.5 text-base sm:text-xs text-aesthique-espresso focus:outline-none focus:border-aesthique-gold"
                  />
                </div>

                <div className="space-y-1">
                  <label className="uppercase tracking-wider font-semibold text-aesthique-espresso block">
                    SKU Code *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. AES-PITCHER-01"
                    value={formData.sku}
                    onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                    className="w-full bg-aesthique-ivory/60 border border-aesthique-beige p-2.5 text-base sm:text-xs text-aesthique-espresso focus:outline-none focus:border-aesthique-gold uppercase font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="space-y-1 sm:col-span-2">
                  <label className="uppercase tracking-wider font-semibold text-aesthique-espresso block">
                    Collection *
                  </label>
                  <select
                    value={formData.categorySlug}
                    onChange={(e) => setFormData({ ...formData, categorySlug: e.target.value })}
                    className="w-full bg-aesthique-ivory/60 border border-aesthique-beige p-2.5 text-base sm:text-xs text-aesthique-espresso focus:outline-none focus:border-aesthique-gold"
                  >
                    {collectionOptions.map((cat) => (
                      <option key={cat.slug} value={cat.slug}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="uppercase tracking-wider font-semibold text-aesthique-espresso block">
                    Price (₹) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={formData.regularPrice}
                    onChange={(e) =>
                      setFormData({ ...formData, regularPrice: Number(e.target.value) })
                    }
                    className="w-full bg-aesthique-ivory/60 border border-aesthique-beige p-2.5 text-base sm:text-xs text-aesthique-espresso focus:outline-none focus:border-aesthique-gold font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="uppercase tracking-wider font-semibold text-aesthique-espresso block">
                    Stock *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={formData.stockQuantity}
                    onChange={(e) =>
                      setFormData({ ...formData, stockQuantity: Number(e.target.value) })
                    }
                    className="w-full bg-aesthique-ivory/60 border border-aesthique-beige p-2.5 text-base sm:text-xs text-aesthique-espresso focus:outline-none focus:border-aesthique-gold font-mono"
                  />
                </div>
              </div>

              <div className="space-y-1 max-w-xs">
                <label className="uppercase tracking-wider font-semibold text-aesthique-espresso block">
                  Sale Price (₹, Optional)
                </label>
                <input
                  type="number"
                  min={0}
                  placeholder="Leave blank if no discount"
                  value={formData.salePrice}
                  onChange={(e) => setFormData({ ...formData, salePrice: e.target.value })}
                  className="w-full bg-aesthique-ivory/60 border border-aesthique-beige p-2.5 text-base sm:text-xs text-aesthique-espresso focus:outline-none focus:border-aesthique-gold font-mono"
                />
              </div>

              {/* Dual Product Media Section: Gallery Upload OR Image URL */}
              <div className="space-y-3 border border-aesthique-beige bg-aesthique-ivory/40 p-4 rounded-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <label className="uppercase tracking-wider font-semibold text-aesthique-espresso block">
                      Product Photos (Gallery Upload or Image URL) *
                    </label>
                    <p className="text-[11px] text-aesthique-espresso/60 mt-0.5">
                      Add one or multiple photos from your device gallery, or paste URLs. First photo is primary.
                    </p>
                  </div>
                  <span className="text-[10px] font-mono uppercase tracking-wider bg-white border border-aesthique-beige px-2 py-0.5 text-aesthique-espresso/70">
                    {mediaItems.length} photo{mediaItems.length === 1 ? '' : 's'}
                  </span>
                </div>

                {/* Mode Switcher Tabs */}
                <div className="grid grid-cols-2 gap-2 bg-white p-1 border border-aesthique-beige">
                  <button
                    type="button"
                    onClick={() => setPhotoInputMode('gallery')}
                    className={`flex items-center justify-center gap-2 py-2 px-3 text-xs font-semibold uppercase tracking-wider transition-colors min-h-[40px] ${
                      photoInputMode === 'gallery'
                        ? 'bg-aesthique-espresso text-aesthique-ivory'
                        : 'text-aesthique-espresso/70 hover:text-aesthique-espresso hover:bg-aesthique-ivory/60'
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5 text-aesthique-gold" />
                    <span>Upload from Gallery</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPhotoInputMode('url')}
                    className={`flex items-center justify-center gap-2 py-2 px-3 text-xs font-semibold uppercase tracking-wider transition-colors min-h-[40px] ${
                      photoInputMode === 'url'
                        ? 'bg-aesthique-espresso text-aesthique-ivory'
                        : 'text-aesthique-espresso/70 hover:text-aesthique-espresso hover:bg-aesthique-ivory/60'
                    }`}
                  >
                    <Link2 className="w-3.5 h-3.5 text-aesthique-gold" />
                    <span>Add via Image URL</span>
                  </button>
                </div>

                {/* Mode 1: Direct Device / Phone Gallery Upload */}
                {photoInputMode === 'gallery' && (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingFile(true);
                    }}
                    onDragLeave={() => setIsDraggingFile(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDraggingFile(false);
                      void processSelectedFiles(e.dataTransfer.files);
                    }}
                    className={`border-2 border-dashed transition-colors bg-white p-5 text-center space-y-3 ${
                      isDraggingFile
                        ? 'border-aesthique-gold bg-aesthique-gold/5'
                        : 'border-aesthique-beige hover:border-aesthique-copper'
                    }`}
                  >
                    <input
                      ref={galleryInputRef}
                      id="product-gallery-upload"
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                      multiple
                      disabled={isUploadingPhotos}
                      onChange={(e) => void processSelectedFiles(e.target.files)}
                      className="sr-only"
                    />
                    <div className="mx-auto w-10 h-10 rounded-full bg-aesthique-ivory border border-aesthique-beige flex items-center justify-center text-aesthique-copper">
                      {isUploadingPhotos ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <ImagePlus className="w-5 h-5" />
                      )}
                    </div>
                    <div className="space-y-1">
                      <p className="font-semibold text-aesthique-espresso text-xs">
                        {isUploadingPhotos
                          ? 'Optimizing & uploading selected photos...'
                          : 'Choose photos directly from phone or computer gallery'}
                      </p>
                      <p className="text-[11px] text-aesthique-espresso/60">
                        JPG, PNG, WebP or AVIF • Multiple photos supported • Auto-optimized for fast storefront loading
                      </p>
                    </div>
                    <label
                      htmlFor="product-gallery-upload"
                      className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] bg-aesthique-espresso text-aesthique-ivory text-xs uppercase tracking-wider font-semibold cursor-pointer hover:bg-black transition-colors ${
                        isUploadingPhotos ? 'opacity-60 pointer-events-none' : ''
                      }`}
                    >
                      <Upload className="w-3.5 h-3.5 text-aesthique-gold" />
                      <span>{mediaItems.length > 0 ? 'Add More Gallery Photos' : 'Select from Gallery'}</span>
                    </label>
                  </div>
                )}

                {/* Mode 2: Paste Image URL */}
                {photoInputMode === 'url' && (
                  <div className="bg-white border border-aesthique-beige p-3.5 space-y-2.5">
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="url"
                        value={urlDraft}
                        onChange={(e) => setUrlDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddImageUrl();
                          }
                        }}
                        placeholder="https://images.unsplash.com/... or https://..."
                        className="flex-1 bg-aesthique-ivory/60 border border-aesthique-beige px-3 py-2.5 text-base sm:text-xs text-aesthique-espresso focus:outline-none focus:border-aesthique-gold"
                      />
                      <button
                        type="button"
                        onClick={handleAddImageUrl}
                        className="px-4 py-2.5 min-h-[42px] bg-aesthique-espresso text-aesthique-ivory text-xs uppercase tracking-wider font-semibold hover:bg-black transition-colors flex-shrink-0"
                      >
                        Add URL
                      </button>
                    </div>
                    <p className="text-[11px] text-aesthique-espresso/60">
                      Paste any direct HTTPS product image link and click <strong>Add URL</strong> (you can mix gallery uploads and URLs together).
                    </p>
                  </div>
                )}

                {uploadNotice && (
                  <div className="p-2.5 bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-start gap-2">
                    <AlertCircle className="w-3.5 h-3.5 text-amber-700 flex-shrink-0 mt-0.5" />
                    <span>{uploadNotice}</span>
                  </div>
                )}

                {/* Attached Photo Preview Strip */}
                {mediaItems.length > 0 && (
                  <div className="pt-1">
                    <div className="flex items-center gap-3 overflow-x-auto pb-1">
                      {mediaItems.map((item, idx) => (
                        <div
                          key={`${item.url}-${idx}`}
                          className={`relative flex-shrink-0 w-24 bg-white border rounded-sm overflow-hidden shadow-sm ${
                            idx === 0 ? 'border-aesthique-gold ring-1 ring-aesthique-gold/50' : 'border-aesthique-beige'
                          }`}
                        >
                          <div className="relative aspect-[4/5] w-full bg-aesthique-ivory flex items-center justify-center overflow-hidden">
                            {/* Using native img here lets preview gracefully handle external domains, data URLs, and broken link feedback */}
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={item.url}
                              alt={`Product preview ${idx + 1}`}
                              className="w-full h-full object-cover"
                              onError={() => {
                                setMediaItems((prev) =>
                                  prev.map((m, i) => (i === idx ? { ...m, hasError: true } : m))
                                );
                              }}
                            />

                            {item.hasError && (
                              <div className="absolute inset-0 bg-rose-50/90 flex flex-col items-center justify-center p-1 text-center text-[10px] text-rose-800 font-semibold">
                                <AlertCircle className="w-4 h-4 mb-0.5" />
                                <span>Load Error</span>
                              </div>
                            )}

                            <button
                              type="button"
                              onClick={() => handleRemoveMedia(idx)}
                              aria-label="Remove product photo"
                              className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-rose-700 transition-colors"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>

                            {idx === 0 && (
                              <span className="absolute bottom-1 left-1 bg-aesthique-espresso text-aesthique-ivory text-[9px] uppercase tracking-wider font-bold px-1.5 py-0.5 rounded-sm flex items-center gap-0.5">
                                <Star className="w-2.5 h-2.5 text-aesthique-gold fill-current" />
                                <span>Primary</span>
                              </span>
                            )}
                          </div>

                          <div className="px-1.5 py-1 flex items-center justify-between gap-1 bg-white border-t border-aesthique-beige/60">
                            <span className="text-[9px] uppercase tracking-wider text-aesthique-espresso/60 font-medium">
                              {item.source === 'gallery' ? 'Gallery' : 'URL'}
                            </span>
                            {idx > 0 && (
                              <button
                                type="button"
                                onClick={() => handleSetPrimaryMedia(idx)}
                                className="text-[9px] uppercase tracking-wider font-bold text-aesthique-copper hover:underline"
                              >
                                Make Main
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <label className="uppercase tracking-wider font-semibold text-aesthique-espresso block">
                  Short Editorial Summary
                </label>
                <textarea
                  rows={2}
                  value={formData.shortDescription}
                  onChange={(e) => setFormData({ ...formData, shortDescription: e.target.value })}
                  placeholder="A tactile stoneware pitcher finished in raw mineral glazes."
                  className="w-full bg-aesthique-ivory/60 border border-aesthique-beige p-2.5 text-base sm:text-xs text-aesthique-espresso focus:outline-none focus:border-aesthique-gold"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-3 pt-4 border-t border-aesthique-beige">
                <button
                  type="button"
                  onClick={() => !isSubmitting && setIsModalOpen(false)}
                  className="px-4 py-2.5 min-h-[44px] sm:min-h-0 uppercase tracking-wider font-semibold text-aesthique-espresso hover:text-black"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || isUploadingPhotos}
                  className="bg-aesthique-espresso text-aesthique-ivory px-6 py-2.5 min-h-[44px] sm:min-h-0 uppercase tracking-wider font-semibold hover:bg-black disabled:opacity-50 transition-colors"
                >
                  {isSubmitting
                    ? 'Saving Essential...'
                    : isUploadingPhotos
                      ? 'Uploading Photos...'
                      : 'Save & Publish Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
