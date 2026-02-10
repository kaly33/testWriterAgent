/**
 * Parser for Gherkin/Cucumber feature files
 * Converts BDD scenarios to structured test data
 */

// Note: Using custom parser instead of @cucumber/gherkin for simplicity
// The @cucumber/gherkin package is available if advanced parsing is needed

export async function parseGherkinFile(content) {
  return new Promise((resolve, reject) => {
    const result = {
      type: 'gherkin',
      feature: null,
      scenarios: [],
    };

    try {
      // Simple parser for Gherkin syntax
      const parsed = parseGherkinContent(content);
      resolve(parsed);
    } catch (error) {
      reject(new Error(`Failed to parse Gherkin file: ${error.message}`));
    }
  });
}

function parseGherkinContent(content) {
  const lines = content.split('\n');
  const result = {
    type: 'gherkin',
    feature: {
      name: '',
      description: '',
      tags: [],
    },
    scenarios: [],
  };

  let currentScenario = null;
  let currentSection = null;
  let inExamples = false;
  let exampleHeaders = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    
    if (!line || line.startsWith('#')) continue;

    // Parse tags
    if (line.startsWith('@')) {
      const tags = line.split(/\s+/).filter(t => t.startsWith('@'));
      if (currentScenario) {
        currentScenario.tags.push(...tags);
      } else {
        result.feature.tags.push(...tags);
      }
      continue;
    }

    // Parse Feature
    if (line.startsWith('Feature:')) {
      result.feature.name = line.replace('Feature:', '').trim();
      continue;
    }

    // Parse Background
    if (line.startsWith('Background:')) {
      currentScenario = {
        type: 'background',
        name: 'Background',
        tags: [],
        steps: [],
      };
      result.background = currentScenario;
      continue;
    }

    // Parse Scenario or Scenario Outline
    if (line.startsWith('Scenario Outline:') || line.startsWith('Scenario Template:')) {
      currentScenario = {
        type: 'scenario_outline',
        name: line.replace(/Scenario (Outline|Template):/, '').trim(),
        tags: [],
        steps: [],
        examples: [],
      };
      result.scenarios.push(currentScenario);
      inExamples = false;
      continue;
    }

    if (line.startsWith('Scenario:')) {
      currentScenario = {
        type: 'scenario',
        name: line.replace('Scenario:', '').trim(),
        tags: [],
        steps: [],
      };
      result.scenarios.push(currentScenario);
      inExamples = false;
      continue;
    }

    // Parse Examples
    if (line.startsWith('Examples:') || line.startsWith('Scenarios:')) {
      inExamples = true;
      exampleHeaders = [];
      continue;
    }

    // Parse example table
    if (inExamples && line.startsWith('|')) {
      const cells = line.split('|').slice(1, -1).map(c => c.trim());
      if (exampleHeaders.length === 0) {
        exampleHeaders = cells;
      } else {
        const example = {};
        cells.forEach((cell, index) => {
          example[exampleHeaders[index]] = cell;
        });
        currentScenario.examples.push(example);
      }
      continue;
    }

    // Parse steps (Given, When, Then, And, But)
    const stepMatch = line.match(/^(Given|When|Then|And|But)\s+(.+)$/i);
    if (stepMatch && currentScenario) {
      currentScenario.steps.push({
        keyword: stepMatch[1],
        text: stepMatch[2],
      });
      continue;
    }

    // Parse data tables in steps
    if (line.startsWith('|') && currentScenario && currentScenario.steps.length > 0) {
      const lastStep = currentScenario.steps[currentScenario.steps.length - 1];
      if (!lastStep.dataTable) {
        lastStep.dataTable = [];
      }
      const cells = line.split('|').slice(1, -1).map(c => c.trim());
      lastStep.dataTable.push(cells);
      continue;
    }

    // Parse doc strings
    if (line.startsWith('"""') || line.startsWith("'''")) {
      const delimiter = line.substring(0, 3);
      let docString = '';
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(delimiter)) {
        docString += lines[i] + '\n';
        i++;
      }
      if (currentScenario && currentScenario.steps.length > 0) {
        currentScenario.steps[currentScenario.steps.length - 1].docString = docString.trim();
      }
      continue;
    }
  }

  return result;
}

export function gherkinToTestCases(gherkinData) {
  const testCases = [];

  for (const scenario of gherkinData.scenarios) {
    if (scenario.type === 'scenario_outline' && scenario.examples.length > 0) {
      // Generate a test case for each example
      scenario.examples.forEach((example, index) => {
        testCases.push({
          type: 'gherkin',
          title: `${scenario.name} - Example ${index + 1}`,
          tags: scenario.tags,
          steps: scenario.steps.map(step => ({
            ...step,
            text: replaceExamplePlaceholders(step.text, example),
          })),
          testData: example,
          background: gherkinData.background,
        });
      });
    } else {
      testCases.push({
        type: 'gherkin',
        title: scenario.name,
        tags: scenario.tags,
        steps: scenario.steps,
        background: gherkinData.background,
      });
    }
  }

  return testCases;
}

function replaceExamplePlaceholders(text, example) {
  let result = text;
  for (const [key, value] of Object.entries(example)) {
    result = result.replace(new RegExp(`<${key}>`, 'g'), value);
  }
  return result;
}

export default {
  parseGherkinFile,
  gherkinToTestCases,
};

