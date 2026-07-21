import app from './app.js';
import { env } from './config/env.js';
import { ensureAppDirectories } from './config/paths.js';

const start = async (): Promise<void> => {
  await ensureAppDirectories();

  const server = app.listen(env.port, () => {
    console.log(`Server running in ${env.nodeEnv} mode on port ${env.port}`);
  });

  const shutdown = (signal: string): void => {
    console.log(`${signal} received. Shutting down gracefully...`);
    server.close(() => {
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  process.on('unhandledRejection', (reason) => {
    // Log and keep serving — AI / request failures must not take down the process.
    console.error('Unhandled Rejection:', reason);
  });
};

void start().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
