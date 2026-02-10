/**
 * Test Writer Agent
 * Main orchestrator that coordinates parsing, generation, and output
 */

import { parseInput } from '../parsers/index.js';
import { generateTests, getSupportedFrameworks } from '../generators/index.js';
import { generateCompletion } from '../utils/llmClient.js';
import config from '../config/index.js';

const AGENT_SYSTEM_PROMPT = `You are an expert QA automation engineer and AI assistant.
Your role is to help analyze test requirements and suggest improvements.

When given test cases, you should:
1. Identify any missing edge cases
2. Suggest additional test scenarios
3. Recommend best practices
4. Point out potential issues

Be concise and actionable in your suggestions.`;

export class TestWriterAgent {
  constructor(options = {}) {
    this.options = {
      baseUrl: options.baseUrl || config.defaults.baseUrl,
      defaultFramework: options.framework || config.defaults.framework,
      ...options,
    };
  }

  /**
   * Main entry point - process input and generate tests
   */
  async generate(input, options = {}) {
    const startTime = Date.now();
    const framework = options.framework || this.options.defaultFramework;
    const inputType = options.inputType || 'auto';
    const onProgress = options.onProgress || (() => {});

    // Step 1: Parse the input
    onProgress({ step: 'parsing', message: 'Parsing input...' });
    const parsed = await this.parseInput(input, inputType);
    onProgress({ step: 'parsed', message: `Parsed ${parsed.testCases.length} test case(s)` });
    
    // Step 2: Optionally enhance test cases with AI suggestions
    let testCases = parsed.testCases;
    if (options.enhance) {
      onProgress({ step: 'enhancing', message: 'Enhancing test cases with AI...' });
      testCases = await this.enhanceTestCases(testCases);
    }

    // Step 3: Generate tests for the specified framework(s)
    const frameworks = Array.isArray(framework) ? framework : [framework];
    const results = {};
    const stats = {
      startTime,
      endTime: null,
      duration: null,
      totalTests: testCases.length,
      frameworksGenerated: 0,
      testsGenerated: 0,
      testsFailed: 0,
    };

    for (const fw of frameworks) {
      onProgress({ step: 'generating', framework: fw, message: `Generating ${fw} tests...` });
      const fwStartTime = Date.now();
      
      try {
        results[fw] = await generateTests(testCases, fw, {
          baseUrl: options.baseUrl || this.options.baseUrl,
          collectionName: options.collectionName,
          onProgress: (progress) => onProgress({ ...progress, framework: fw }),
          ...options,
        });
        
        const fwDuration = Date.now() - fwStartTime;
        stats.frameworksGenerated++;
        
        // Count generated/failed tests
        if (Array.isArray(results[fw])) {
          const successCount = results[fw].filter(r => r.success !== false).length;
          const failCount = results[fw].filter(r => r.success === false).length;
          stats.testsGenerated += successCount;
          stats.testsFailed += failCount;
        } else if (results[fw].success !== false) {
          stats.testsGenerated++;
        } else {
          stats.testsFailed++;
        }
        
        onProgress({ 
          step: 'generated', 
          framework: fw, 
          message: `Generated ${fw} tests in ${(fwDuration / 1000).toFixed(1)}s` 
        });
      } catch (error) {
        stats.testsFailed += testCases.length;
        results[fw] = {
          success: false,
          error: error.message,
        };
        onProgress({ 
          step: 'error', 
          framework: fw, 
          message: `Failed to generate ${fw} tests: ${error.message}` 
        });
      }
    }

    stats.endTime = Date.now();
    stats.duration = stats.endTime - stats.startTime;

    return {
      parsed,
      testCases,
      results,
      summary: this.generateSummary(testCases, results),
      stats,
    };
  }

  /**
   * Parse input from various sources
   */
  async parseInput(input, inputType = 'auto') {
    return parseInput(input, inputType);
  }

  /**
   * Enhance test cases with AI-powered suggestions
   */
  async enhanceTestCases(testCases) {
    const enhanced = [];

    for (const testCase of testCases) {
      const suggestions = await this.getTestSuggestions(testCase);
      
      enhanced.push({
        ...testCase,
        aiSuggestions: suggestions,
      });
    }

    return enhanced;
  }

