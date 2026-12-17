import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { TECH_AVISHKAR_SLIDES } from '../data/pitchDeckData.ts';

export function PitchDeckView() {
  const [slideIndex, setSlideIndex] = useState(0);
  const [presentMode, setPresentMode] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const total = TECH_AVISHKAR_SLIDES.length;
  const slide = TECH_AVISHKAR_SLIDES[slideIndex];

  const handleDownloadPptx = async () => {
    setDownloading(true);
    try {
      const response = await fetch('/api/pitch/download');
      if (!response.ok) throw new Error('Download failed');
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'EDUVERSE_Tech_Avishkar_3.0_Phase_1.pptx';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('PPTX download error:', err);
    } finally {
      setDownloading(false);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') {
        setSlideIndex((i) => Math.min(total - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        setSlideIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'Escape' && presentMode) {
        setPresentMode(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [total, presentMode]);

  return (
    <div
      className={
        presentMode
          ? 'fixed inset-0 z-50 bg-slate-950 p-4 sm:p-8 flex flex-col justify-between'
          : 'max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6'
      }
    >
      {/* Top Toolbar */}
      <div className="animate-win-popup flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {!presentMode && (
            <Link
              to="/path"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to App</span>
            </Link>
          )}
          <div>
            <h1
              className={`font-display text-lg sm:text-xl font-extrabold ${
                presentMode ? 'text-white' : 'text-slate-900 dark:text-white'
              }`}
            >
              Tech Avishkar 3.0 · Phase 1 &amp; Evaluation 1 Deck
            </h1>
            <p className={`text-xs ${presentMode ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'}`}>
              Slide {slide.slideNumber} of {total} · Use Left/Right arrow keys to navigate
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleDownloadPptx}
            disabled={downloading}
            className="tactile-btn fluent-reveal inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-[0_8px_20px_rgba(5,150,105,0.34)] whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            <Download className="w-4 h-4" />
            <span>{downloading ? 'Preparing .PPTX...' : 'Download .PPTX'}</span>
          </button>

          <button
            type="button"
            onClick={() => setPresentMode((v) => !v)}
            className="tactile-btn fluent-reveal inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-[0_8px_20px_rgba(37,99,235,0.34)] cursor-pointer whitespace-nowrap"
          >
            {presentMode ? (
              <>
                <Minimize2 className="w-4 h-4" />
                <span>Exit Present</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-4 h-4" />
                <span>Present Fullscreen</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* 16:9 Interactive Slide Stage */}
      <div
        className={`w-full rounded-3xl liquid-glass overflow-hidden flex flex-col justify-between ${
          presentMode ? 'flex-1 max-w-6xl mx-auto w-full' : 'min-h-[480px]'
        }`}
      >
        <div className="h-2 bg-gradient-to-r from-blue-600 via-sky-500 to-indigo-500 w-full" />

        <div className="flex-1 p-6 sm:p-10 flex flex-col justify-center">
          <p className="text-xs font-bold text-blue-600 dark:text-sky-400 tracking-wide">
            {slide.kicker}
          </p>

          {slide.layout === 'hero' ? (
            <div className="mt-4 grid md:grid-cols-12 gap-8 items-center">
              <div className="md:col-span-8 space-y-4">
                <h2 className="font-display text-4xl sm:text-6xl font-extrabold text-slate-900 dark:text-white">
                  {slide.title}
                </h2>
                <p className="text-xl sm:text-2xl font-bold text-blue-600 dark:text-sky-400">
                  &ldquo;{slide.subtitle}&rdquo;
                </p>
                <ul className="space-y-2.5 pt-2 text-sm sm:text-base text-slate-700 dark:text-slate-300 list-disc pl-5">
                  {slide.bullets?.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              </div>
              <div className="md:col-span-4 flex justify-center">
                <img
                  src="/src/assets/images/eduverse_scholar_mascot_1797490813257.jpg"
                  alt="EDUVERSE Scholar Mascot"
                  referrerPolicy="no-referrer"
                  className="w-48 h-48 sm:w-56 sm:h-56 rounded-3xl border border-white/30 object-cover shadow-lg"
                />
              </div>
            </div>
          ) : (
            <div className="mt-2 space-y-6">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
                  {slide.title}
                </h2>
                {slide.subtitle && (
                  <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-1.5">
                    {slide.subtitle}
                  </p>
                )}
              </div>

              {slide.layout === 'two-column' && slide.leftColumn && slide.rightColumn && (
                <div className="grid md:grid-cols-2 gap-6">
                  <div className="fluent-reveal p-5 rounded-2xl liquid-glass-subtle space-y-3">
                    <h3 className="font-display font-bold text-blue-700 dark:text-sky-400">
                      {slide.leftColumn.heading}
                    </h3>
                    <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300 list-disc pl-4">
                      {slide.leftColumn.items.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="fluent-reveal p-5 rounded-2xl liquid-glass-subtle space-y-3">
                    <h3 className="font-display font-bold text-emerald-700 dark:text-emerald-400">
                      {slide.rightColumn.heading}
                    </h3>
                    <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300 list-disc pl-4">
                      {slide.rightColumn.items.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {(slide.layout === 'steps' ||
                slide.layout === 'architecture' ||
                slide.layout === 'timeline' ||
                slide.layout === 'closing') &&
                slide.cards && (
                  <div
                    className={`grid gap-4 ${
                      slide.cards.length === 5
                        ? 'md:grid-cols-5'
                        : slide.cards.length === 4
                          ? 'md:grid-cols-4'
                          : 'md:grid-cols-3'
                    }`}
                  >
                    {slide.cards.map((c) => (
                      <div
                        key={c.title}
                        className="fluent-reveal p-4 rounded-2xl liquid-glass-subtle space-y-1.5"
                      >
                        <p className="font-mono-tabular text-xs font-bold text-blue-600 dark:text-sky-400">
                          {c.label}
                        </p>
                        <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                          {c.title}
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                          {c.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

              {(slide.layout === 'stack' || slide.layout === 'risks') && slide.rows && (
                <div className="overflow-x-auto border border-slate-200/70 dark:border-white/10 rounded-2xl">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-900 text-white text-xs">
                      <tr>
                        <th className="py-3 px-4 font-semibold w-1/3">
                          {slide.layout === 'stack' ? 'Layer' : 'Challenge / Bottleneck'}
                        </th>
                        <th className="py-3 px-4 font-semibold">
                          {slide.layout === 'stack'
                            ? 'Technologies & Services'
                            : 'Engineering Mitigation'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/60 dark:divide-white/10">
                      {slide.rows.map((r) => (
                        <tr key={r.col1} className="bg-white/40 dark:bg-white/5">
                          <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                            {r.col1}
                          </td>
                          <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{r.col2}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-6 sm:px-10 py-3 border-t border-slate-200/70 dark:border-white/10 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>EDUVERSE · Tech Avishkar 3.0 · ATME College of Engineering</span>
          <span className="font-mono-tabular font-bold">
            {slide.slideNumber} / {total}
          </span>
        </div>
      </div>

      {/* Navigation & Speaker Notes */}
      <div className="grid lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-4 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
            disabled={slideIndex === 0}
            className="tactile-btn fluent-reveal inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl liquid-glass-subtle text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Prev</span>
          </button>

          <div className="flex-1 flex items-center justify-center gap-1.5 overflow-x-auto">
            {TECH_AVISHKAR_SLIDES.map((s, idx) => (
              <button
                key={s.slideNumber}
                type="button"
                onClick={() => setSlideIndex(idx)}
                className={`w-7 h-7 rounded-xl font-mono-tabular text-xs font-bold cursor-pointer transition-all ${
                  idx === slideIndex
                    ? 'bg-blue-600 text-white shadow-[0_0_12px_rgba(37,99,235,0.45)]'
                    : 'liquid-glass-subtle text-slate-600 dark:text-slate-300'
                }`}
              >
                {s.slideNumber}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setSlideIndex((i) => Math.min(total - 1, i + 1))}
            disabled={slideIndex === total - 1}
            className="tactile-btn fluent-reveal inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl liquid-glass-subtle text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
          >
            <span>Next</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="lg:col-span-8 p-4 rounded-2xl liquid-glass text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          <span className="font-bold uppercase tracking-wide mr-2 text-blue-600 dark:text-sky-400">
            Speaker Notes:
          </span>
          {slide.speakerNotes}
        </div>
      </div>
    </div>
  );
}
