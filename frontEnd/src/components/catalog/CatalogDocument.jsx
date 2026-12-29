import { Clock, Globe, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { displayWhatsapp, imageUrl } from '../../utils/format';
import { catalogConfig, productCode } from './buildCatalog';
import './catalog.css';

const YEAR = new Date().getFullYear();
const pad2 = (n) => String(n).padStart(2, '0');
const paragraphs = (text = '') => text.split(/\n+/).map((t) => t.trim()).filter(Boolean);
const hostOf = (url = '') => url.replace(/^https?:\/\//, '').replace(/\/$/, '');
const productPlural = (n) => (n === 1 ? 'منتج واحد' : n === 2 ? 'منتجان' : n <= 10 ? `${n} منتجات` : `${n} منتجًا`);

// رابط تواصل اجتماعي حقيقي فقط (نتجاهل الروابط الافتراضية بلا حساب مثل https://instagram.com)
const socialHandle = (url = '') => {
  const clean = hostOf(url);
  const [, ...path] = clean.split('/');
  return path.filter(Boolean).length ? clean.replace(/^www\./, '') : '';
};

function Qr({ svg, className = '' }) {
  if (!svg) return null;
  return <div className={`cat-qr ${className}`} dangerouslySetInnerHTML={{ __html: svg }} />;
}

function Logo({ config, settings }) {
  return (
    <div className="cat-logo">
      {config.logo ? <img src={imageUrl(config.logo)} alt="" /> : <span>{(settings.companyName || 'W').trim()[0]}</span>}
    </div>
  );
}

function Footer({ settings, config, number }) {
  return (
    <div className="cat-footer">
      <span>{settings.companyName} · {config.title || 'كتالوج المنتجات'} {YEAR}</span>
      <span className="cat-num">{pad2(number)}</span>
    </div>
  );
}

function Swatches({ colors = [], max = 6 }) {
  if (!colors.length) return null;
  return (
    <div className="cat-swatches">
      {colors.slice(0, max).map((c) => (
        <span key={`${c.name}-${c.hex}`} className="cat-swatch"><i style={{ background: c.hex || '#ccc' }} />{c.name}</span>
      ))}
      {colors.length > max && <span className="cat-swatch">+{colors.length - max}</span>}
    </div>
  );
}

function CoverPage({ settings, config, cover }) {
  return (
    <section className="cat-page">
      <div className="cat-cover-img">{cover && <img src={imageUrl(cover)} alt="" />}</div>
      <div className="cat-cover-logo"><Logo config={config} settings={settings} /></div>
      <div className="cat-cover-panel">
        <div className="cat-cover-body">
          <span className="cat-kicker">{config.title || 'كتالوج المنتجات'}</span>
          <h1 className="cat-cover-name">{settings.companyName}</h1>
          <p className="cat-cover-slogan">{settings.slogan}</p>
          <div className="cat-cover-title">
            <div>
              <h2>{config.subtitle || 'مجموعة مختارة من تصاميمنا'}</h2>
              <p dir="ltr" style={{ textAlign: 'right' }}>{hostOf(config.siteUrl || window.location.origin)}</p>
            </div>
            <span className="cat-cover-year">{YEAR}</span>
          </div>
        </div>
      </div>
    </section>
  );
}

function AboutPage({ settings, config, image, number }) {
  const text = paragraphs(config.intro || settings.aboutText);
  const services = (settings.services || []).filter((s) => s?.title).slice(0, 4);
  const stats = (config.stats || []).filter((s) => s.value && s.label).slice(0, 4);
  return (
    <section className="cat-page cat-content">
      <div className="cat-safe">
        <span className="cat-kicker">من نحن</span>
        <h2 className="cat-h1">{settings.companyName}</h2>
        <div className="cat-rule" />
        <div className="cat-about-grid">
          <div className="cat-about-text">{text.map((t, i) => <p key={i}>{t}</p>)}</div>
          <div className="cat-about-img">{image && <img src={imageUrl(image)} alt="" />}</div>
        </div>
        {stats.length > 0 && (
          <div className="cat-stats" style={{ gridTemplateColumns: `repeat(${stats.length}, 1fr)` }}>
            {stats.map((s) => <div key={s.label} className="cat-stat"><b>{s.value}</b><span>{s.label}</span></div>)}
          </div>
        )}
        {services.length > 0 && (
          <div className="cat-services">
            {services.map((s) => <div key={s.title} className="cat-service"><h4>{s.title}</h4><p>{s.description}</p></div>)}
          </div>
        )}
      </div>
      <Footer settings={settings} config={config} number={number} />
    </section>
  );
}

function TocPage({ settings, config, toc, number, siteQr }) {
  return (
    <section className="cat-page cat-content">
      <div className="cat-safe">
        <span className="cat-kicker">الفهرس</span>
        <h2 className="cat-h1">المحتويات</h2>
        <div className="cat-rule" />
        <div className="cat-toc">
          {toc.map((row) => (
            <div key={row.name} className="cat-toc-row">
              <span className="n">{pad2(row.index)}</span>
              <span className="t">{row.name}</span>
              <span className="c">{productPlural(row.count)}</span>
              <span className="dots" />
              <span className="p">{pad2(row.page)}</span>
            </div>
          ))}
        </div>
        <div className="cat-note">
          <Qr svg={siteQr} className="" />
          <div>
            <b>شاهد المنتجات على موقعنا</b>
            <p>بجانب كل منتج رمز QR: امسحه بكاميرا الجوال لتشاهد صوره كاملة بعرض 360° وتطلبه أو تستفسر عنه مباشرة عبر واتساب.</p>
          </div>
        </div>
      </div>
      <Footer settings={settings} config={config} number={number} />
    </section>
  );
}

function DividerPage({ page }) {
  return (
    <section className="cat-page cat-divider">
      <div className="cat-divider-img">{page.image && <img src={imageUrl(page.image)} alt="" />}</div>
      <div className="cat-divider-body">
        <div className="cat-divider-num">{pad2(page.index)}</div>
        <h2>{page.name}</h2>
        <p>{productPlural(page.count)}</p>
      </div>
    </section>
  );
}

function Specs({ product }) {
  const rows = [
    ['المقاسات', product.specs?.dimensions],
    ['الخامات', product.specs?.materials],
    ['الأقمشة', (product.options?.fabrics || []).join('، ')],
  ].filter(([, v]) => v);
  return rows.map(([k, v]) => <dl key={k} className="cat-spec" style={{ margin: 0 }}><dt>{k}</dt><dd>{v}</dd></dl>);
}

function ProductPage({ page, settings, config, qr }) {
  const { product } = page;
  const images = product.images || [];
  const thumbs = images.slice(1, 4);
  return (
    <section className="cat-page cat-content">
      <div className="cat-safe">
        <div className="cat-header"><b>{page.category}</b><span dir="ltr">{productCode(product)}</span></div>
        <div className="cat-imgbox cat-pad cat-hero">
          {images[0] && <img src={imageUrl(images[0])} alt="" />}
          {product.spinImages?.length > 0 && <span className="cat-badge">360°</span>}
        </div>
        {thumbs.length > 0 && (
          <div className="cat-thumbs-row">
            {thumbs.map((img) => <div key={img} className="cat-imgbox"><img src={imageUrl(img)} alt="" /></div>)}
          </div>
        )}
        <div className="cat-product-body">
          <div style={{ minWidth: 0 }}>
            <span className="cat-kicker">{product.featured ? 'من مختاراتنا' : page.category}</span>
            <h2>{product.name}</h2>
            <p className="desc cat-clamp">{product.description}</p>
            {product.options?.colors?.length > 0 && (
              <div style={{ marginTop: '5mm' }}>
                <div className="cat-spec"><dt style={{ marginBottom: '2mm' }}>الألوان المتوفرة</dt></div>
                <Swatches colors={product.options.colors} max={8} />
              </div>
            )}
          </div>
          <div className="cat-specs">
            <Specs product={product} />
            <div className="cat-qr-block">
              <Qr svg={qr[product._id]} />
              <span>امسح الرمز لمشاهدة المنتج{product.spinImages?.length ? ' بعرض 360°' : ''} والطلب مباشرة</span>
            </div>
          </div>
        </div>
      </div>
      <Footer settings={settings} config={config} number={page.number} />
    </section>
  );
}

function GridPage({ page, settings, config, qr }) {
  return (
    <section className="cat-page cat-content">
      <div className="cat-safe">
        <div className="cat-header"><b>{page.category}</b><span>{settings.companyName}</span></div>
        <div className={`cat-grid ${page.products.length <= 2 ? 'cat-grid-wide' : ''} ${page.products.length === 1 ? 'cat-grid-one' : ''}`}>
          {page.products.map((product) => (
            <article key={product._id} className="cat-cell">
              <div className="cat-imgbox cat-pad">
                {product.images?.[0] && <img src={imageUrl(product.images[0])} alt="" />}
                {product.spinImages?.length > 0 && <span className="cat-badge">360°</span>}
              </div>
              <h3 className="cat-clamp">{product.name}</h3>
              <p className="desc cat-clamp">{product.description}</p>
              <div className="cat-cell-meta">
                <div className="info">
                  {product.specs?.dimensions && <span>المقاسات: <b>{product.specs.dimensions}</b></span>}
                  <Swatches colors={product.options?.colors} max={4} />
                  <span className="code">{productCode(product)}</span>
                </div>
                <Qr svg={qr[product._id]} />
              </div>
            </article>
          ))}
        </div>
      </div>
      <Footer settings={settings} config={config} number={page.number} />
    </section>
  );
}

function NotesPage({ settings, config, number }) {
  return (
    <section className="cat-page cat-content">
      <div className="cat-safe">
        <span className="cat-kicker">{settings.companyName}</span>
        <h2 className="cat-h1">ملاحظات</h2>
        <div className="cat-lines" />
      </div>
      <Footer settings={settings} config={config} number={number} />
    </section>
  );
}

function BackPage({ settings, config, siteQr }) {
  const c = settings.contact || {};
  const site = config.siteUrl || window.location.origin;
  const socials = Object.values(settings.socialLinks || {}).map(socialHandle).filter(Boolean);
  const rows = [
    [Phone, 'الهاتف', c.phone, true],
    [MessageCircle, 'واتساب', c.whatsapp && displayWhatsapp(c.whatsapp), true],
    [Mail, 'البريد', c.email, true],
    [MapPin, 'العنوان', c.address],
    [Clock, 'أوقات العمل', c.workingHours],
    [Globe, 'تابعونا', socials.join(' · '), true],
  ].filter((r) => r[2]);
  return (
    <section className="cat-page cat-back">
      <div className="cat-safe">
        <Logo config={config} settings={settings} />
        <h2>{settings.companyName}</h2>
        <div className="slogan">{settings.slogan}</div>
        <div className="cat-contacts">
          {rows.map(([Icon, label, value, ltr]) => (
            <div key={label} className="cat-contact">
              <Icon size={15} />
              <div><small>{label}</small><span dir={ltr ? 'ltr' : undefined}>{value}</span></div>
            </div>
          ))}
        </div>
        <Qr svg={siteQr} />
        <div className="visit">{hostOf(site)}</div>
      </div>
      <div className="copy">© {YEAR} {settings.companyName}</div>
    </section>
  );
}

/**
 * المستند الكامل. variant: 'print' (صفحات بالحجم الحقيقي) أو 'thumbs' (معاينة مصغّرة في لوحة التحكم).
 */
export default function CatalogDocument({ settings, catalog, qr = {}, bleed = false, variant = 'print' }) {
  const config = catalogConfig(settings);
  const { pages, toc } = catalog;
  const allProducts = pages.flatMap((p) => (p.product ? [p.product] : p.products || []));
  const firstImage = (allProducts.find((p) => p.featured) || allProducts[0])?.images?.[0];
  const cover = config.coverImage || firstImage;
  const aboutImage = config.aboutImage || allProducts.find((p) => p.images?.[0] && p.images[0] !== cover)?.images?.[0] || cover;

  return (
    <div className={`cat-doc ${bleed ? 'cat-bleed' : ''} ${variant === 'thumbs' ? 'cat-thumbs' : ''}`} dir="rtl">
      {pages.map((page) => {
        const key = `${page.type}-${page.number}`;
        switch (page.type) {
          case 'cover': return <CoverPage key={key} settings={settings} config={config} cover={cover} />;
          case 'about': return <AboutPage key={key} settings={settings} config={config} image={aboutImage} number={page.number} />;
          case 'toc': return <TocPage key={key} settings={settings} config={config} toc={toc} number={page.number} siteQr={qr.site} />;
          case 'divider': return <DividerPage key={key} page={page} />;
          case 'product': return <ProductPage key={key} page={page} settings={settings} config={config} qr={qr} />;
          case 'grid': return <GridPage key={key} page={page} settings={settings} config={config} qr={qr} />;
          case 'notes': return <NotesPage key={key} settings={settings} config={config} number={page.number} />;
          case 'back': return <BackPage key={key} settings={settings} config={config} siteQr={qr.site} />;
          default: return null;
        }
      })}
    </div>
  );
}
