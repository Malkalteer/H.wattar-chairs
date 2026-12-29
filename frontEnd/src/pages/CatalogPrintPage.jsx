import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Printer } from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { mergeSiteSettings } from '../data/siteContent';
import CatalogDocument from '../components/catalog/CatalogDocument';
import { buildCatalog, catalogConfig } from '../components/catalog/buildCatalog';
import useCatalogQr from '../components/catalog/useCatalogQr';

// ينتظر تحميل كل الصور داخل المستند (مع حد أقصى للوقت حتى لا يعلق التصدير)
const waitForImages = (root, timeout = 25000) => {
  const imgs = Array.from(root?.querySelectorAll('img') || []);
  const each = imgs.map((img) => (img.complete ? Promise.resolve() : new Promise((r) => { img.onload = r; img.onerror = r; })));
  return Promise.race([Promise.all(each), new Promise((r) => setTimeout(r, timeout))]);
};

export default function CatalogPrintPage() {
  const { user, loading: authLoading } = useAuth();
  const [params, setParams] = useSearchParams();
  const printEdition = params.get('edition') === 'print';
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const docRef = useRef(null);
  const autoPrinted = useRef(false);

  useEffect(() => {
    (async () => {
      try {
        const [site, products, categories] = await Promise.all([api.get('/site'), api.get('/products'), api.get('/categories')]);
        setData({
          settings: mergeSiteSettings(site.data.settings || {}),
          products: products.data.products || [],
          categories: categories.data.categories || [],
        });
      } catch {
        setError('تعذر تحميل بيانات الكتالوج. تحقق من الاتصال ثم أعد المحاولة.');
      }
    })();
  }, []);

  const catalog = useMemo(() => (data ? buildCatalog({ ...data, padToFour: printEdition }) : null), [data, printEdition]);
  const included = useMemo(() => catalog?.pages.flatMap((p) => (p.product ? [p.product] : p.products || [])) || [], [catalog]);
  const qr = useCatalogQr(included, data ? catalogConfig(data.settings).siteUrl : '');
  const qrReady = Boolean(qr.site);

  useEffect(() => {
    if (!catalog || !qrReady) return undefined;
    let cancelled = false;
    setReady(false);
    (async () => {
      await document.fonts?.ready;
      await waitForImages(docRef.current);
      if (cancelled) return;
      setReady(true);
      if (!autoPrinted.current) {
        autoPrinted.current = true;
        setTimeout(() => window.print(), 400);
      }
    })();
    return () => { cancelled = true; };
  }, [catalog, qrReady]);

  if (!authLoading && user?.role !== 'admin') {
    return <div className="p-10 text-center text-sm text-stone-600">هذه الصفحة للمدير فقط. <Link to="/login" className="font-bold underline">تسجيل الدخول</Link></div>;
  }

  const name = data?.settings?.companyName || 'catalog';
  const size = printEdition ? '216 × 303 مم (A4 + 3 مم هامش قص)' : 'A4 (210 × 297 مم)';

  return (
    <div className="cat-print-shell min-h-screen bg-stone-200 dark:bg-stone-800" dir="rtl">
      <style>{`@page { size: ${printEdition ? '216mm 303mm' : '210mm 297mm'}; margin: 0; }`}</style>
      <title>{`${name} - ${printEdition ? 'كتالوج للمطبعة' : 'كتالوج'}`}</title>

      <div className="cat-noprint sticky top-0 z-10 border-b border-stone-300 bg-white/95 px-4 py-3 shadow-sm backdrop-blur dark:border-stone-700 dark:bg-stone-900/95">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3">
          <Link to="/admin?tab=catalog" className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"><ArrowRight size={16} /> رجوع</Link>
          <div className="flex rounded-lg bg-stone-100 p-1 text-sm dark:bg-stone-800">
            {[['digital', 'نسخة رقمية'], ['print', 'نسخة المطبعة']].map(([key, label]) => (
              <button key={key} type="button" onClick={() => { autoPrinted.current = true; setParams(key === 'print' ? { edition: 'print' } : {}); }} className={`rounded-md px-3 py-1 font-semibold ${(key === 'print') === printEdition ? 'bg-white text-stone-900 shadow-sm dark:bg-stone-700 dark:text-white' : 'text-stone-500'}`}>{label}</button>
            ))}
          </div>
          <span className="text-xs text-stone-500">{catalog ? `${catalog.pages.length} صفحة · ${size}` : 'جارٍ التجهيز...'}</span>
          <button type="button" disabled={!ready} onClick={() => window.print()} className="mr-auto inline-flex items-center gap-2 rounded-lg bg-brand-700 px-4 py-2 text-sm font-bold text-white shadow hover:bg-brand-800 disabled:opacity-50">
            <Printer size={16} /> {ready ? 'حفظ PDF / طباعة' : 'جارٍ تحميل الصور...'}
          </button>
        </div>
        <p className="mx-auto mt-2 max-w-5xl text-xs leading-6 text-stone-600 dark:text-stone-300">
          في نافذة الطباعة اختر: <b>الوجهة: حفظ كـ PDF</b> · <b>الهوامش: بلا (None)</b> · فعّل <b>رسومات الخلفية (Background graphics)</b> · أوقف <b>الرؤوس والتذييلات</b>. يفضّل Google Chrome على الكمبيوتر.
          {printEdition && ' نسخة المطبعة فيها 3 مم زيادة حول كل صفحة تُقص بعد الطباعة، وعدد صفحاتها من مضاعفات 4 لتُجمع ككتيّب.'}
        </p>
      </div>

      {error && <p className="cat-noprint p-10 text-center text-sm text-red-600">{error}</p>}
      {catalog && (
        <div ref={docRef}>
          <CatalogDocument settings={data.settings} catalog={catalog} qr={qr} bleed={printEdition} />
        </div>
      )}
    </div>
  );
}
