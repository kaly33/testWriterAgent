/**
 * Parser for Swagger/OpenAPI specifications
 * Extracts API endpoints and generates test cases for API testing
 */

import SwaggerParser from '@apidevtools/swagger-parser';
import yaml from 'yaml';

export async function parseSwaggerFile(content, filePath) {
  let spec;
  
  // Try to parse as YAML first, then JSON
  try {
    spec = yaml.parse(content);
  } catch {
    spec = JSON.parse(content);
  }

  // Validate and dereference the spec
  const api = await SwaggerParser.validate(spec);
  
  return parseSwaggerSpec(api);
}

export function parseSwaggerSpec(spec) {
  const result = {
    type: 'swagger',
    info: {
      title: spec.info?.title || 'API',
      version: spec.info?.version || '1.0.0',
      description: spec.info?.description || '',
      baseUrl: getBaseUrl(spec),
    },
    endpoints: [],
    securitySchemes: spec.components?.securitySchemes || spec.securityDefinitions || {},
  };

  const paths = spec.paths || {};

  for (const [path, methods] of Object.entries(paths)) {
    for (const [method, operation] of Object.entries(methods)) {
      if (['get', 'post', 'put', 'patch', 'delete', 'head', 'options'].includes(method)) {
        const endpoint = parseEndpoint(path, method, operation, spec);
        result.endpoints.push(endpoint);
      }
    }
  }

  return result;
}

function getBaseUrl(spec) {
  // OpenAPI 3.x
  if (spec.servers && spec.servers.length > 0) {
    return spec.servers[0].url;
  }
  
  // Swagger 2.x
  if (spec.host) {
    const scheme = spec.schemes?.[0] || 'https';
    const basePath = spec.basePath || '';
    return `${scheme}://${spec.host}${basePath}`;
  }
  
  return 'http://localhost:3000';
}

function parseEndpoint(path, method, operation, spec) {
  const endpoint = {
    path,
    method: method.toUpperCase(),
    operationId: operation.operationId || `${method}_${path.replace(/[^a-zA-Z0-9]/g, '_')}`,
    summary: operation.summary || '',
    description: operation.description || '',
    tags: operation.tags || [],
    parameters: [],
    requestBody: null,
    responses: [],
    security: operation.security || spec.security || [],
  };

  // Parse parameters
  const allParams = [...(operation.parameters || []), ...(spec.paths?.[path]?.parameters || [])];
  
  for (const param of allParams) {
    const resolvedParam = resolveRef(param, spec);
    endpoint.parameters.push({
      name: resolvedParam.name,
      in: resolvedParam.in,
      required: resolvedParam.required || false,
      type: resolvedParam.schema?.type || resolvedParam.type || 'string',
      format: resolvedParam.schema?.format || resolvedParam.format,
      description: resolvedParam.description || '',
      example: resolvedParam.example || resolvedParam.schema?.example || generateExampleValue(resolvedParam),
    });
  }

  // Parse request body (OpenAPI 3.x)
  if (operation.requestBody) {
    const resolvedBody = resolveRef(operation.requestBody, spec);
    const content = resolvedBody.content || {};
    const jsonContent = content['application/json'] || Object.values(content)[0];
    
    if (jsonContent) {
      const schema = resolveRef(jsonContent.schema, spec);
      endpoint.requestBody = {
        required: resolvedBody.required || false,
        contentType: Object.keys(content)[0] || 'application/json',
        schema: schema,
        example: jsonContent.example || schema.example || generateExampleFromSchema(schema, spec),
      };
    }
  }

  // Parse responses
  for (const [statusCode, response] of Object.entries(operation.responses || {})) {
    const resolvedResponse = resolveRef(response, spec);
    const content = resolvedResponse.content || {};
    const jsonContent = content['application/json'] || Object.values(content)[0];
    
    endpoint.responses.push({
      statusCode,
      description: resolvedResponse.description || '',
      schema: jsonContent ? resolveRef(jsonContent.schema, spec) : null,
    });
  }

  return endpoint;
}

function resolveRef(obj, spec) {
  if (!obj || !obj.$ref) return obj;
  
  const refPath = obj.$ref.replace('#/', '').split('/');
  let resolved = spec;
  
  for (const part of refPath) {
    resolved = resolved[part];
    if (!resolved) return obj;
  }
  
  return resolved;
}

function generateExampleValue(param) {
  const type = param.schema?.type || param.type || 'string';
  const format = param.schema?.format || param.format;
  
  switch (type) {
    case 'integer':
    case 'number':
      return 1;
    case 'boolean':
      return true;
    case 'array':
      return [];
    case 'object':
      return {};
    default:
      if (format === 'email') return 'test@example.com';
      if (format === 'uuid') return '550e8400-e29b-41d4-a716-446655440000';
      if (format === 'date') return '2024-01-01';
      if (format === 'date-time') return '2024-01-01T00:00:00Z';
      if (param.name.toLowerCase().includes('id')) return '123';
      return 'test-value';
  }
}

function generateExampleFromSchema(schema, spec) {
  if (!schema) return {};
  
  const resolved = resolveRef(schema, spec);
  
  if (resolved.example) return resolved.example;
  
  if (resolved.type === 'object' && resolved.properties) {
    const example = {};
    for (const [key, prop] of Object.entries(resolved.properties)) {
      const resolvedProp = resolveRef(prop, spec);
      example[key] = resolvedProp.example || generateExampleValue({ ...resolvedProp, name: key });
    }
    return example;
  }
  
  if (resolved.type === 'array' && resolved.items) {
    return [generateExampleFromSchema(resolved.items, spec)];
  }
  
  return generateExampleValue(resolved);
}

export function swaggerToTestCases(swaggerData) {
  const testCases = [];

  for (const endpoint of swaggerData.endpoints) {
    // Generate positive test case
    testCases.push({
      type: 'api',
      title: `${endpoint.method} ${endpoint.path} - Success`,
      endpoint: endpoint,
      testType: 'positive',
      description: endpoint.summary || `Test ${endpoint.method} ${endpoint.path}`,
    });

    // Generate negative test cases for required parameters
    const requiredParams = endpoint.parameters.filter(p => p.required);
    for (const param of requiredParams) {
      testCases.push({
        type: 'api',
        title: `${endpoint.method} ${endpoint.path} - Missing ${param.name}`,
        endpoint: endpoint,
        testType: 'negative',
        missingParam: param.name,
        description: `Test ${endpoint.method} ${endpoint.path} without required parameter ${param.name}`,
      });
    }

    // Generate test for each error response
    const errorResponses = endpoint.responses.filter(r => 
      r.statusCode.startsWith('4') || r.statusCode.startsWith('5')
    );
    for (const response of errorResponses) {
      if (response.statusCode !== '400' && response.statusCode !== '404') {
        testCases.push({
          type: 'api',
          title: `${endpoint.method} ${endpoint.path} - ${response.statusCode} Response`,
          endpoint: endpoint,
          testType: 'error',
          expectedStatus: parseInt(response.statusCode, 10),
          description: response.description || `Test ${response.statusCode} response`,
        });
      }
    }
  }

  return testCases;
}

export default {
  parseSwaggerFile,
  parseSwaggerSpec,
  swaggerToTestCases,
};

