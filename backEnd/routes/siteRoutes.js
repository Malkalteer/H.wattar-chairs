const express = require('express');
const { getSiteSettings, updateSiteSettings, updateCatalog, publishCatalogFile, unpublishCatalogFile } = require('../controllers/siteController');
const { protect, admin } = require('../middleware/auth');
const upload = require('../config/upload');

const router = express.Router();

router.get('/', getSiteSettings);
router.put('/', protect, admin, upload.array('welcomeImages', 3), upload.processImages, updateSiteSettings);

router.put('/catalog', protect, admin, upload.array('logo', 1), upload.processImages, updateCatalog);
router.put('/catalog/file', protect, admin, upload.pdf.single('file'), upload.processPdf, publishCatalogFile);
router.delete('/catalog/file', protect, admin, unpublishCatalogFile);

module.exports = router;
