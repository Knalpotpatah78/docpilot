import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const aiProviderSchema = z.enum([
  'openai',
  'openrouter',
  'gemini',
  'ollama',
]);

const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  CORS_ORIGIN: z.string().min(1).default('http://localhost:3000'),
  AI_PROVIDER: aiProviderSchema.default('openai'),
  OPENAI_API_KEY: z.string().optional().default(''),
  OPENAI_MODEL: z.string().min(1).default('gpt-4o-mini'),
  OPENROUTER_API_KEY: z.string().optional().default(''),
  OPENROUTER_MODEL: z.string().min(1).default('openai/gpt-4o-mini'),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().min(1).default('gemini-2.0-flash'),
  OLLAMA_BASE_URL: z.string().min(1).default('http://localhost:11434'),
  OLLAMA_MODEL: z.string().min(1).default('qwen2.5:3b'),
  UPLOAD_DIR: z.string().min(1).default('uploads'),
  TEMP_DIR: z.string().min(1).default('tmp'),
  GENERATED_DIR: z.string().min(1).default('generated'),
  MAX_UPLOAD_SIZE_MB: z.coerce.number().positive().default(50),
  /** When true, POST /api/scan/path and /api/analyze/path may scan host directories. */
  ALLOW_LOCAL_PATH_ENDPOINTS: z
    .enum(['true', 'false'])
    .default('true'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ');
  throw new Error(`Invalid environment configuration: ${details}`);
}

const data = parsed.data;
const rootDir = process.cwd();

const corsOrigins = data.CORS_ORIGIN.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

export const env = {
  nodeEnv: data.NODE_ENV,
  port: data.PORT,
  corsOrigin: corsOrigins.length === 1 ? corsOrigins[0]! : corsOrigins,
  aiProvider: data.AI_PROVIDER,
  openaiApiKey: data.OPENAI_API_KEY,
  openaiModel: data.OPENAI_MODEL,
  openrouterApiKey: data.OPENROUTER_API_KEY,
  openrouterModel: data.OPENROUTER_MODEL,
  geminiApiKey: data.GEMINI_API_KEY,
  geminiModel: data.GEMINI_MODEL,
  ollamaBaseUrl: data.OLLAMA_BASE_URL.replace(/\/$/, ''),
  ollamaModel: data.OLLAMA_MODEL,
  uploadDir: path.resolve(rootDir, data.UPLOAD_DIR),
  tempDir: path.resolve(rootDir, data.TEMP_DIR),
  generatedDir: path.resolve(rootDir, data.GENERATED_DIR),
  maxUploadSizeBytes: data.MAX_UPLOAD_SIZE_MB * 1024 * 1024,
  allowLocalPathEndpoints: data.ALLOW_LOCAL_PATH_ENDPOINTS === 'true',
  isProduction: data.NODE_ENV === 'production',
  isDevelopment: data.NODE_ENV !== 'production',
} as const;

export type Env = typeof env;
