import React, { useEffect, useState } from 'react';
import { Upload, Trash2, Plus, Image as ImageIcon, Eye, EyeOff } from 'lucide-react';
import { api } from '../../services/api';
import { adminApi } from '../../services/adminApi';

interface BannerCategory {
  id: string;
  name: string;
  bannerImageUrl?: string | null;
}

interface CarouselSlide {
  id: string;
  title: string;
  subtitle?: string | null;
  imageUrl?: string | null;
  linkUrl?: string | null;
  sortOrder: number;
  isActive: boolean;
}

export const WebsiteCategoryBanners: React.FC = () => {
  const [categories, setCategories] = useState<BannerCategory[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const loadCategories = async () => {
    setError('');
    try {
      const res = await api.getMenu();
      setCategories(res.categories || []);
    } catch (err: any) {
      setError(err.message || 'Failed to load categories');
    }
  };

  useEffect(() => {
    void loadCategories();
  }, []);

  const handleUploadBanner = async (categoryId: string, file: File) => {
    setBusyId(categoryId);
    setError('');
    try {
      const res = await adminApi.uploadCategoryBanner(categoryId, file);
      setCategories((prev) =>
        prev.map((c) =>
          c.id === categoryId ? { ...c, bannerImageUrl: res.category.bannerImageUrl } : c
        )
      );
    } catch (err: any) {
      setError(err.message || 'Failed to upload category banner');
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveBanner = async (categoryId: string) => {
    setBusyId(categoryId);
    setError('');
    try {
      await adminApi.removeCategoryBanner(categoryId);
      setCategories((prev) =>
        prev.map((c) => (c.id === categoryId ? { ...c, bannerImageUrl: null } : c))
      );
    } catch (err: any) {
      setError(err.message || 'Failed to remove category banner');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      {error && (
        <div className="p-3 rounded-xl border border-red-300 bg-red-50 text-red-900 text-xs font-semibold">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {categories.map((cat) => {
          const isBusy = busyId === cat.id;
          return (
            <div
              key={cat.id}
              className="rounded-2xl border border-cafe-border bg-cafe-surface p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-black uppercase tracking-wider text-cafe-black">
                  {cat.name}
                </h3>
                <div className="flex items-center gap-1.5">
                  <label
                    className={`h-8 px-2.5 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover text-[11px] font-bold text-cafe-black flex items-center gap-1.5 cursor-pointer ${
                      isBusy ? 'opacity-50 pointer-events-none' : ''
                    }`}
                  >
                    <Upload size={12} />
                    <span>{cat.bannerImageUrl ? 'Replace' : 'Upload'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleUploadBanner(cat.id, file);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  {cat.bannerImageUrl && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleRemoveBanner(cat.id)}
                      title="Remove Banner"
                      className="h-8 w-8 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-red-50 hover:border-red-300 hover:text-red-700 text-cafe-grey flex items-center justify-center cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>

              <div className="aspect-[16/5] rounded-xl border border-cafe-border bg-cafe-bg overflow-hidden flex items-center justify-center">
                {cat.bannerImageUrl ? (
                  <img
                    src={cat.bannerImageUrl}
                    alt={`${cat.name} banner`}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-cafe-grey">
                    <ImageIcon size={14} />
                    <span>No custom banner</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const WebsiteCarouselsManager: React.FC = () => {
  const [slides, setSlides] = useState<CarouselSlide[]>([]);
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const loadSlides = async () => {
    setError('');
    try {
      const res = await adminApi.listCarouselSlides();
      setSlides(res.slides || []);
    } catch (err: any) {
      setError(err.message || 'Failed to load carousel slides');
    }
  };

  useEffect(() => {
    void loadSlides();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setError('');
    try {
      await adminApi.createCarouselSlide({
        title: title.trim(),
        subtitle: subtitle.trim() || null,
        linkUrl: linkUrl.trim() || null,
        isActive: true,
      });
      setTitle('');
      setSubtitle('');
      setLinkUrl('');
      await loadSlides();
    } catch (err: any) {
      setError(err.message || 'Failed to add carousel slide');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadImage = async (id: string, file: File) => {
    setBusyId(id);
    setError('');
    try {
      const res = await adminApi.uploadCarouselSlideImage(id, file);
      setSlides((prev) => prev.map((s) => (s.id === id ? res.slide : s)));
    } catch (err: any) {
      setError(err.message || 'Failed to upload carousel image');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleActive = async (slide: CarouselSlide) => {
    setBusyId(slide.id);
    setError('');
    try {
      const res = await adminApi.updateCarouselSlide(slide.id, { isActive: !slide.isActive });
      setSlides((prev) => prev.map((s) => (s.id === slide.id ? res.slide : s)));
    } catch (err: any) {
      setError(err.message || 'Failed to update slide');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this carousel slide?')) return;
    setBusyId(id);
    setError('');
    try {
      await adminApi.deleteCarouselSlide(id);
      setSlides((prev) => prev.filter((s) => s.id !== id));
    } catch (err: any) {
      setError(err.message || 'Failed to delete slide');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      {error && (
        <div className="p-3 rounded-xl border border-red-300 bg-red-50 text-red-900 text-xs font-semibold">
          {error}
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-cafe-border bg-cafe-surface p-4 space-y-3 max-w-2xl"
      >
        <h3 className="text-xs font-black uppercase tracking-wider text-cafe-black">
          New Carousel Slide
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title *"
            className="h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 text-xs font-semibold text-cafe-black focus:outline-hidden focus:border-cafe-black"
          />
          <input
            type="text"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="Subtitle (optional)"
            className="h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 text-xs font-semibold text-cafe-black focus:outline-hidden focus:border-cafe-black"
          />
          <input
            type="text"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="Link e.g. /#menu"
            className="h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 text-xs font-semibold text-cafe-black focus:outline-hidden focus:border-cafe-black"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="h-9 px-4 rounded-xl bg-cafe-black text-cafe-bg hover:bg-cafe-mocha text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Plus size={13} />
          <span>{saving ? 'Adding...' : 'Add Slide'}</span>
        </button>
      </form>

      <div className="space-y-3">
        {slides.length === 0 ? (
          <div className="rounded-2xl border border-cafe-border bg-cafe-surface p-8 text-center text-xs text-cafe-grey font-medium">
            No carousel slides yet. Add a slide above to manage website carousels.
          </div>
        ) : (
          slides.map((slide) => {
            const isBusy = busyId === slide.id;
            return (
              <div
                key={slide.id}
                className="rounded-2xl border border-cafe-border bg-cafe-surface p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-24 h-14 rounded-xl border border-cafe-border bg-cafe-bg overflow-hidden shrink-0 flex items-center justify-center">
                    {slide.imageUrl ? (
                      <img
                        src={slide.imageUrl}
                        alt={slide.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ImageIcon size={16} className="text-cafe-grey" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-black text-cafe-black truncate">{slide.title}</div>
                    {slide.subtitle && (
                      <div className="text-[11px] text-cafe-grey truncate">{slide.subtitle}</div>
                    )}
                    {slide.linkUrl && (
                      <div className="text-[10px] font-mono text-cafe-grey truncate">{slide.linkUrl}</div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <label
                    className={`h-8 px-2.5 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover text-[11px] font-bold text-cafe-black flex items-center gap-1.5 cursor-pointer ${
                      isBusy ? 'opacity-50 pointer-events-none' : ''
                    }`}
                  >
                    <Upload size={12} />
                    <span>{slide.imageUrl ? 'Replace' : 'Upload'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleUploadImage(slide.id, file);
                        e.target.value = '';
                      }}
                    />
                  </label>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleToggleActive(slide)}
                    className={`h-8 px-2.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                      slide.isActive
                        ? 'border-cafe-black bg-cafe-black text-cafe-bg'
                        : 'border-cafe-border bg-cafe-bg text-cafe-grey'
                    }`}
                  >
                    {slide.isActive ? <Eye size={12} /> : <EyeOff size={12} />}
                    <span>{slide.isActive ? 'Active' : 'Hidden'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleDelete(slide.id)}
                    title="Delete Slide"
                    className="h-8 w-8 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-red-50 hover:border-red-300 hover:text-red-700 text-cafe-grey flex items-center justify-center cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

