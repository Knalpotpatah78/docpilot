import { Router } from 'express';
import analyzeRouter from './analyze.routes.js';
import documentationRouter from './documentation.routes.js';
import downloadRouter from './download.routes.js';
import featuresRouter from './features.routes.js';
import uploadRouter from './upload.routes.js';
import repositoryHealthRouter from './repositoryHealth.routes.js';
import scanRouter from './scan.routes.js';

const apiRouter = Router();

apiRouter.use('/upload', uploadRouter);
apiRouter.use('/scan', scanRouter);
apiRouter.use('/features', featuresRouter);
apiRouter.use('/documentation', documentationRouter);
apiRouter.use('/analyze', analyzeRouter);
apiRouter.use('/download', downloadRouter);
apiRouter.use('/repository-health', repositoryHealthRouter);

export default apiRouter;
