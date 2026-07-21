import { Router } from 'express';
import { documentUploadedFeatures } from '../controllers/documentation.controller.js';

const documentationRouter = Router();

documentationRouter.post('/features', documentUploadedFeatures);

export default documentationRouter;
