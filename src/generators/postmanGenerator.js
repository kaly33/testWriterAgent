/**
 * Postman Collection Generator
 * Generates Postman collection JSON files from test cases
 */

import { generateCompletion } from '../utils/llmClient.js';
import { writeTestFile } from '../utils/fileUtils.js';
// UUID generator is defined below - no external dependency needed

const SYSTEM_PROMPT = `You are an expert API test engineer specializing in Postman.
Generate production-ready Postman collection JSON following these guidelines:

1. Use Postman Collection Format v2.1
2. Include pre-request scripts for setup
3. Include test scripts with proper assertions
4. Use environment variables ({{variableName}})
5. Include proper request headers
6. Add descriptive names and documentation
7. Include example responses
8. Group related requests in folders

Output ONLY valid JSON, no markdown or explanations.`;

function generateUUID() {
  // Simple UUID v4 generator
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

export async function generatePostmanCollection(testCases, options = {}) {
  const collectionName = options.collectionName || 'Generated API Tests';
  const baseUrl = options.baseUrl || '{{baseUrl}}';
  
  // Group test cases by endpoint or tag
  const groupedTests = groupTestCases(testCases);
  
  // Build collection structure
  const collection = {
    info: {
      _postman_id: generateUUID(),
      name: collectionName,
      description: 'Auto-generated API test collection',
      schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
    },
    item: [],
    variable: [
      {
        key: 'baseUrl',
        value: baseUrl,
        type: 'string',
      },
    ],
  };

  // Generate requests for each group
  for (const [groupName, tests] of Object.entries(groupedTests)) {
    const folder = {
      name: groupName,
      item: [],
    };

    for (const testCase of tests) {
      const request = await generatePostmanRequest(testCase, options);
      folder.item.push(request);
    }

    collection.item.push(folder);
  }

  return collection;
}

async function generatePostmanRequest(testCase, options = {}) {
  if (testCase.type === 'api' && testCase.endpoint) {
    return buildApiRequest(testCase, options);
  }
  
  // For non-API test cases, use LLM to generate
  const userPrompt = buildPrompt(testCase, options);
  
  const generatedJson = await generateCompletion(SYSTEM_PROMPT, userPrompt, {
    temperature: 0.2,
    maxTokens: 2048,
  });

  try {
    const cleaned = cleanGeneratedJson(generatedJson);
    return JSON.parse(cleaned);
  } catch {
    // Fallback to basic structure
    return buildBasicRequest(testCase);
  }
}

function buildApiRequest(testCase, options = {}) {
  const endpoint = testCase.endpoint;
  const baseUrl = options.baseUrl || '{{baseUrl}}';
  
  // Build URL with path parameters
  let url = endpoint.path;
  const pathParams = endpoint.parameters.filter(p => p.in === 'path');
  for (const param of pathParams) {
    url = url.replace(`{${param.name}}`, `{{${param.name}}}`);
  }

  // Build query parameters
  const queryParams = endpoint.parameters.filter(p => p.in === 'query');
  
  // Build headers
  const headerParams = endpoint.parameters.filter(p => p.in === 'header');
  const headers = [
    { key: 'Content-Type', value: 'application/json' },
    ...headerParams.map(p => ({ key: p.name, value: `{{${p.name}}}` })),
  ];

  // Build request body
  let body = null;
  if (endpoint.requestBody && ['POST', 'PUT', 'PATCH'].includes(endpoint.method)) {
    body = {
      mode: 'raw',
      raw: JSON.stringify(endpoint.requestBody.example || {}, null, 2),
      options: {
        raw: {
          language: 'json',
        },
      },
    };
  }

  // Build test script
  const testScript = generateTestScript(testCase);

  return {
    name: testCase.title,
    request: {
      method: endpoint.method,
      header: headers,
      body: body,
      url: {
        raw: `${baseUrl}${url}`,
        host: ['{{baseUrl}}'],
        path: url.split('/').filter(Boolean),
        query: queryParams.map(p => ({
          key: p.name,
          value: p.example?.toString() || '',
          description: p.description,
        })),
      },
      description: testCase.description,
    },
    response: [],
    event: [
      {
        listen: 'test',
        script: {
          type: 'text/javascript',
          exec: testScript,
        },
      },
    ],
  };
}

function generateTestScript(testCase) {
  const lines = [
    '// Auto-generated test script',
    '',
  ];

  if (testCase.testType === 'positive') {
    lines.push(
      'pm.test("Status code is 200", function () {',
      '    pm.response.to.have.status(200);',
      '});',
      '',
      'pm.test("Response time is less than 2000ms", function () {',
      '    pm.expect(pm.response.responseTime).to.be.below(2000);',
      '});',
      '',
      'pm.test("Response has valid JSON", function () {',
      '    pm.response.to.be.json;',
      '});',
    );
  } else if (testCase.testType === 'negative') {
    lines.push(
      'pm.test("Status code is 400 for invalid request", function () {',
      '    pm.expect(pm.response.code).to.be.oneOf([400, 422]);',
      '});',
      '',
      'pm.test("Response contains error message", function () {',
      '    const jsonData = pm.response.json();',
      '    pm.expect(jsonData).to.have.property("error");',
      '});',
    );
  } else if (testCase.expectedStatus) {
    lines.push(
      `pm.test("Status code is ${testCase.expectedStatus}", function () {`,
      `    pm.response.to.have.status(${testCase.expectedStatus});`,
      '});',
    );
  }

  return lines;
}

function buildBasicRequest(testCase) {
  return {
    name: testCase.title,
    request: {
      method: 'GET',
      header: [],
      url: {
        raw: '{{baseUrl}}/',
        host: ['{{baseUrl}}'],
        path: [''],
      },
      description: testCase.description || '',
    },
    response: [],
  };
}

function buildPrompt(testCase, options) {
  return `Generate a Postman request item for this test case:

Title: ${testCase.title}
Description: ${testCase.description || ''}
Type: ${testCase.type}

${testCase.url ? `URL: ${testCase.url}` : ''}
${testCase.formData ? `Form Data: ${JSON.stringify(testCase.formData, null, 2)}` : ''}

Generate ONLY the JSON for a single Postman request item (not the full collection).
Include test scripts with assertions.`;
}

function cleanGeneratedJson(json) {
  return json
    .replace(/^```(?:json)?\n?/gm, '')
    .replace(/```$/gm, '')
    .trim();
}

function groupTestCases(testCases) {
  const groups = {};
  
  for (const testCase of testCases) {
    let groupName = 'General';
    
    if (testCase.type === 'api' && testCase.endpoint) {
      // Group by first tag or path segment
      groupName = testCase.endpoint.tags?.[0] || 
                  testCase.endpoint.path.split('/').filter(Boolean)[0] || 
                  'API Tests';
    } else if (testCase.tags && testCase.tags.length > 0) {
      groupName = testCase.tags[0];
    }
    
    if (!groups[groupName]) {
      groups[groupName] = [];
    }
    groups[groupName].push(testCase);
  }
  
  return groups;
}

export async function generatePostmanCollectionFile(testCases, options = {}) {
  const collection = await generatePostmanCollection(testCases, options);
  
  const filename = (options.collectionName || 'api-tests')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') + '.postman_collection.json';
  
  const code = JSON.stringify(collection, null, 2);
  const filePath = await writeTestFile(filename, code, 'postman');
  
  return {
    filename,
    filePath,
    code,
    collection,
  };
}

export default {
  generatePostmanCollection,
  generatePostmanCollectionFile,
};

