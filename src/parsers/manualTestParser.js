/**
 * Parser for manual test case descriptions
 * Handles plain text test cases written by QA engineers
 */

export function parseManualTestCase(content) {
  const lines = content.split('\n').map(line => line.trim()).filter(Boolean);
  
  const testCase = {
    type: 'manual',
    title: '',
    description: '',
    preconditions: [],
    steps: [],
    expectedResults: [],
    testData: {},
    tags: [],
  };

  let currentSection = 'description';
  let stepCounter = 0;

  for (const line of lines) {
    const lowerLine = line.toLowerCase();

    // Detect section headers
    if (lowerLine.startsWith('title:') || lowerLine.startsWith('test case:')) {
      testCase.title = line.split(':').slice(1).join(':').trim();
      continue;
    }

    if (lowerLine.startsWith('description:')) {
      testCase.description = line.split(':').slice(1).join(':').trim();
      continue;
    }

    if (lowerLine.includes('precondition') || lowerLine.includes('pre-condition')) {
      currentSection = 'preconditions';
      const value = line.split(':').slice(1).join(':').trim();
      if (value) testCase.preconditions.push(value);
      continue;
    }

    if (lowerLine.includes('step') || lowerLine.includes('action')) {
      currentSection = 'steps';
      const value = extractStepContent(line);
      if (value) {
        stepCounter++;
        testCase.steps.push({ number: stepCounter, action: value });
      }
      continue;
    }

    if (lowerLine.includes('expected') || lowerLine.includes('result')) {
      currentSection = 'expectedResults';
      const value = line.split(':').slice(1).join(':').trim();
      if (value) testCase.expectedResults.push(value);
      continue;
    }

    if (lowerLine.includes('test data') || lowerLine.includes('data:')) {
      currentSection = 'testData';
      continue;
    }

    if (lowerLine.startsWith('tag') || lowerLine.startsWith('@')) {
      const tags = line.replace(/^tags?:?\s*/i, '').split(/[,\s]+/).filter(Boolean);
      testCase.tags.push(...tags.map(t => t.replace('@', '')));
      continue;
    }

    // Add content to current section
    if (currentSection === 'preconditions' && line.startsWith('-')) {
      testCase.preconditions.push(line.substring(1).trim());
    } else if (currentSection === 'steps') {
      const stepMatch = line.match(/^(\d+\.?\s*|\-\s*)/);
      if (stepMatch) {
        stepCounter++;
        testCase.steps.push({ 
          number: stepCounter, 
          action: line.replace(stepMatch[0], '').trim() 
        });
      }
    } else if (currentSection === 'expectedResults' && line.startsWith('-')) {
      testCase.expectedResults.push(line.substring(1).trim());
    } else if (currentSection === 'testData') {
      const [key, ...valueParts] = line.split(':');
      if (valueParts.length > 0) {
        testCase.testData[key.trim()] = valueParts.join(':').trim();
      }
    } else if (!testCase.description && currentSection === 'description') {
      testCase.description = line;
    }
  }

  // If no title, generate from description
  if (!testCase.title && testCase.description) {
    testCase.title = testCase.description.substring(0, 50) + (testCase.description.length > 50 ? '...' : '');
  }

  return testCase;
}

function extractStepContent(line) {
  // Remove common step prefixes
  return line
    .replace(/^(step\s*\d*:?\s*|action:?\s*)/i, '')
    .trim();
}

export function parseMultipleTestCases(content) {
  // Split by common test case separators
  const separators = /(?:^|\n)(?:---+|===+|Test Case \d+|TC[-_]?\d+)/gi;
  const sections = content.split(separators).filter(s => s.trim());

  if (sections.length <= 1) {
    return [parseManualTestCase(content)];
  }

  return sections.map(section => parseManualTestCase(section));
}

export default {
  parseManualTestCase,
  parseMultipleTestCases,
};

