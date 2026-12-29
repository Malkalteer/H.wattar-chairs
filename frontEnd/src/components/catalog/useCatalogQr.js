import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

// يولّد رموز QR (SVG) لروابط المنتجات والموقع. key: id المنتج أو 'site'
export default function useCatalogQr(products, siteUrl) {
  const [codes, setCodes] = useState({});
  const ids = products.map((p) => p._id).join(',');

  useEffect(() => {
    let cancelled = false;
    const base = (siteUrl || window.location.origin).replace(/\/+$/, '');
    const make = (text) => QRCode.toString(text, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#1b1b1b', light: '#ffffff' } });
    (async () => {
      const entries = await Promise.all([
        make(base).then((svg) => ['site', svg]),
        ...products.map((p) => make(`${base}/products/${p._id}`).then((svg) => [p._id, svg])),
      ]);
      if (!cancelled) setCodes(Object.fromEntries(entries));
    })().catch(() => {});
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids, siteUrl]);

  return codes;
}
