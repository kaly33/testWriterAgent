/**
 * Central generator module
 * Routes to appropriate test generator based on framework
 */

import { generatePlaywrightTestSuite, generatePlaywrightTestFile } from './playwrightGenerator.js';
import { generateCypressTestSuite, generateCypressTestFile } from './cypressGenerator.js';
import { generateSeleniumTestSuite, generateSeleniumTestFile } from './seleniumGenerator.js';
import { generatePostmanCollectionFile } from './postmanGenerator.js';

const generators = {
  playwright: {
    single: generatePlaywrightTestFile,
    suite: generatePlaywrightTestSuite,
    description: 'Playwright Test Framework',
    fileExtension: '.spec.js',
  },
  cypress: {
    single: generateCypressTestFile,
    suite: generateCypressTestSuite,
    description: 'Cypress Testing Framework',
    fileExtension: '.cy.js',
  },
  selenium: {
    single: generateSeleniumTestFile,
    suite: generateSeleniumTestSuite,
    description: 'Selenium WebDriver',
    fileExtension: '.test.js',
  },
  postman: {
    single: generatePostmanCollectionFile,
    suite: generatePostmanCollectionFile,
    description: 'Postman Collection',
    fileExtension: '.postman_collection.json',
  },
};

export async function generateTests(testCases, framework, options = {}) {
  const generator = generators[framework.toLowerCase()];
  
  if (!generator) {
    throw new Error(`Unsupported framework: ${framework}. Supported: ${Object.keys(generators).join(', ')}`);
  }

  // Postman handles all test cases as a single collection
  if (framework.toLowerCase() === 'postman') {
    return generator.suite(testCases, options);
  }

  // For other frameworks, generate individual test files
  if (Array.isArray(testCases) && testCases.length > 1) {
    return generator.suite(testCases, options);
  }

  // Single test case
  const testCase = Array.isArray(testCases) ? testCases[0] : testCases;
  return generator.single(testCase, options);
}

export async function generateTestsForMultipleFrameworks(testCases, frameworks, options = {}) {
  const results = {};
  
  for (const framework of frameworks) {
    try {
      results[framework] = await generateTests(testCases, framework, options);
    } catch (error) {
      results[framework] = {
        success: false,
        error: error.message,
      };
    }
  }
  
  return results;
}

export function getSupportedFrameworks() {
  return Object.entries(generators).map(([key, value]) => ({
    name: key,
    description: value.description,
    fileExtension: value.fileExtension,
  }));
}

export default {
  generateTests,
  generateTestsForMultipleFrameworks,
  getSupportedFrameworks,
  generators,
};

