import { Router } from 'express';
import {
  analyzeRepositoryHealthPath,
  analyzeUploadedRepositoryHealth,
} from '../controllers/repositoryHealth.controller.js';

const repositoryHealthRouter = Router();

repositoryHealthRouter.post('/', analyzeUploadedRepositoryHealth);
repositoryHealthRouter.post('/path', analyzeRepositoryHealthPath);

export default repositoryHealthRouter;
