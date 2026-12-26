import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Expand, Hand, Minimize, Pause, Play, ZoomIn, ZoomOut } from 'lucide-react';

// دورة كاملة = سحب بعرض العارض × هذا الرقم (أكبر = أهدأ وأدق)
const TURN_WIDTHS = 1.6;
// ثانية لكل دورة في الدوران التلقائي
const AUTO_TURN_SECONDS = 14;
// نعومة اللحاق بالإصبع (أصغر = أنعم وأبطأ)
const FOLLOW = 0.16;
// احتكاك الاستمرار بعد ترك السحب (أقرب لـ 1 = يستمر أطول)
const FRICTION = 0.94;

const mod = (n, m) => ((n % m) + m) % m;
// مزج مركّز في منتصف المسافة بين لقطتين: الصورة واضحة أغلب الوقت وتنتقل بنعومة
const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// رسم الصورة داخل اللوحة بنمط object-contain
function drawContain(ctx, img, w, h, alpha) {
  if (!img || !img.complete || !img.naturalWidth) return;
  const s = Math.min(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * s;
  const dh = img.naturalHeight * s;
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

/**
 * عارض 360°: صور متتابعة حول المنتج يديرها الزائر بالسحب.
 * الحركة مستمرة (ليست قفزًا بين الصور): كل لقطتين متجاورتين تُمزجان تدريجيًا،
 * والموضع يلحق بالإصبع بنعومة ويستمر قليلًا بعد الترك كأنه مجسم حقيقي.
 */
export default function Spin360Viewer({ frames = [], reverse = false, alt = '', className = '', autoPlay = true, compact = false }) {
  const count = frames.length;
  const wrapRef = useRef(null);
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const images = useRef([]);
  const sim = useRef({ pos: 0, target: 0, vel: 0, dragging: false, lastX: 0, lastT: 0, playing: autoPlay, dirty: true });
  const [loaded, setLoaded] = useState(0);
  const [playing, setPlaying] = useState(autoPlay);
  const [interacted, setInteracted] = useState(false);
  const [frameLabel, setFrameLabel] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [origin, setOrigin] = useState('50% 50%');
  const [fullscreen, setFullscreen] = useState(false);
  const ready = count > 0 && loaded >= count;
  const framesKey = frames.join('|');
  const dir = reverse ? -1 : 1;

  sim.current.playing = playing && ready && zoom === 1;

  // تحميل كل اللقطات مسبقًا
  useEffect(() => {
    setLoaded(0);
    let cancelled = false;
    sim.current.pos = 0;
    sim.current.target = 0;
    images.current = frames.map((src) => {
      const img = new Image();
      img.decoding = 'async';
      const done = () => {
        if (cancelled) return;
        sim.current.dirty = true;
        setLoaded((n) => n + 1);
      };
      img.onload = done;
      img.onerror = done;
      img.src = src;
      return img;
    });
    return () => {
      cancelled = true;
      images.current.forEach((img) => { img.onload = null; img.onerror = null; });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [framesKey]);

  // مقاس اللوحة حسب الحاوية ودقة الشاشة
  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return undefined;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(stage.clientWidth * dpr);
      canvas.height = Math.round(stage.clientHeight * dpr);
      sim.current.dirty = true;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(stage);
    return () => ro.disconnect();
  }, [fullscreen]);

  // حلقة الحركة والرسم
  useEffect(() => {
    if (!count) return undefined;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let prev = performance.now();
    let lastLabel = -1;

    const tick = (now) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const s = sim.current;

      if (s.playing && !s.dragging && !reduce) s.target += (count / AUTO_TURN_SECONDS) * dt;

      // استمرار بعد الترك
      if (!s.dragging && Math.abs(s.vel) > 0.25) {
        s.target += s.vel * dt;
        s.vel *= FRICTION ** (dt * 60);
      } else if (!s.dragging && !s.playing) {
        // عند التوقف: يستقر بهدوء على أقرب لقطة حقيقية (بلا صورة مزدوجة)
        s.vel = 0;
        s.target = Math.round(s.target);
      }

      // اللحاق الناعم بالهدف (مستقل عن معدل الإطارات)
      const diff = s.target - s.pos;
      if (Math.abs(diff) > 0.0005) {
        s.pos += diff * (1 - (1 - FOLLOW) ** (dt * 60));
        s.dirty = true;
      } else if (s.pos !== s.target) {
        s.pos = s.target;
        s.dirty = true;
      }

      if (s.dirty) {
        s.dirty = false;
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (ctx) {
          const p = mod(s.pos, count);
          const i0 = Math.floor(p);
          const i1 = (i0 + 1) % count;
          const f = smoothstep(0.18, 0.82, p - i0);
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.imageSmoothingQuality = 'high';
          // مزج اللقطتين المتجاورتين: يعطي دورانًا متصلًا بدل القفز
          drawContain(ctx, images.current[i0], canvas.width, canvas.height, 1);
          if (f > 0.001) drawContain(ctx, images.current[i1], canvas.width, canvas.height, f);
          ctx.globalAlpha = 1;
          const label = Math.round(p) % count;
          if (label !== lastLabel) {
            lastLabel = label;
            setFrameLabel(label);
          }
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [count]);

  const nudge = useCallback((delta) => {
    const s = sim.current;
    s.vel = 0;
    s.target = Math.round(s.target) + delta * dir;
  }, [dir]);

  const framesPerPx = () => count / ((stageRef.current?.clientWidth || 600) * TURN_WIDTHS);

  const onPointerDown = (e) => {
    if (!ready || count < 2) return;
    setPlaying(false);
    setInteracted(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const s = sim.current;
    s.dragging = true;
    s.vel = 0;
    s.lastX = e.clientX;
    s.lastT = performance.now();
    s.target = s.pos; // يبدأ من الموضع الظاهر تمامًا، بلا قفزة
  };

  const onPointerMove = (e) => {
    const s = sim.current;
    if (!s.dragging) return;

    if (zoom > 1) {
      const rect = stageRef.current.getBoundingClientRect();
      setOrigin(`${((e.clientX - rect.left) / rect.width) * 100}% ${((e.clientY - rect.top) / rect.height) * 100}%`);
      return;
    }

    const now = performance.now();
    const dx = e.clientX - s.lastX;
    // السحب لليمين يدير المنتج لليمين
    const delta = -dx * framesPerPx() * dir;
    s.target += delta;
    const dt = Math.max(8, now - s.lastT) / 1000;
    // سرعة مُنعّمة لتجنّب الدفعات العشوائية عند الترك
    s.vel = s.vel * 0.6 + (delta / dt) * 0.4;
    s.lastX = e.clientX;
    s.lastT = now;
  };

  const onPointerUp = () => {
    const s = sim.current;
    if (!s.dragging) return;
    s.dragging = false;
    // توقف الإصبع قبل الترك = لا استمرار
    if (performance.now() - s.lastT > 80) s.vel = 0;
    // حد أعلى هادئ للاستمرار
    const max = count * 0.9;
    s.vel = Math.max(-max, Math.min(max, s.vel));
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); setPlaying(false); nudge(1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); setPlaying(false); nudge(-1); }
    if (e.key === ' ') { e.preventDefault(); setPlaying((p) => !p); }
  };

  const toggleZoom = (e) => {
    if (zoom > 1) { setZoom(1); setOrigin('50% 50%'); return; }
    const rect = stageRef.current.getBoundingClientRect();
    if (e?.clientX) setOrigin(`${((e.clientX - rect.left) / rect.width) * 100}% ${((e.clientY - rect.top) / rect.height) * 100}%`);
    setPlaying(false);
    sim.current.vel = 0;
    setZoom(2.2);
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) await wrapRef.current?.requestFullscreen?.();
      else await document.exitFullscreen();
    } catch {
      // غير مدعوم (مثل iPhone)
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
    <div ref={wrapRef} className={`relative select-none overflow-hidden bg-stone-100 dark:bg-stone-900 ${fullscreen ? 'h-screen' : ''} ${className}`}>
      <div
        ref={stageRef}
        role="slider"
        tabIndex={0}
        aria-label={`عرض 360 درجة لـ ${alt}. اسحب أو استخدم الأسهم للتدوير`}
        aria-valuemin={1}
        aria-valuemax={count}
        aria-valuenow={frameLabel + 1}
        aria-valuetext={`زاوية ${Math.round((frameLabel / count) * 360)} درجة`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={toggleZoom}
        onKeyDown={onKeyDown}
        className={`relative h-full w-full outline-none focus-visible:ring-4 focus-visible:ring-brand-500/30 ${zoom > 1 ? 'cursor-zoom-out' : ready ? 'cursor-grab active:cursor-grabbing' : 'cursor-progress'}`}
        style={{ touchAction: zoom > 1 ? 'none' : 'pan-y' }}
      >
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full transition-transform duration-300 ease-out"
          style={{ transform: `scale(${zoom})`, transformOrigin: origin }}
        />
        {/* أول لقطة كصورة عادية حتى تجهز اللوحة (ولقارئات الشاشة) */}
        {!ready && <img src={frames[0]} alt={alt} draggable={false} className="pointer-events-none absolute inset-0 h-full w-full object-contain" />}
      </div>

      <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-stone-900/80 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur" dir="ltr">360°</span>

      {!ready && (
        <div className="pointer-events-none absolute inset-x-6 bottom-6 rounded-full bg-white/80 p-1 shadow backdrop-blur dark:bg-stone-900/80">
          <div className="h-1.5 rounded-full bg-brand-600 transition-all" style={{ width: `${progress}%` }} />
          <p className="mt-1 text-center text-[11px] text-stone-600 dark:text-stone-300">جارٍ تحميل عرض 360° · {progress}٪</p>
        </div>
      )}

      {ready && !interacted && (
        <div className="pointer-events-none absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full bg-stone-900/70 px-4 py-2 text-sm font-semibold text-white backdrop-blur animate-[fadeIn_.4s_ease-out]">
          <Hand size={16} /> اسحب لتدوير المنتج
        </div>
      )}

      {ready && (
        <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-0.5 rounded-full border border-white/60 bg-white/85 p-1 shadow-lg backdrop-blur dark:border-white/10 dark:bg-stone-900/85" dir="ltr">
          <button type="button" className={controlClass} aria-label="تدوير لليسار" onClick={() => { setPlaying(false); setInteracted(true); nudge(1); }}><ChevronLeft size={18} /></button>
          <button type="button" className={controlClass} aria-label={playing ? 'إيقاف الدوران' : 'تشغيل الدوران'} onClick={() => { setInteracted(true); setZoom(1); setPlaying((p) => !p); }}>{playing ? <Pause size={16} /> : <Play size={16} />}</button>
          <button type="button" className={controlClass} aria-label="تدوير لليمين" onClick={() => { setPlaying(false); setInteracted(true); nudge(-1); }}><ChevronRight size={18} /></button>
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
