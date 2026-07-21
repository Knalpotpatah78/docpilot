import { Router } from 'express';
import {
  scanFeaturesPath,
  scanUploadedFeatures,
} from '../controllers/features.controller.js';

const featuresRouter = Router();

featuresRouter.post('/', scanUploadedFeatures);
featuresRouter.post('/path', scanFeaturesPath);

export default featuresRouter;
