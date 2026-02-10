/**
 * Utility to fix common errors in generated Playwright test files
 */

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../..');
const outputDir = path.join(rootDir, 'output', 'playwright');

export async function fixPlaywrightTestFile(filePath) {
  try {
    let content = await fs.readFile(filePath, 'utf-8');
    let fixed = false;
    
    // Fix TypeScript syntax
    const tsPatterns = [
      [/(\w+):\s*(Page|string|number|boolean|void|any)\s*=/g, '$1 ='],
      [/(\w+):\s*(Page|string|number|boolean|void|any)\s*;/g, '$1;'],
      [/\((\w+):\s*\w+\)/g, '($1)'],
    ];
    
    for (const [pattern, replacement] of tsPatterns) {
      if (pattern.test(content)) {
        content = content.replace(pattern, replacement);
        fixed = true;
      }
    }
    
    // Fix invalid imports
    if (content.includes("@playwright/page")) {
      content = content.replace(/const\s+\{\s*Page\s*\}\s*=\s*require\(['"]@playwright\/page['"]\)/g, '');
      content = content.replace(/import\s+.*from\s+['"]@playwright\/page['"]/g, '');
      content = content.replace(/require\(['"]@playwright\/page['"]\)/g, '');
      fixed = true;
    }
    
    // Fix Page.open() usage
    if (content.includes('Page.open(')) {
      content = content.replace(/let\s+page:\s*Page;/g, '// page comes from test fixture');
      content = content.replace(/page\s*=\s*await\s*Page\.open\([^)]+\)/g, '// page should come from test fixture: async ({ page })');
      fixed = true;
    }
    
    // Fix private field access
    if (content.includes('.#page')) {
      content = content.replace(/this\.#page/g, 'this.page');
      content = content.replace(/#page\s*:/g, 'page:');
      content = content.replace(/private\s+#page/g, '// page');
      fixed = true;
    }
    
    // Fix test parameters
    content = content.replace(/async\s*\(\s*\{\s*test\s*\}\s*\)/g, 'async ({ page })');
    content = content.replace(/async\s*\(\s*\{\s*Page\s*\}\s*\)/g, 'async ({ page })');
    if (content.includes('async ({ test })') || content.includes('async ({ Page })')) {
      fixed = true;
    }
    
    // Fix beforeEach/afterEach that use Page.open
    content = content.replace(/beforeEach\s*async\s*\(\)\s*=>\s*\{[\s\S]*?page\s*=\s*await\s*Page\.open\([^)]+\)[\s\S]*?\}/g, 
      'beforeEach(async ({ page }) => {\n    await page.goto(\'http://localhost:3000\');\n  })');
    
    // Ensure proper require
    if (!content.includes("require('@playwright/test')") && !content.includes('require("@playwright/test")')) {
      if (content.includes('test.') || content.includes('expect(')) {
        content = `const { test, expect } = require('@playwright/test');\n\n${content}`;
        fixed = true;
      }
    }
    
    if (fixed) {
      await fs.writeFile(filePath, content, 'utf-8');
      return { fixed: true, filePath };
    }
    
    return { fixed: false, filePath };
  } catch (error) {
    return { fixed: false, error: error.message, filePath };
  }
}

export async function fixAllPlaywrightTests() {
  try {
    const files = await fs.readdir(outputDir);
    const specFiles = files.filter(f => f.endsWith('.spec.js'));
    
    const results = [];
    for (const file of specFiles) {
      const filePath = path.join(outputDir, file);
      const result = await fixPlaywrightTestFile(filePath);
      results.push(result);
    }
    
    return results;
  } catch (error) {
    throw new Error(`Failed to fix Playwright tests: ${error.message}`);
  }
}

export default {
  fixPlaywrightTestFile,
  fixAllPlaywrightTests,
};
