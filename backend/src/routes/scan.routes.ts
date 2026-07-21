import { Router } from 'express';
import {
  scanRepositoryPath,
  scanUploadedRepository,
} from '../controllers/scan.controller.js';

const scanRouter = Router();

scanRouter.post('/', scanUploadedRepository);
scanRouter.post('/path', scanRepositoryPath);

export default scanRouter;
