import { Router } from 'express';
import {
  createFoundItem,
  createLostItem,
  getItemDetail,
  getPublicShowcase,
  listFoundItems,
  listLostItems,
} from '../controllers/itemController.js';
import { authenticate, optionalAuth } from '../middleware/auth.js';
import { uploadImage } from '../middleware/upload.js';
import { foundItemSchema, lostItemSchema, validateBody } from '../models/validators.js';

const router = Router();

router.get('/public/recent', getPublicShowcase);
router.get('/lost', optionalAuth, listLostItems);
router.get('/found', optionalAuth, listFoundItems);
router.get('/:type/:id', optionalAuth, getItemDetail);

router.post('/lost', authenticate, uploadImage.single('image'), validateBody(lostItemSchema), createLostItem);
router.post('/found', authenticate, uploadImage.single('image'), validateBody(foundItemSchema), createFoundItem);

export default router;
