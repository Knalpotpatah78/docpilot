import path from 'node:path';
import os from 'node:os';

process.env.NODE_ENV = 'test';
process.env.UPLOAD_DIR = path.join(os.tmpdir(), 'docpilot-test-uploads');
process.env.TEMP_DIR = path.join(os.tmpdir(), 'docpilot-test-temp');
process.env.GENERATED_DIR = path.join(os.tmpdir(), 'docpilot-test-generated');
process.env.MAX_UPLOAD_SIZE_MB = '5';
process.env.CORS_ORIGIN = 'http://localhost:3000';
