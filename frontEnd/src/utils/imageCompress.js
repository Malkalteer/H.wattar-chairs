// تحويل أي صورة يقرؤها المتصفح إلى JPEG مصغّر باسم وامتداد صحيحين.
// يحل مشكلة صور الجوال التي تصل بلا امتداد أو بنوع غير معروف، ويخفف حجم الرفع.
const loadImage = (file) => new Promise((resolve, reject) => {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
  img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('decode')); };
  img.src = url;
});

const baseName = (name = '') => (name.replace(/\.[^./\\]+$/, '') || 'image').slice(0, 80);

export async function compressImage(file, { maxEdge = 1600, quality = 0.85 } = {}) {
  let img;
  try {
    img = await loadImage(file);
  } catch {
    const heic = /heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name);
    throw new Error(heic
      ? `الصورة "${file.name}" بصيغة HEIC. غيّر إعداد الكاميرا إلى JPG أو حوّلها أولًا.`
      : `تعذرت قراءة "${file.name}". استخدم JPG أو PNG أو WEBP.`);
  }
  const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff'; // خلفية بيضاء لصور PNG الشفافة
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
  if (!blob) throw new Error(`تعذر تجهيز "${file.name}".`);
  return new File([blob], `${baseName(file.name)}.jpg`, { type: 'image/jpeg' });
}

export async function compressImages(files, options, onProgress) {
  const out = [];
  for (const file of files) {
    out.push(await compressImage(file, options));
    onProgress?.(out.length, files.length);
  }
  return out;
}
