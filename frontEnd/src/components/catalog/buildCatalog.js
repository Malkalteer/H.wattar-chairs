// يحوّل بيانات الموقع إلى قائمة صفحات الكتالوج بالترتيب:
// غلاف ← من نحن ← فهرس ← (فاصل صنف ← صفحات كاملة للمميزة ← شبكات 4 منتجات) ← غلاف أخير
export const GRID_SIZE = 4;

export const catalogConfig = (settings = {}) => settings.catalog || {};

export const productCode = (product) => `WC-${String(product._id || '').slice(-5).toUpperCase()}`;

export function groupProducts({ settings, products = [], categories = [] }) {
  const config = catalogConfig(settings);
  const excluded = new Set(config.excluded || []);
  const included = products.filter((p) => !excluded.has(p._id));
  const mainNames = categories.filter((c) => !c.parent).map((c) => c.name);
  const customOrder = Array.isArray(config.categories);
  const order = customOrder ? config.categories : mainNames;

  const groups = order
    .map((name) => ({ name, products: included.filter((p) => p.category === name) }))
    .filter((g) => g.products.length);

  // بدون ترتيب مخصص: المنتجات التي لا يطابق صنفها أي صنف رئيسي تُجمع في آخر الكتالوج
  if (!customOrder) {
    const rest = included.filter((p) => !order.includes(p.category));
    const names = [...new Set(rest.map((p) => p.category || 'منتجات أخرى'))];
    names.forEach((name) => groups.push({ name, products: rest.filter((p) => (p.category || 'منتجات أخرى') === name) }));
  }
  return groups;
}

export const fullPageSet = (settings, products) => {
  const config = catalogConfig(settings);
  return new Set(Array.isArray(config.fullPage) ? config.fullPage : products.filter((p) => p.featured).map((p) => p._id));
};

export function buildCatalog({ settings, products = [], categories = [], padToFour = false }) {
  const groups = groupProducts({ settings, products, categories });
  const full = fullPageSet(settings, products);
  const pages = [{ type: 'cover' }, { type: 'about' }, { type: 'toc' }];
  const toc = [];

  groups.forEach((group, gi) => {
    const featured = group.products.filter((p) => full.has(p._id));
    const others = group.products.filter((p) => !full.has(p._id));
    const hero = featured[0] || group.products[0];
    toc.push({ name: group.name, count: group.products.length, page: pages.length + 1, index: gi + 1 });
    pages.push({ type: 'divider', name: group.name, count: group.products.length, index: gi + 1, image: hero?.images?.[0] });
    featured.forEach((product) => pages.push({ type: 'product', product, category: group.name }));
    for (let i = 0; i < others.length; i += GRID_SIZE) {
      pages.push({ type: 'grid', products: others.slice(i, i + GRID_SIZE), category: group.name });
    }
  });

  // المطابع تجمع الكتيّب بمضاعفات 4 صفحات: نكمل بصفحات ملاحظات قبل الغلاف الأخير
  if (padToFour) {
    while ((pages.length + 1) % 4 !== 0) pages.push({ type: 'notes' });
  }
  pages.push({ type: 'back' });

  return {
    pages: pages.map((page, i) => ({ ...page, number: i + 1 })),
    toc,
    productCount: groups.reduce((n, g) => n + g.products.length, 0),
  };
}
