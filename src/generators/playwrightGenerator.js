/**
 * Playwright Test Generator
 * Generates Playwright test files from test cases
 */

import { generateCompletion } from '../utils/llmClient.js';
import { writeTestFile } from '../utils/fileUtils.js';
import { validateAndFormat } from '../utils/codeValidator.js';

const SYSTEM_PROMPT = `You are an expert automation test engineer specializing in Playwright.
Generate production-ready Playwright test code following these CRITICAL guidelines:

1. Generate PURE JAVASCRIPT (NOT TypeScript) - NO type annotations like :Page, :string, etc.
2. Use require('@playwright/test') - DO NOT import from '@playwright/page' (doesn't exist)
3. Use test fixtures correctly: async ({ page }) - page comes from test context, NOT Page.open()
4. Use page object model patterns when appropriate
5. Include proper waits and assertions using expect() from @playwright/test
6. Handle errors gracefully
7. Use descriptive test names and comments
8. Include setup and teardown when needed (test.beforeEach, test.afterEach)
9. Use data-testid selectors when possible, fallback to accessible selectors
10. Generate complete, runnable JavaScript test files
11. DO NOT use TypeScript syntax - only JavaScript with JSDoc comments for documentation
12. Page objects should use this.page (public), not private fields like #page
13. Test functions receive { page } from Playwright test fixtures, not custom Page.open()

CRITICAL: Output ONLY valid JavaScript code (no TypeScript), no markdown code blocks, no explanations.`;

export async function generatePlaywrightTest(testCase, options = {}) {
  const userPrompt = buildPrompt(testCase, options);
  
  const generatedCode = await generateCompletion(SYSTEM_PROMPT, userPrompt, {
    temperature: 0.2,
    maxTokens: 4096,
  });

  // Clean up the response (remove markdown if present)
  const cleanCode = cleanGeneratedCode(generatedCode);
  
  return cleanCode;
}

function buildPrompt(testCase, options) {
  const baseUrl = options.baseUrl || 'http://localhost:3000';
  
  let prompt = `Generate a Playwright test file for the following test case:

Base URL: ${baseUrl}

`;

  if (testCase.type === 'gherkin') {
    prompt += `Test Type: BDD/Gherkin
Feature: ${testCase.title}

Steps:
${testCase.steps.map(s => `${s.keyword} ${s.text}`).join('\n')}

${testCase.background ? `Background Steps:\n${testCase.background.steps.map(s => `${s.keyword} ${s.text}`).join('\n')}` : ''}

Test Data: ${JSON.stringify(testCase.testData || {}, null, 2)}
`;
  } else if (testCase.type === 'api') {
    prompt += `Test Type: API Testing
Endpoint: ${testCase.endpoint.method} ${testCase.endpoint.path}
Description: ${testCase.description}

Parameters: ${JSON.stringify(testCase.endpoint.parameters, null, 2)}
Request Body: ${JSON.stringify(testCase.endpoint.requestBody, null, 2)}
Expected Responses: ${JSON.stringify(testCase.endpoint.responses, null, 2)}

Test Scenario: ${testCase.testType}
${testCase.missingParam ? `Missing Parameter: ${testCase.missingParam}` : ''}
${testCase.expectedStatus ? `Expected Status: ${testCase.expectedStatus}` : ''}
`;
  } else if (testCase.type === 'url') {
    prompt += `Test Type: Web UI Testing
URL: ${testCase.url}
Test Scenario: ${testCase.testType}
Description: ${testCase.description}

${testCase.formData ? `Form Data: ${JSON.stringify(testCase.formData, null, 2)}` : ''}
${testCase.assertions ? `Assertions: ${JSON.stringify(testCase.assertions, null, 2)}` : ''}
${testCase.actions ? `Actions: ${JSON.stringify(testCase.actions, null, 2)}` : ''}
`;
  } else {
    // Manual test case
    prompt += `Test Type: Manual Test Case
Title: ${testCase.title}
Description: ${testCase.description}

Preconditions:
${(testCase.preconditions || []).map(p => `- ${p}`).join('\n') || 'None'}

Test Steps:
${(testCase.steps || []).map(s => `${s.number}. ${s.action}`).join('\n') || 'Not specified'}

Expected Results:
${(testCase.expectedResults || []).map(r => `- ${r}`).join('\n') || 'Not specified'}

Test Data: ${JSON.stringify(testCase.testData || {}, null, 2)}
`;
  }

  prompt += `
Generate a complete Playwright test file with:
1. Proper imports
2. Test describe block
3. beforeEach/afterEach hooks if needed
4. All test cases with proper assertions
5. Comments explaining the test logic
`;

  return prompt;
}

