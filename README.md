# 🤖 Test Writer Agent

An AI-powered automation test generator that creates production-ready test code from various input sources. Supports multiple testing frameworks, input formats, and LLM providers.

## ✨ Features

- **Multi-Framework Support**
  - 🎭 **Playwright** - Modern E2E testing
  - 🌲 **Cypress** - Developer-friendly testing
  - 🌐 **Selenium WebDriver** - Cross-browser automation
  - 📬 **Postman** - API testing collections

- **Flexible Input Sources**
  - 📝 Manual test cases (plain text)
  - 🥒 Gherkin/BDD feature files
  - 📄 Swagger/OpenAPI specifications
  - 🔗 URL analysis

- **Multiple LLM Providers**
  - 🦙 **Ollama** - FREE, runs locally, no API limits (recommended)
  - 🤖 **OpenAI** - GPT-4o-mini, GPT-4
  - ♊ **Google Gemini** - Free tier available

- **AI-Powered Generation**
  - Context-aware test creation
  - Page Object Model patterns
  - Best practices built-in

- **Advanced Features**
  - ⚡ **Parallel Generation** - Generate multiple tests simultaneously for faster execution
  - 📊 **Progress Tracking** - Real-time progress updates and generation statistics
  - ✅ **Code Validation** - Automatic syntax checking and validation of generated code
  - 🎨 **Code Formatting** - Automatic formatting for clean, readable test code
  - 🔄 **Retry Logic** - Automatic retry with exponential backoff for failed LLM calls

## 🚀 Quick Start

### Prerequisites

- Node.js 18 or higher
- One of: Ollama (free), OpenAI API key, or Gemini API key

### Installation

```bash
# Navigate to the project
cd testWriterAgent

# Install dependencies
npm install
```

### Option 1: Use Ollama (FREE - Recommended) 🦙

```bash
# Install Ollama (Mac)
brew install ollama

# Or download from https://ollama.com/download

# Pull a model
ollama pull llama3.2

# Start Ollama server (keep running)
ollama serve

# Configure .env
echo 'LLM_PROVIDER=ollama
OLLAMA_MODEL=llama3.2' > .env
```

### Option 2: Use OpenAI

```bash
echo 'LLM_PROVIDER=openai
OPENAI_API_KEY=sk-your-key-here' > .env
```

### Option 3: Use Google Gemini

```bash
echo 'LLM_PROVIDER=gemini
GEMINI_API_KEY=your-gemini-key' > .env
```

### Basic Usage

```bash
# Interactive mode (recommended for first-time users)
npm start

# Or use the CLI directly
node src/index.js interactive

# Parse and analyze input (no LLM needed)
node src/index.js parse examples/manual-test.txt
```

### Generate Tests

```bash
# Generate Playwright tests from Gherkin feature file
node src/index.js generate -i examples/login.feature -f playwright

# Generate Cypress tests from Gherkin feature file
node src/index.js generate -i examples/login.feature -f cypress

# Generate Selenium tests from manual test cases
node src/index.js generate -i examples/manual-test.txt -f selenium

# Generate Postman API tests from Swagger/OpenAPI spec
node src/index.js generate -i examples/swagger.json -f postman

# Generate for ALL frameworks at once
node src/index.js generate -i examples/manual-test.txt --all-frameworks

# Generate tests in parallel (faster for multiple test cases)
node src/index.js generate -i examples/login.feature -f playwright --parallel
```

## 📖 Usage Guide

### CLI Commands

```bash
# Generate tests
node src/index.js generate [options]

Options:
  -i, --input <path>       Input file or URL
  -t, --type <type>        Input type (auto, manual, gherkin, swagger, url)
  -f, --framework <name>   Target framework (playwright, cypress, selenium, postman)
  -b, --base-url <url>     Base URL for tests
  --enhance                Enhance tests with AI suggestions
  --all-frameworks         Generate for all supported frameworks
  --parallel               Generate tests in parallel (faster but uses more resources)

# Interactive mode
node src/index.js interactive

# Parse input without generating
node src/index.js parse <input>

# List supported frameworks
node src/index.js frameworks
```

### Input Formats

#### 1. Manual Test Cases (Plain Text)

```text
Test Case: User Login

Description: Verify login functionality

Preconditions:
- User exists in the system

Steps:
1. Enter email
2. Enter password
3. Click login

Expected Results:
- User is redirected to dashboard

Test Data:
email: test@example.com
password: Test123
```

#### 2. Gherkin Feature Files

```gherkin
Feature: User Login
  Scenario: Successful login
    Given I am on the login page
    When I enter valid credentials
    Then I should see the dashboard
```

#### 3. Swagger/OpenAPI Specifications

Provide a JSON or YAML file following the OpenAPI 3.0 specification.

#### 4. URL Analysis

Simply provide a URL and the agent will analyze it and generate appropriate test cases.

### Output Structure

Generated tests are saved in the `output/` directory:

```
output/
├── playwright/
│   └── user-login.spec.js
├── cypress/
│   └── user-login.cy.js
├── selenium/
│   └── user-login.test.js
└── postman/
    └── api-tests.postman_collection.json
```

## 🔧 Configuration

Create a `.env` file with the following variables:

