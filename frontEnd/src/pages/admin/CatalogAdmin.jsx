import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, BookOpen, Download, ExternalLink, FileUp, ImagePlus, Plus, Printer, Save, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/axios';
import { mergeSiteSettings } from '../../data/siteContent';
import { imageUrl } from '../../utils/format';
import CatalogDocument from '../../components/catalog/CatalogDocument';
import { buildCatalog, fullPageSet, groupProducts } from '../../components/catalog/buildCatalog';
import useCatalogQr from '../../components/catalog/useCatalogQr';
import { Button, Card, Field, PageHeader, Skeleton, errorMessage, inputClass, useConfirm } from './adminUi';

const formatSize = (bytes = 0) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

// يحوّل إعدادات الكتالوج المحفوظة إلى مسودة كاملة (بقيم صريحة) قابلة للتعديل
function toDraft(settings, products, categories) {
  const c = settings.catalog || {};
  return {
    title: c.title || 'كتالوج المنتجات',
    subtitle: c.subtitle || '',
    intro: c.intro || '',
    siteUrl: c.siteUrl || window.location.origin,
    logo: c.logo || '',
    coverImage: c.coverImage || '',
    aboutImage: c.aboutImage || '',
    stats: c.stats?.length ? c.stats : [{ value: '', label: 'سنوات خبرة' }, { value: '', label: 'مشروع منفّذ' }],
    categories: groupProducts({ settings: { catalog: { ...c, excluded: [] } }, products, categories }).map((g) => g.name),
    excluded: c.excluded || [],
    fullPage: [...fullPageSet(settings, products)],
  };
}

function ImagePicker({ label, value, onChange, images }) {
  return (
    <Field label={label} hint="«تلقائي» يختار صورة من المنتجات المميزة.">
      <div className="flex max-h-44 flex-wrap gap-2 overflow-y-auto rounded-xl border border-stone-200 p-2 dark:border-stone-800">
        <button type="button" onClick={() => onChange('')} className={`flex h-16 w-16 items-center justify-center rounded-lg border-2 text-[11px] font-semibold ${!value ? 'border-brand-600 bg-brand-50 text-brand-800 dark:bg-brand-900/30 dark:text-brand-100' : 'border-dashed border-stone-300 text-stone-500 dark:border-stone-700'}`}>تلقائي</button>
        {images.map((src) => (
          <button key={src} type="button" onClick={() => onChange(src)} className={`h-16 w-16 overflow-hidden rounded-lg border-2 ${value === src ? 'border-brand-600 ring-2 ring-brand-500/30' : 'border-transparent opacity-80 hover:opacity-100'}`}>
            <img src={imageUrl(src)} alt="" className="h-full w-full object-cover" loading="lazy" />
          </button>
        ))}
      </div>
    </Field>
  );
}

