// لوحات ألوان الموقع (القيم في src/styles/palettes.css)
export const PALETTES = {
  classic: {
    label: 'الألوان الأصلية',
    description: 'بني دافئ مع رمادي هادئ',
    swatches: ['#f5f5f4', '#5f3426', '#d9b779'],
  },
  olive: {
    label: 'بيج وزيتي',
    description: 'بيج 60٪ · زيتي 30٪ · برتقالي 10٪',
    swatches: ['#E3D8C5', '#4B5A3C', '#FF8F3A'],
  },
};

const STORAGE_KEY = 'palette';

export const normalizePalette = (name) => (PALETTES[name] ? name : 'classic');

// يطبّق اللوحة فورًا ويحفظها محليًا حتى تُطبَّق قبل رسم الصفحة في الزيارة التالية (انظر index.html)
export const applyPalette = (name) => {
  const palette = normalizePalette(name);
  document.documentElement.dataset.palette = palette;
  try {
    localStorage.setItem(STORAGE_KEY, palette);
  } catch {
    // التخزين غير متاح
  }
};
