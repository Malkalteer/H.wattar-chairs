import { BookOpen } from 'lucide-react';
import { imageUrl } from '../../utils/format';
import { useSite } from '../../context/SiteContext';

// زر تحميل الكتالوج المنشور (لا يظهر إن لم ينشر المدير كتالوجًا)
export default function CatalogDownload({ siteSettings: fromProps, className = '', label = 'تحميل الكتالوج (PDF)' }) {
  const site = useSite();
  const siteSettings = fromProps || site?.siteSettings;
  const file = siteSettings?.catalog?.fileUrl;
  if (!file) return null;
  const name = `${siteSettings.companyName || 'catalog'} - كتالوج`;
  const size = siteSettings.catalog.fileSize ? ` · ${(siteSettings.catalog.fileSize / 1048576).toFixed(1)}MB` : '';
  return (
    <a href={`${imageUrl(file)}?name=${encodeURIComponent(name)}`} className={`inline-flex items-center gap-2 ${className}`} download>
      <BookOpen size={16} />
      <span>{label}<span className="opacity-70" dir="ltr">{size}</span></span>
    </a>
  );
}
