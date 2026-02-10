#!/usr/bin/env node

/**
 * Test Writer Agent CLI
 * AI-powered automation test generator
 */

import { Command } from 'commander';
import inquirer from 'inquirer';
import chalk from 'chalk';
import ora from 'ora';
import { createAgent } from './agents/testWriterAgent.js';
import { validateConfig, config } from './config/index.js';
import { readFile, fileExists } from './utils/fileUtils.js';
import { getSupportedFrameworks } from './generators/index.js';

const program = new Command();

program
  .name('test-writer')
  .description('AI-powered automation test generator')
  .version('1.0.0');

// Generate command
program
  .command('generate')
  .alias('g')
  .description('Generate automation tests from input')
  .option('-i, --input <path>', 'Input file or URL')
  .option('-t, --type <type>', 'Input type (auto, manual, gherkin, swagger, url)', 'auto')
  .option('-f, --framework <framework>', 'Target framework (playwright, cypress, selenium, postman)', 'playwright')
  .option('-o, --output <dir>', 'Output directory')
  .option('-b, --base-url <url>', 'Base URL for tests')
  .option('--enhance', 'Enhance tests with AI suggestions')
  .option('--all-frameworks', 'Generate for all supported frameworks')
  .option('--parallel', 'Generate tests in parallel (faster but uses more resources)')
  .action(async (options) => {
    try {
      validateConfig();
      await runGenerate(options);
    } catch (error) {
      console.error(chalk.red(`\n❌ Error: ${error.message}`));
      process.exit(1);
    }
  });

// Interactive mode
program
  .command('interactive')
  .alias('i')
  .description('Interactive mode for test generation')
  .action(async () => {
    try {
      validateConfig();
      await runInteractive();
    } catch (error) {
      console.error(chalk.red(`\n❌ Error: ${error.message}`));
      process.exit(1);
    }
  });

// List frameworks
program
  .command('frameworks')
  .description('List supported frameworks')
  .action(() => {
    console.log(chalk.cyan('\n📦 Supported Frameworks:\n'));
    const frameworks = getSupportedFrameworks();
    for (const fw of frameworks) {
      console.log(`  ${chalk.green('•')} ${chalk.bold(fw.name)} - ${fw.description}`);
      console.log(`    File extension: ${chalk.dim(fw.fileExtension)}`);
    }
    console.log('');
  });

// Parse and show
program
  .command('parse <input>')
  .description('Parse input and show detected test cases')
  .option('-t, --type <type>', 'Input type (auto, manual, gherkin, swagger, url)', 'auto')
  .action(async (input, options) => {
    try {
      const agent = createAgent();
      const spinner = ora('Parsing input...').start();
      
      let content = input;
      if (await fileExists(input)) {
        content = await readFile(input);
      }
      
      const parsed = await agent.parseInput(content, options.type);
      spinner.succeed('Input parsed successfully');
      
      console.log(chalk.cyan('\n📋 Parsed Test Cases:\n'));
      console.log(`Type: ${chalk.bold(parsed.type)}`);
      console.log(`Source: ${chalk.dim(parsed.source)}`);
      console.log(`Test Cases: ${chalk.bold(parsed.testCases.length)}\n`);
      
      for (const tc of parsed.testCases) {
        console.log(`  ${chalk.green('•')} ${tc.title || 'Untitled'}`);
        if (tc.description) {
          console.log(`    ${chalk.dim(tc.description.substring(0, 80))}...`);
        }
      }
      console.log('');
    } catch (error) {
      console.error(chalk.red(`\n❌ Error: ${error.message}`));
      process.exit(1);
    }
  });

