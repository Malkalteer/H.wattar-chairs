import { useState } from 'react';
import { Info, Rotate3d, Trash2, X } from 'lucide-react';
import Spin360Viewer from '../../components/ui/Spin360Viewer';
import { imageUrl } from '../../utils/format';
import { Button, Toggle, useObjectUrls } from './adminUi';

export const MIN_SPIN_FRAMES = 8;
export const MAX_SPIN_FRAMES = 72;
const MAX_EDGE = 1200;

// ترتيب طبيعي بالاسم: IMG_2 قبل IMG_10
const naturalSort = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });

const loadImage = (file) => new Promise((resolve, reject) => {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
  img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad image')); };
  img.src = url;
});

// تصغير وضغط داخل المتصفح: صور الجوال (5–10MB) تصبح ~150KB فيبقى الرفع سريعًا
async function compressFrame(file, quality) {
  const img = await loadImage(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff'; // خلفية بيضاء لصور PNG الشفافة
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
  if (!blob) throw new Error('compress failed');
  return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
}

export default function SpinFramesField({ files, onFiles, reverse, onReverse, current = [], onRemoveCurrent, removing }) {
  const [processing, setProcessing] = useState(null);
  const [error, setError] = useState('');
  const previews = useObjectUrls(files);
  const currentUrls = current.map((img) => imageUrl(img));
  const shown = previews.length ? previews : currentUrls;

  const pick = async (list) => {
    setError('');
    const picked = Array.from(list || []).filter((f) => /^image\/(jpeg|png|webp)$/.test(f.type)).sort(naturalSort);
    if (!picked.length) return;
    if (picked.length < MIN_SPIN_FRAMES) {
      setError(`اختر ${MIN_SPIN_FRAMES} صور على الأقل (يفضّل 24 أو 36 لدوران أنعم).`);
      return;
    }
    const selected = picked.slice(0, MAX_SPIN_FRAMES);
    if (picked.length > MAX_SPIN_FRAMES) setError(`تم أخذ أول ${MAX_SPIN_FRAMES} صورة فقط.`);
    // جودة أقل قليلًا كلما زاد العدد، ليبقى الحجم الكلي معقولًا
    const quality = selected.length > 40 ? 0.74 : 0.82;
    setProcessing({ done: 0, total: selected.length });
    try {
      const out = [];
      for (const file of selected) {
        out.push(await compressFrame(file, quality));
        setProcessing({ done: out.length, total: selected.length });
      }
      onFiles(out);
    } catch {
      setError('تعذرت قراءة إحدى الصور. تأكد أنها JPG أو PNG أو WEBP.');
    } finally {
      setProcessing(null);
    }
  };

  const totalKb = Math.round(files.reduce((sum, f) => sum + f.size, 0) / 1024);

  return (
    <div className="space-y-3">
      {shown.length > 0 ? (
        <div className="overflow-hidden rounded-xl ring-1 ring-stone-200 dark:ring-stone-700">
          <Spin360Viewer frames={shown} reverse={reverse} alt="معاينة 360" className="h-64" autoPlay compact />
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-600 dark:border-stone-800 dark:bg-stone-950/40 dark:text-stone-300">
            <span>
              {previews.length
                ? <><b>{files.length}</b> لقطة جديدة · {totalKb >= 1024 ? `${(totalKb / 1024).toFixed(1)}MB` : `${totalKb}KB`} بعد الضغط · تُحفظ مع المنتج</>
                : <><b>{current.length}</b> لقطة محفوظة حاليًا</>}
            </span>
            {previews.length > 0 ? (
              <Button variant="ghost" size="sm" onClick={() => onFiles([])}><X size={13} /> إلغاء</Button>
            ) : onRemoveCurrent && (
              <Button variant="danger-ghost" size="sm" disabled={removing} onClick={onRemoveCurrent}><Trash2 size={13} /> {removing ? 'جارٍ الحذف...' : 'حذف عرض 360°'}</Button>
            )}
          </div>
        </div>
      ) : null}

      <label
        className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-stone-300 px-4 py-6 text-center transition hover:border-brand-400 hover:bg-brand-50/30 dark:border-stone-700 dark:hover:border-brand-600 dark:hover:bg-brand-900/10"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files); }}
      >
        <Rotate3d size={22} className="text-stone-400" />
        <span className="text-sm font-semibold text-stone-700 dark:text-stone-200">
          {processing ? `جارٍ تجهيز الصور ${processing.done}/${processing.total}...` : shown.length ? 'استبدال صور 360°' : 'اختر صور الدوران (12، 24، 36...)'}
        </span>
        <span className="text-[11px] text-stone-500">من {MIN_SPIN_FRAMES} إلى {MAX_SPIN_FRAMES} صورة · تُرتّب تلقائيًا حسب اسم الملف · تُضغط قبل الرفع</span>
        <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={Boolean(processing)} className="sr-only" onChange={(e) => { pick(e.target.files); e.target.value = ''; }} />
      </label>

      {processing && (
        <div className="h-1.5 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800">
          <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${(processing.done / processing.total) * 100}%` }} />
        </div>
      )}
      {error && <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>}

      {shown.length > 0 && (
        <Toggle checked={reverse} onChange={onReverse} label="عكس اتجاه الدوران" description="فعّله إن كان المنتج يدور عكس اتجاه السحب في المعاينة أعلاه." />
      )}

      <details className="rounded-xl bg-stone-50 px-3 py-2 text-xs leading-6 text-stone-600 dark:bg-stone-950/40 dark:text-stone-300">
        <summary className="flex cursor-pointer items-center gap-1.5 font-semibold text-stone-700 dark:text-stone-200"><Info size={13} /> كيف أصوّر صور 360°؟</summary>
        <ol className="mt-2 list-decimal space-y-1 pr-5">
          <li>ثبّت الجوال على حامل في مكان واحد، على ارتفاع منتصف الكرسي تقريبًا.</li>
          <li>ضع الكرسي على قاعدة دوّارة (أو علّم الأرض بزوايا) بخلفية سادة وإضاءة ثابتة.</li>
          <li>صوّر لقطة، ثم أدر الكرسي خطوة متساوية وكرّر: 24 صورة = كل 15°، و36 صورة = كل 10°.</li>
          <li>أدر دائمًا بنفس الاتجاه، ولا تغيّر التكبير أو مكان الجوال بين اللقطات.</li>
          <li>ارفع الصور كما هي بأسمائها المتسلسلة من الكاميرا، والترتيب يتم تلقائيًا.</li>
        </ol>
      </details>
    </div>
  );
}
