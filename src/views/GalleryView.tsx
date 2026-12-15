/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { uid } from '../utils/uid';
import { todayJalaliText } from '../utils/dates';
import { JalaliDateInput } from '../components/common/JalaliDateInput';
import { GroupGrid, DrillBack, ExpandableCard, EmptyBox } from '../components/common/DrillDown';
import React, { useState } from 'react';
import { PageIcon } from '../components/common/PageKit';
import { useAppStore } from '../store';
import { PhotoSourceInput } from '../components/common/PhotoSourceInput';
import { GalleryAlbum, PhotoItem } from '../types';
import {
  Images,
  Image as ImageIcon,
  Plus,
  Eye,
  X,
  Calendar,
  Building2,
  FolderPlus,
  Camera,
  CheckCircle2,
  Filter,
} from 'lucide-react';

export const GalleryView: React.FC = () => {
  const { albums, currentUser, addAlbum, addPhotoToAlbum, orgNodes } = useAppStore();
  const unitFilters = orgNodes.filter((n) => n.type === 'unit' && n.active);

  const [selectedPhoto, setSelectedPhoto] = useState<PhotoItem | null>(null);
  const [selectedUnitFilter, setSelectedUnitFilter] = useState<string>('all');

  // Modals for Unit Manager
  const [isNewAlbumModalOpen, setIsNewAlbumModalOpen] = useState(false);
  const [isAddPhotoModalOpen, setIsAddPhotoModalOpen] = useState(false);
  const [targetAlbumIdForPhoto, setTargetAlbumIdForPhoto] = useState<string>('');

  // Form states for New Album
  const [albumTitle, setAlbumTitle] = useState('');
  const [albumDate, setAlbumDate] = useState(todayJalaliText());
  const [initialPhotoUrl, setInitialPhotoUrl] = useState('https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=800');
  const [initialPhotoCaption, setInitialPhotoCaption] = useState('فعالیت گروهی دانش‌آموزان در کارگاه');

  // Form states for Add Photo
  const [newPhotoUrl, setNewPhotoUrl] = useState('https://images.unsplash.com/photo-1517486808906-6ca8b3f04846?w=800');
  const [newPhotoCaption, setNewPhotoCaption] = useState('');

  const isUnitManager = currentUser.role === 'unit_manager';
  const isAdmin = currentUser.role === 'system_admin';

  // Filter albums by unit
  const filteredAlbums = albums.filter((alb) => {
    if (selectedUnitFilter === 'all') return true;
    return alb.unitId === selectedUnitFilter;
  });

  const handleCreateAlbum = (e: React.FormEvent) => {
    e.preventDefault();
    if (!initialPhotoUrl.trim()) return;
    if (!albumTitle.trim()) return;

    const unitId = currentUser.unitId || unitFilters[0]?.id || '';
    const unitName = currentUser.unitName || 'واحد آموزشی';

    const newAlb = addAlbum({
      title: albumTitle,
      unitId,
      unitName,
      date: albumDate,
      photos: [
        {
          id: `p_${uid()}`,
          caption: initialPhotoCaption || albumTitle,
          url: initialPhotoUrl,
        },
      ],
    });

    setIsNewAlbumModalOpen(false);
    setAlbumTitle('');
    setInitialPhotoCaption('');
  };

  const handleAddPhoto = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetAlbumIdForPhoto || !newPhotoUrl.trim()) return;

    addPhotoToAlbum(targetAlbumIdForPhoto, {
      id: `p_${uid()}`,
      caption: newPhotoCaption || 'تصویر فعالیت',
      url: newPhotoUrl,
    });

    setIsAddPhotoModalOpen(false);
    setNewPhotoUrl('https://images.unsplash.com/photo-1517486808906-6ca8b3f04846?w=800');
    setNewPhotoCaption('');
  };

  const openAddPhotoModal = (albumId: string) => {
    setTargetAlbumIdForPhoto(albumId);
    setIsAddPhotoModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 page-hero has-icon p-5">
<PageIcon />
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold text-slate-900">گالری و آلبوم تصاویر فعالیت‌ها</h1>
            {isUnitManager && (
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200">
                بخش اختصاصی {currentUser.unitName}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            مستندسازی تصویری کارگاه‌های مهارتی، اردوهای تربیتی، مسابقات و محافل قرآنی به تفکیک واحدها.
          </p>
        </div>

        {/* Manager Dedicated Action */}
        {(isUnitManager || isAdmin) && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsNewAlbumModalOpen(true)}
              className="flex items-center gap-1.5 px-4 py-2 bg-teal-800 text-white rounded-lg text-xs font-semibold hover:bg-teal-700 transition-colors shadow-xs"
            >
              <FolderPlus className="w-4 h-4" />
              + ثبت آلبوم جدید برای واحد {currentUser.unitName || ''}
            </button>
          </div>
        )}
      </div>

      {/* مرحله ۱: واحدها — مرحله ۲: آلبوم‌ها — مرحله ۳: عکس‌های آلبوم */}
      {unitFilters.length > 1 && selectedUnitFilter === 'all' ? (
        <GroupGrid
          groups={unitFilters.map((u) => ({ id: u.id, title: u.title, count: albums.filter((a) => a.unitId === u.id).length, icon: Images }))}
          onSelect={setSelectedUnitFilter}
          countLabel="آلبوم"
        />
      ) : (
        <div>
          {unitFilters.length > 1 && (
            <DrillBack
              title={unitFilters.find((u) => u.id === selectedUnitFilter)?.title || ''}
              onBack={() => setSelectedUnitFilter('all')}
              count={filteredAlbums.length}
              countLabel="آلبوم"
            />
          )}
          {filteredAlbums.length === 0 && <EmptyBox text="هیچ آلبوم تصویری برای این واحد ثبت نشده است." />}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
            {filteredAlbums.map((album) => {
              const isManagerOfThisAlbum = (isUnitManager && currentUser.unitId === album.unitId) || isAdmin;
              const cover = album.photos[0];
              return (
                <ExpandableCard
                  key={album.id}
                  moreLabel="دیدن عکس‌ها"
                  avatar={
                    cover ? (
                      <img src={cover.url} alt="" referrerPolicy="no-referrer" className="w-14 h-14 rounded-xl object-cover shrink-0 border border-slate-200" />
                    ) : (
                      <span className="w-14 h-14 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                        <Images className="w-6 h-6" />
                      </span>
                    )
                  }
                  title={album.title}
                  subtitle={`${album.date} · ${album.photos.length} تصویر`}
                  actions={
                    isManagerOfThisAlbum ? (
                      <button onClick={() => openAddPhotoModal(album.id)} className="p-2 rounded-lg text-emerald-700 hover:bg-emerald-50" title="افزودن تصویر به آلبوم">
                        <Camera className="w-4 h-4" />
                      </button>
                    ) : undefined
                  }
                >
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {album.photos.map((photo) => (
                      <button
                        key={photo.id}
                        onClick={() => setSelectedPhoto(photo)}
                        className="group relative rounded-xl overflow-hidden border border-slate-200 aspect-4/3 bg-slate-100"
                      >
                        <img src={photo.url} alt={photo.caption} referrerPolicy="no-referrer" loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                        <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 to-transparent p-1.5 text-[12px] text-white truncate text-right">
                          {photo.caption}
                        </span>
                      </button>
                    ))}
                  </div>
                </ExpandableCard>
              );
            })}
          </div>
        </div>
      )}

      {/* Modal: New Album for Unit */}
      {isNewAlbumModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FolderPlus className="w-5 h-5 text-teal-800" />
                <h3 className="text-sm font-bold text-slate-900">
                  ثبت آلبوم جدید برای واحد {currentUser.unitName || ''}
                </h3>
              </div>
              <button onClick={() => setIsNewAlbumModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAlbum} className="p-6 overflow-y-auto space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">عنوان آلبوم یا برنامه *</label>
                <input
                  type="text"
                  required
                  value={albumTitle}
                  onChange={(e) => setAlbumTitle(e.target.value)}
                  placeholder="مثال: کارگاه ساخت سازه‌های ماکارونی و مقاومت مصالح"
                  className="w-full p-2.5 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">تاریخ برگزاری</label>
                <JalaliDateInput value={albumDate} onChange={setAlbumDate} />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">تصویر اولیه *</label>
                <PhotoSourceInput value={initialPhotoUrl} onChange={setInitialPhotoUrl} />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">توضیح یا کپشن عکس</label>
                <input
                  type="text"
                  value={initialPhotoCaption}
                  onChange={(e) => setInitialPhotoCaption(e.target.value)}
                  placeholder="توضیح کوتاه درباره این عکس..."
                  className="w-full p-2.5 rounded-lg border border-slate-300"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsNewAlbumModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-teal-800 hover:bg-teal-700 text-white rounded-lg font-bold shadow-xs flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  ایجاد آلبوم و انتشار
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add Photo to Existing Album */}
      {isAddPhotoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right flex flex-col">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Camera className="w-5 h-5 text-emerald-700" />
                <h3 className="text-sm font-bold text-slate-900">افزودن تصویر جدید به آلبوم</h3>
              </div>
              <button onClick={() => setIsAddPhotoModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddPhoto} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">تصویر *</label>
                <PhotoSourceInput value={newPhotoUrl} onChange={setNewPhotoUrl} />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">توضیح تصویر (کپشن)</label>
                <input
                  type="text"
                  value={newPhotoCaption}
                  onChange={(e) => setNewPhotoCaption(e.target.value)}
                  placeholder="مثال: تجلیل از نفرات برتر کارگاه"
                  className="w-full p-2.5 rounded-lg border border-slate-300"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddPhotoModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-800 hover:bg-emerald-700 text-white rounded-lg font-bold shadow-xs flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  بارگذاری عکس در آلبوم
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Lightbox Modal */}
      {selectedPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-xs"
          onClick={() => setSelectedPhoto(null)}
        >
          <div
            className="relative max-w-3xl w-full bg-slate-900 rounded-2xl overflow-hidden shadow-2xl border border-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setSelectedPhoto(null)}
              className="absolute top-3 left-3 p-2 text-white/70 hover:text-white bg-slate-800/80 rounded-full transition-colors z-10"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={selectedPhoto.url}
              alt={selectedPhoto.caption}
              referrerPolicy="no-referrer"
              className="w-full max-h-[75vh] object-contain bg-black"
            />
            <div className="p-4 bg-slate-900 text-white text-right">
              <p className="text-xs font-bold">{selectedPhoto.caption}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