async function runGenerate(options) {
  const agent = createAgent({
    baseUrl: options.baseUrl,
  });

  // If no input, prompt for it
  let input = options.input;
  if (!input) {
    const answers = await inquirer.prompt([
      {
        type: 'input',
        name: 'input',
        message: 'Enter input (file path, URL, or test description):',
        validate: (value) => value.length > 0 || 'Please enter an input',
      },
    ]);
    input = answers.input;
  }

  // Determine frameworks to generate for
  let frameworks = [options.framework];
  if (options.allFrameworks) {
    frameworks = ['playwright', 'cypress', 'selenium', 'postman'];
  }

  // Read input if it's a file
  let content = input;
  if (await fileExists(input)) {
    content = await readFile(input);
  }

  console.log(chalk.cyan('\n🤖 Test Writer Agent\n'));
  console.log(`Input: ${chalk.dim(input.substring(0, 50))}${input.length > 50 ? '...' : ''}`);
  console.log(`Type: ${chalk.bold(options.type)}`);
  console.log(`Framework(s): ${chalk.bold(frameworks.join(', '))}`);
  console.log('');

  const spinner = ora('Generating tests...').start();
  let currentTest = null;
  let currentFramework = null;

  try {
    const result = await agent.generate(content, {
      inputType: options.type,
      framework: frameworks,
      enhance: options.enhance,
      baseUrl: options.baseUrl,
      parallel: options.parallel,
      onProgress: (progress) => {
        if (progress.step === 'parsing') {
          spinner.text = progress.message;
        } else if (progress.step === 'parsed') {
          spinner.text = progress.message;
        } else if (progress.step === 'generating') {
          currentFramework = progress.framework;
          spinner.text = `Generating ${progress.framework} tests...`;
        } else if (progress.testCase) {
          const statusIcon = progress.status === 'success' ? '✓' : 
                           progress.status === 'error' ? '✗' : '⟳';
          spinner.text = `${statusIcon} ${progress.testCase}`;
        } else if (progress.step === 'generated') {
          spinner.text = progress.message;
        }
      },
    });

    spinner.succeed('Tests generated successfully!');

    // Display statistics
    if (result.stats) {
      console.log(chalk.cyan('\n⏱️  Statistics:\n'));
      console.log(`  Duration: ${chalk.bold((result.stats.duration / 1000).toFixed(2))}s`);
      console.log(`  Tests Generated: ${chalk.green(result.stats.testsGenerated)}`);
      if (result.stats.testsFailed > 0) {
        console.log(`  Tests Failed: ${chalk.red(result.stats.testsFailed)}`);
      }
      console.log(`  Success Rate: ${chalk.bold(result.summary.successRate)}%`);
    }

    // Display results
    console.log(chalk.cyan('\n📊 Summary:\n'));
    console.log(`  Test Cases: ${chalk.bold(result.summary.totalTestCases)}`);
    
    for (const [fw, count] of Object.entries(result.summary.generated)) {
      const icon = count > 0 ? chalk.green('✓') : chalk.red('✗');
      console.log(`  ${icon} ${fw}: ${count} file(s) generated`);
    }

    if (result.summary.errors.length > 0) {
      console.log(chalk.yellow('\n⚠️  Errors:'));
      for (const err of result.summary.errors) {
        const testCaseInfo = err.testCase ? ` (${err.testCase})` : '';
        console.log(`  ${chalk.red('•')} ${err.framework}${testCaseInfo}: ${err.error}`);
      }
    }

    // Show generated file paths
    console.log(chalk.cyan('\n📁 Generated Files:\n'));
    for (const [fw, files] of Object.entries(result.results)) {
      if (Array.isArray(files)) {
        for (const file of files) {
          if (file.filePath) {
            console.log(`  ${chalk.green('•')} ${file.filePath}`);
          }
        }
      } else if (files.filePath) {
        console.log(`  ${chalk.green('•')} ${files.filePath}`);
      }
    }
    console.log('');

  } catch (error) {
    spinner.fail('Generation failed');
    throw error;
  }
}

