import { Router } from 'express';
import {
  downloadPdf,
  downloadReadme,
} from '../controllers/download.controller.js';

const downloadRouter = Router();

downloadRouter.get('/readme', downloadReadme);
downloadRouter.get('/pdf', downloadPdf);

export default downloadRouter;
