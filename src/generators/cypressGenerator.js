/**
 * Cypress Test Generator
 * Generates Cypress test files from test cases
 */

import { generateCompletion } from '../utils/llmClient.js';
import { writeTestFile } from '../utils/fileUtils.js';

const SYSTEM_PROMPT = `You are an expert automation test engineer specializing in Cypress.
Generate production-ready Cypress test code following these guidelines:

1. Use modern Cypress best practices (Cypress 12+)
2. Use cy.intercept() for API mocking/stubbing when appropriate
3. Use custom commands for reusable operations
4. Include proper assertions using Chai
5. Handle flaky tests with proper waits (avoid cy.wait with fixed time)
6. Use data-cy or data-testid selectors when possible
7. Include proper error handling
8. Generate complete, runnable test files

Output ONLY valid JavaScript code, no markdown or explanations.`;

export async function generateCypressTest(testCase, options = {}) {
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
  
  let prompt = `Generate a Cypress test file for the following test case:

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

Use cy.request() for API testing.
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
Generate a complete Cypress test file with:
1. Test describe block
2. beforeEach/afterEach hooks if needed
3. All test cases using it() blocks
4. Proper Chai assertions
5. Comments explaining the test logic
6. Use cy.session() for login state if applicable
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

export async function generateCypressTestFile(testCase, options = {}) {
  const code = await generateCypressTest(testCase, options);
  
  const filename = generateFilename(testCase.title, 'cy.js');
  
  const filePath = await writeTestFile(filename, code, 'cypress');
  
  return {
    filename,
    filePath,
    code,
  };
}

export async function generateCypressTestSuite(testCases, options = {}) {
  const results = [];
  
  for (const testCase of testCases) {
    try {
      const result = await generateCypressTestFile(testCase, options);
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
  generateCypressTest,
  generateCypressTestFile,
  generateCypressTestSuite,
};