async function runInteractive() {
  console.log(chalk.cyan('\n🤖 Test Writer Agent - Interactive Mode\n'));
  console.log(chalk.dim(`LLM Provider: ${config.llmProvider.toUpperCase()}`));
  console.log(chalk.dim('Type "help" for commands, "exit" to quit\n'));

  const agent = createAgent();
  let context = {};

  while (true) {
    const { action } = await inquirer.prompt([
      {
        type: 'list',
        name: 'action',
        message: 'What would you like to do?',
        choices: [
          { name: '📝 Generate tests from input', value: 'generate' },
          { name: '🔍 Parse and analyze input', value: 'parse' },
          { name: '💬 Chat with AI assistant', value: 'chat' },
          { name: '📦 Show supported frameworks', value: 'frameworks' },
          { name: '🚪 Exit', value: 'exit' },
        ],
      },
    ]);

    if (action === 'exit') {
      console.log(chalk.cyan('\nGoodbye! 👋\n'));
      break;
    }

    if (action === 'frameworks') {
      const frameworks = getSupportedFrameworks();
      console.log(chalk.cyan('\n📦 Supported Frameworks:\n'));
      for (const fw of frameworks) {
        console.log(`  ${chalk.green('•')} ${chalk.bold(fw.name)} - ${fw.description}`);
      }
      console.log('');
      continue;
    }

    if (action === 'chat') {
      const { message } = await inquirer.prompt([
        {
          type: 'input',
          name: 'message',
          message: 'You:',
        },
      ]);

      const spinner = ora('Thinking...').start();
      try {
        const response = await agent.chat(message, context);
        spinner.stop();
        console.log(chalk.cyan('\n🤖 Agent:'), response, '\n');
      } catch (error) {
        spinner.fail('Failed to get response');
        console.error(chalk.red(error.message));
      }
      continue;
    }

    if (action === 'parse' || action === 'generate') {
      const { inputMethod } = await inquirer.prompt([
        {
          type: 'list',
          name: 'inputMethod',
          message: 'How would you like to provide input?',
          choices: [
            { name: '📄 File path', value: 'file' },
            { name: '🌐 URL', value: 'url' },
            { name: '✏️  Type/paste content', value: 'content' },
          ],
        },
      ]);

      let input;
      if (inputMethod === 'file') {
        const { filePath } = await inquirer.prompt([
          {
            type: 'input',
            name: 'filePath',
            message: 'Enter file path:',
          },
        ]);
        input = await readFile(filePath);
        context.lastInput = 'file';
      } else if (inputMethod === 'url') {
        const { url } = await inquirer.prompt([
          {
            type: 'input',
            name: 'url',
            message: 'Enter URL:',
          },
        ]);
        input = url;
        context.lastInput = 'url';
      } else {
        const { content } = await inquirer.prompt([
          {
            type: 'editor',
            name: 'content',
            message: 'Enter your test case or specification:',
          },
        ]);
        input = content;
        context.lastInput = 'content';
      }

      if (action === 'parse') {
        const spinner = ora('Parsing...').start();
        try {
          const parsed = await agent.parseInput(input, 'auto');
          spinner.succeed('Parsed successfully');
          
          console.log(chalk.cyan('\n📋 Results:\n'));
          console.log(`  Type: ${chalk.bold(parsed.type)}`);
          console.log(`  Test Cases: ${chalk.bold(parsed.testCases.length)}\n`);
          
          for (const tc of parsed.testCases) {
            console.log(`  ${chalk.green('•')} ${tc.title || 'Untitled'}`);
          }
          console.log('');
          
          context.testCases = parsed.testCases;
        } catch (error) {
          spinner.fail('Parse failed');
          console.error(chalk.red(error.message));
        }
      } else {
        // Generate
        const { framework } = await inquirer.prompt([
          {
            type: 'list',
            name: 'framework',
            message: 'Select target framework:',
            choices: [
              { name: 'Playwright', value: 'playwright' },
              { name: 'Cypress', value: 'cypress' },
              { name: 'Selenium', value: 'selenium' },
              { name: 'Postman', value: 'postman' },
              { name: 'All frameworks', value: 'all' },
            ],
          },
        ]);

        const frameworks = framework === 'all' 
          ? ['playwright', 'cypress', 'selenium', 'postman'] 
          : [framework];

        context.lastFramework = framework;

        // Ask about parallel mode if multiple test cases
        let useParallel = false;
        const parsed = await agent.parseInput(input, 'auto');
        if (parsed.testCases.length > 1) {
          const { parallel } = await inquirer.prompt([
            {
              type: 'confirm',
              name: 'parallel',
              message: `Generate ${parsed.testCases.length} tests in parallel? (faster but uses more resources)`,
              default: false,
            },
          ]);
          useParallel = parallel;
        }

        const spinner = ora('Generating tests...').start();
        try {
          const result = await agent.generate(input, { 
            framework: frameworks,
            parallel: useParallel,
            onProgress: (progress) => {
              if (progress.testCase) {
                const icon = progress.status === 'success' ? '✓' : 
                           progress.status === 'error' ? '✗' : '⟳';
                spinner.text = `${icon} ${progress.testCase}`;
              } else if (progress.step === 'generating') {
                spinner.text = `Generating ${progress.framework} tests...`;
              } else if (progress.message) {
                spinner.text = progress.message;
              }
            },
          });
          spinner.succeed('Generated successfully');

          // Show statistics if available
          if (result.stats) {
            console.log(chalk.cyan('\n⏱️  Statistics:\n'));
            console.log(`  Duration: ${chalk.bold((result.stats.duration / 1000).toFixed(2))}s`);
            console.log(`  Success Rate: ${chalk.bold(result.summary.successRate)}%`);
          }

          console.log(chalk.cyan('\n📊 Summary:\n'));
          console.log(`  Test Cases: ${chalk.bold(result.summary.totalTestCases)}`);
          
          for (const [fw, count] of Object.entries(result.summary.generated)) {
            const icon = count > 0 ? chalk.green('✓') : chalk.red('✗');
            console.log(`  ${icon} ${fw}: ${count} file(s)`);
          }

          // Show errors if any
          if (result.summary.errors && result.summary.errors.length > 0) {
            console.log(chalk.yellow('\n⚠️  Errors:\n'));
            for (const err of result.summary.errors) {
              const testCaseInfo = err.testCase ? ` (${err.testCase})` : '';
              console.log(`  ${chalk.red('✗')} ${err.framework}${testCaseInfo}: ${err.error}`);
            }
          }

          console.log(chalk.cyan('\n📁 Files:\n'));
          for (const [fw, files] of Object.entries(result.results)) {
            if (Array.isArray(files)) {
              for (const file of files) {
                if (file.filePath) {
                  const validationIcon = file.validation?.valid !== false ? '' : chalk.yellow(' ⚠');
                  console.log(`  ${chalk.green('•')} ${file.filePath}${validationIcon}`);
                }
              }
            } else if (files.filePath) {
              console.log(`  ${chalk.green('•')} ${files.filePath}`);
            }
          }
          console.log('');

          context.testCases = result.testCases;
        } catch (error) {
          spinner.fail('Generation failed');
          console.error(chalk.red(error.message));
        }
      }
    }
  }
}

// Run CLI
// If no command provided, run interactive mode
if (process.argv.length === 2) {
  runInteractive().catch(console.error);
} else {
  program.parse();
}

