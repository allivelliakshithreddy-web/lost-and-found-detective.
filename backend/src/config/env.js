import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(backendRoot, '.env') });

const parseWeight = (val, fallback) => {
  const num = Number.parseFloat(val);
  return Number.isFinite(num) && num >= 0 && num <= 1 ? num : fallback;
};

const nodeEnv = process.env.NODE_ENV || 'development';
const jwtSecret = (process.env.JWT_SECRET || '').trim() || 'dev-fallback-secret-change-me-immediately';

if (nodeEnv === 'production' && jwtSecret === 'dev-fallback-secret-change-me-immediately') {
  throw new Error('FATAL: JWT_SECRET must be set explicitly in production.');
}

export const env = {
  port: Number.parseInt(process.env.PORT || '5000', 10),
  nodeEnv,
  frontendOrigin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  dbPath: path.resolve(backendRoot, process.env.DB_PATH || './src/database/detective.sqlite'),
  uploadsDir: path.resolve(backendRoot, './src/uploads'),
  maxUploadSizeMb: Number.parseInt(process.env.MAX_UPLOAD_SIZE_MB || '5', 10),
  weights: {
    image: parseWeight(process.env.WEIGHT_IMAGE, 0.35),
    description: parseWeight(process.env.WEIGHT_DESCRIPTION, 0.25),
    category: parseWeight(process.env.WEIGHT_CATEGORY, 0.15),
    location: parseWeight(process.env.WEIGHT_LOCATION, 0.15),
    time: parseWeight(process.env.WEIGHT_TIME, 0.10),
  },
};
