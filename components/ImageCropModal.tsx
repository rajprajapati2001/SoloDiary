import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  X,
  ZoomIn,
  ZoomOut,
  Move,
  RotateCcw,
  Upload,
  Sun,
  Moon,
  Sparkles,
  Mic,
  Plus,
  Image as ImageIcon,
  SlidersHorizontal,
} from 'lucide-react';

export type WidgetThemeMode = 'auto' | 'light' | 'dark';
type CropAspectPreset = '4:3' | '1:1' | '16:10' | '3:4' | 'custom';

interface ImageCropModalProps {
  isOpen: boolean;
  onClose: () => void;
  profileBgImage: string | null;
  onUpdateProfileBgImage: (img: string | null) => void;
  widgetCustomBgEnabled: boolean;
  onToggleWidgetCustomBg: (enabled: boolean) => void;
  widgetThemeMode: WidgetThemeMode;
  onChangeWidgetThemeMode: (mode: WidgetThemeMode) => void;
  widgetBgTransparency: number;
  onChangeWidgetBgTransparency: (value: number) => void;
  widgetShowVoiceBtn: boolean;
  onToggleWidgetShowVoiceBtn: (show: boolean) => void;
  widgetShowAddBtn: boolean;
  onToggleWidgetShowAddBtn: (show: boolean) => void;
}

const PRESET_RATIOS: Record<Exclude<CropAspectPreset, 'custom'>, number> = {
  '4:3': 4 / 3,
  '1:1': 1,
  '16:10': 16 / 10,
  '3:4': 3 / 4,
};