export default function CatalogAdmin({ onSettingsSaved }) {
  const confirm = useConfirm();
  const [settings, setSettings] = useState(null);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [draft, setDraft] = useState(null);
  const [saved, setSaved] = useState('');
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState('');
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(null);
  const pdfInput = useRef(null);

  useEffect(() => {
    (async () => {
      try {
        const [site, prods, cats] = await Promise.all([api.get('/site'), api.get('/products'), api.get('/categories')]);
        const s = mergeSiteSettings(site.data.settings || {});
        const p = prods.data.products || [];
        const c = cats.data.categories || [];
        const d = toDraft(s, p, c);
        setSettings(s);
        setProducts(p);
        setCategories(c);
        setDraft(d);
        setSaved(JSON.stringify(d));
      } catch (error) {
        toast.error(errorMessage(error, 'تعذر تحميل بيانات الكتالوج.'));
      }
    })();
  }, []);

  useEffect(() => {
    if (!logoFile) { setLogoPreview(''); return undefined; }
    const url = URL.createObjectURL(logoFile);
    setLogoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [logoFile]);

  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const dirty = draft && (JSON.stringify(draft) !== saved || logoFile);

  // المسودة كما ستظهر في الكتالوج (للمعاينة الحيّة)
  const previewSettings = useMemo(() => (settings && draft ? { ...settings, catalog: { ...settings.catalog, ...draft, logo: logoPreview || draft.logo } } : null), [settings, draft, logoPreview]);
  const catalog = useMemo(() => (previewSettings ? buildCatalog({ settings: previewSettings, products, categories }) : null), [previewSettings, products, categories]);
  const included = useMemo(() => catalog?.pages.flatMap((p) => (p.product ? [p.product] : p.products || [])) || [], [catalog]);
  const qr = useCatalogQr(included, draft?.siteUrl);
  const allGroups = useMemo(() => groupProducts({ settings: { catalog: { excluded: [] } }, products, categories }), [products, categories]);
  const allImages = useMemo(() => [...new Set(products.flatMap((p) => p.images || []))], [products]);
  const groups = useMemo(() => (settings && draft ? groupProducts({ settings: { catalog: { ...draft, excluded: [] } }, products, categories }) : []), [settings, draft, products, categories]);

  const save = async () => {
    setSaving(true);
    try {
      const body = new FormData();
      body.append('catalog', JSON.stringify({ ...draft, removeLogo: !draft.logo && !logoFile }));
      if (logoFile) body.append('logo', logoFile);
      const { data } = await api.put('/site/catalog', body);
      const s = mergeSiteSettings(data.settings);
      const d = toDraft(s, products, categories);
      setSettings(s);
      setDraft(d);
      setSaved(JSON.stringify(d));
      setLogoFile(null);
      onSettingsSaved?.(data.settings);
      toast.success(data.message);
      return true;
    } catch (error) {
      toast.error(errorMessage(error, 'تعذر حفظ إعدادات الكتالوج.'));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const exportPdf = async (edition) => {
    // نفتح النافذة فورًا (قبل أي انتظار) حتى لا يمنعها المتصفح
    const win = window.open('', '_blank');
    if (dirty && !(await save())) { win?.close(); return; }
    const url = `/admin/catalog/print${edition === 'print' ? '?edition=print' : ''}`;
    if (win) win.location.href = url;
    else window.location.href = url;
  };

  const publish = async (file) => {
    if (!file) return;
    if (file.size > 40 * 1048576) { toast.error('ملف الكتالوج كبير (الحد الأقصى 40 ميجابايت).'); return; }
    const body = new FormData();
    body.append('file', file);
    setPublishing(0);
    try {
      const { data } = await api.put('/site/catalog/file', body, {
        timeout: 0,
        onUploadProgress: (e) => e.total && setPublishing(Math.round((e.loaded / e.total) * 100)),
      });
      const s = mergeSiteSettings(data.settings);
      setSettings((cur) => ({ ...cur, catalog: { ...cur.catalog, ...s.catalog } }));
      onSettingsSaved?.(data.settings);
      toast.success(data.message);
    } catch (error) {
      toast.error(errorMessage(error, 'تعذر رفع الكتالوج.'));
    } finally {
      setPublishing(null);
    }
  };

  const unpublish = async () => {
    const ok = await confirm({ title: 'إيقاف نشر الكتالوج؟', message: 'سيختفي زر «تحميل الكتالوج» من الموقع ويُحذف الملف المنشور. يمكنك نشر ملف جديد في أي وقت.', confirmText: 'إيقاف النشر' });
    if (!ok) return;
    try {
      const { data } = await api.delete('/site/catalog/file');
      const s = mergeSiteSettings(data.settings);
      setSettings((cur) => ({ ...cur, catalog: { ...cur.catalog, ...s.catalog } }));
      onSettingsSaved?.(data.settings);
      toast.success(data.message);
    } catch (error) {
      toast.error(errorMessage(error, 'تعذر إيقاف النشر.'));
    }
  };

  if (!draft) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16 w-full" />
        <div className="grid gap-4 xl:grid-cols-[1fr_420px]"><Skeleton className="h-96" /><Skeleton className="h-96" /></div>
      </div>
    );
  }

  const excluded = new Set(draft.excluded);
  const full = new Set(draft.fullPage);
  const toggleIn = (key, id, on) => set({ [key]: on ? [...new Set([...draft[key], id])] : draft[key].filter((x) => x !== id) });
  const includedCats = new Set(draft.categories);
  const allCatNames = [...new Set([...draft.categories, ...allGroups.map((g) => g.name)])];
  const moveCat = (name, dir) => {
    const list = [...draft.categories];
    const i = list.indexOf(name);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    set({ categories: list });
  };
  const published = settings.catalog?.fileUrl;
  const logoSrc = logoPreview || (draft.logo ? imageUrl(draft.logo) : '');

  return (
    <div className="pb-20">
      <PageHeader
        title="كتالوج PDF"
        description="صمّم كتالوج الشركة من منتجات الموقع، صدّره PDF للطباعة، وانشره ليحمّله الزوار."
        actions={(
          <>
            <Button variant="secondary" onClick={() => exportPdf('print')}><Printer size={16} /> نسخة المطبعة</Button>
            <Button onClick={() => exportPdf('digital')}><Download size={16} /> تصدير PDF</Button>
          </>
        )}
      />

      <div className="grid items-start gap-5 xl:grid-cols-[1fr_440px]">
        <div className="space-y-5">
          <Card title="النشر للزوار" description="بعد تصدير النسخة الرقمية ارفع الملف هنا ليظهر زر «تحميل الكتالوج» في الموقع.">
            {published ? (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:bg-emerald-900/20 dark:text-emerald-200">
                <span><b>منشور</b> · <span dir="ltr">{formatSize(settings.catalog.fileSize)}</span> · {new Date(settings.catalog.publishedAt).toLocaleDateString('ar', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                <span className="flex gap-1">
                  <a href={`${imageUrl(published)}?name=${encodeURIComponent(settings.companyName + ' - كتالوج')}`} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold hover:bg-emerald-100 dark:hover:bg-emerald-900/40"><ExternalLink size={13} /> تحميل</a>
                  <Button variant="danger-ghost" size="sm" onClick={unpublish}><Trash2 size={13} /> إيقاف النشر</Button>
                </span>
              </div>
            ) : (
              <p className="mb-4 rounded-xl bg-stone-50 px-4 py-3 text-sm text-stone-600 dark:bg-stone-950/40 dark:text-stone-300">لم يُنشر كتالوج بعد. الزوار لا يرون زر التحميل حاليًا.</p>
            )}
            <ol className="mb-4 space-y-1.5 text-xs leading-6 text-stone-600 dark:text-stone-300">
              <li><b>1.</b> اضغط «تصدير PDF» واحفظ الملف على جهازك (يفضّل Chrome على الكمبيوتر).</li>
              <li><b>2.</b> افتحه وتأكد أن كل الصفحات سليمة.</li>
              <li><b>3.</b> ارفعه من الزر أدناه، فيُستبدل أي كتالوج منشور سابقًا.</li>
            </ol>
            <input ref={pdfInput} type="file" accept="application/pdf,.pdf" className="sr-only" onChange={(e) => { publish(e.target.files?.[0]); e.target.value = ''; }} />
            <Button variant="secondary" disabled={publishing !== null} onClick={() => pdfInput.current?.click()}>
              <FileUp size={16} /> {publishing !== null ? `جارٍ الرفع ${publishing}٪` : published ? 'رفع نسخة جديدة' : 'رفع ملف PDF ونشره'}
            </Button>
          </Card>

          <Card title="الغلاف والتعريف">
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-stone-200 bg-white dark:border-stone-700">
                  {logoSrc ? <img src={logoSrc} alt="" className="h-full w-full object-contain p-1.5" /> : <span className="text-2xl font-black text-brand-800">{(settings.companyName || 'W')[0]}</span>}
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-stone-800 dark:text-stone-100">شعار الشركة</p>
                  <p className="text-[11px] text-stone-500">PNG بخلفية شفافة أو بيضاء، مربّع، 1000px على الأقل للطباعة.</p>
                  <div className="flex gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-800 hover:bg-brand-100 dark:bg-brand-900/30 dark:text-brand-100">
                      <ImagePlus size={14} /> {logoSrc ? 'تغيير' : 'رفع الشعار'}
                      <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f && f.size > 3 * 1048576) toast.error('حجم الشعار أكبر من 3MB.'); else if (f) setLogoFile(f); e.target.value = ''; }} />
                    </label>
                    {logoSrc && <Button variant="ghost" size="sm" onClick={() => { setLogoFile(null); set({ logo: '' }); }}><X size={13} /> إزالة</Button>}
                  </div>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="عنوان الكتالوج"><input value={draft.title} maxLength={80} onChange={(e) => set({ title: e.target.value })} className={inputClass} /></Field>
                <Field label="العنوان الفرعي (على الغلاف)"><input value={draft.subtitle} maxLength={160} onChange={(e) => set({ subtitle: e.target.value })} placeholder="مجموعة مختارة من تصاميمنا" className={inputClass} /></Field>
              </div>
              <Field label="نص «من نحن»" hint="اتركه فارغًا لاستخدام نبذة الموقع. افصل الفقرات بسطر جديد.">
                <textarea rows={6} maxLength={2500} value={draft.intro} onChange={(e) => set({ intro: e.target.value })} placeholder={settings.aboutText} className={inputClass} />
              </Field>
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">أرقام مميزة (حتى 4)</span>
                  {draft.stats.length < 4 && <Button variant="ghost" size="sm" onClick={() => set({ stats: [...draft.stats, { value: '', label: '' }] })}><Plus size={13} /> رقم</Button>}
                </div>
                <div className="space-y-2">
                  {draft.stats.map((st, i) => (
                    <div key={i} className="flex gap-2">
                      <input value={st.value} maxLength={20} placeholder="+15" onChange={(e) => set({ stats: draft.stats.map((x, k) => (k === i ? { ...x, value: e.target.value } : x)) })} className={`${inputClass} w-28`} dir="ltr" />
                      <input value={st.label} maxLength={40} placeholder="سنة خبرة" onChange={(e) => set({ stats: draft.stats.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)) })} className={inputClass} />
                      <Button variant="danger-ghost" size="icon" aria-label="حذف" onClick={() => set({ stats: draft.stats.filter((_, k) => k !== i) })}><Trash2 size={15} /></Button>
                    </div>
                  ))}
                </div>
              </div>
              <Field label="رابط الموقع في رموز QR" hint="الرموز في الكتالوج تفتح صفحات المنتجات على هذا الرابط.">
                <input value={draft.siteUrl} onChange={(e) => set({ siteUrl: e.target.value.trim() })} className={inputClass} dir="ltr" />
              </Field>
            </div>
          </Card>

          <Card title="الصور الكبيرة">
            <div className="space-y-4">
              <ImagePicker label="صورة الغلاف" value={draft.coverImage} onChange={(v) => set({ coverImage: v })} images={allImages} />
              <ImagePicker label="صورة صفحة «من نحن»" value={draft.aboutImage} onChange={(v) => set({ aboutImage: v })} images={allImages} />
            </div>
          </Card>

          <Card title="الأصناف والترتيب" description="اختر الأصناف الظاهرة ورتّبها كما ستظهر في الكتالوج.">
            <div className="divide-y divide-stone-100 dark:divide-stone-800">
              {allCatNames.map((name) => {
                const on = includedCats.has(name);
                const count = allGroups.find((g) => g.name === name)?.products.length || 0;
                return (
                  <div key={name} className="flex items-center gap-3 py-2.5">
                    <input type="checkbox" checked={on} onChange={(e) => set({ categories: e.target.checked ? [...draft.categories, name] : draft.categories.filter((x) => x !== name) })} className="h-4 w-4 accent-[rgb(var(--c-brand-700))]" aria-label={name} />
                    <span className={`flex-1 text-sm font-semibold ${on ? 'text-stone-900 dark:text-stone-100' : 'text-stone-400'}`}>{name}</span>
                    <span className="text-xs text-stone-500">{count} منتج</span>
                    <Button variant="ghost" size="icon" aria-label="أعلى" disabled={!on} onClick={() => moveCat(name, -1)}><ArrowUp size={14} /></Button>
                    <Button variant="ghost" size="icon" aria-label="أسفل" disabled={!on} onClick={() => moveCat(name, 1)}><ArrowDown size={14} /></Button>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card title="المنتجات" description="أزل منتجًا من الكتالوج، أو امنحه صفحة كاملة (البقية تُعرض 4 في كل صفحة).">
            <div className="space-y-5">
              {groups.filter((g) => includedCats.has(g.name)).map((group) => (
                <div key={group.name}>
                  <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-stone-400">{group.name}</h4>
                  <div className="divide-y divide-stone-100 rounded-xl border border-stone-200 dark:divide-stone-800 dark:border-stone-800">
                    {group.products.map((p) => {
                      const on = !excluded.has(p._id);
                      return (
                        <div key={p._id} className={`flex items-center gap-3 px-3 py-2 ${on ? '' : 'opacity-50'}`}>
                          <input type="checkbox" checked={on} onChange={(e) => toggleIn('excluded', p._id, !e.target.checked)} className="h-4 w-4 accent-[rgb(var(--c-brand-700))]" aria-label={`إظهار ${p.name}`} />
                          <img src={imageUrl(p.images?.[0])} alt="" className="h-10 w-10 rounded-lg object-cover" loading="lazy" />
                          <span className="min-w-0 flex-1 truncate text-sm font-medium text-stone-800 dark:text-stone-100">{p.name}</span>
                          <button type="button" disabled={!on} onClick={() => toggleIn('fullPage', p._id, !full.has(p._id))} className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${full.has(p._id) ? 'bg-accent text-accent-fg' : 'bg-stone-100 text-stone-500 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300'}`}>
                            {full.has(p._id) ? 'صفحة كاملة' : 'في شبكة'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
              {!groups.length && <p className="text-sm text-stone-500">لا توجد منتجات بعد. أضف منتجات من صفحة المنتجات.</p>}
            </div>
          </Card>
        </div>

        <div className="xl:sticky xl:top-20">
          <Card title="معاينة حيّة" description={catalog ? `${catalog.pages.length} صفحة · ${catalog.productCount} منتج` : ''} actions={<BookOpen size={18} className="text-stone-400" />}>
            <div className="max-h-[70vh] overflow-y-auto rounded-xl bg-stone-100 p-2 dark:bg-stone-950" dir="rtl">
              {catalog && <CatalogDocument settings={previewSettings} catalog={catalog} qr={qr} variant="thumbs" />}
            </div>
          </Card>
        </div>
      </div>

      {dirty && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-white/95 px-4 py-3 shadow-[0_-8px_24px_rgb(0_0_0/0.06)] backdrop-blur dark:border-stone-800 dark:bg-stone-900/95 lg:right-64">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <span className="text-sm text-stone-600 dark:text-stone-300">لديك تعديلات غير محفوظة على الكتالوج.</span>
            <Button onClick={save} disabled={saving}><Save size={16} /> {saving ? 'جارٍ الحفظ...' : 'حفظ'}</Button>
          </div>
        </div>
      )}
    </div>
  );
}
