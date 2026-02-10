/**
 * Central parser module
 * Detects input type and routes to appropriate parser
 */

import { parseManualTestCase, parseMultipleTestCases } from './manualTestParser.js';
import { parseGherkinFile, gherkinToTestCases } from './gherkinParser.js';
import { parseSwaggerFile, swaggerToTestCases } from './swaggerParser.js';
import { analyzeUrl, generateUrlTestCases } from './urlAnalyzer.js';
import { getFileExtension, readFile } from '../utils/fileUtils.js';

export async function parseInput(input, inputType = 'auto') {
  // If input type is specified, use that
  if (inputType !== 'auto') {
    return parseByType(input, inputType);
  }

  // Auto-detect input type
  const detectedType = detectInputType(input);
  return parseByType(input, detectedType);
}

function detectInputType(input) {
  // Check if it's a URL
  if (isUrl(input)) {
    return 'url';
  }

  // Check if it's a file path
  if (isFilePath(input)) {
    const ext = getFileExtension(input);
    
    if (ext === '.feature') return 'gherkin';
    if (ext === '.json' || ext === '.yaml' || ext === '.yml') {
      // Could be swagger - will verify during parsing
      return 'swagger';
    }
    if (ext === '.txt' || ext === '.md') return 'manual';
    
    return 'manual'; // Default for unknown file types
  }

  // It's raw content - analyze the content
  const content = input.trim();
  
  // Check for Gherkin syntax
  if (content.includes('Feature:') || content.includes('Scenario:')) {
    return 'gherkin';
  }
  
  // Check for Swagger/OpenAPI syntax
  if (content.includes('"openapi"') || content.includes('"swagger"') ||
      content.includes('openapi:') || content.includes('swagger:')) {
    return 'swagger';
  }
  
  // Default to manual test case
  return 'manual';
}

async function parseByType(input, inputType) {
  let content = input;
  let isFile = false;

  // If input is a file path, read the content
  if (isFilePath(input) && !isUrl(input)) {
    content = await readFile(input);
    isFile = true;
  }

  switch (inputType) {
    case 'url':
      const urlData = analyzeUrl(input);
      const urlTestCases = generateUrlTestCases(urlData);
      return {
        type: 'url',
        source: input,
        data: urlData,
        testCases: urlTestCases,
      };

    case 'gherkin':
      const gherkinData = await parseGherkinFile(content);
      const gherkinTestCases = gherkinToTestCases(gherkinData);
      return {
        type: 'gherkin',
        source: isFile ? input : 'inline',
        data: gherkinData,
        testCases: gherkinTestCases,
      };

    case 'swagger':
      const swaggerData = await parseSwaggerFile(content, isFile ? input : null);
      const swaggerTestCases = swaggerToTestCases(swaggerData);
      return {
        type: 'swagger',
        source: isFile ? input : 'inline',
        data: swaggerData,
        testCases: swaggerTestCases,
      };

    case 'manual':
    default:
      const manualTestCases = parseMultipleTestCases(content);
      return {
        type: 'manual',
        source: isFile ? input : 'inline',
        data: { raw: content },
        testCases: manualTestCases,
      };
  }
}

function isUrl(str) {
  try {
    const url = new URL(str);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function isFilePath(str) {
  // Must be a reasonable length for a file path (not content)
  if (str.length > 500) return false;
  
  // Must not contain newlines (file paths don't have newlines)
  if (str.includes('\n')) return false;
  
  // Must not start with { or [ (JSON content)
  if (str.trim().startsWith('{') || str.trim().startsWith('[')) return false;
  
  // Check if it looks like a file path
  const hasExtension = /\.[a-zA-Z0-9]+$/.test(str);
  const hasPathSeparator = str.includes('/') || str.includes('\\');
  
  return hasExtension || (hasPathSeparator && str.length < 200);
}

export default {
  parseInput,
  detectInputType,
};