function cleanGeneratedCode(code) {
  // Remove markdown code blocks if present
  let cleaned = code
    .replace(/^```(?:javascript|js|typescript|ts)?\n?/gm, '')
    .replace(/```$/gm, '')
    .trim();
  
  // Fix common TypeScript syntax issues in JavaScript
  // Remove type annotations from function parameters
  cleaned = cleaned.replace(/\((\w+):\s*\w+\)/g, '($1)');
  // Remove type annotations from variable declarations
  cleaned = cleaned.replace(/(\w+):\s*\w+\s*=/g, '$1 =');
  cleaned = cleaned.replace(/(\w+):\s*\w+\s*;/g, '$1;');
  // Remove type annotations from class properties
  cleaned = cleaned.replace(/(\w+):\s*\w+\s*\{/g, '$1 {');
  
  // Fix incorrect imports
  cleaned = cleaned.replace(/require\(['"]@playwright\/page['"]\)/g, "// Removed invalid import");
  cleaned = cleaned.replace(/import\s+.*from\s+['"]@playwright\/page['"]/g, "// Removed invalid import");
  cleaned = cleaned.replace(/const\s+\{\s*Page\s*\}\s*=\s*require\(['"]@playwright\/page['"]\)/g, "// Removed invalid import");
  
  // Fix Page.open() usage - replace with proper page from test context
  cleaned = cleaned.replace(/Page\.open\(/g, "// ERROR: Use page from test context instead of Page.open(");
  cleaned = cleaned.replace(/page\s*=\s*await\s*Page\.open\(/g, "// ERROR: page should come from test fixture: async ({ page })");
  
  // Fix private field access issues - make #page public
  cleaned = cleaned.replace(/this\.#page/g, 'this.page');
  cleaned = cleaned.replace(/#page\s*:/g, 'page:');
  cleaned = cleaned.replace(/private\s+#page/g, '// page');
  
  // Fix incorrect test parameters
  cleaned = cleaned.replace(/async\s*\(\s*\{\s*test\s*\}\s*\)/g, 'async ({ page })');
  cleaned = cleaned.replace(/async\s*\(\s*\{\s*Page\s*\}\s*\)/g, 'async ({ page })');
  
  // Ensure proper require statement
  if (!cleaned.includes("require('@playwright/test')") && !cleaned.includes('require("@playwright/test")')) {
    // Add it if missing (before first usage)
    const testMatch = cleaned.match(/(test\.|const\s+\{)/);
    if (testMatch) {
      cleaned = `const { test, expect } = require('@playwright/test');\n\n${cleaned}`;
    }
  }
  
  return cleaned;
}

export async function generatePlaywrightTestFile(testCase, options = {}) {
  // Generate JavaScript code only
  const code = await generatePlaywrightTest(testCase, options);
  
  // Validate and format the code
  const { formatted, valid, issues } = validateAndFormat(code);
  
  // Generate filename from test case title (always .spec.js for JavaScript)
  const filename = generateFilename(testCase.title, 'spec.js');
  
  // Write the test file (use formatted code)
  const filePath = await writeTestFile(filename, formatted, 'playwright');
  
  return {
    filename,
    filePath,
    code: formatted,
    language: 'javascript',
    validation: {
      valid,
      issues: issues || [],
    },
  };
}

export async function generatePlaywrightTestSuite(testCases, options = {}) {
  const results = [];
  const onProgress = options.onProgress || (() => {});
  const parallel = options.parallel ?? false;
  
  if (parallel && testCases.length > 1) {
    // Generate tests in parallel (with concurrency limit)
    const concurrency = options.concurrency || 3;
    const chunks = [];
    for (let i = 0; i < testCases.length; i += concurrency) {
      chunks.push(testCases.slice(i, i + concurrency));
    }
    
    for (const chunk of chunks) {
      const chunkPromises = chunk.map(async (testCase) => {
        onProgress({ 
          testCase: testCase.title, 
          status: 'generating', 
          message: `Generating test: ${testCase.title}` 
        });
        
        try {
          const result = await generatePlaywrightTestFile(testCase, options);
          onProgress({ 
            testCase: testCase.title, 
            status: 'success', 
            message: `Generated: ${result.filename}` 
          });
          return {
            success: true,
            ...result,
          };
        } catch (error) {
          onProgress({ 
            testCase: testCase.title, 
            status: 'error', 
            message: `Failed: ${error.message}` 
          });
          return {
            success: false,
            testCase: testCase.title,
            error: error.message,
          };
        }
      });
      
      const chunkResults = await Promise.all(chunkPromises);
      results.push(...chunkResults);
    }
  } else {
    // Sequential generation with progress
    for (let i = 0; i < testCases.length; i++) {
      const testCase = testCases[i];
      onProgress({ 
        testCase: testCase.title, 
        status: 'generating', 
        message: `Generating test ${i + 1}/${testCases.length}: ${testCase.title}` 
      });
      
      try {
        const result = await generatePlaywrightTestFile(testCase, options);
        onProgress({ 
          testCase: testCase.title, 
          status: 'success', 
          message: `Generated: ${result.filename}` 
        });
        results.push({
          success: true,
          ...result,
        });
      } catch (error) {
        onProgress({ 
          testCase: testCase.title, 
          status: 'error', 
          message: `Failed: ${error.message}` 
        });
        results.push({
          success: false,
          testCase: testCase.title,
          error: error.message,
        });
      }
    }
  }
  
  return results;
}

function generateFilename(title, extension) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 50) + '.' + extension;
}

export default {
  generatePlaywrightTest,
  generatePlaywrightTestFile,
  generatePlaywrightTestSuite,
};

