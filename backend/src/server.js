import { env } from './config/env.js';
import { initDatabase } from './database/db.js';
import { seedDatabaseIfEmpty } from './database/seed.js';
import { createApp } from './app.js';

async function bootstrap() {
  initDatabase();
  await seedDatabaseIfEmpty();

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`========================================================`);
    console.log(`  The Lost & Found Detective Backend`);
    console.log(`  Listening on http://localhost:${env.port}`);
    console.log(`  Gemini AI Mode: ${env.geminiApiKey ? 'Configured' : 'Fallback Metadata Mode'}`);
    console.log(`========================================================`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
