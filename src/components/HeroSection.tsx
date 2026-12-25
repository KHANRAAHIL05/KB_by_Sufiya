import {Owner} from '../Owner';
import { ArrowRight, FileText, Film, Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { HeroMediaConfig } from '../lib/catalog';

interface HeroSectionProps {
  config: HeroMediaConfig;
  onExploreCatalog: () => void;
  onOpenBespoke: () => void;
  onOpenVideoSettings: () => void;
  onOpenStoreManager: () => void;
}

export function HeroSection({
  config,
  onExploreCatalog,
  onOpenBespoke,
  onOpenVideoSettings,
  onOpenStoreManager,
}: HeroSectionProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mobileVideoRef = useRef<HTMLVideoElement | null>(null);
  const [paused, setPaused] = useState(false);
  const [videoError, setVideoError] = useState(false);

  const showVideo = config.mode === 'video' && Boolean(config.videoUrl) && !videoError;

  useEffect(() => {
    setVideoError(false);
    setPaused(false);
  }, [config.videoUrl, config.mode]);

  const togglePlayback = () => {
    const targets = [videoRef.current, mobileVideoRef.current].filter(Boolean) as HTMLVideoElement[];
    if (targets.length === 0) return;
    const shouldPlay = targets[0].paused;
    for (const el of targets) {
      if (shouldPlay) {
        el.play().catch(() => {});
      } else {
        el.pause();
      }
    }
    setPaused(!shouldPlay);
  };

  return (
    <section
      id="top"
      className="relative w-full overflow-hidden bg-[#F4EDE4]"
    >
      {/* Desktop: Light Editorial Split-Canvas showcasing the vertical bridal suit video with ZERO green shade */}
      <div className="hidden md:grid md:grid-cols-12 w-full min-h-[86vh] max-h-[900px] items-stretch">
        {/* Left Alabaster Editorial Column */}
        <div className="col-span-6 lg:col-span-6 xl:col-span-7 flex items-center bg-[#F4EDE4] relative z-10">
          <div className="w-full max-w-[760px] ml-auto pl-8 lg:pl-12 xl:pl-16 pr-10 lg:pr-14 py-28">
            <p className="animate-royal-fade text-xs tracking-[0.24em] text-[#8B5A2B] mb-4">
              {config.eyebrow}
            </p>
            <h1 className="animate-royal-fade-delay-1 font-display text-[clamp(3.1rem,5.4vw,5.1rem)] leading-[1.02] font-normal text-[#2E221B] text-balance">
              {config.headline}
            </h1>
            <p className="animate-royal-fade-delay-2 mt-5 font-display italic text-[1.45rem] lg:text-[1.7rem] leading-snug text-[#6A5A4E] max-w-md">
              {config.subtitle}
            </p>

            <div className="animate-royal-fade-delay-3 mt-9 flex flex-wrap items-center gap-6">
              <button
                type="button"
                onClick={onExploreCatalog}
                className="inline-flex items-center gap-2.5 px-7 py-3.5 text-xs tracking-[0.09em] font-medium bg-[#2E221B] text-[#FAF7F2] hover:bg-[#47342A] transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Shop Collection</span>
                <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.7} />
              </button>
              <button
                type="button"
                onClick={onOpenBespoke}
                className="royal-link text-xs tracking-[0.07em] text-[#2E221B] hover:text-[#8B5A2B] cursor-pointer whitespace-nowrap"
              >
                Bespoke Sizing
              </button>
            </div>

            {/* Subtle owner controls shortcut + PDF Guide download */}
<Owner>            <div className="animate-royal-fade-delay-3 mt-12 pt-6 border-t border-[#2E221B]/12 flex flex-wrap items-center gap-6 text-[11px] tracking-[0.08em] text-[#6A5A4E]">
              <button
                type="button"
                onClick={onOpenStoreManager}
                className="inline-flex items-center gap-1.5 hover:text-[#2E221B] transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Manage Products &amp; Stock</span>
              </button>
              <a
                href="/api/guide-pdf"
                download="KB-by-Sufiya-Store-Management-Guide.pdf"
                className="inline-flex items-center gap-1.5 text-[#8B5A2B] hover:text-[#2E221B] transition-colors whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5" strokeWidth={1.6} />
                <span>Download Store Guide (PDF)</span>
              </a>
            </div>
</Owner>
          </div>
        </div>

        {/* Right Full-Height Vertical Campaign Video Column */}
        <div className="col-span-6 lg:col-span-6 xl:col-span-5 relative overflow-hidden bg-[#EAE0D3]">
          {showVideo ? (
            <video
              ref={videoRef}
              key={config.videoUrl}
              src={config.videoUrl}
              poster={config.posterUrl}
              autoPlay
              muted
              loop
              playsInline
              onError={() => setVideoError(true)}
              className="absolute inset-0 w-full h-full object-cover object-center"
              aria-label="KB by Sufiya bridal campaign video"
            />
          ) : (
            <img
              src={config.posterUrl}
              alt="KB by Sufiya couture campaign"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-center animate-hero-settle"
            />
          )}

          {/* Soft warm champagne edge feather (NO green shade) */}
          <div
            className="absolute inset-y-0 left-0 w-24 pointer-events-none"
            style={{
              background:
                'linear-gradient(90deg, #F4EDE4 0%, rgba(244,237,228,0.45) 45%, rgba(244,237,228,0) 100%)',
            }}
            aria-hidden="true"
          />
          {config.scrimOpacity > 0.05 && (
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background: `rgba(46, 34, 27, ${Math.min(0.45, config.scrimOpacity * 0.45)})`,
              }}
              aria-hidden="true"
            />
          )}

          {/* Video controls */}
          <div className="absolute bottom-6 right-6 z-20 flex items-center gap-2">
            {showVideo && (
              <button
                type="button"
                onClick={togglePlayback}
                aria-label={paused ? 'Play background video' : 'Pause background video'}
                className="w-9 h-9 flex items-center justify-center border border-white/50 bg-[#2A1F19]/50 text-[#FAF7F2] hover:bg-[#2A1F19]/75 transition-colors cursor-pointer"
              >
                {paused ? (
                  <Play className="w-3.5 h-3.5" strokeWidth={1.7} />
                ) : (
                  <Pause className="w-3.5 h-3.5" strokeWidth={1.7} />
                )}
              </button>
            )}
