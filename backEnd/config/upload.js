const multer = require('multer');
const path = require('path');
const gridfs = require('./gridfs');

const ALLOWED_ORIGINAL_EXT = ['.jpg', '.jpeg', '.png', '.webp'];
const ALLOWED_MIME = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

// الملفات تُقرأ في الذاكرة أولًا (حد 3MB × 5)، ثم تُفحص، ثم تُحفظ في MongoDB فقط إن كانت صورًا حقيقية
// فحص أولي متساهل: بعض الجوالات ترسل الصورة بلا امتداد (مثل 1000365908) أو بنوع application/octet-stream.
// الحماية الفعلية في processImages التي تفحص أول بايتات الملف نفسه.
const imageFilter = (req, file, cb) => {
  const mime = (file.mimetype || '').toLowerCase();
  const ext = path.extname(file.originalname || '').toLowerCase();

  if (/^image\/(heic|heif)/.test(mime) || ['.heic', '.heif'].includes(ext)) {
    const error = new Error('صيغة HEIC غير مدعومة. غيّر إعداد الكاميرا إلى JPG أو أرسل الصورة كـ JPG.');
    error.status = 400;
    return cb(error, false);
  }

  const okType = ALLOWED_MIME.includes(mime) || mime === '' || mime === 'application/octet-stream';
  const okExt = ext === '' || ALLOWED_ORIGINAL_EXT.includes(ext);
  if (okType || okExt) return cb(null, true);

  const error = new Error('نوع الملف غير مدعوم. فقط الصور (JPG, PNG, WEBP).');
  error.status = 400;
  cb(error, false);
};

const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter: imageFilter,
  limits: { fileSize: 3 * 1024 * 1024, files: 5 },
});

// صور عرض 360° (حتى 72 لقطة؛ الواجهة تضغطها قبل الرفع)
const MAX_SPIN_FRAMES = 72;
upload.spin = multer({
  storage: multer.memoryStorage(),
  fileFilter: imageFilter,
  limits: { fileSize: 3 * 1024 * 1024, files: MAX_SPIN_FRAMES },
});
upload.MAX_SPIN_FRAMES = MAX_SPIN_FRAMES;

// يحدد النوع الحقيقي من أول بايتات الملف (وليس مما يدّعيه العميل)
const detectImageType = (buf) => {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: 'image/jpeg', ext: '.jpg' };
  if (buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: 'image/png', ext: '.png' };
  if (buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP') return { mime: 'image/webp', ext: '.webp' };
  return null;
};

// 1) يتحقق من كل الملفات  2) يحفظها في MongoDB  3) يضع file.filename ليستخدمه الكنترولر لبناء /uploads/<filename>
upload.processImages = async (req, res, next) => {
  const files = Array.isArray(req.files) ? req.files : [];
  if (!files.length) return next();

  const detected = files.map((file) => detectImageType(file.buffer));
  if (detected.some((d) => !d)) {
    return res.status(400).json({ message: 'أحد الملفات ليس صورة صالحة.' });
  }

  const saved = [];
  try {
    for (let i = 0; i < files.length; i += 1) {
      const filename = `${Date.now()}-${Math.round(Math.random() * 1e9)}${detected[i].ext}`;
      await gridfs.saveBuffer(filename, files[i].buffer, detected[i].mime);
      files[i].filename = filename;
      files[i].mimetype = detected[i].mime;
      files[i].buffer = undefined; // تحرير الذاكرة
      saved.push(filename);
    }
    next();
  } catch (error) {
    console.error('GridFS save error:', error.message);
    // تراجع: نحذف ما تم حفظه من هذا الطلب
    await Promise.all(saved.map((name) => gridfs.deleteByName(name).catch(() => {})));
    res.status(500).json({ message: 'تعذر حفظ الصور. حاول مرة أخرى.' });
  }
};

upload.detectImageType = detectImageType;

module.exports = upload;
