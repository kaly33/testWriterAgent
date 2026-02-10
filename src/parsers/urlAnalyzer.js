/**
 * URL Analyzer
 * Analyzes web pages and extracts testable elements
 * Note: This is a structural analyzer - actual page crawling would require puppeteer/playwright
 */

export function analyzeUrl(url) {
  const parsed = new URL(url);
  
  return {
    type: 'url',
    url: url,
    protocol: parsed.protocol,
    hostname: parsed.hostname,
    port: parsed.port || (parsed.protocol === 'https:' ? '443' : '80'),
    pathname: parsed.pathname,
    searchParams: Object.fromEntries(parsed.searchParams),
    isSecure: parsed.protocol === 'https:',
  };
}

export function generateUrlTestCases(urlData, pageElements = null) {
  const testCases = [];

  // Basic page load test
  testCases.push({
    type: 'url',
    title: `Page Load - ${urlData.pathname || '/'}`,
    url: urlData.url,
    testType: 'pageLoad',
    description: `Verify that ${urlData.url} loads successfully`,
    assertions: [
      { type: 'status', expected: 200 },
      { type: 'title', expected: 'not empty' },
    ],
  });

  // Security test for HTTPS
  if (!urlData.isSecure) {
    testCases.push({
      type: 'url',
      title: `Security Check - HTTPS Redirect`,
      url: urlData.url,
      testType: 'security',
      description: `Verify that HTTP redirects to HTTPS`,
    });
  }

  // Path-based test cases
  const pathSegments = urlData.pathname.split('/').filter(Boolean);
  
  if (pathSegments.includes('login') || pathSegments.includes('signin')) {
    testCases.push(...generateLoginTestCases(urlData));
  }

  if (pathSegments.includes('register') || pathSegments.includes('signup')) {
    testCases.push(...generateRegistrationTestCases(urlData));
  }

  if (pathSegments.includes('search')) {
    testCases.push(...generateSearchTestCases(urlData));
  }

  if (pathSegments.includes('cart') || pathSegments.includes('checkout')) {
    testCases.push(...generateEcommerceTestCases(urlData));
  }

  // If page elements are provided (from actual page analysis)
  if (pageElements) {
    testCases.push(...generateElementBasedTestCases(urlData, pageElements));
  }

  return testCases;
}

function generateLoginTestCases(urlData) {
  return [
    {
      type: 'url',
      title: 'Login - Valid Credentials',
      url: urlData.url,
      testType: 'form',
      description: 'Verify successful login with valid credentials',
      formData: {
        username: '{{validUsername}}',
        password: '{{validPassword}}',
      },
      assertions: [
        { type: 'redirect', expected: '/dashboard' },
        { type: 'element', selector: '.user-profile', expected: 'visible' },
      ],
    },
    {
      type: 'url',
      title: 'Login - Invalid Credentials',
      url: urlData.url,
      testType: 'form',
      description: 'Verify error message with invalid credentials',
      formData: {
        username: 'invalid@test.com',
        password: 'wrongpassword',
      },
      assertions: [
        { type: 'element', selector: '.error-message', expected: 'visible' },
        { type: 'url', expected: urlData.url },
      ],
    },
    {
      type: 'url',
      title: 'Login - Empty Fields',
      url: urlData.url,
      testType: 'form',
      description: 'Verify validation for empty fields',
      formData: {
        username: '',
        password: '',
      },
      assertions: [
        { type: 'validation', expected: 'required fields error' },
      ],
    },
  ];
}

function generateRegistrationTestCases(urlData) {
  return [
    {
      type: 'url',
      title: 'Registration - Valid Data',
      url: urlData.url,
      testType: 'form',
      description: 'Verify successful registration with valid data',
      formData: {
        email: '{{uniqueEmail}}',
        password: '{{validPassword}}',
        confirmPassword: '{{validPassword}}',
      },
      assertions: [
        { type: 'redirect', expected: '/welcome' },
        { type: 'element', selector: '.success-message', expected: 'visible' },
      ],
    },
    {
      type: 'url',
      title: 'Registration - Password Mismatch',
      url: urlData.url,
      testType: 'form',
      description: 'Verify error when passwords do not match',
      formData: {
        email: 'test@example.com',
        password: 'Password123',
        confirmPassword: 'DifferentPassword',
      },
      assertions: [
        { type: 'element', selector: '.error-message', expected: 'visible' },
      ],
    },
  ];
}

function generateSearchTestCases(urlData) {
  return [
    {
      type: 'url',
      title: 'Search - Valid Query',
      url: urlData.url,
      testType: 'search',
      description: 'Verify search returns results for valid query',
      searchQuery: '{{searchTerm}}',
      assertions: [
        { type: 'element', selector: '.search-results', expected: 'visible' },
        { type: 'count', selector: '.search-result-item', expected: '> 0' },
      ],
    },
    {
      type: 'url',
      title: 'Search - No Results',
      url: urlData.url,
      testType: 'search',
      description: 'Verify appropriate message when no results found',
      searchQuery: 'xyznonexistentquery123',
      assertions: [
        { type: 'element', selector: '.no-results-message', expected: 'visible' },
      ],
    },
  ];
}

function generateEcommerceTestCases(urlData) {
  return [
    {
      type: 'url',
      title: 'Cart - Add Item',
      url: urlData.url,
      testType: 'ecommerce',
      description: 'Verify item can be added to cart',
      actions: [
        { type: 'click', selector: '.add-to-cart-btn' },
      ],
      assertions: [
        { type: 'element', selector: '.cart-count', expected: '1' },
      ],
    },
    {
      type: 'url',
      title: 'Cart - Remove Item',
      url: urlData.url,
      testType: 'ecommerce',
      description: 'Verify item can be removed from cart',
      actions: [
        { type: 'click', selector: '.remove-item-btn' },
      ],
      assertions: [
        { type: 'element', selector: '.empty-cart-message', expected: 'visible' },
      ],
    },
  ];
}

function generateElementBasedTestCases(urlData, elements) {
  const testCases = [];

  // Generate tests for forms
  if (elements.forms && elements.forms.length > 0) {
    for (const form of elements.forms) {
      testCases.push({
        type: 'url',
        title: `Form Submission - ${form.id || form.name || 'Form'}`,
        url: urlData.url,
        testType: 'form',
        description: `Test form submission for ${form.id || 'form'}`,
        formSelector: form.selector,
        fields: form.fields,
      });
    }
  }

  // Generate tests for buttons
  if (elements.buttons && elements.buttons.length > 0) {
    for (const button of elements.buttons) {
      testCases.push({
        type: 'url',
        title: `Button Click - ${button.text || button.id}`,
        url: urlData.url,
        testType: 'interaction',
        description: `Test clicking ${button.text || button.id}`,
        action: { type: 'click', selector: button.selector },
      });
    }
  }

  // Generate tests for links
  if (elements.links && elements.links.length > 0) {
    for (const link of elements.links) {
      if (link.href && !link.href.startsWith('#') && !link.href.startsWith('javascript:')) {
        testCases.push({
          type: 'url',
          title: `Navigation - ${link.text || link.href}`,
          url: urlData.url,
          testType: 'navigation',
          description: `Test navigation to ${link.href}`,
          action: { type: 'click', selector: link.selector },
          assertions: [
            { type: 'url', expected: link.href },
          ],
        });
      }
    }
  }

  return testCases;
}

export default {
  analyzeUrl,
  generateUrlTestCases,
};

