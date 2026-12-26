'use client';

import React, { useState, useRef } from 'react';
import {
  AdminCategory,
  createAdminCategory,
  updateAdminCategory,
  deleteAdminCategory,
  assignProductCategory,
} from '../actions';
import { uploadAdminProductImage } from '@/lib/utils/image-upload';
import {
  Plus,
  Search,
  Layers,
  AlertCircle,
  Trash2,
  CheckCircle2,
  X,
  ExternalLink,
  Pencil,
  Upload,
  Link2,
  Loader2,
  ChevronDown,
  ChevronUp,
  Package,
} from 'lucide-react';
import { formatPrice } from '@/lib/utils';

export function CategoriesClient({ initialCategories }: { initialCategories: AdminCategory[] }) {
  const [categories, setCategories] = useState<AdminCategory[]>(initialCategories);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCatId, setExpandedCatId] = useState<string | null>(null);

  // Create / Edit modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<AdminCategory | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [photoInputMode, setPhotoInputMode] = useState<'gallery' | 'url'>('gallery');
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Delete / Reassign modal state
  const [deletingCategory, setDeletingCategory] = useState<AdminCategory | null>(null);
  const [reassignTargetId, setReassignTargetId] = useState<string>('');
  const [isDeleting, setIsDeleting] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    slug: '',
    description: '',
    imageUrl: '',
    displayOrder: categories.length + 1,
    isActive: true,
  });

  const filteredCategories = categories.filter((c) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return c.name.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q);
  });

  const openCreateModal = () => {
    setEditingCategory(null);
    setFormData({
      name: '',
      slug: '',
      description: '',
      imageUrl: '',
      displayOrder: categories.length + 1,
      isActive: true,
    });
    setPhotoInputMode('gallery');
    setActionError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (cat: AdminCategory) => {
    setEditingCategory(cat);
    setFormData({
      name: cat.name,
      slug: cat.slug,
      description: cat.description || '',
      imageUrl: cat.imageUrl || '',
      displayOrder: cat.displayOrder,
      isActive: cat.isActive,
    });
    setPhotoInputMode(cat.imageUrl ? 'url' : 'gallery');
    setActionError(null);
    setIsModalOpen(true);
  };

  const handleCategoryPhotoUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setActionError(null);
    setActionSuccess(null);
    setIsUploadingImage(true);
    try {
      const file = files[0];
      if (!file.type.startsWith('image/')) {
        throw new Error('Please upload a valid JPG, PNG, WebP, or AVIF image.');
      }
      const res = await uploadAdminProductImage(file, 'categories');
      setFormData((prev) => ({ ...prev, imageUrl: res.url }));
      setActionSuccess('Category image uploaded permanently to Supabase Storage.');
    } catch (err: any) {
      setActionError(err?.message || 'Failed to upload category image.');
    } finally {
      setIsUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmitCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setActionSuccess(null);

    if (!formData.name.trim()) {
      setActionError('Category name is required.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingCategory) {
        const res = await updateAdminCategory(editingCategory.id, {
          name: formData.name,
          slug: formData.slug,
          description: formData.description,
          imageUrl: formData.imageUrl,
          displayOrder: Number(formData.displayOrder),
          isActive: formData.isActive,
        });

        if (!res.success || !res.category) {
          setActionError(res.error || 'Failed to update category.');
          return;
        }

        setCategories((prev) =>
          prev
            .map((c) =>
              c.id === editingCategory.id
                ? {
                    ...res.category!,
                    productCount: c.productCount,
                    products: c.products,
                  }
                : c
            )
            .sort((a, b) => a.displayOrder - b.displayOrder)
        );
        setActionSuccess(`Category "${formData.name}" updated cleanly.`);
        setIsModalOpen(false);
      } else {
        const res = await createAdminCategory({
          name: formData.name,
          slug: formData.slug || formData.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          description: formData.description,
          imageUrl: formData.imageUrl,
          displayOrder: Number(formData.displayOrder),
          isActive: formData.isActive,
        });

        if (!res.success || !res.category) {
          setActionError(res.error || 'Failed to create category.');
          return;
        }

        setCategories((prev) =>
          [...prev, res.category!].sort((a, b) => a.displayOrder - b.displayOrder)
        );
        setActionSuccess(`Category "${formData.name}" created and live on storefront.`);
        setIsModalOpen(false);
      }
    } catch {
      setActionError('Network error while saving category.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleCategoryActive = async (cat: AdminCategory) => {
    setActionError(null);
    const nextActive = !cat.isActive;
    const res = await updateAdminCategory(cat.id, {
      name: cat.name,
      slug: cat.slug,
      description: cat.description,
      imageUrl: cat.imageUrl,
      displayOrder: cat.displayOrder,
      isActive: nextActive,
    });
    if (res.success) {
      setCategories((prev) =>
        prev.map((c) => (c.id === cat.id ? { ...c, isActive: nextActive } : c))
      );
      setActionSuccess(
        `Category "${cat.name}" is now ${nextActive ? 'visible on storefront' : 'hidden'}.`
      );
    } else {
      setActionError(res.error || 'Failed to toggle category visibility.');
    }
  };

  const openDeleteDialog = (cat: AdminCategory) => {
    setActionError(null);
    setDeletingCategory(cat);
    const firstAlternate = categories.find((c) => c.id !== cat.id);
    setReassignTargetId(firstAlternate?.id || '');
  };

  const confirmDeleteCategory = async () => {
    if (!deletingCategory) return;
    setActionError(null);
    setIsDeleting(true);

    try {
      const hasLinked = deletingCategory.productCount > 0;
      const res = await deleteAdminCategory(
        deletingCategory.id,
        hasLinked ? reassignTargetId : undefined
      );

      if (!res.success) {
        setActionError(res.error || 'Failed to delete category.');
        return;
      }

      const movedProducts = deletingCategory.products || [];
      setCategories((prev) =>
        prev
          .filter((c) => c.id !== deletingCategory.id)
          .map((c) => {
            if (hasLinked && c.id === reassignTargetId) {
              const nextProducts = [...(c.products || []), ...movedProducts];
              return { ...c, productCount: nextProducts.length, products: nextProducts };
            }
            return c;
          })
      );

      setActionSuccess(
        hasLinked
          ? `Reassigned ${deletingCategory.productCount} product(s) and deleted "${deletingCategory.name}".`
          : `Category "${deletingCategory.name}" deleted cleanly.`
      );
      setDeletingCategory(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleQuickReassignProduct = async (
    productId: string,
    fromCatId: string,
    toCatId: string
  ) => {
    if (!toCatId || fromCatId === toCatId) return;
    setActionError(null);

    const res = await assignProductCategory(productId, toCatId);
    if (!res.success) {
      setActionError(res.error || 'Failed to reassign product.');
      return;
    }

    const fromCat = categories.find((c) => c.id === fromCatId);
    const movedProduct = fromCat?.products?.find((p) => p.id === productId);
    if (!movedProduct) return;

    setCategories((prev) =>
      prev.map((c) => {
        if (c.id === fromCatId) {
          const filtered = (c.products || []).filter((p) => p.id !== productId);
          return { ...c, products: filtered, productCount: filtered.length };
        }
        if (c.id === toCatId) {
          const added = [...(c.products || []), movedProduct];
          return { ...c, products: added, productCount: added.length };
        }
        return c;
      })
    );
    setActionSuccess(`Moved "${movedProduct.name}" to new category.`);
  };

  return (
    <div className="space-y-6">
      {actionSuccess && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-sm flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span>{actionSuccess}</span>
          </div>
          <button type="button" onClick={() => setActionSuccess(null)}>
            <X className="w-3.5 h-3.5 text-emerald-600" />
          </button>
        </div>
      )}

      {actionError && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-sm flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            <span>{actionError}</span>
          </div>
          <button type="button" onClick={() => setActionError(null)}>
            <X className="w-3.5 h-3.5 text-rose-600" />
          </button>
        </div>
      )}

      {/* Search & Action Header */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-white p-4 border border-aesthique-beige shadow-sm">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-aesthique-espresso/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search categories by name or slug..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-aesthique-ivory/50 border border-aesthique-beige text-xs text-aesthique-espresso placeholder:text-aesthique-espresso/40 focus:outline-none focus:border-aesthique-gold"
          />
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 bg-aesthique-espresso text-aesthique-ivory text-xs uppercase tracking-wider font-semibold px-4 py-2.5 min-h-[42px] hover:bg-black transition-colors"
        >
          <Plus className="w-4 h-4 text-aesthique-gold" />
          <span>Add Category</span>
        </button>
      </div>

      {/* Categories Table */}
      <div className="bg-white border border-aesthique-beige shadow-sm overflow-hidden">
        {filteredCategories.length === 0 ? (
          <div className="p-12 text-center text-xs text-aesthique-espresso/60 space-y-1">
            <Layers className="w-7 h-7 mx-auto text-aesthique-copper/50 mb-2" />
            <p className="font-semibold text-aesthique-espresso">No categories found</p>
            <p className="text-[11px]">Create your first category above to organize your gift storefront.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-aesthique-espresso">
              <thead className="bg-[#FAF7F2] border-b border-aesthique-beige uppercase tracking-wider text-[10px] text-aesthique-espresso/60 font-semibold">
                <tr>
                  <th className="py-3 px-4">Order</th>
                  <th className="py-3 px-4">Image</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Products</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4">Visibility</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-aesthique-beige/60">
                {filteredCategories.map((c) => {
                  const isExpanded = expandedCatId === c.id;
                  return (
                    <React.Fragment key={c.id}>
                      <tr className="hover:bg-[#FDFBF7] transition-colors">
                        <td className="py-3.5 px-4 font-mono font-semibold text-aesthique-copper">
                          #{c.displayOrder}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="relative w-11 h-11 rounded-sm overflow-hidden border border-aesthique-beige bg-aesthique-ivory">
                            {c.imageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={c.imageUrl} alt={c.name} className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-aesthique-espresso/30">
                                <Layers className="w-4 h-4" />
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="font-semibold text-aesthique-espresso block">{c.name}</span>
                          <span className="font-mono text-[10px] text-aesthique-espresso/55">/{c.slug}</span>
                        </td>
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            onClick={() => setExpandedCatId(isExpanded ? null : c.id)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-aesthique-ivory border border-aesthique-beige text-[11px] font-semibold text-aesthique-espresso hover:border-aesthique-gold"
                          >
                            <Package className="w-3 h-3 text-aesthique-copper" />
                            <span>{c.productCount} items</span>
                            {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                          </button>
                        </td>
                        <td className="py-3.5 px-4 text-aesthique-espresso/70 max-w-xs truncate">
                          {c.description || '—'}
                        </td>
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            onClick={() => handleToggleCategoryActive(c)}
                            className={`inline-flex items-center px-2.5 py-0.5 text-[10px] uppercase font-semibold rounded-full transition-colors ${
                              c.isActive
                                ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                            }`}
                          >
                            {c.isActive ? 'Active' : 'Hidden'}
                          </button>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <a
                              href={`/category/${c.slug}`}
                              target="_blank"
                              rel="noreferrer"
                              title="View on Storefront"
                              className="p-1.5 text-aesthique-espresso/60 hover:text-aesthique-gold transition-colors"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                            <button
                              type="button"
                              onClick={() => openEditModal(c)}
                              title="Edit Category"
                              className="p-1.5 text-aesthique-espresso/70 hover:text-aesthique-copper transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openDeleteDialog(c)}
                              title="Delete Category"
                              className="p-1.5 text-aesthique-espresso/60 hover:text-rose-700 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Expanded Products belonging to this category + inline reassignment */}
                      {isExpanded && (
                        <tr className="bg-aesthique-ivory/40">
                          <td colSpan={7} className="p-4 sm:p-5 border-b border-aesthique-beige">
                            <div className="space-y-3">
                              <div className="flex items-center justify-between">
                                <h4 className="font-semibold text-xs uppercase tracking-wider text-aesthique-espresso">
                                  Products in &ldquo;{c.name}&rdquo; ({c.products?.length || 0})
                                </h4>
                              </div>
                              {!c.products || c.products.length === 0 ? (
                                <p className="text-[11px] text-aesthique-espresso/60 italic">
                                  No products currently assigned to this category. Assign products from Products Management.
                                </p>
                              ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                  {c.products.map((prod) => (
                                    <div
                                      key={prod.id}
                                      className="flex items-center justify-between gap-3 bg-white border border-aesthique-beige p-2.5 text-xs"
                                    >
                                      <div className="min-w-0">
                                        <span className="font-semibold text-aesthique-espresso block truncate">
                                          {prod.name}
                                        </span>
                                        <span className="text-[10px] font-mono text-aesthique-espresso/60">
                                          {prod.sku} • {formatPrice(prod.regularPrice)}
                                        </span>
                                      </div>
                                      <select
                                        value={c.id}
                                        onChange={(e) =>
                                          void handleQuickReassignProduct(prod.id, c.id, e.target.value)
                                        }
                                        aria-label={`Move ${prod.name} to another category`}
                                        className="bg-aesthique-ivory border border-aesthique-beige px-2 py-1 text-[11px] text-aesthique-espresso focus:outline-none focus:border-aesthique-gold"
                                      >
                                        {categories.map((opt) => (
                                          <option key={opt.id} value={opt.id}>
                                            {opt.id === c.id ? `Current: ${opt.name}` : `Move to ${opt.name}`}
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Category Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
          onClick={(e) => e.target === e.currentTarget && !isSubmitting && setIsModalOpen(false)}
        >
          <div className="bg-white max-w-lg w-full border border-aesthique-gold shadow-2xl overflow-hidden rounded-t-2xl sm:rounded-none max-h-[92svh] overflow-y-auto">
            <div className="p-5 sm:p-6 border-b border-aesthique-beige flex items-center justify-between bg-[#FAF7F2]">
              <div>
                <span className="text-[10px] uppercase tracking-widest text-aesthique-copper font-semibold block">
                  {editingCategory ? 'Update Category' : 'Add Catalog Taxonomy'}
                </span>
                <h3 className="font-editorial text-xl font-bold text-aesthique-espresso">
                  {editingCategory ? `Edit "${editingCategory.name}"` : 'New Category'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => !isSubmitting && setIsModalOpen(false)}
                className="p-1 text-aesthique-espresso/40 hover:text-aesthique-espresso"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitCategory} className="p-5 sm:p-6 space-y-4 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-aesthique-espresso uppercase tracking-wider text-[10px] block">
                  Category Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Plush Toys & Companions"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full p-2.5 bg-aesthique-ivory/50 border border-aesthique-beige text-aesthique-espresso focus:outline-none focus:border-aesthique-gold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-semibold text-aesthique-espresso uppercase tracking-wider text-[10px] block">
                    URL Slug
                  </label>
                  <input
                    type="text"
                    placeholder="auto-generated-from-name"
                    value={formData.slug}
                    onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                    className="w-full p-2.5 bg-aesthique-ivory/50 border border-aesthique-beige font-mono text-aesthique-espresso focus:outline-none focus:border-aesthique-gold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-aesthique-espresso uppercase tracking-wider text-[10px] block">
                    Display Order
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={formData.displayOrder}
                    onChange={(e) => setFormData({ ...formData, displayOrder: Number(e.target.value) })}
                    className="w-full p-2.5 bg-aesthique-ivory/50 border border-aesthique-beige font-mono text-aesthique-espresso focus:outline-none focus:border-aesthique-gold"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-aesthique-espresso uppercase tracking-wider text-[10px] block">
                  Description
                </label>
                <textarea
                  rows={2}
                  placeholder="Describe products curated in this category..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full p-2.5 bg-aesthique-ivory/50 border border-aesthique-beige text-aesthique-espresso focus:outline-none focus:border-aesthique-gold"
                />
              </div>

              {/* Category Image: Device Upload OR Image URL */}
              <div className="space-y-2.5 border border-aesthique-beige bg-aesthique-ivory/40 p-3.5">
                <label className="font-semibold text-aesthique-espresso uppercase tracking-wider text-[10px] block">
                  Category Thumbnail Image
                </label>
                <div className="grid grid-cols-2 gap-2 bg-white p-1 border border-aesthique-beige">
                  <button
                    type="button"
                    onClick={() => setPhotoInputMode('gallery')}
                    className={`py-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 ${
                      photoInputMode === 'gallery'
                        ? 'bg-aesthique-espresso text-white'
                        : 'text-aesthique-espresso/70'
                    }`}
                  >
                    <Upload className="w-3 h-3 text-aesthique-gold" />
                    <span>Upload Image</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhotoInputMode('url')}
                    className={`py-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 ${
                      photoInputMode === 'url'
                        ? 'bg-aesthique-espresso text-white'
                        : 'text-aesthique-espresso/70'
                    }`}
                  >
                    <Link2 className="w-3 h-3 text-aesthique-gold" />
                    <span>Image URL</span>
                  </button>
                </div>

                {photoInputMode === 'gallery' ? (
                  <div className="bg-white border border-dashed border-aesthique-beige p-3 text-center space-y-2">
                    <input
                      ref={fileInputRef}
                      id="category-photo-upload"
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      disabled={isUploadingImage}
                      onChange={(e) => void handleCategoryPhotoUpload(e.target.files)}
                      className="sr-only"
                    />
                    <label
                      htmlFor="category-photo-upload"
                      className="inline-flex items-center gap-2 px-3 py-2 bg-aesthique-espresso text-white text-[11px] uppercase tracking-wider font-semibold cursor-pointer hover:bg-black"
                    >
                      {isUploadingImage ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5 text-aesthique-gold" />
                      )}
                      <span>{isUploadingImage ? 'Uploading...' : 'Choose Category Photo'}</span>
                    </label>
                  </div>
                ) : (
                  <input
                    type="url"
                    placeholder="https://... or /products/actual/..."
                    value={formData.imageUrl}
                    onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
                    className="w-full p-2.5 bg-white border border-aesthique-beige font-mono text-aesthique-espresso focus:outline-none focus:border-aesthique-gold"
                  />
                )}

                {formData.imageUrl && (
                  <div className="flex items-center gap-3 pt-1">
                    <div className="w-12 h-12 rounded-full overflow-hidden border border-aesthique-gold bg-white flex-shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={formData.imageUrl} alt="Preview" className="w-full h-full object-cover" />
                    </div>
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, imageUrl: '' })}
                      className="text-[11px] text-rose-700 hover:underline font-semibold"
                    >
                      Remove Photo
                    </button>
                  </div>
                )}
              </div>

              <label className="flex items-center gap-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={formData.isActive}
                  onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                  className="accent-aesthique-espresso"
                />
                <span className="font-semibold text-aesthique-espresso">
                  Active & Visible on Storefront Navigation
                </span>
              </label>

              <div className="flex justify-end gap-3 pt-4 border-t border-aesthique-beige">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-aesthique-espresso/70 hover:text-aesthique-espresso font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || isUploadingImage}
                  className="bg-aesthique-espresso text-white px-5 py-2.5 uppercase tracking-wider font-semibold hover:bg-black disabled:opacity-50"
                >
                  {isSubmitting ? 'Saving...' : editingCategory ? 'Save Changes' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Safe Delete / Reassign Confirmation Dialog */}
      {deletingCategory && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => e.target === e.currentTarget && !isDeleting && setDeletingCategory(null)}
        >
          <div className="bg-white max-w-md w-full border border-rose-300 shadow-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[10px] uppercase tracking-wider text-rose-700 font-bold block">
                  Confirm Category Deletion
                </span>
                <h3 className="font-editorial text-lg font-bold text-aesthique-espresso">
                  Delete &ldquo;{deletingCategory.name}&rdquo;?
                </h3>
              </div>
              <button
                type="button"
                onClick={() => !isDeleting && setDeletingCategory(null)}
                className="text-aesthique-espresso/50 hover:text-aesthique-espresso"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {deletingCategory.productCount > 0 ? (
              <div className="space-y-3 text-xs">
                <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 leading-relaxed">
                  <strong>{deletingCategory.productCount} product(s)</strong> currently belong to this category. Choose a category below to reassign them safely before deleting:
                </div>

                {categories.filter((c) => c.id !== deletingCategory.id).length > 0 ? (
                  <div className="space-y-1">
                    <label className="font-semibold uppercase tracking-wider text-[10px] text-aesthique-espresso block">
                      Reassign Products To *
                    </label>
                    <select
                      value={reassignTargetId}
                      onChange={(e) => setReassignTargetId(e.target.value)}
                      className="w-full p-2.5 bg-aesthique-ivory/60 border border-aesthique-beige text-xs text-aesthique-espresso focus:outline-none focus:border-aesthique-gold"
                    >
                      {categories
                        .filter((c) => c.id !== deletingCategory.id)
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.productCount} items)
                          </option>
                        ))}
                    </select>
                  </div>
                ) : (
                  <p className="text-rose-700 font-semibold">
                    Create another category first so products can be reassigned.
                  </p>
                )}
              </div>
            ) : (
              <p className="text-xs text-aesthique-espresso/75 leading-relaxed">
                No products are assigned to this category. Deleting it will remove it immediately from the database and storefront navigation.
              </p>
            )}

            <div className="flex justify-end gap-3 pt-2 border-t border-aesthique-beige text-xs">
              <button
                type="button"
                onClick={() => setDeletingCategory(null)}
                disabled={isDeleting}
                className="px-4 py-2 font-semibold text-aesthique-espresso/70 hover:text-aesthique-espresso"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmDeleteCategory()}
                disabled={
                  isDeleting ||
                  (deletingCategory.productCount > 0 && !reassignTargetId)
                }
                className="bg-rose-700 hover:bg-rose-800 text-white px-4 py-2 uppercase tracking-wider font-semibold disabled:opacity-50"
              >
                {isDeleting
                  ? 'Deleting...'
                  : deletingCategory.productCount > 0
                    ? 'Reassign & Delete'
                    : 'Delete Category'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
