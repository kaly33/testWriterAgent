/**
 * Code Validation Utilities
 * Validates generated test code for common issues
 */

/**
 * Validate JavaScript code for syntax errors
 */
export function validateJavaScriptCode(code) {
  const issues = [];
  
  // Check for basic syntax issues
  if (!code || code.trim().length === 0) {
    issues.push({ type: 'error', message: 'Generated code is empty' });
    return { valid: false, issues };
  }

  // Check for common missing imports
  const hasPlaywrightImport = code.includes('import') && code.includes('playwright') || 
                              code.includes('require') && code.includes('playwright');
  const hasTest = code.includes('test(') || code.includes('it(') || code.includes('describe(');
  
  if (!hasTest) {
    issues.push({ type: 'warning', message: 'No test cases found (missing test/it/describe)' });
  }

  // Check for TypeScript syntax in JavaScript
  if (code.match(/:\s*(Page|string|number|boolean|void|any)\s*[=;),]/)) {
    issues.push({ type: 'error', message: 'TypeScript syntax detected in JavaScript file (remove type annotations)' });
  }
  
  // Check for invalid imports
  if (code.includes("@playwright/page") || code.includes("'@playwright/page'") || code.includes('"@playwright/page"')) {
    issues.push({ type: 'error', message: 'Invalid import: @playwright/page does not exist. Use @playwright/test instead.' });
  }
  
  // Check for incorrect Page.open() usage
  if (code.includes('Page.open(')) {
    issues.push({ type: 'error', message: 'Incorrect Page.open() usage. Use page from test fixture: async ({ page })' });
  }
  
  // Check for private field access issues
  if (code.includes('.#page') || code.match(/loginPage\.#page/)) {
    issues.push({ type: 'error', message: 'Private field access issue. Use public this.page instead of #page' });
  }
  
  // Check for incorrect test parameters
  if (code.includes('async ({ test })') || code.includes('async ({ Page })')) {
    issues.push({ type: 'error', message: 'Incorrect test parameter. Use async ({ page }) instead' });
  }
  
  // Check for basic structure
  if (!code.includes('page') && !code.includes('cy') && !code.includes('driver')) {
    issues.push({ type: 'warning', message: 'No page/driver interactions found' });
  }

  // Check for common patterns
  const hasAssertions = code.includes('expect') || 
                        code.includes('assert') || 
                        code.includes('should');
  if (!hasAssertions) {
    issues.push({ type: 'warning', message: 'No assertions found in test code' });
  }

  // Try to detect syntax errors (basic check)
  try {
    // This is a basic check - full syntax validation would require a parser
    const openBraces = (code.match(/{/g) || []).length;
    const closeBraces = (code.match(/}/g) || []).length;
    const openParens = (code.match(/\(/g) || []).length;
    const closeParens = (code.match(/\)/g) || []).length;
    
    if (openBraces !== closeBraces) {
      issues.push({ type: 'error', message: `Mismatched braces: ${openBraces} open, ${closeBraces} close` });
    }
    if (openParens !== closeParens) {
      issues.push({ type: 'error', message: `Mismatched parentheses: ${openParens} open, ${closeParens} close` });
    }
  } catch (error) {
    issues.push({ type: 'warning', message: 'Could not validate syntax structure' });
  }

  return {
    valid: issues.filter(i => i.type === 'error').length === 0,
    issues,
  };
}

/**
 * Format generated code (basic formatting)
 */
export function formatCode(code) {
  // Remove extra blank lines (more than 2 consecutive)
  let formatted = code.replace(/\n{3,}/g, '\n\n');
  
  // Ensure proper spacing around braces (basic)
  formatted = formatted.replace(/\{([^\s])/g, '{ $1');
  formatted = formatted.replace(/([^\s])\}/g, '$1 }');
  
  // Remove trailing whitespace
  formatted = formatted.replace(/[ \t]+$/gm, '');
  
  return formatted.trim();
}

/**
 * Validate and format code
 */
export function validateAndFormat(code) {
  const validation = validateJavaScriptCode(code);
  const formatted = formatCode(code);
  
  return {
    ...validation,
    formatted,
  };
}

export default {
  validateJavaScriptCode,
  formatCode,
  validateAndFormat,
};
