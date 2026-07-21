import { Router } from 'express';
import {
  analyzeRepositoryPath,
  analyzeUploadedRepository,
  downloadDocumentationPdf,
} from '../controllers/analyze.controller.js';

const analyzeRouter = Router();

analyzeRouter.post('/', analyzeUploadedRepository);
analyzeRouter.post('/path', analyzeRepositoryPath);
analyzeRouter.get('/:uploadId/pdf', downloadDocumentationPdf);

export default analyzeRouter;
