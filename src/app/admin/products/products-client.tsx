'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Product } from '@/types';
import {
  AdminCategory,
  createAdminProduct,
  updateAdminProduct,
  deleteAdminProduct,
  toggleProductActive,
} from '../actions';
import { formatPrice } from '@/lib/utils';
import { uploadAdminProductImage } from '@/lib/utils/image-upload';
import {
  PREDEFINED_COLOR_PALETTE,
  COMMON_SIZE_PRESETS,
  normalizeHexCode,
  splitProductVariants,
} from '@/lib/variants/presets';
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
  Pencil,
  ChevronLeft,
  ChevronRight,
  Package,
  Palette,
  Ruler,
  Check,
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

interface DraftColorVariant {
  name: string;
  hexCode: string;
}

interface DraftSizeVariant {
  label: string;
}

const PRESET_GST_RATES = [0, 5, 12, 18, 28];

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

function validateRemoteImageLoads(src: string): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(true);
  return new Promise((resolve) => {
    const img = new window.Image();
    const timer = setTimeout(() => resolve(true), 4000);
    img.onload = () => {
      clearTimeout(timer);
      resolve(true);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(false);
    };
    img.src = src;
  });
}

export function ProductsClient({ initialProducts, categories = [] }: ProductsClientProps) {
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [pageBanner, setPageBanner] = useState<{
    tone: 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);

  // Dual image state
  const [photoInputMode, setPhotoInputMode] = useState<'gallery' | 'url'>('gallery');
  const [mediaItems, setMediaItems] = useState<DraftMediaItem[]>([]);
  const [urlDraft, setUrlDraft] = useState('');
  const [isValidatingUrl, setIsValidatingUrl] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number } | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);
  const [storageReady, setStorageReady] = useState<boolean | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  // Colour & Size Variant State (independent toggles)
  const [colorVariantsEnabled, setColorVariantsEnabled] = useState(false);
  const [colorInputMode, setColorInputMode] = useState<'manual' | 'palette'>('manual');
  const [colorVariants, setColorVariants] = useState<DraftColorVariant[]>([]);
  const [colorNameDraft, setColorNameDraft] = useState('');
  const [colorHexDraft, setColorHexDraft] = useState('#F4B8C8');
  const [editingColorIdx, setEditingColorIdx] = useState<number | null>(null);

  const [sizeVariantsEnabled, setSizeVariantsEnabled] = useState(false);
  const [sizeVariants, setSizeVariants] = useState<DraftSizeVariant[]>([]);
  const [sizeLabelDraft, setSizeLabelDraft] = useState('');
  const [editingSizeIdx, setEditingSizeIdx] = useState<number | null>(null);

  useEffect(() => {
    if (!isModalOpen) return;
    fetch('/api/admin/upload-image')
      .then((r) => r.json())
      .then((d) => {
        setStorageReady(Boolean(d?.configured));
      })
      .catch(() => {
        setStorageReady(false);
      });
  }, [isModalOpen]);

  const collectionOptions = categories.map((c) => ({ slug: c.slug, name: c.name }));

  const [formData, setFormData] = useState({
    name: '',
    categorySlug: collectionOptions[0]?.slug || '',
    regularPrice: 999,
    salePrice: '',
    gstRate: 18,
    sku: '',
    shortDescription: '',
    fullDescription: '',
    stockQuantity: 25,
    isFeatured: true,
    isBestseller: false,
    isNewArrival: true,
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

  const openCreateModal = () => {
    setEditingProduct(null);
    setFormData({
      name: '',
      categorySlug: collectionOptions[0]?.slug || '',
      regularPrice: 999,
      salePrice: '',
      gstRate: 18,
      sku: '',
      shortDescription: '',
      fullDescription: '',
      stockQuantity: 25,
      isFeatured: true,
      isBestseller: false,
      isNewArrival: true,
    });
    setMediaItems([]);
    setUrlDraft('');
    setFormError(null);
    setUploadNotice(null);
    setPhotoInputMode('gallery');
    setColorVariantsEnabled(false);
    setColorInputMode('manual');
    setColorVariants([]);
    setColorNameDraft('');
    setColorHexDraft('#F4B8C8');
    setEditingColorIdx(null);
    setSizeVariantsEnabled(false);
    setSizeVariants([]);
    setSizeLabelDraft('');
    setEditingSizeIdx(null);
    setIsModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setFormData({
      name: product.name,
      categorySlug: product.categorySlug || collectionOptions[0]?.slug || '',
      regularPrice: product.regularPrice,
      salePrice: product.salePrice !== null && product.salePrice !== undefined ? String(product.salePrice) : '',
      gstRate: product.gstRate ?? 18,
      sku: product.sku,
      shortDescription: product.shortDescription || '',
      fullDescription: product.fullDescription || '',
      stockQuantity: product.stockQuantity ?? 0,
      isFeatured: product.isFeatured,
      isBestseller: product.isBestseller,
      isNewArrival: product.isNewArrival,
    });

    const uniqueImgs = Array.from(
      new Set([product.primaryImage, ...(product.galleryImages || [])].filter(Boolean))
    );
    setMediaItems(
      uniqueImgs.map((u) => ({
        url: u,
        source: u.includes('supabase.co/storage') || u.startsWith('data:image/') ? 'gallery' : 'url',
      }))
    );
    setUrlDraft('');
    setFormError(null);
    setUploadNotice(null);
    setPhotoInputMode('gallery');

    const { colors, sizes } = splitProductVariants(product.variants);
    setColorVariantsEnabled(colors.length > 0);
    setColorVariants(
      colors.map((c) => ({
        name: c.variantValue,
        hexCode: normalizeHexCode(c.hexCode),
      }))
    );
    setColorNameDraft('');
    setColorHexDraft('#F4B8C8');
    setEditingColorIdx(null);

    setSizeVariantsEnabled(sizes.length > 0);
    setSizeVariants(sizes.map((s) => ({ label: s.variantValue })));
    setSizeLabelDraft('');
    setEditingSizeIdx(null);

    setIsModalOpen(true);
  };

  const handleToggleActive = async (productId: string, currentStatus: boolean) => {
    const nextStatus = !currentStatus;
    const res = await toggleProductActive(productId, nextStatus);
    if (!res.success) {
      setPageBanner({ tone: 'error', text: res.error || 'Failed to update product visibility.' });
      return;
    }
    setProducts((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, isActive: nextStatus } : p))
    );
  };

  const processSelectedFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setFormError(null);
    setUploadNotice(null);
    const files = Array.from(fileList);
    setUploadProgress({ done: 0, total: files.length });

    try {
      const uploaded: DraftMediaItem[] = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (!file.type.startsWith('image/')) {
          throw new Error(`"${file.name}" is not a supported image file.`);
        }
        const res = await uploadAdminProductImage(file, 'products');
        uploaded.push({ url: res.url, source: 'gallery' });
        setUploadProgress({ done: i + 1, total: files.length });
      }

      setMediaItems((prev) => {
        const existingUrls = new Set(prev.map((m) => m.url));
        const uniqueNew = uploaded.filter((m) => !existingUrls.has(m.url));
        return [...prev, ...uniqueNew];
      });

      setUploadNotice({
        tone: 'success',
        text: `Uploaded ${uploaded.length} photo${uploaded.length > 1 ? 's' : ''} permanently to Supabase Storage.`,
      });
    } catch (err: any) {
      setFormError(err?.message || 'Failed to upload photo to Supabase Storage.');
    } finally {
      setUploadProgress(null);
      if (galleryInputRef.current) {
        galleryInputRef.current.value = '';
      }
    }
  };

  const handleAddImageUrl = async () => {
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
    setIsValidatingUrl(true);
    try {
      const loads = await validateRemoteImageLoads(trimmed);
      if (!loads) {
        setFormError('Could not load an image from that URL. Check that it points directly to an accessible image.');
        return;
      }

      setMediaItems((prev) => {
        if (prev.some((m) => m.url === trimmed)) return prev;
        return [...prev, { url: trimmed, source: 'url' }];
      });
      setUrlDraft('');
    } finally {
      setIsValidatingUrl(false);
    }
  };

  const handleMoveMedia = (idx: number, direction: -1 | 1) => {
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= mediaItems.length) return;
    setMediaItems((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, item);
      return copy;
    });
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

  // Colour variant CRUD helpers
  const handleSaveColorVariant = () => {
    const cleanName = colorNameDraft.trim();
    const cleanHex = normalizeHexCode(colorHexDraft);
    if (!cleanName) {
      setFormError('Please enter a colour name.');
      return;
    }
    setFormError(null);

    if (editingColorIdx !== null) {
      setColorVariants((prev) =>
        prev.map((c, idx) => (idx === editingColorIdx ? { name: cleanName, hexCode: cleanHex } : c))
      );
      setEditingColorIdx(null);
    } else {
      setColorVariants((prev) => {
        if (prev.some((c) => c.name.toLowerCase() === cleanName.toLowerCase())) {
          return prev;
        }
        return [...prev, { name: cleanName, hexCode: cleanHex }];
      });
    }
    setColorNameDraft('');
    setColorHexDraft('#F4B8C8');
  };

  const handleTogglePaletteColor = (preset: { name: string; hex: string }) => {
    setFormError(null);
    setColorVariants((prev) => {
      const exists = prev.some((c) => c.name.toLowerCase() === preset.name.toLowerCase());
      if (exists) {
        return prev.filter((c) => c.name.toLowerCase() !== preset.name.toLowerCase());
      }
      return [...prev, { name: preset.name, hexCode: preset.hex }];
    });
  };

  // Size variant CRUD helpers
  const handleSaveSizeVariant = () => {
    const cleanLabel = sizeLabelDraft.trim();
    if (!cleanLabel) {
      setFormError('Please enter a size label (e.g. XS, S, M, L).');
      return;
    }
    setFormError(null);

    if (editingSizeIdx !== null) {
      setSizeVariants((prev) =>
        prev.map((s, idx) => (idx === editingSizeIdx ? { label: cleanLabel } : s))
      );
      setEditingSizeIdx(null);
    } else {
      setSizeVariants((prev) => {
        if (prev.some((s) => s.label.toLowerCase() === cleanLabel.toLowerCase())) {
          return prev;
        }
        return [...prev, { label: cleanLabel }];
      });
    }
    setSizeLabelDraft('');
  };

  const handleTogglePresetSize = (label: string) => {
    setFormError(null);
    setSizeVariants((prev) => {
      const exists = prev.some((s) => s.label.toLowerCase() === label.toLowerCase());
      if (exists) {
        return prev.filter((s) => s.label.toLowerCase() !== label.toLowerCase());
      }
      return [...prev, { label }];
    });
  };

  const handleSubmitProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formData.name.trim() || !formData.sku.trim()) {
      setFormError('Please enter a valid product name and SKU code.');
      return;
    }
    if (!formData.categorySlug) {
      setFormError('Please select a category (create one in Categories first if empty).');
      return;
    }

    const pendingDraftUrl = urlDraft.trim();
    const resolvedMedia = [...mediaItems];
    if (pendingDraftUrl) {
      if (!isValidImageSource(pendingDraftUrl)) {
        setFormError('The pasted Image URL is invalid. Use https://... or clear it.');
        return;
      }
      if (!resolvedMedia.some((m) => m.url === pendingDraftUrl)) {
        resolvedMedia.push({ url: pendingDraftUrl, source: 'url' });
      }
    }

    if (resolvedMedia.length === 0) {
      setFormError('Please upload at least one product photo or add an Image URL.');
      return;
    }

    const regularPrice = Number(formData.regularPrice);
    const salePrice = formData.salePrice.trim() ? Number(formData.salePrice) : null;
    const gstRate = Number(formData.gstRate);

    if (Number.isNaN(regularPrice) || regularPrice < 0) {
      setFormError('Please enter a valid regular price.');
      return;
    }
    if (salePrice !== null && (Number.isNaN(salePrice) || salePrice < 0 || salePrice > regularPrice)) {
      setFormError('Sale price cannot exceed the regular price.');
      return;
    }
    if (Number.isNaN(gstRate) || gstRate < 0 || gstRate > 28) {
      setFormError('GST rate must be between 0% and 28%.');
      return;
    }
    if (colorVariantsEnabled && colorVariants.length === 0) {
      setFormError('Add at least one colour variant or turn off "Enable Colour Variants".');
      return;
    }
    if (sizeVariantsEnabled && sizeVariants.length === 0) {
      setFormError('Add at least one size variant or turn off "Enable Size Variants".');
      return;
    }

    const orderedUrls = resolvedMedia.map((m) => m.url);

    setIsSubmitting(true);
    try {
      if (editingProduct) {
        const res = await updateAdminProduct(editingProduct.id, {
          name: formData.name,
          categorySlug: formData.categorySlug,
          regularPrice,
          salePrice,
          gstRate,
          sku: formData.sku.toUpperCase(),
          shortDescription: formData.shortDescription,
          fullDescription: formData.fullDescription,
          stockQuantity: Number(formData.stockQuantity),
          galleryImages: orderedUrls,
          isFeatured: formData.isFeatured,
          isBestseller: formData.isBestseller,
          isNewArrival: formData.isNewArrival,
          isActive: editingProduct.isActive,
          colorVariantsEnabled,
          colorVariants,
          sizeVariantsEnabled,
          sizeVariants,
        });

        if (!res.success || !res.product) {
          throw new Error(res.error || 'Failed to update product.');
        }

        setProducts((prev) =>
          prev.map((p) => (p.id === editingProduct.id ? res.product! : p))
        );
        setPageBanner({
          tone: 'success',
          text: `"${res.product.name}" updated cleanly (GST ${gstRate}%, ${orderedUrls.length} photo${orderedUrls.length > 1 ? 's' : ''}).`,
        });
      } else {
        const res = await createAdminProduct({
          name: formData.name,
          categorySlug: formData.categorySlug,
          regularPrice,
          salePrice,
          gstRate,
          sku: formData.sku.toUpperCase(),
          shortDescription: formData.shortDescription,
          fullDescription: formData.fullDescription,
          stockQuantity: Number(formData.stockQuantity),
          imageUrl: orderedUrls[0],
          galleryImages: orderedUrls,
          isFeatured: formData.isFeatured,
          isBestseller: formData.isBestseller,
          isNewArrival: formData.isNewArrival,
          colorVariantsEnabled,
          colorVariants,
          sizeVariantsEnabled,
          sizeVariants,
        });

        if (!res.success || !res.product) {
          throw new Error(res.error || 'Failed to create product.');
        }

        setProducts((prev) => [res.product!, ...prev]);
        setPageBanner({
          tone: 'success',
          text: `"${res.product.name}" published with ${orderedUrls.length} photo${orderedUrls.length > 1 ? 's' : ''} and ${gstRate}% GST.`,
        });
      }

      setIsModalOpen(false);
    } catch (err: any) {
      setFormError(err.message || 'Error saving product.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmDeleteProduct = async () => {
    if (!deletingProduct) return;
    setIsDeleting(true);
    setPageBanner(null);

    try {
      const res = await deleteAdminProduct(deletingProduct.id);
      if (!res.success) {
        setPageBanner({ tone: 'error', text: res.error || 'Failed to remove product.' });
      } else if (res.archived) {
        setProducts((prev) =>
          prev.map((p) => (p.id === deletingProduct.id ? { ...p, isActive: false } : p))
        );
        setPageBanner({
          tone: 'warning',
          text: res.message || `Archived "${deletingProduct.name}" to protect order history.`,
        });
      } else {
        setProducts((prev) => prev.filter((p) => p.id !== deletingProduct.id));
        setPageBanner({
          tone: 'success',
          text: res.message || `"${deletingProduct.name}" deleted cleanly.`,
        });
      }
      setDeletingProduct(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {pageBanner && (
        <div
          className={`p-3.5 border text-xs flex items-center justify-between gap-3 rounded-sm ${
            pageBanner.tone === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : pageBanner.tone === 'warning'
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {pageBanner.tone === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-amber-700 flex-shrink-0" />
            )}
            <span>{pageBanner.text}</span>
          </div>
          <button type="button" onClick={() => setPageBanner(null)} className="p-1 opacity-70 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Search & Add Header */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-white p-4 border border-aesthique-beige shadow-sm">
        <div className="relative flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 text-aesthique-espresso/40 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search products by title, SKU or category..."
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
        {filteredProducts.length === 0 ? (
          <div className="p-12 text-center text-xs text-aesthique-espresso/60 space-y-1">
            <Package className="w-7 h-7 mx-auto text-aesthique-copper/50 mb-2" />
            <p className="font-semibold text-aesthique-espresso">No products in catalog yet</p>
            <p className="text-[11px]">Click &ldquo;Add New Product&rdquo; above to add items from your gallery or URLs.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-aesthique-ivory/60 text-aesthique-espresso/70 uppercase tracking-wider text-[10px] font-semibold border-b border-aesthique-beige">
                <tr>
                  <th className="py-3 px-5">Product</th>
                  <th className="py-3 px-4">SKU</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Price</th>
                  <th className="py-3 px-4">GST Rate</th>
                  <th className="py-3 px-4">Stock</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-aesthique-beige/50">
                {filteredProducts.map((p) => (
                  <tr key={p.id} className="hover:bg-aesthique-ivory/30 transition-colors">
                    <td className="py-4 px-5">
                      <div className="flex items-center gap-3">
                        <div className="relative w-11 h-11 rounded bg-aesthique-ivory border border-aesthique-beige flex-shrink-0 overflow-hidden">
                          <Image
                            src={p.primaryImage}
                            alt={p.name}
                            fill
                            className="object-cover"
                            unoptimized
                          />
                          {p.galleryImages && p.galleryImages.length > 1 && (
                            <span className="absolute bottom-0.5 right-0.5 bg-black/70 text-white text-[9px] font-bold px-1 rounded-sm">
                              +{p.galleryImages.length - 1}
                            </span>
                          )}
                        </div>
                        <div>
                          <span className="font-semibold text-aesthique-espresso block line-clamp-1 max-w-[200px]">
                            {p.name}
                          </span>
                          {(() => {
                            const { colors, sizes } = splitProductVariants(p.variants);
                            if (colors.length === 0 && sizes.length === 0) return null;
                            return (
                              <span className="text-[10px] text-aesthique-copper block mt-0.5">
                                {colors.length > 0 ? `${colors.length} Colour${colors.length > 1 ? 's' : ''}` : ''}
                                {colors.length > 0 && sizes.length > 0 ? ' • ' : ''}
                                {sizes.length > 0 ? `${sizes.length} Size${sizes.length > 1 ? 's' : ''}` : ''}
                              </span>
                            );
                          })()}
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-4 font-mono font-medium text-aesthique-espresso/80">
                      {p.sku}
                    </td>
                    <td className="py-4 px-4 text-aesthique-espresso/80">
                      {p.categoryName || p.categorySlug?.replace(/-/g, ' ') || '—'}
                    </td>
                    <td className="py-4 px-4 font-mono font-bold text-aesthique-espresso">
                      {formatPrice(p.salePrice ?? p.regularPrice)}
                      {p.salePrice && (
                        <span className="block text-[10px] font-normal line-through text-aesthique-espresso/40">
                          {formatPrice(p.regularPrice)}
                        </span>
                      )}
                    </td>
                    <td className="py-4 px-4 font-mono font-semibold text-aesthique-copper">
                      {p.gstRate ?? 18}% GST
                    </td>
                    <td className="py-4 px-4">
                      <span
                        className={`inline-flex items-center gap-1 font-bold ${
                          p.stockQuantity <= 5 ? 'text-amber-700' : 'text-emerald-800'
                        }`}
                      >
                        {p.stockQuantity} in stock
                      </span>
                    </td>
                    <td className="py-4 px-4">
                      <button
                        type="button"
                        onClick={() => void handleToggleActive(p.id, p.isActive)}
                        className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          p.isActive
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                            : 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                        }`}
                      >
                        {p.isActive ? 'Active' : 'Archived'}
                      </button>
                    </td>
                    <td className="py-4 px-5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(p)}
                          className="p-1.5 text-aesthique-espresso/70 hover:text-aesthique-copper transition-colors"
                          title="Edit Product"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingProduct(p)}
                          className="p-1.5 text-aesthique-espresso/60 hover:text-rose-700 transition-colors"
                          title="Delete Product"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Product Modal */}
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
                  {editingProduct ? `Edit Product — ${editingProduct.name}` : 'Add New Product'}
                </h3>
                <p className="text-xs text-aesthique-espresso/60">
                  Configure product photos (Gallery Upload &amp; URL), category, pricing, stock, and per-product GST.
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

            <form onSubmit={handleSubmitProduct} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="uppercase tracking-wider font-semibold text-aesthique-espresso block">
                    Product Title *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Hello Kitty Ballerina Tutu Plush"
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
                    placeholder="e.g. AES-GFT-015"
                    value={formData.sku}
                    onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                    className="w-full bg-aesthique-ivory/60 border border-aesthique-beige p-2.5 text-base sm:text-xs text-aesthique-espresso focus:outline-none focus:border-aesthique-gold uppercase font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="space-y-1 sm:col-span-2">
                  <label className="uppercase tracking-wider font-semibold text-aesthique-espresso block">
                    Category *
                  </label>
                  <select
                    required
                    value={formData.categorySlug}
                    onChange={(e) => setFormData({ ...formData, categorySlug: e.target.value })}
                    className="w-full bg-aesthique-ivory/60 border border-aesthique-beige p-2.5 text-base sm:text-xs text-aesthique-espresso focus:outline-none focus:border-aesthique-gold"
                  >
                    {collectionOptions.length === 0 ? (
                      <option value="">No categories yet — create in Categories</option>
                    ) : (
                      collectionOptions.map((cat) => (
                        <option key={cat.slug} value={cat.slug}>
                          {cat.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="uppercase tracking-wider font-semibold text-aesthique-espresso block">
                    Price (₹) *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={formData.regularPrice}
                    onChange={(e) => setFormData({ ...formData, regularPrice: Number(e.target.value) })}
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
                    onChange={(e) => setFormData({ ...formData, stockQuantity: Number(e.target.value) })}
                    className="w-full bg-aesthique-ivory/60 border border-aesthique-beige p-2.5 text-base sm:text-xs text-aesthique-espresso focus:outline-none focus:border-aesthique-gold font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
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

                {/* Product-Wise GST Rate Selector & Editable Input */}
                <div className="space-y-1.5">
                  <label className="uppercase tracking-wider font-semibold text-aesthique-espresso block">
                    Product GST Rate (% Inclusive) *
                  </label>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {PRESET_GST_RATES.map((rate) => (
                      <button
                        key={rate}
                        type="button"
                        onClick={() => setFormData({ ...formData, gstRate: rate })}
                        className={`px-2.5 py-1.5 text-[11px] font-mono font-bold border transition-colors ${
                          formData.gstRate === rate
                            ? 'bg-aesthique-espresso text-white border-aesthique-espresso'
                            : 'bg-aesthique-ivory text-aesthique-espresso border-aesthique-beige hover:border-aesthique-gold'
                        }`}
                      >
                        {rate}%
                      </button>
                    ))}
                    <input
                      type="number"
                      min={0}
                      max={28}
                      step="0.5"
                      value={formData.gstRate}
                      onChange={(e) => setFormData({ ...formData, gstRate: Number(e.target.value) })}
                      aria-label="Custom GST Percentage"
                      className="w-16 bg-white border border-aesthique-beige p-1.5 text-xs font-mono text-aesthique-espresso focus:outline-none focus:border-aesthique-gold"
                    />
                  </div>
                </div>
              </div>

              {/* Merchandising Visibility Flags */}
              <div className="flex flex-wrap gap-4 pt-1">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.isFeatured}
                    onChange={(e) => setFormData({ ...formData, isFeatured: e.target.checked })}
                    className="accent-aesthique-espresso"
                  />
                  <span className="font-medium text-aesthique-espresso">Featured</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.isBestseller}
                    onChange={(e) => setFormData({ ...formData, isBestseller: e.target.checked })}
                    className="accent-aesthique-espresso"
                  />
                  <span className="font-medium text-aesthique-espresso">Best Seller</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.isNewArrival}
                    onChange={(e) => setFormData({ ...formData, isNewArrival: e.target.checked })}
                    className="accent-aesthique-espresso"
                  />
                  <span className="font-medium text-aesthique-espresso">New Arrival</span>
                </label>
              </div>

              {/* Independent Colour & Size Variants Management */}
              <div className="space-y-4 border border-aesthique-beige bg-aesthique-ivory/40 p-4 rounded-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="uppercase tracking-wider font-semibold text-aesthique-espresso block">
                      Product Variants (Colours &amp; Sizes)
                    </span>
                    <p className="text-[11px] text-aesthique-espresso/60 mt-0.5">
                      Optional — toggle Colours and Sizes independently for this product.
                    </p>
                  </div>
                </div>

                {/* Toggle 1: Colour Variants */}
                <div className="bg-white border border-aesthique-beige p-3.5 space-y-3">
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <span className="flex items-center gap-2 font-semibold text-aesthique-espresso text-xs">
                      <Palette className="w-4 h-4 text-aesthique-copper" />
                      <span>Enable Colour Variants</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={colorVariantsEnabled}
                      onChange={(e) => setColorVariantsEnabled(e.target.checked)}
                      className="w-4 h-4 accent-aesthique-espresso cursor-pointer"
                    />
                  </label>

                  {colorVariantsEnabled && (
                    <div className="space-y-3 pt-2 border-t border-aesthique-beige/60">
                      <div className="grid grid-cols-2 gap-2 bg-aesthique-ivory/60 p-1 border border-aesthique-beige">
                        <button
                          type="button"
                          onClick={() => setColorInputMode('manual')}
                          className={`py-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider transition-colors ${
                            colorInputMode === 'manual'
                              ? 'bg-aesthique-espresso text-white'
                              : 'text-aesthique-espresso/70 hover:text-aesthique-espresso'
                          }`}
                        >
                          Manual Picker / HEX
                        </button>
                        <button
                          type="button"
                          onClick={() => setColorInputMode('palette')}
                          className={`py-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider transition-colors ${
                            colorInputMode === 'palette'
                              ? 'bg-aesthique-espresso text-white'
                              : 'text-aesthique-espresso/70 hover:text-aesthique-espresso'
                          }`}
                        >
                          Automatic Palette
                        </button>
                      </div>

                      {colorInputMode === 'manual' ? (
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                          <input
                            type="text"
                            placeholder="Colour name (e.g. Blush Pink)"
                            value={colorNameDraft}
                            onChange={(e) => setColorNameDraft(e.target.value)}
                            className="sm:col-span-5 bg-aesthique-ivory/50 border border-aesthique-beige px-2.5 py-2 text-xs text-aesthique-espresso focus:outline-none focus:border-aesthique-gold"
                          />
                          <div className="sm:col-span-4 flex items-center gap-2 border border-aesthique-beige px-2 py-1 bg-aesthique-ivory/50">
                            <input
                              type="color"
                              value={normalizeHexCode(colorHexDraft)}
                              onChange={(e) => setColorHexDraft(e.target.value.toUpperCase())}
                              aria-label="Select colour picker"
                              className="w-7 h-7 p-0 border-0 bg-transparent cursor-pointer"
                            />
                            <input
                              type="text"
                              value={colorHexDraft}
                              onChange={(e) => setColorHexDraft(e.target.value.toUpperCase())}
                              placeholder="#F4B8C8"
                              maxLength={7}
                              aria-label="Colour HEX code"
                              className="w-full bg-transparent text-xs font-mono text-aesthique-espresso focus:outline-none uppercase"
                            />
                          </div>
                          <div className="sm:col-span-3 flex gap-1.5">
                            <button
                              type="button"
                              onClick={handleSaveColorVariant}
                              className="flex-1 bg-aesthique-espresso text-white px-3 py-2 text-[11px] uppercase tracking-wider font-semibold hover:bg-black"
                            >
                              {editingColorIdx !== null ? 'Update' : 'Add'}
                            </button>
                            {editingColorIdx !== null && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingColorIdx(null);
                                  setColorNameDraft('');
                                  setColorHexDraft('#F4B8C8');
                                }}
                                className="px-2 py-2 border border-aesthique-beige text-xs"
                                title="Cancel edit"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {PREDEFINED_COLOR_PALETTE.map((preset) => {
                            const selected = colorVariants.some(
                              (c) => c.name.toLowerCase() === preset.name.toLowerCase()
                            );
                            return (
                              <button
                                key={preset.name}
                                type="button"
                                onClick={() => handleTogglePaletteColor(preset)}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-[11px] font-medium transition-colors ${
                                  selected
                                    ? 'bg-aesthique-espresso text-white border-aesthique-espresso'
                                    : 'bg-aesthique-ivory/60 text-aesthique-espresso border-aesthique-beige hover:border-aesthique-gold'
                                }`}
                              >
                                <span
                                  className="w-3.5 h-3.5 rounded-full border border-black/20 flex-shrink-0"
                                  style={{ backgroundColor: preset.hex }}
                                />
                                <span>{preset.name}</span>
                                {selected && <Check className="w-3 h-3" />}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {colorVariants.length > 0 && (
                        <div className="space-y-1.5 pt-1">
                          <span className="text-[10px] uppercase tracking-wider text-aesthique-espresso/60 font-semibold block">
                            Configured Colours ({colorVariants.length})
                          </span>
                          <div className="flex flex-wrap gap-2">
                            {colorVariants.map((c, idx) => (
                              <div
                                key={`${c.name}-${idx}`}
                                className="inline-flex items-center gap-2 bg-aesthique-ivory/60 border border-aesthique-beige px-2.5 py-1.5 text-[11px]"
                              >
                                <span
                                  className="w-3.5 h-3.5 rounded-full border border-black/20 flex-shrink-0"
                                  style={{ backgroundColor: c.hexCode }}
                                />
                                <span className="font-semibold text-aesthique-espresso">{c.name}</span>
                                <span className="font-mono text-[10px] text-aesthique-espresso/60">{c.hexCode}</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setColorInputMode('manual');
                                    setEditingColorIdx(idx);
                                    setColorNameDraft(c.name);
                                    setColorHexDraft(c.hexCode);
                                  }}
                                  className="text-aesthique-copper hover:text-aesthique-espresso"
                                  title="Edit colour"
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setColorVariants((prev) => prev.filter((_, i) => i !== idx));
                                    if (editingColorIdx === idx) {
                                      setEditingColorIdx(null);
                                      setColorNameDraft('');
                                    }
                                  }}
                                  className="text-rose-700 hover:text-rose-900"
                                  title="Remove colour"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Toggle 2: Size Variants */}
                <div className="bg-white border border-aesthique-beige p-3.5 space-y-3">
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <span className="flex items-center gap-2 font-semibold text-aesthique-espresso text-xs">
                      <Ruler className="w-4 h-4 text-aesthique-copper" />
                      <span>Enable Size Variants</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={sizeVariantsEnabled}
                      onChange={(e) => setSizeVariantsEnabled(e.target.checked)}
                      className="w-4 h-4 accent-aesthique-espresso cursor-pointer"
                    />
                  </label>

                  {sizeVariantsEnabled && (
                    <div className="space-y-3 pt-2 border-t border-aesthique-beige/60">
                      <div className="flex flex-wrap gap-1.5">
                        {COMMON_SIZE_PRESETS.map((sz) => {
                          const selected = sizeVariants.some(
                            (s) => s.label.toLowerCase() === sz.toLowerCase()
                          );
                          return (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => handleTogglePresetSize(sz)}
                              className={`px-2.5 py-1 text-[11px] font-mono font-bold border transition-colors ${
                                selected
                                  ? 'bg-aesthique-espresso text-white border-aesthique-espresso'
                                  : 'bg-aesthique-ivory/60 text-aesthique-espresso border-aesthique-beige hover:border-aesthique-gold'
                              }`}
                            >
                              {sz}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="Add custom size (e.g. XS, M, Free Size, 500 ml)"
                          value={sizeLabelDraft}
                          onChange={(e) => setSizeLabelDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleSaveSizeVariant();
                            }
                          }}
                          className="flex-1 bg-aesthique-ivory/50 border border-aesthique-beige px-2.5 py-2 text-xs text-aesthique-espresso focus:outline-none focus:border-aesthique-gold"
                        />
                        <button
                          type="button"
                          onClick={handleSaveSizeVariant}
                          className="bg-aesthique-espresso text-white px-3.5 py-2 text-[11px] uppercase tracking-wider font-semibold hover:bg-black"
                        >
                          {editingSizeIdx !== null ? 'Update' : 'Add Size'}
                        </button>
                        {editingSizeIdx !== null && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSizeIdx(null);
                              setSizeLabelDraft('');
                            }}
                            className="px-2.5 py-2 border border-aesthique-beige text-xs"
                            title="Cancel edit"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {sizeVariants.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {sizeVariants.map((s, idx) => (
                            <div
                              key={`${s.label}-${idx}`}
                              className="inline-flex items-center gap-2 bg-aesthique-ivory/60 border border-aesthique-beige px-2.5 py-1 text-[11px]"
                            >
                              <span className="font-mono font-bold text-aesthique-espresso">{s.label}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingSizeIdx(idx);
                                  setSizeLabelDraft(s.label);
                                }}
                                className="text-aesthique-copper hover:text-aesthique-espresso"
                                title="Edit size"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSizeVariants((prev) => prev.filter((_, i) => i !== idx));
                                  if (editingSizeIdx === idx) {
                                    setEditingSizeIdx(null);
                                    setSizeLabelDraft('');
                                  }
                                }}
                                className="text-rose-700 hover:text-rose-900"
                                title="Remove size"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Dual Product Media Section: Option A (Gallery Upload) + Option B (Image URL) */}
              <div className="space-y-3 border border-aesthique-beige bg-aesthique-ivory/40 p-4 rounded-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <label className="uppercase tracking-wider font-semibold text-aesthique-espresso block">
                      Product Photos (Device Gallery &amp; Image URL) *
                    </label>
                    <p className="text-[11px] text-aesthique-espresso/60 mt-0.5">
                      Mix uploaded gallery photos and direct URLs in the same gallery. Reorder or pick primary photo below.
                    </p>
                  </div>
                  <span className="text-[10px] font-mono uppercase tracking-wider bg-white border border-aesthique-beige px-2 py-0.5 text-aesthique-espresso/70">
                    {mediaItems.length} photo{mediaItems.length === 1 ? '' : 's'}
                  </span>
                </div>

                {/* Tabs */}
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
                    <span>Upload from Device</span>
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
                    <span>Image URL</span>
                  </button>
                </div>

                {photoInputMode === 'gallery' ? (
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
                      disabled={Boolean(uploadProgress)}
                      onChange={(e) => void processSelectedFiles(e.target.files)}
                      className="sr-only"
                    />
                    <div className="mx-auto w-10 h-10 rounded-full bg-aesthique-ivory border border-aesthique-beige flex items-center justify-center text-aesthique-copper">
                      {uploadProgress ? <Loader2 className="w-5 h-5 animate-spin" /> : <ImagePlus className="w-5 h-5" />}
                    </div>
                    <div className="space-y-1">
                      <p className="font-semibold text-aesthique-espresso text-xs">
                        {uploadProgress
                          ? `Uploading ${uploadProgress.done} of ${uploadProgress.total} photo(s)...`
                          : 'Choose one or more photos from phone or computer gallery'}
                      </p>
                      <p className="text-[11px] text-aesthique-espresso/60">
                        Supports JPG, PNG, WebP, AVIF, GIF up to 5MB each
                      </p>
                    </div>
                    {uploadProgress && (
                      <div className="max-w-xs mx-auto w-full bg-aesthique-beige h-1.5 rounded-full overflow-hidden">
                        <div
                          className="bg-aesthique-gold h-full transition-all"
                          style={{
                            width: `${Math.round((uploadProgress.done / uploadProgress.total) * 100)}%`,
                          }}
                        />
                      </div>
                    )}
                    <label
                      htmlFor="product-gallery-upload"
                      className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] bg-aesthique-espresso text-aesthique-ivory text-xs uppercase tracking-wider font-semibold cursor-pointer hover:bg-black transition-colors ${
                        uploadProgress ? 'opacity-60 pointer-events-none' : ''
                      }`}
                    >
                      <Upload className="w-3.5 h-3.5 text-aesthique-gold" />
                      <span>{mediaItems.length > 0 ? 'Add More Gallery Photos' : 'Select from Gallery'}</span>
                    </label>
                  </div>
                ) : (
                  <div className="bg-white border border-aesthique-beige p-3.5 space-y-2.5">
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="url"
                        value={urlDraft}
                        onChange={(e) => setUrlDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleAddImageUrl();
                          }
                        }}
                        placeholder="https://..."
                        className="flex-1 bg-aesthique-ivory/60 border border-aesthique-beige px-3 py-2.5 text-base sm:text-xs text-aesthique-espresso focus:outline-none focus:border-aesthique-gold"
                      />
                      <button
                        type="button"
                        disabled={isValidatingUrl}
                        onClick={() => void handleAddImageUrl()}
                        className="px-4 py-2.5 min-h-[42px] bg-aesthique-espresso text-aesthique-ivory text-xs uppercase tracking-wider font-semibold hover:bg-black disabled:opacity-50 transition-colors flex-shrink-0"
                      >
                        {isValidatingUrl ? 'Verifying URL...' : 'Add URL'}
                      </button>
                    </div>
                  </div>
                )}

                {storageReady === false && (
                  <div className="p-2.5 bg-rose-50 border border-rose-200 text-[11px] text-rose-900 flex items-start gap-2">
                    <AlertCircle className="w-3.5 h-3.5 text-rose-700 flex-shrink-0 mt-0.5" />
                    <span>
                      <strong>Cloud Storage not configured:</strong> <code>SUPABASE_SERVICE_ROLE_KEY</code> is missing from server environment variables (.env.local / Hostinger). Configure it to enable permanent gallery file uploads, or paste hosted image links via <strong>Image URL</strong>.
                    </span>
                  </div>
                )}

                {uploadNotice && (
                  <div
                    className={`p-2.5 border text-[11px] flex items-start gap-2 ${
                      uploadNotice.tone === 'success'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-rose-50 border-rose-200 text-rose-900'
                    }`}
                  >
                    <AlertCircle
                      className={`w-3.5 h-3.5 flex-shrink-0 mt-0.5 ${
                        uploadNotice.tone === 'success' ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    />
                    <span>{uploadNotice.text}</span>
                  </div>
                )}

                {/* Gallery Preview, Ordering & Primary Toggle */}
                {mediaItems.length > 0 && (
                  <div className="flex items-center gap-3 overflow-x-auto pb-1">
                    {mediaItems.map((item, idx) => (
                      <div
                        key={`${item.url}-${idx}`}
                        className={`relative flex-shrink-0 w-28 bg-white border rounded-sm overflow-hidden shadow-sm ${
                          idx === 0 ? 'border-aesthique-gold ring-1 ring-aesthique-gold/50' : 'border-aesthique-beige'
                        }`}
                      >
                        <div className="relative aspect-[4/5] w-full bg-aesthique-ivory overflow-hidden">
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
                          <div className="flex items-center gap-0.5">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleMoveMedia(idx, -1)}
                              aria-label="Move photo left"
                              className="p-0.5 text-aesthique-espresso/70 disabled:opacity-30 hover:text-aesthique-espresso"
                            >
                              <ChevronLeft className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === mediaItems.length - 1}
                              onClick={() => handleMoveMedia(idx, 1)}
                              aria-label="Move photo right"
                              className="p-0.5 text-aesthique-espresso/70 disabled:opacity-30 hover:text-aesthique-espresso"
                            >
                              <ChevronRight className="w-3 h-3" />
                            </button>
                          </div>
                          {idx > 0 && (
                            <button
                              type="button"
                              onClick={() => handleSetPrimaryMedia(idx)}
                              className="text-[9px] uppercase tracking-wider font-bold text-aesthique-copper hover:underline"
                            >
                              Main
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <label className="uppercase tracking-wider font-semibold text-aesthique-espresso block">
                  Short Description
                </label>
                <textarea
                  rows={2}
                  value={formData.shortDescription}
                  onChange={(e) => setFormData({ ...formData, shortDescription: e.target.value })}
                  placeholder="Describe material, charm details, and gifting use..."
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
                  disabled={isSubmitting || Boolean(uploadProgress) || isValidatingUrl}
                  className="bg-aesthique-espresso text-aesthique-ivory px-6 py-2.5 min-h-[44px] sm:min-h-0 uppercase tracking-wider font-semibold hover:bg-black disabled:opacity-50 transition-colors"
                >
                  {isSubmitting
                    ? 'Saving...'
                    : editingProduct
                      ? 'Save Product Changes'
                      : 'Save & Publish Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Product Delete / Safe Archive Dialog */}
      {deletingProduct && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => e.target === e.currentTarget && !isDeleting && setDeletingProduct(null)}
        >
          <div className="bg-white border border-rose-300 max-w-md w-full p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[10px] uppercase tracking-wider text-rose-700 font-bold block">
                  Confirm Product Removal
                </span>
                <h3 className="font-editorial text-lg font-bold text-aesthique-espresso mt-0.5">
                  Delete &ldquo;{deletingProduct.name}&rdquo;?
                </h3>
                <span className="text-[11px] font-mono text-aesthique-espresso/60 block">
                  SKU: {deletingProduct.sku}
                </span>
              </div>
              <button
                type="button"
                onClick={() => !isDeleting && setDeletingProduct(null)}
                className="text-aesthique-espresso/50 hover:text-aesthique-espresso"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-aesthique-espresso/75 leading-relaxed">
              This removes the product from the live storefront, collections, and search. If this item appears in historical customer orders, it will be safely archived so order history remains intact.
            </p>

            <div className="flex justify-end gap-3 pt-2 border-t border-aesthique-beige">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeletingProduct(null)}
                className="px-4 py-2 font-semibold text-aesthique-espresso/70 hover:text-aesthique-espresso"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => void confirmDeleteProduct()}
                className="bg-rose-700 hover:bg-rose-800 text-white px-5 py-2 uppercase tracking-wider font-semibold disabled:opacity-50"
              >
                {isDeleting ? 'Removing...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
