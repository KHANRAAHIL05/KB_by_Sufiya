import { Film, Image as ImageIcon, RotateCcw, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { uploadHeroVideo } from '../lib/api';
import { validateHeroVideoUrl, type HeroMediaConfig } from '../lib/catalog';

interface HeroVideoModalProps {
  open: boolean;
  config: HeroMediaConfig;
  onClose: () => void;
  onSave: (partial: Partial<HeroMediaConfig>) => Promise<void>;
  onUploaded: (updated: HeroMediaConfig) => void;
}

const maxMB = import.meta.env.PROD ? 4 : 45;
const MAX_CLIENT_VIDEO_BYTES = maxMB * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['video/mp4', 'video/webm', 'video/quicktime']);

export function HeroVideoModal({
  open,
  config,
  onClose,
  onSave,
  onUploaded,
}: HeroVideoModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [mode, setMode] = useState<'image' | 'video'>(config.mode);
  const [videoUrl, setVideoUrl] = useState(config.videoUrl);
  const [eyebrow, setEyebrow] = useState(config.eyebrow);
  const [headline, setHeadline] = useState(config.headline);
  const [subtitle, setSubtitle] = useState(config.subtitle);
  const [scrimOpacity, setScrimOpacity] = useState(config.scrimOpacity);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    if (!open) return;
    setMode(config.mode);
    setVideoUrl(config.videoUrl);
    setEyebrow(config.eyebrow);
    setHeadline(config.headline);
    setSubtitle(config.subtitle);
    setScrimOpacity(config.scrimOpacity);
    setError('');
    setStatusMessage('');
  }, [open, config]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError('');
    setStatusMessage('');

    const extOk = /\.(mp4|webm|mov)$/i.test(file.name);
    if (!ALLOWED_MIME_TYPES.has(file.type) && !extOk) {
      setError('Please select an MP4, WebM, or MOV video file.');
      return;
    }

    if (file.size === 0) {
      setError('Selected video file is empty.');
      return;
    }

    if (file.size > MAX_CLIENT_VIDEO_BYTES) {
      setError(`Use a video up to ${maxMB} MB or paste a public HTTPS video link.`);
      return;
    }

    setUploading(true);
    try {
      const res = await uploadHeroVideo(file);
      setMode('video');
      setVideoUrl(res.heroMedia.videoUrl);
      setStatusMessage(`Uploaded "${res.heroMedia.videoLabel || file.name}" and activated as hero background.`);
      onUploaded(res.heroMedia);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload background video.');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setStatusMessage('');

    const trimmedUrl = videoUrl.trim();
    if (mode === 'video' && !trimmedUrl) {
      setError('Upload a video file or paste a public HTTPS video URL before enabling video mode.');
      return;
    }

    const urlCheck = validateHeroVideoUrl(trimmedUrl);
    if (!urlCheck.valid) {
      setError(urlCheck.error ?? 'Please enter a valid video URL.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        mode: mode === 'video' && urlCheck.normalized ? 'video' : 'image',
        videoUrl: urlCheck.normalized,
        eyebrow: eyebrow.trim() || config.eyebrow,
        headline: headline.trim() || config.headline,
        subtitle: subtitle.trim() || config.subtitle,
        scrimOpacity,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save hero settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleRevertToImage = async () => {
    setError('');
    setSaving(true);
    try {
      await onSave({ mode: 'image' });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to switch back to image.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#231914]/55"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hero-video-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto bg-[#FAF7F2] border border-[#2E221B]/15 shadow-2xl">
        <div className="flex items-start justify-between gap-4 px-6 sm:px-8 pt-7 pb-5 border-b border-[#2E221B]/10">
          <div>
            <p className="text-[11px] tracking-[0.22em] text-[#8B5A2B] mb-1">
              KB by Sufiya · Campaign Hero
            </p>
            <h2
              id="hero-video-title"
              className="font-display text-3xl font-normal text-[#2E221B] leading-tight"
            >
              Hero Background Video
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close hero video settings"
            className="p-2 text-[#6A5A4E] hover:text-[#2E221B] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.6} />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 sm:p-8 space-y-6">
          {/* Mode Toggle */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setMode('video')}
              className={`flex items-center justify-center gap-2 py-3 px-4 text-xs tracking-[0.06em] border transition-colors cursor-pointer ${
                mode === 'video'
                  ? 'bg-[#2E221B] text-[#FAF7F2] border-[#2E221B]'
                  : 'bg-white text-[#6A5A4E] border-[#2E221B]/18 hover:border-[#2E221B]/40'
              }`}
            >
              <Film className="w-4 h-4" strokeWidth={1.6} />
              <span>Looping Video</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('image')}
              className={`flex items-center justify-center gap-2 py-3 px-4 text-xs tracking-[0.06em] border transition-colors cursor-pointer ${
                mode === 'image'
                  ? 'bg-[#2E221B] text-[#FAF7F2] border-[#2E221B]'
                  : 'bg-white text-[#6A5A4E] border-[#2E221B]/18 hover:border-[#2E221B]/40'
              }`}
            >
              <ImageIcon className="w-4 h-4" strokeWidth={1.6} />
              <span>Editorial Still</span>
            </button>
          </div>

          {/* Local Upload */}
          <div className="p-5 bg-[#F2ECE3]/75 border border-[#2E221B]/12 space-y-3">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <p className="text-xs font-medium text-[#2E221B]">Upload Video File</p>
                <p className="text-[11px] text-[#6A5A4E] mt-0.5">
                  MP4, WebM, or MOV · up to {maxMB} MB · muted autoplay loop
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
                onChange={handleFileChange}
                className="sr-only"
                aria-label="Choose background video file"
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs tracking-[0.05em] text-[#FAF7F2] bg-[#2E221B] hover:bg-[#47342A] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" strokeWidth={1.7} />
                <span>{uploading ? 'Uploading...' : 'Choose Video'}</span>
              </button>
            </div>
            {config.videoLabel && (
              <p className="text-[11px] text-[#6A5A4E]">
                Active clip: <span className="text-[#2E221B] font-medium">{config.videoLabel}</span>
              </p>
            )}
          </div>

          {/* External Video URL */}
          <div>
            <label htmlFor="hero-video-url" className="block text-xs text-[#2E221B] font-medium mb-1.5">
              Or Paste Public HTTPS Video URL
            </label>
            <input
              id="hero-video-url"
              type="text"
              value={videoUrl}
              onChange={(e) => {
                setVideoUrl(e.target.value);
                if (e.target.value.trim()) setMode('video');
              }}
              placeholder="https://example.com/campaign.mp4"
              className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#2E221B]/18 text-[#2E221B] placeholder:text-[#847366] focus:border-[#8B5A2B] focus:outline-none"
            />
            <p className="mt-1.5 text-[11px] text-[#847366]">
              Direct .mp4 / .webm / .mov HTTPS links or uploaded atelier media paths are supported.
            </p>
          </div>

          {/* Scrim Opacity */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="hero-scrim" className="text-[#2E221B] font-medium">
                Overlay Contrast Veil
              </label>
              <span className="text-[#847366] tabular-nums">{Math.round(scrimOpacity * 100)}%</span>
            </div>
            <input
              id="hero-scrim"
              type="range"
              min={0.1}
              max={0.7}
              step={0.02}
              value={scrimOpacity}
              onChange={(e) => setScrimOpacity(Number(e.target.value))}
              className="w-full accent-[#2E221B]"
            />
          </div>

          {/* Copy fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="hero-eyebrow" className="block text-xs text-[#2E221B] font-medium mb-1.5">
                Eyebrow Line
              </label>
              <input
                id="hero-eyebrow"
                type="text"
                maxLength={80}
                value={eyebrow}
                onChange={(e) => setEyebrow(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="hero-headline" className="block text-xs text-[#2E221B] font-medium mb-1.5">
                Headline
              </label>
              <input
                id="hero-headline"
                type="text"
                maxLength={80}
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="hero-subtitle" className="block text-xs text-[#2E221B] font-medium mb-1.5">
              Subtitle
            </label>
            <input
              id="hero-subtitle"
              type="text"
              maxLength={140}
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#2E221B]/18 text-[#2E221B] focus:border-[#8B5A2B] focus:outline-none"
            />
          </div>

          {error && (
            <p role="alert" className="px-4 py-2.5 text-xs text-red-800 bg-red-50 border border-red-200">
              {error}
            </p>
          )}
          {statusMessage && (
            <p role="status" className="px-4 py-2.5 text-xs text-[#2E221B] bg-[#EFE7DC] border border-[#8B5A2B]/30">
              {statusMessage}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#2E221B]/10">
            <button
              type="button"
              disabled={saving || uploading}
              onClick={handleRevertToImage}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs text-[#6A5A4E] hover:text-[#2E221B] transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>Use Editorial Image</span>
            </button>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 text-xs text-[#6A5A4E] border border-[#2E221B]/18 hover:border-[#2E221B]/40 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || uploading}
                className="px-6 py-2.5 text-xs tracking-[0.06em] text-[#FAF7F2] bg-[#2E221B] hover:bg-[#47342A] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
              >
                {saving ? 'Saving...' : 'Save Backdrop'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