  /**
   * Get AI suggestions for a test case
   */
  async getTestSuggestions(testCase) {
    const prompt = `Analyze this test case and suggest improvements:

Title: ${testCase.title}
Type: ${testCase.type}
Description: ${testCase.description || 'N/A'}

${testCase.steps ? `Steps:\n${testCase.steps.map(s => `- ${s.keyword || ''} ${s.text || s.action}`).join('\n')}` : ''}

Provide:
1. Missing edge cases (max 3)
2. Potential test data variations
3. Risk areas to focus on

Keep response under 200 words.`;

    try {
      const response = await generateCompletion(AGENT_SYSTEM_PROMPT, prompt, {
        temperature: 0.4,
        maxTokens: 500,
      });
      return response;
    } catch (error) {
      return `Could not generate suggestions: ${error.message}`;
    }
  }

  /**
   * Analyze a URL and generate test cases
   */
  async analyzeAndGenerate(url, options = {}) {
    const parsed = await this.parseInput(url, 'url');
    
    // Enhance URL-based test cases with AI
    const enhancedTestCases = await this.generateUrlTestCases(url, parsed.testCases);
    
    return this.generate(url, {
      ...options,
      testCases: enhancedTestCases,
    });
  }

  /**
   * Generate more comprehensive test cases for a URL
   */
  async generateUrlTestCases(url, existingTestCases) {
    const prompt = `Given this URL: ${url}

And these initial test cases:
${existingTestCases.map(tc => `- ${tc.title}`).join('\n')}

Suggest 3-5 additional important test scenarios that should be covered.
For each, provide:
- Title
- Description
- Key assertions

Format as JSON array.`;

    try {
      const response = await generateCompletion(AGENT_SYSTEM_PROMPT, prompt, {
        temperature: 0.3,
        maxTokens: 1000,
      });

      // Try to parse the response as JSON
      const cleaned = response
        .replace(/^```(?:json)?\n?/gm, '')
        .replace(/```$/gm, '')
        .trim();

      const additional = JSON.parse(cleaned);
      
      return [
        ...existingTestCases,
        ...additional.map(tc => ({
          type: 'url',
          url,
          testType: 'ai-generated',
          ...tc,
        })),
      ];
    } catch {
      return existingTestCases;
    }
  }

  /**
   * Generate summary of the generation process
   */
  generateSummary(testCases, results) {
    const summary = {
      totalTestCases: testCases.length,
      frameworks: Object.keys(results),
      generated: {},
      errors: [],
      successRate: 0,
    };

    let totalGenerated = 0;
    let totalFailed = 0;

    for (const [framework, result] of Object.entries(results)) {
      if (Array.isArray(result)) {
        const successCount = result.filter(r => r.success !== false).length;
        const failCount = result.filter(r => r.success === false).length;
        summary.generated[framework] = successCount;
        totalGenerated += successCount;
        totalFailed += failCount;
        
        if (failCount > 0) {
          summary.errors.push(...result
            .filter(r => r.success === false)
            .map(e => ({ framework, testCase: e.testCase || e.title, error: e.error })));
        }
      } else if (result.success === false) {
        summary.generated[framework] = 0;
        totalFailed++;
        summary.errors.push({ framework, error: result.error });
      } else {
        summary.generated[framework] = 1;
        totalGenerated++;
      }
    }

    const total = totalGenerated + totalFailed;
    summary.successRate = total > 0 ? ((totalGenerated / total) * 100).toFixed(1) : 0;

    return summary;
  }

  /**
   * Interactive mode - chat with the agent
   */
  async chat(message, context = {}) {
    const systemPrompt = `${AGENT_SYSTEM_PROMPT}

You are currently helping with test automation. The user has the following context:
${context.lastInput ? `Last input type: ${context.lastInput}` : ''}
${context.lastFramework ? `Last framework: ${context.lastFramework}` : ''}
${context.testCases ? `Number of test cases: ${context.testCases.length}` : ''}

Help the user with their test automation questions.`;

    return generateCompletion(systemPrompt, message, {
      temperature: 0.7,
      maxTokens: 1000,
    });
  }

  /**
   * Get supported frameworks
   */
  getSupportedFrameworks() {
    return getSupportedFrameworks();
  }
}

export function createAgent(options = {}) {
  return new TestWriterAgent(options);
}

export default TestWriterAgent;