<Owner>            <button
              type="button"
              onClick={onOpenVideoSettings}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-[11px] tracking-[0.08em] border border-white/55 bg-[#2A1F19]/50 text-[#FAF7F2] hover:bg-[#2A1F19]/75 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Film className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>{showVideo ? 'Change Video' : 'Add Video BG'}</span>
            </button>
</Owner>
          </div>
        </div>
      </div>

      {/* Mobile: Full-bleed portrait video fills 9:16 screen naturally with warm neutral veil */}
      <div className="md:hidden relative w-full min-h-[82vh] max-h-[820px] flex items-end">
        {showVideo ? (
          <video
            ref={mobileVideoRef}
            key={`mobile-${config.videoUrl}`}
            src={config.videoUrl}
            poster={config.mobilePosterUrl}
            autoPlay
            muted
            loop
            playsInline
            onError={() => setVideoError(true)}
            className="absolute inset-0 w-full h-full object-cover object-center"
            aria-label="KB by Sufiya mobile campaign video"
          />
        ) : (
          <img
            src={config.mobilePosterUrl}
            alt="KB by Sufiya couture portrait"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-top animate-hero-settle"
          />
        )}

        {/* Warm espresso-neutral bottom fade for crisp text (ZERO green shade) */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(35,25,20,0.34) 0%, rgba(35,25,20,0.04) 36%, rgba(35,25,20,0.52) 78%, rgba(35,25,20,0.72) 100%)',
          }}
          aria-hidden="true"
        />

        <div className="relative z-10 w-full px-5 pb-16 pt-28">
          <p className="animate-royal-fade text-[11px] tracking-[0.22em] text-[#F2E6D0] mb-2.5">
            {config.eyebrow}
          </p>
          <h1 className="animate-royal-fade-delay-1 font-display text-[2.8rem] leading-[1.03] font-normal text-[#FAF7F2]">
            {config.headline}
          </h1>
          <p className="animate-royal-fade-delay-2 mt-3 font-display italic text-xl leading-snug text-[#F5EFE4]/95 max-w-xs">
            {config.subtitle}
          </p>

          <div className="animate-royal-fade-delay-3 mt-6 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onExploreCatalog}
              className="inline-flex items-center gap-2 px-5 py-3 text-xs tracking-[0.08em] font-medium bg-[#FAF7F2] text-[#2E221B] hover:bg-[#F2ECE3] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Shop Collection</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.7} />
            </button>
            <button
              type="button"
              onClick={onOpenBespoke}
              className="royal-link text-xs tracking-[0.06em] text-[#FAF7F2] cursor-pointer whitespace-nowrap"
            >
              Bespoke Sizing
            </button>
          </div>
        </div>

        <div className="absolute bottom-4 right-4 z-20 flex items-center gap-2">
          {showVideo && (
            <button
              type="button"
              onClick={togglePlayback}
              aria-label={paused ? 'Play background video' : 'Pause background video'}
              className="w-8 h-8 flex items-center justify-center border border-white/45 bg-[#2A1F19]/55 text-[#FAF7F2] cursor-pointer"
            >
              {paused ? (
                <Play className="w-3.5 h-3.5" strokeWidth={1.7} />
              ) : (
                <Pause className="w-3.5 h-3.5" strokeWidth={1.7} />
              )}
            </button>
          )}
<Owner>          <button
            type="button"
            onClick={onOpenVideoSettings}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] tracking-[0.06em] border border-white/45 bg-[#2A1F19]/55 text-[#FAF7F2] cursor-pointer whitespace-nowrap"
          >
            <Film className="w-3.5 h-3.5" strokeWidth={1.6} />
            <span>{showVideo ? 'Video' : 'Add Video'}</span>
          </button>
</Owner>
        </div>
      </div>
    </section>
  );
}
