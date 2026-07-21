import { Router } from 'express';
import { uploadFile } from '../controllers/upload.controller.js';
import { upload } from '../middleware/upload.js';

const uploadRouter = Router();

uploadRouter.post('/', upload.single('file'), uploadFile);

export default uploadRouter;