export const ImageCropModal: React.FC<ImageCropModalProps> = ({
  isOpen,
  onClose,
  profileBgImage,
  onUpdateProfileBgImage,
  widgetCustomBgEnabled,
  onToggleWidgetCustomBg,
  widgetThemeMode,
  onChangeWidgetThemeMode,
  widgetBgTransparency,
  onChangeWidgetBgTransparency,
  widgetShowVoiceBtn,
  onToggleWidgetShowVoiceBtn,
  widgetShowAddBtn,
  onToggleWidgetShowAddBtn,
}) => {
  const [draftImageSrc, setDraftImageSrc] = useState<string | null>(null);
  const [aspectPreset, setAspectPreset] = useState<CropAspectPreset>('4:3');
  const [customRatio, setCustomRatio] = useState<number>(4 / 3);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [loadError, setLoadError] = useState(false);
  const [maxBoxWidth, setMaxBoxWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? Math.min(320, Math.max(220, window.innerWidth - 72)) : 320
  );

  const objectUrlRef = useRef<string | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; startOffsetX: number; startOffsetY: number } | null>(null);
  const pinchStartRef = useRef<{ dist: number; startZoom: number } | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const clearDraftImage = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setDraftImageSrc(null);
    setNaturalSize({ w: 0, h: 0 });
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setLoadError(false);
  };

  useEffect(() => {
    const updateSize = () => {
      setMaxBoxWidth(Math.min(320, Math.max(220, window.innerWidth - 72)));
    };
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      clearDraftImage();
    }
  }, [isOpen]);

  useEffect(() => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setNaturalSize({ w: 0, h: 0 });
    setLoadError(false);

    if (draftImageSrc && imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
      setNaturalSize({
        w: imgRef.current.naturalWidth,
        h: imgRef.current.naturalHeight,
      });
    }
  }, [draftImageSrc]);

  if (!isOpen) return null;

  const activeRatio =
    aspectPreset === 'custom' ? customRatio : PRESET_RATIOS[aspectPreset];
  const maxBoxHeight = 230;
  let frameWidth = maxBoxWidth;
  let frameHeight = Math.round(frameWidth / activeRatio);
  if (frameHeight > maxBoxHeight) {
    frameHeight = maxBoxHeight;
    frameWidth = Math.round(frameHeight * activeRatio);
  }

  const baseScale =
    naturalSize.w > 0 && naturalSize.h > 0
      ? Math.max(frameWidth / naturalSize.w, frameHeight / naturalSize.h)
      : 1;
  const effectiveScale = baseScale * zoom;
  const renderedW = naturalSize.w * effectiveScale;
  const renderedH = naturalSize.h * effectiveScale;

  const clampOffset = (x: number, y: number, currentZoom = zoom) => {
    if (naturalSize.w <= 0 || naturalSize.h <= 0) return { x: 0, y: 0 };
    const s = baseScale * currentZoom;
    const maxOffsetX = Math.max(0, (naturalSize.w * s - frameWidth) / 2);
    const maxOffsetY = Math.max(0, (naturalSize.h * s - frameHeight) / 2);
    return {
      x: Math.max(-maxOffsetX, Math.min(maxOffsetX, x)),
      y: Math.max(-maxOffsetY, Math.min(maxOffsetY, y)),
    };
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }

    try {
      const url = URL.createObjectURL(file);
      objectUrlRef.current = url;
      setDraftImageSrc(url);
    } catch {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setDraftImageSrc(reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      startOffsetX: offset.x,
      startOffsetY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current || pinchStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setOffset(clampOffset(dragStartRef.current.startOffsetX + dx, dragStartRef.current.startOffsetY + dy));
  };

  const handlePointerUp = () => {
    dragStartRef.current = null;
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      dragStartRef.current = null;
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartRef.current = {
        dist: Math.hypot(dx, dy),
        startZoom: zoom,
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchStartRef.current && pinchStartRef.current.dist > 0) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      handleZoomChange(pinchStartRef.current.startZoom * (dist / pinchStartRef.current.dist));
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) {
      pinchStartRef.current = null;
    }
  };

  const handleZoomChange = (nextZoom: number) => {
    const clamped = Math.max(1, Math.min(3.5, nextZoom));
    setZoom(clamped);
    setOffset(prev => clampOffset(prev.x, prev.y, clamped));
  };

  const handleCropConfirm = () => {
    const img = imgRef.current;
    if (!img || naturalSize.w === 0 || naturalSize.h === 0) return;

    const longestSide = 1080;
    const outW = activeRatio >= 1 ? longestSide : Math.round(longestSide * activeRatio);
    const outH = activeRatio >= 1 ? Math.round(longestSide / activeRatio) : longestSide;

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const drawX = frameWidth / 2 + offset.x - renderedW / 2;
    const drawY = frameHeight / 2 + offset.y - renderedH / 2;

    const ratioX = outW / frameWidth;
    const ratioY = outH / frameHeight;

    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, outW, outH);
    ctx.drawImage(
      img,
      drawX * ratioX,
      drawY * ratioY,
      renderedW * ratioX,
      renderedH * ratioY
    );

    try {
      const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
      onUpdateProfileBgImage(dataUrl);
      if (!widgetCustomBgEnabled) {
        onToggleWidgetCustomBg(true);
      }
      clearDraftImage();
    } catch {
      clearDraftImage();
    }
  };

  const handleResetAll = () => {
    clearDraftImage();
    onUpdateProfileBgImage(null);
    onToggleWidgetCustomBg(false);
    onChangeWidgetThemeMode('auto');
    onChangeWidgetBgTransparency(35);
    onToggleWidgetShowVoiceBtn(true);
    onToggleWidgetShowAddBtn(true);
  };

  // Preview tint for live mini preview card
  const isPreviewLight = widgetThemeMode === 'light';
  const cardAlpha = Math.max(0.14, 1 - widgetBgTransparency / 100);

  return createPortal(
    <div
      className="fixed inset-0 z-[260] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        className="w-full max-w-md max-h-[90vh] overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl p-4 sm:p-5 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
              <SlidersHorizontal size={18} />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black uppercase tracking-tight text-slate-900 dark:text-white">
                SoloDiary Widget Settings
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Background image, crop, theme &amp; quick buttons
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
          >
            <X size={16} />
          </button>
        </div>

        {/* Hidden accessible native file input */}
        <input
          id="widget-settings-bg-upload"
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={handleFileSelected}
        />

        {/* Section A: Either Active Cropper OR Current Backdrop Preview + Upload/Reset */}
        {draftImageSrc ? (
          <div className="space-y-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-3">
            {/* Aspect Ratio Presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(['4:3', '1:1', '16:10', '3:4', 'custom'] as CropAspectPreset[]).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setAspectPreset(preset);
                    setOffset({ x: 0, y: 0 });
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase transition-colors ${
                    aspectPreset === preset
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {preset === '4:3' ? '4:3 Widget' : preset}
                </button>
              ))}
            </div>

            {aspectPreset === 'custom' && (
              <div className="flex items-center gap-2 px-1">
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase shrink-0">
                  Ratio {customRatio.toFixed(2)}
                </span>
                <input
                  type="range"
                  min={0.65}
                  max={2.0}
                  step={0.05}
                  value={customRatio}
                  onChange={(e) => {
                    setCustomRatio(parseFloat(e.target.value));
                    setOffset({ x: 0, y: 0 });
                  }}
                  className="flex-1 accent-blue-600"
                />
              </div>
            )}

            {/* Crop Area */}
            <div className="flex justify-center">
              <div
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
                style={{ width: frameWidth, height: frameHeight, touchAction: 'none' }}
                className="relative overflow-hidden rounded-2xl border-2 border-blue-500 bg-slate-950 cursor-grab active:cursor-grabbing select-none shadow-inner"
              >
                <img
                  ref={imgRef}
                  src={draftImageSrc}
                  alt="Crop preview"
                  draggable={false}
                  onLoad={(e) => {
                    const el = e.currentTarget;
                    if (el.naturalWidth > 0 && el.naturalHeight > 0) {
                      setNaturalSize({ w: el.naturalWidth, h: el.naturalHeight });
                      setLoadError(false);
                    }
                  }}
                  onError={() => setLoadError(true)}
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: '50%',
                    width: renderedW || '100%',
                    height: renderedH || '100%',
                    maxWidth: 'none',
                    transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
                    pointerEvents: 'none',
                  }}
                />

                <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                  <div className="border-r border-b border-white/20" />
                  <div className="border-r border-b border-white/20" />
                  <div className="border-b border-white/20" />
                  <div className="border-r border-b border-white/20" />
                  <div className="border-r border-b border-white/20" />
                  <div className="border-b border-white/20" />
                  <div className="border-r border-white/20" />
                  <div className="border-r border-white/20" />
                  <div />
                </div>

                {loadError && (
                  <div className="absolute inset-0 flex items-center justify-center bg-slate-950/90 text-red-400 text-xs font-bold px-4 text-center">
                    Unable to load image. Please choose another photo.
                  </div>
                )}

                <div className="pointer-events-none absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-black/60 text-white/95 text-[10px] font-semibold inline-flex items-center gap-1">
                  <Move size={10} />
                  <span>{Math.round(zoom * 100)}%</span>
                </div>
              </div>
            </div>

            {/* Zoom & Crop Reset */}
            <div className="flex items-center gap-2 px-1">
              <button
                type="button"
                onClick={() => handleZoomChange(zoom - 0.2)}
                className="p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
              >
                <ZoomOut size={14} />
              </button>
              <input
                type="range"
                min={1}
                max={3.5}
                step={0.05}
                value={zoom}
                onChange={(e) => handleZoomChange(parseFloat(e.target.value))}
                className="flex-1 accent-blue-600"
              />
              <button
                type="button"
                onClick={() => handleZoomChange(zoom + 0.2)}
                className="p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
              >
                <ZoomIn size={14} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setOffset({ x: 0, y: 0 });
                }}
                className="p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                title="Reset crop position & zoom"
              >
                <RotateCcw size={14} />
              </button>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={clearDraftImage}
                className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={naturalSize.w === 0 || loadError}
                onClick={handleCropConfirm}
                className="px-4 py-1.5 rounded-xl text-xs font-black bg-blue-600 hover:bg-blue-700 disabled:opacity-45 text-white inline-flex items-center gap-1.5 shadow-md"
              >
                <Check size={14} />
                <span>Crop &amp; Set</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-3">
            {/* Live Preview Card */}
            <div className="relative h-28 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-900 flex flex-col justify-between p-2.5">
              {profileBgImage ? (
                <>
                  <img
                    src={profileBgImage}
                    alt="Current background"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div
                    className="absolute inset-0 transition-colors"
                    style={{
                      backgroundColor: isPreviewLight
                        ? `rgba(248, 250, 252, ${Math.max(0.06, (100 - widgetBgTransparency) * 0.0042)})`
                        : `rgba(10, 15, 30, ${Math.max(0.08, (100 - widgetBgTransparency) * 0.0048)})`,
                    }}
                  />
                </>
              ) : (
                <div className="absolute inset-0 bg-gradient-to-br from-slate-800 via-slate-900 to-indigo-950 flex items-center justify-center">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 inline-flex items-center gap-1.5">
                    <ImageIcon size={13} />
                    {widgetCustomBgEnabled ? 'Live Sky CSS Active on Widget' : 'Default App Theme'}
                  </span>
                </div>
              )}

              {/* Sample Progress & Row preview reflecting Theme & Transparency */}
              <div className="relative z-10 flex items-center justify-between">
                <span
                  className={`px-2 py-0.5 rounded-full text-[9px] font-black backdrop-blur-md border ${
                    isPreviewLight
                      ? 'bg-white/75 text-slate-900 border-slate-400/50'
                      : 'bg-white/15 text-white border-white/25'
                  }`}
                >
                  SoloDiary
                </span>
                <div className="flex items-center gap-1">
                  {widgetShowVoiceBtn && (
                    <span className="w-4 h-4 rounded-full bg-violet-600 text-white flex items-center justify-center">
                      <Mic size={9} />
                    </span>
                  )}
                  {widgetShowAddBtn && (
                    <span className="w-4 h-4 rounded-full bg-blue-600 text-white flex items-center justify-center">
                      <Plus size={10} />
                    </span>
                  )}
                </div>
              </div>

              <div className="relative z-10 space-y-1.5">
                <div
                  className="h-2 w-full rounded-full p-[1.5px] border"
                  style={{
                    backgroundColor: isPreviewLight
                      ? `rgba(241, 245, 249, ${cardAlpha})`
                      : `rgba(15, 23, 42, ${cardAlpha})`,
                    borderColor: isPreviewLight ? 'rgba(148,163,184,0.7)' : 'rgba(148,163,184,0.55)',
                  }}
                >
                  <div className="h-full w-3/5 rounded-full bg-gradient-to-r from-emerald-500 to-emerald-400" />
                </div>
                <div
                  className="px-2 py-1 rounded-lg border text-[9px] font-bold flex justify-between"
                  style={{
                    backgroundColor: isPreviewLight
                      ? `rgba(255, 255, 255, ${cardAlpha})`
                      : `rgba(15, 23, 42, ${cardAlpha})`,
                    borderColor: isPreviewLight ? 'rgba(203,213,225,0.7)' : 'rgba(148,163,184,0.35)',
                    color: isPreviewLight ? '#0F172A' : '#F8FAFC',
                  }}
                >
                  <span>09:30 Morning Focus</span>
                  <span className={isPreviewLight ? 'text-blue-600' : 'text-sky-400'}>+10 pts</span>
                </div>
              </div>
            </div>

            {/* Upload + Reset Photo Row */}
            <div className="flex items-center gap-2">
              <label
                htmlFor="widget-settings-bg-upload"
                className="flex-1 cursor-pointer px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black inline-flex items-center justify-center gap-1.5 shadow-sm transition-colors select-none"
              >
                <Upload size={14} />
                <span>{profileBgImage ? 'Change & Crop Image' : 'Upload & Crop Image'}</span>
              </label>

              {profileBgImage && (
                <button
                  type="button"
                  onClick={() => onUpdateProfileBgImage(null)}
                  className="px-3 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 border border-red-500/25 text-xs font-bold inline-flex items-center gap-1 transition-colors"
                  title="Remove custom background image"
                >
                  <RotateCcw size={13} />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Section B: Widget Background Toggle */}
        <div className="space-y-3">
          <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <div>
              <p className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-tight">
                Widget Custom BG
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                {widgetCustomBgEnabled
                  ? profileBgImage
                    ? 'Showing cropped image in SoloDiary Widget'
                    : 'Auto Sky CSS updates by time of day'
                  : 'Using default App Dark/Light theme'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={widgetCustomBgEnabled}
              onClick={() => onToggleWidgetCustomBg(!widgetCustomBgEnabled)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                widgetCustomBgEnabled ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                  widgetCustomBgEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Section C: Widget Contrast Theme Selector (Auto / Light / Dark) */}
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-tight">
                Widget Theme Contrast
              </p>
              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                Highlights bars &amp; cards
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'auto', label: 'Auto', icon: Sparkles },
                  { id: 'light', label: 'Light', icon: Sun },
                  { id: 'dark', label: 'Dark', icon: Moon },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChangeWidgetThemeMode(id)}
                  className={`py-2 px-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
                    widgetThemeMode === id
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Icon size={13} />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Section D: UI Transparency Control */}
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-tight">
                Widget UI Transparency
              </p>
              <span className="text-xs font-black text-blue-600 dark:text-blue-400">
                {widgetBgTransparency}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={90}
              step={5}
              value={widgetBgTransparency}
              onChange={(e) => onChangeWidgetBgTransparency(parseInt(e.target.value, 10))}
              className="w-full accent-blue-600"
            />
            <div className="flex justify-between text-[9px] font-semibold text-slate-400">
              <span>Solid Cards (0%)</span>
              <span>Balanced Glass</span>
              <span>Ultra Clear (90%)</span>
            </div>
          </div>

          {/* Section E: Quick Action Buttons (Voice & Add Entry) Hide/Unhide */}
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
            <p className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-tight">
              SoloDiary Quick Buttons
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                role="switch"
                aria-checked={widgetShowVoiceBtn}
                onClick={() => onToggleWidgetShowVoiceBtn(!widgetShowVoiceBtn)}
                className="flex items-center justify-between p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
              >
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                  <Mic size={13} className="text-violet-500" />
                  <span>Voice Fill</span>
                </span>
                <span
                  className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                    widgetShowVoiceBtn ? 'bg-violet-600' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-3 w-3 transform rounded-full bg-white shadow transition-transform ${
                      widgetShowVoiceBtn ? 'translate-x-3.5' : 'translate-x-0.5'
                    }`}
                  />
                </span>
              </button>

              <button
                type="button"
                role="switch"
                aria-checked={widgetShowAddBtn}
                onClick={() => onToggleWidgetShowAddBtn(!widgetShowAddBtn)}
                className="flex items-center justify-between p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
              >
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                  <Plus size={13} className="text-blue-500" />
                  <span>Add Entry</span>
                </span>
                <span
                  className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                    widgetShowAddBtn ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-3 w-3 transform rounded-full bg-white shadow transition-transform ${
                      widgetShowAddBtn ? 'translate-x-3.5' : 'translate-x-0.5'
                    }`}
                  />
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={handleResetAll}
            className="px-3 py-2 rounded-xl text-xs font-bold text-slate-500 hover:text-red-500 dark:text-slate-400 inline-flex items-center gap-1.5 transition-colors"
          >
            <RotateCcw size={13} />
            <span>Reset All</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-xs font-black bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-md"
          >
            Done
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
