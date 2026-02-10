/**
 * Selenium WebDriver Test Generator
 * Generates Selenium test files from test cases
 */

import { generateCompletion } from '../utils/llmClient.js';
import { writeTestFile } from '../utils/fileUtils.js';

const SYSTEM_PROMPT = `You are an expert automation test engineer specializing in Selenium WebDriver.
Generate production-ready Selenium WebDriver test code in JavaScript following these guidelines:

1. Use selenium-webdriver npm package
2. Use Page Object Model pattern
3. Include explicit waits (WebDriverWait) instead of implicit waits
4. Use proper locator strategies (prefer By.css, By.id, By.xpath as fallback)
5. Include proper setup and teardown (driver initialization and quit)
6. Handle exceptions properly
7. Use async/await syntax
8. Include assertions using chai or built-in Node.js assert
9. Generate complete, runnable test files with all imports

Output ONLY valid JavaScript code, no markdown or explanations.`;

export async function generateSeleniumTest(testCase, options = {}) {
  const userPrompt = buildPrompt(testCase, options);
  
  const generatedCode = await generateCompletion(SYSTEM_PROMPT, userPrompt, {
    temperature: 0.2,
    maxTokens: 4096,
  });

  const cleanCode = cleanGeneratedCode(generatedCode);
  
  return cleanCode;
}

function buildPrompt(testCase, options) {
  const baseUrl = options.baseUrl || 'http://localhost:3000';
  const browser = options.browser || 'chrome';
  
  let prompt = `Generate a Selenium WebDriver test file for the following test case:

Base URL: ${baseUrl}
Browser: ${browser}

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
    prompt += `Test Type: API Testing (use axios or fetch within Selenium context)
Endpoint: ${testCase.endpoint.method} ${testCase.endpoint.path}
Description: ${testCase.description}

Parameters: ${JSON.stringify(testCase.endpoint.parameters, null, 2)}
Request Body: ${JSON.stringify(testCase.endpoint.requestBody, null, 2)}
Expected Responses: ${JSON.stringify(testCase.endpoint.responses, null, 2)}

Test Scenario: ${testCase.testType}
${testCase.missingParam ? `Missing Parameter: ${testCase.missingParam}` : ''}
${testCase.expectedStatus ? `Expected Status: ${testCase.expectedStatus}` : ''}

Note: For pure API testing, use axios/fetch. For mixed UI+API testing, use driver.executeScript().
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
Generate a complete Selenium WebDriver test file with:
1. All necessary imports (selenium-webdriver, chromedriver, etc.)
2. Driver setup with options (headless mode option)
3. Helper functions for common operations
4. Main test function with all test steps
5. Proper cleanup in finally block
6. Use WebDriverWait for all element interactions
7. Export the test function for use with test runners

Structure:
- Import statements
- Constants (BASE_URL, timeouts)
- Helper functions
- Main test function
- Driver setup and teardown
- Run test if executed directly
`;

  return prompt;
}

function cleanGeneratedCode(code) {
  let cleaned = code
    .replace(/^```(?:javascript|js|typescript|ts)?\n?/gm, '')
    .replace(/```$/gm, '')
    .trim();
  
  return cleaned;
}

export async function generateSeleniumTestFile(testCase, options = {}) {
  const code = await generateSeleniumTest(testCase, options);
  
  const filename = generateFilename(testCase.title, 'test.js');
  
  const filePath = await writeTestFile(filename, code, 'selenium');
  
  return {
    filename,
    filePath,
    code,
  };
}

export async function generateSeleniumTestSuite(testCases, options = {}) {
  const results = [];
  
  for (const testCase of testCases) {
    try {
      const result = await generateSeleniumTestFile(testCase, options);
      results.push({
        success: true,
        ...result,
      });
    } catch (error) {
      results.push({
        success: false,
        testCase: testCase.title,
        error: error.message,
      });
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
  generateSeleniumTest,
  generateSeleniumTestFile,
  generateSeleniumTestSuite,
};

