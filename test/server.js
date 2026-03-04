const express = require('express');
const { exec } = require('child_process');
const path = require('path');

const app = express();
const PORT = 3000;

// Siin on võimalik jooksutada "concurrency" teste // Need testid kontrollivad, mis juhtub siis, kui mitu kasutajat proovivad reserveerida/osta samal ajal ühte ja samat toodet

function htmlTemplate(title, bodyContent) {
  return `
  <!DOCTYPE html>
  <html>
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <title>${title}</title>
      <style>
        body {
          font-family: Arial, sans-serif;
          margin: 2em auto;
          padding: 1em;
          max-width: 800px;
          background: #1b1b2f;
          color: #f1f1f1;
        }
        h1 { color: #00d1d1; }
        h2 { color: #00ff90; margin-top: 2em; }
        pre {
          background: #121223;
          padding: 1em;
          border-radius: 6px;
          overflow-x: auto;
          border: 1px solid #333;
        }
        .link-btn {
          display: inline-block;
          background: #00d1d1;
          color: #000;
          padding: 10px 20px;
          margin-top: 1em;
          text-decoration: none;
          border-radius: 5px;
        }
        .link-btn:hover {
          background: #00ff90;
        }
        .status-ok { color: #00ff90; }
        .status-fail { color: #ff5050; }
      </style>
    </head>
    <body>
      ${bodyContent}
    </body>
  </html>
  `;
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

async function runTestScript(scriptName) {
  const fullPath = path.resolve(__dirname, scriptName);
  return new Promise((resolve) => {
    exec(`node ${fullPath}`, {
      timeout: 25000,
      env: { ...process.env, API_URL: process.env.API_URL || 'http://backend:8080/api' }
    }, (err, stdout, stderr) => {
      resolve({
        success: !err,
        output: `${stdout}${stderr ? '\n' + stderr : ''}`,
        code: err ? err.code : 0
      });
    });
  });
}

app.get('/', (req, res) => {
  const html = `
    <h1>Test Dashboard</h1>
    <p>Run tests to simulate concurrent product checkouts.</p>

    <a class="link-btn" href="/run/checkout">Single Product Test</a>
    <p>Simulates 2 users racing to buy the same product.</p>

    <a class="link-btn" href="/run/multi">Multiple Product Test</a>
    <p>Simulates simultaneous reservations of various items.</p>

    <a class="link-btn" href="/run/all">Run All</a>
    <p>Executes all concurrency scenarios.</p>

    <h2>Environment Setup</h2>
    <ul>
      <li>Backend must be available at <code>http://backend:8080</code></li>
      <li>Ensure test data is loaded into the DB</li>
    </ul>
  `;
  res.send(htmlTemplate('Concurrency Tests', html));
});

app.get('/run/checkout', async (req, res) => {
  const result = await runTestScript('concurrent-checkout-test.js');
  const html = `
    <a href="/" class="link-btn">Back</a>
    <h1>Single Product Test</h1>
    <p class="${result.success ? 'status-ok' : 'status-fail'}">
      ${result.success ? '✓ Success' : '✗ Failed'}
    </p>
    <pre>${escapeHtml(result.output)}</pre>
  `;
  res.send(htmlTemplate('Checkout Test', html));
});

app.get('/run/multi', async (req, res) => {
  const result = await runTestScript('concurrent-reserve-three-products-test.js');
  const html = `
    <a href="/" class="link-btn">Back</a>
    <h1>Multi-Product Test</h1>
    <p class="${result.success ? 'status-ok' : 'status-fail'}">
      ${result.success ? '✓ Success' : '✗ Failed'}
    </p>
    <pre>${escapeHtml(result.output)}</pre>
  `;
  res.send(htmlTemplate('Multi-Product Test', html));
});

app.get('/run/all', async (req, res) => {
  const [r1, r2] = await Promise.all([
    runTestScript('concurrent-checkout-test.js'),
    runTestScript('concurrent-reserve-three-products-test.js')
  ]);
  const html = `
    <a href="/" class="link-btn">Back</a>
    <h1>All Tests</h1>
    <h2>Single Product</h2>
    <p class="${r1.success ? 'status-ok' : 'status-fail'}">
      ${r1.success ? '✓ OK' : '✗ Error'}
    </p>
    <pre>${escapeHtml(r1.output)}</pre>
    <h2>Multiple Products</h2>
    <p class="${r2.success ? 'status-ok' : 'status-fail'}">
      ${r2.success ? '✓ OK' : '✗ Error'}
    </p>
    <pre>${escapeHtml(r2.output)}</pre>
  `;
  res.send(htmlTemplate('Test Results', html));
});

app.get('/health', (req, res) => {
  res.json({ status: 'up', time: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
