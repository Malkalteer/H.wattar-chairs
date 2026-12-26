import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Expand, Hand, Minimize, Pause, Play, ZoomIn, ZoomOut } from 'lucide-react';

// كم بكسل سحب لكل لقطة: يجعل دورة كاملة تقريبًا بعرض العارض مهما كان عدد الصور
const pxPerFrame = (width, count) => Math.max(4, (width * 0.9) / count);

/**
 * عارض 360°: صور متتابعة حول المنتج، يديرها الزائر بالسحب (ماوس أو لمس) أو بالأسهم.
 * frames: روابط الصور بالترتيب، reverse: عكس اتجاه السحب إن صُوّرت بالاتجاه المعاكس.
 */
export default function Spin360Viewer({ frames = [], reverse = false, alt = '', className = '', autoPlay = true, compact = false }) {
  const count = frames.length;
  const containerRef = useRef(null);
  const drag = useRef(null);
  const velocity = useRef(0);
  const raf = useRef(0);
  const [frame, setFrame] = useState(0);
  const [loaded, setLoaded] = useState(0);
  const [playing, setPlaying] = useState(autoPlay);
  const [interacted, setInteracted] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [origin, setOrigin] = useState('50% 50%');
  const [fullscreen, setFullscreen] = useState(false);
  const ready = loaded >= count;
  const framesKey = frames.join('|');

  // تحميل كل اللقطات مسبقًا حتى يكون الدوران سلسًا
  useEffect(() => {
    setLoaded(0);
    setFrame(0);
    let cancelled = false;
    const images = frames.map((src) => {
      const img = new Image();
      img.decoding = 'async';
      const done = () => !cancelled && setLoaded((n) => n + 1);
      img.onload = done;
      img.onerror = done;
      img.src = src;
      return img;
    });
    return () => {
      cancelled = true;
      images.forEach((img) => { img.onload = null; img.onerror = null; });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [framesKey]);

  const step = useCallback((delta) => {
    setFrame((f) => (((f + (reverse ? -delta : delta)) % count) + count) % count);
  }, [count, reverse]);

  // دوران تلقائي هادئ حتى يتفاعل الزائر
  useEffect(() => {
    if (!playing || !ready || zoom > 1 || count < 2) return undefined;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return undefined;
    const ms = Math.max(40, Math.min(140, 4000 / count));
    const id = setInterval(() => step(1), ms);
    return () => clearInterval(id);
  }, [playing, ready, zoom, count, step]);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const onPointerDown = (e) => {
    if (!ready || count < 2) return;
    cancelAnimationFrame(raf.current);
    setPlaying(false);
    setInteracted(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, acc: 0, lastX: e.clientX, lastT: performance.now(), panX: 0, panY: 0 };
  };

  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const width = containerRef.current?.clientWidth || 600;

    if (zoom > 1) {
      // عند التكبير: السحب يحرّك نقطة التكبير بدل التدوير
      const rect = containerRef.current.getBoundingClientRect();
      setOrigin(`${((e.clientX - rect.left) / rect.width) * 100}% ${((e.clientY - rect.top) / rect.height) * 100}%`);
      return;
    }

    const now = performance.now();
    velocity.current = (e.clientX - d.lastX) / Math.max(1, now - d.lastT);
    d.lastX = e.clientX;
    d.lastT = now;

    d.acc += e.clientX - d.x;
    d.x = e.clientX;
    const per = pxPerFrame(width, count);
    const frames = Math.trunc(d.acc / per);
    if (frames) {
      // السحب لليمين يدير المنتج لليمين
      step(-frames);
      d.acc -= frames * per;
    }
  };

  const onPointerUp = () => {
    if (!drag.current) return;
    drag.current = null;
    if (zoom > 1) return;
    // استمرار خفيف للحركة بعد ترك السحب (قصور ذاتي)
    let v = velocity.current * 16;
    const width = containerRef.current?.clientWidth || 600;
    const per = pxPerFrame(width, count);
    let acc = 0;
    const tick = () => {
      v *= 0.92;
      if (Math.abs(v) < 0.5) return;
      acc += v;
      const n = Math.trunc(acc / per);
      if (n) { step(-n); acc -= n * per; }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); setPlaying(false); step(1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); setPlaying(false); step(-1); }
    if (e.key === ' ') { e.preventDefault(); setPlaying((p) => !p); }
  };

  const toggleZoom = (e) => {
    if (zoom > 1) { setZoom(1); setOrigin('50% 50%'); return; }
    const rect = containerRef.current.getBoundingClientRect();
    if (e?.clientX) setOrigin(`${((e.clientX - rect.left) / rect.width) * 100}% ${((e.clientY - rect.top) / rect.height) * 100}%`);
    setPlaying(false);
    setZoom(2.2);
  };

  const toggleFullscreen = async () => {
    const el = containerRef.current?.parentElement;
    try {
      if (!document.fullscreenElement) await el?.requestFullscreen?.();
      else await document.exitFullscreen();
    } catch {
      // ملء الشاشة غير مدعوم (مثل iPhone): نكتفي بالعرض العادي
    }
  };

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  if (!count) return null;

  const progress = Math.round((loaded / count) * 100);
  const controlClass = 'flex h-9 w-9 items-center justify-center rounded-full text-stone-700 transition hover:bg-stone-900/5 dark:text-stone-200 dark:hover:bg-white/10';

  return (
    <div className={`relative select-none overflow-hidden bg-stone-100 dark:bg-stone-900 ${fullscreen ? 'flex h-screen items-center justify-center' : ''} ${className}`}>
      <div
        ref={containerRef}
        role="slider"
        tabIndex={0}
        aria-label={`عرض 360 درجة لـ ${alt}. اسحب أو استخدم الأسهم للتدوير`}
        aria-valuemin={1}
        aria-valuemax={count}
        aria-valuenow={frame + 1}
        aria-valuetext={`زاوية ${Math.round((frame / count) * 360)} درجة`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={toggleZoom}
        onKeyDown={onKeyDown}
        className={`relative h-full w-full touch-pan-y outline-none focus-visible:ring-4 focus-visible:ring-brand-500/30 ${zoom > 1 ? 'cursor-zoom-out' : ready ? 'cursor-grab active:cursor-grabbing' : 'cursor-progress'}`}
        style={{ touchAction: zoom > 1 ? 'none' : 'pan-y' }}
      >
        {/* كل اللقطات مرسومة فوق بعضها، والظاهرة فقط الحالية: تبديل فوري بلا وميض */}
        {frames.map((src, i) => (
          <img
            key={src}
            src={src}
            alt={i === frame ? alt : ''}
            draggable={false}
            className="pointer-events-none absolute inset-0 h-full w-full object-contain transition-transform duration-200"
            style={{ visibility: i === frame ? 'visible' : 'hidden', transform: `scale(${zoom})`, transformOrigin: origin }}
          />
        ))}
      </div>

      {/* شارة 360 */}
      <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-stone-900/80 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur" dir="ltr">360°</span>

      {/* تحميل */}
      {!ready && (
        <div className="pointer-events-none absolute inset-x-6 bottom-6 rounded-full bg-white/80 p-1 shadow backdrop-blur dark:bg-stone-900/80">
          <div className="h-1.5 rounded-full bg-brand-600 transition-all" style={{ width: `${progress}%` }} />
          <p className="mt-1 text-center text-[11px] text-stone-600 dark:text-stone-300">جارٍ تحميل عرض 360° · {progress}٪</p>
        </div>
      )}

      {/* تلميح السحب */}
      {ready && !interacted && (
        <div className="pointer-events-none absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full bg-stone-900/70 px-4 py-2 text-sm font-semibold text-white backdrop-blur animate-[fadeIn_.4s_ease-out]">
          <Hand size={16} /> اسحب لتدوير المنتج
        </div>
      )}

      {/* أدوات التحكم */}
      {ready && (
        <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-0.5 rounded-full border border-white/60 bg-white/85 p-1 shadow-lg backdrop-blur dark:border-white/10 dark:bg-stone-900/85" dir="ltr">
          <button type="button" className={controlClass} aria-label="تدوير لليسار" onClick={() => { setPlaying(false); setInteracted(true); step(1); }}><ChevronLeft size={18} /></button>
          <button type="button" className={controlClass} aria-label={playing ? 'إيقاف الدوران' : 'تشغيل الدوران'} onClick={() => { setInteracted(true); setZoom(1); setPlaying((p) => !p); }}>{playing ? <Pause size={16} /> : <Play size={16} />}</button>
          <button type="button" className={controlClass} aria-label="تدوير لليمين" onClick={() => { setPlaying(false); setInteracted(true); step(-1); }}><ChevronRight size={18} /></button>
          {!compact && (
            <>
              <span className="mx-1 h-5 w-px bg-stone-300 dark:bg-stone-700" />
              <button type="button" className={controlClass} aria-label={zoom > 1 ? 'تصغير' : 'تكبير'} onClick={() => toggleZoom()}>{zoom > 1 ? <ZoomOut size={16} /> : <ZoomIn size={16} />}</button>
              {document.fullscreenEnabled && (
                <button type="button" className={controlClass} aria-label={fullscreen ? 'إغلاق ملء الشاشة' : 'ملء الشاشة'} onClick={toggleFullscreen}>{fullscreen ? <Minimize size={16} /> : <Expand size={16} />}</button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
