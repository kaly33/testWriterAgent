import fs from 'fs/promises';
import path from 'path';
import config from '../config/index.js';

export async function ensureDir(dirPath) {
  try {
    await fs.access(dirPath);
  } catch {
    await fs.mkdir(dirPath, { recursive: true });
  }
}

export async function readFile(filePath) {
  const content = await fs.readFile(filePath, 'utf-8');
  return content;
}

export async function writeTestFile(filename, content, framework) {
  const outputDir = path.join(config.output.dir, framework);
  await ensureDir(outputDir);
  
  const filePath = path.join(outputDir, filename);
  await fs.writeFile(filePath, content, 'utf-8');
  
  return filePath;
}

export async function fileExists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

export function getFileExtension(filePath) {
  return path.extname(filePath).toLowerCase();
}

export function getFileName(filePath) {
  return path.basename(filePath, path.extname(filePath));
}

export default {
  ensureDir,
  readFile,
  writeTestFile,
  fileExists,
  getFileExtension,
  getFileName,
};

