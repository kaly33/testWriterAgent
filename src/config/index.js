import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../..');

export const config = {
  // LLM Provider: 'openai', 'gemini', or 'ollama'
  llmProvider: process.env.LLM_PROVIDER || 'ollama',
  
  openai: {
    apiKey: process.env.OPENAI_API_KEY,
    model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
  },
  
  gemini: {
    apiKey: process.env.GEMINI_API_KEY,
    model: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
  },
  
  ollama: {
    baseUrl: process.env.OLLAMA_BASE_URL || 'http://localhost:11434',
    model: process.env.OLLAMA_MODEL || 'llama3.2',
  },
  
  output: {
    dir: process.env.OUTPUT_DIR || path.join(rootDir, 'output'),
  },
  defaults: {
    framework: process.env.DEFAULT_FRAMEWORK || 'playwright',
    baseUrl: process.env.BASE_URL || 'http://localhost:3000',
  },
  supportedFrameworks: ['playwright', 'cypress', 'selenium', 'postman'],
  supportedInputTypes: ['manual', 'gherkin', 'swagger', 'url'],
};

export function validateConfig() {
  const errors = [];
  const provider = config.llmProvider;

  if (provider === 'openai' && !config.openai.apiKey) {
    errors.push('OPENAI_API_KEY is required when using OpenAI. Please set it in your .env file.');
  }
  
  if (provider === 'gemini' && !config.gemini.apiKey) {
    errors.push('GEMINI_API_KEY is required when using Gemini. Please set it in your .env file.');
  }
  
  // Ollama doesn't need an API key - just needs the server running

  if (errors.length > 0) {
    throw new Error(`Configuration errors:\n${errors.join('\n')}`);
  }

  return true;
}

export default config;