```env
# LLM Provider: 'ollama', 'openai', or 'gemini'
LLM_PROVIDER=ollama

# Ollama (local, FREE)
OLLAMA_MODEL=llama3.2
OLLAMA_BASE_URL=http://localhost:11434

# OpenAI (if using)
OPENAI_API_KEY=your_openai_api_key
OPENAI_MODEL=gpt-4o-mini

# Gemini (if using)
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.0-flash

# Output settings
OUTPUT_DIR=./output
DEFAULT_FRAMEWORK=playwright
BASE_URL=http://localhost:3000
```

## 🦙 Ollama Models

| Model | Size | Best For |
|-------|------|----------|
| `llama3.2` | 2GB | Fast, good quality (default) |
| `llama3.2:1b` | 1.3GB | Faster, lighter |
| `codellama` | 4GB | Code-focused |
| `mistral` | 4GB | Great quality |

To use a different model:
```bash
ollama pull mistral
# Then update .env: OLLAMA_MODEL=mistral
```

## 📁 Project Structure

```
testWriterAgent/
├── src/
│   ├── index.js              # CLI entry point
│   ├── config/
│   │   └── index.js          # Configuration management
│   ├── agents/
│   │   └── testWriterAgent.js # Main agent orchestrator
│   ├── generators/
│   │   ├── index.js          # Generator router
│   │   ├── playwrightGenerator.js
│   │   ├── cypressGenerator.js
│   │   ├── seleniumGenerator.js
│   │   └── postmanGenerator.js
│   ├── parsers/
│   │   ├── index.js          # Parser router
│   │   ├── manualTestParser.js
│   │   ├── gherkinParser.js
│   │   ├── swaggerParser.js
│   │   └── urlAnalyzer.js
│   └── utils/
│       ├── fileUtils.js
│       ├── llmClient.js      # Multi-provider LLM client
│       ├── codeValidator.js  # Code validation and formatting
│       └── fixPlaywrightTests.js # Test file fixer utility
├── examples/                  # Example input files
│   ├── manual-test.txt
│   ├── login.feature
│   └── swagger.json
├── output/                    # Generated tests
├── package.json
└── README.md
```

## 🧪 Examples

### Generate Playwright Tests from Gherkin

```bash
node src/index.js generate -i examples/login.feature -f playwright
```

### Generate Cypress Tests from Manual Test Cases

```bash
node src/index.js generate -i examples/manual-test.txt -f cypress
```

### Generate API Tests from Swagger

```bash
node src/index.js generate -i examples/swagger.json -f postman
```

### Generate Tests for All Frameworks

```bash
node src/index.js generate -i examples/manual-test.txt --all-frameworks
```

### Generate Tests in Parallel

```bash
# Generate multiple tests simultaneously (faster for large test suites)
node src/index.js generate -i examples/login.feature -f playwright --parallel
```

### Interactive Session

```bash
node src/index.js interactive
```

## 🛠️ Extending the Agent

### Adding a New Generator

1. Create a new generator file in `src/generators/`
2. Implement the required exports:
   - `generateXxxTest(testCase, options)`
   - `generateXxxTestFile(testCase, options)`
   - `generateXxxTestSuite(testCases, options)`
3. Register in `src/generators/index.js`

### Adding a New Parser

1. Create a new parser file in `src/parsers/`
2. Implement the parsing logic
3. Register in `src/parsers/index.js`

### Adding a New LLM Provider

1. Add configuration in `src/config/index.js`
2. Add client function in `src/utils/llmClient.js`
3. Update the `generateCompletion` router

## 🚀 Advanced Features

### Parallel Test Generation

Generate multiple tests simultaneously to speed up the process:

```bash
# Generate tests in parallel (default: 3 concurrent tests)
node src/index.js generate -i examples/login.feature -f playwright --parallel
```

**Benefits:**
- Faster generation for large test suites
- Reduces total generation time by up to 3x
- Best for 3+ test cases

**Note:** Uses more system resources and LLM API quota. Use when you have multiple test cases to generate.

### Progress Tracking & Statistics

The agent provides real-time progress updates and detailed statistics:

```
⏱️  Statistics:
  Duration: 12.45s
  Tests Generated: 5
  Tests Failed: 0
  Success Rate: 100.0%

📊 Summary:
  Test Cases: 5
  ✓ playwright: 5 file(s) generated
```

### Code Validation & Formatting

Generated code is automatically:
- **Validated** for syntax errors and common issues
- **Formatted** for readability (removes extra blank lines, fixes spacing)
- **Checked** for missing imports, assertions, and structure

Validation warnings are displayed in the output if issues are detected.

### Retry Logic

The agent automatically retries failed LLM calls:
- Up to 3 retry attempts
- Exponential backoff (1s, 2s, 4s delays)
- Skips retries for non-retryable errors (API keys, missing models)

This improves reliability when dealing with network issues or temporary LLM service problems.

## 🔍 Troubleshooting

### Ollama not responding
```bash
# Make sure Ollama is running
ollama serve

# Check if model is installed
ollama list
```

### OpenAI quota exceeded
- Check your billing at https://platform.openai.com/account/billing
- Or switch to Ollama (free)

### Gemini rate limit
- Wait and retry, or switch to Ollama

## 📝 License

MIT

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.
