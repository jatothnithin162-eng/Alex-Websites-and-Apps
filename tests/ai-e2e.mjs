import { chromium } from 'playwright';

const base = 'https://jatothnithin162-eng.github.io/Alex-Websites-and-Apps/';
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ acceptDownloads: true });
page.setDefaultTimeout(120000);
const failures = [];
page.on('pageerror', error => failures.push('Browser JS error: ' + error.message));
page.on('console', message => { if (message.type() === 'error') failures.push('Console error: ' + message.text()); });

try {
  await page.goto(base + 'login.html', { waitUntil: 'domcontentloaded' });
  await page.locator('#email').fill(process.env.TEST_EMAIL);
  await page.locator('#password').fill(process.env.TEST_PASSWORD);
  await page.locator('#loginForm button[type="submit"]').click();
  await page.waitForURL(url => !url.pathname.endsWith('/login.html'), { timeout: 30000 });
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-view="ai"]').click();
  await page.locator('#aiPrompt').fill('Build a small responsive one-page website for a local bakery with a heading, menu cards and a contact button. Use clean HTML, CSS and JavaScript.');
  await page.locator('#generateBtn').click();
  try {
    await page.waitForFunction(() => {
      const status = document.querySelector('#aiMessage')?.textContent || '';
      return status.includes('AI build complete') || status.includes('AI build failed:') || status.includes('Generation failed:') || status.includes('Could not refresh AI build status:');
    }, null, { timeout: 180000 });
  } catch (error) {
    const lastStatus = await page.locator('#aiMessage').textContent().catch(() => '<missing #aiMessage>');
    const buttonText = await page.locator('#generateBtn').textContent().catch(() => '<missing #generateBtn>');
    throw new Error('AI generation did not reach a terminal state. Last UI status: ' + lastStatus + '. Generate button: ' + buttonText + '. ' + error.message);
  }
  const buildStatus = await page.locator('#aiMessage').textContent();
  if (!buildStatus.includes('AI build complete')) throw new Error('AI build did not complete: ' + buildStatus);
  const generated = await page.locator('#codeEditor').inputValue();
  if (!generated.includes('<') || generated.length < 100) throw new Error('Generated source is empty or incomplete.');
  await page.waitForFunction(() => !!document.querySelector('#aiPreview')?.srcdoc?.trim());
  const preview = await page.locator('#aiPreview').getAttribute('srcdoc');
  if (!preview || preview.length < 100) throw new Error('Live preview did not receive generated HTML.');

  await page.locator('#aiChatInput').fill('Briefly explain what this bakery website contains.');
  await page.locator('#sendAiChat').click();
  await page.waitForFunction(() => {
    const text = document.querySelector('#aiChatAnswer')?.textContent || '';
    return text.startsWith('Alex connection error:') || (text.length > 40 && !text.startsWith('Alex is checking'));
  }, null, { timeout: 120000 });
  const chatStatus = await page.locator('#aiChatAnswer').textContent();
  if (chatStatus.startsWith('Alex connection error:')) throw new Error('AI chat failed: ' + chatStatus);

  await page.locator('#aiChangeRequest').fill('Add a visible section heading that says Our Fresh Menu. Keep the existing design.');
  await page.locator('#applyAiChanges').click();
  await page.waitForFunction(() => {
    const text = document.querySelector('#aiMessage')?.textContent || '';
    return text.startsWith('Multi-file changes applied.') || text.startsWith('Could not apply changes:');
  }, null, { timeout: 180000 });
  const editStatus = await page.locator('#aiMessage').textContent();
  if (!editStatus.startsWith('Multi-file changes applied.')) throw new Error(editStatus);

  await page.locator('#saveAiProject').click();
  if (!(await page.locator('#aiMessage').textContent()).includes('Project saved')) throw new Error('Save project failed.');
  const downloadPromise = page.waitForEvent('download');
  await page.locator('#downloadProject').click();
  const download = await downloadPromise;
  if (!download.suggestedFilename().endsWith('.json')) throw new Error('Project export did not produce JSON.');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('[data-view="projects"]').click();
  await page.getByText('Open / Edit', { exact: true }).first().waitFor();

  await page.locator('[data-view="plugins"]').click();
  await page.locator('#pluginSearch').fill('Cloudflare');
  await page.locator('[data-plugin-card="cloudflare"]').waitFor({ state: 'visible' });
  if (await page.locator('[data-plugin-card="wix"]').isVisible()) throw new Error('Plugin search did not filter unrelated services.');
  await page.locator('[data-search-example="Wix"]').click();
  if (await page.locator('#pluginSearch').inputValue() !== 'Wix') throw new Error('Plugin example search did not populate the search field.');
  await page.locator('[data-plugin-card="wix"]').waitFor({ state: 'visible' });
  await page.locator('#backendUrl').fill('https://alex-websites-and-apps.jatothnithin162.workers.dev');
  await page.locator('#saveProvider').click();
  await page.locator('#testBackend').click();
  await page.waitForFunction(() => (document.querySelector('#providerStatus')?.textContent || '').includes('Worker responded successfully'), null, { timeout: 30000 });

  await page.locator('[data-view="blueprint"]').click();
  await page.locator('#bpName').fill('Example Website Blueprint Test');
  await page.locator('#bpUrl').fill('https://example.com');
  await page.locator('#makeBlueprint').click();
  await page.waitForFunction(() => {
    const status = document.querySelector('#bpStatus')?.textContent || '';
    return status.startsWith('Website analyzed:') || status.startsWith('Could not create blueprint:');
  }, null, { timeout: 120000 });
  const blueprintStatus = await page.locator('#bpStatus').textContent();
  if (!blueprintStatus.startsWith('Website analyzed:')) throw new Error('Blueprinter URL analysis failed: ' + blueprintStatus);
  const blueprint = await page.locator('#bpResult').inputValue();
  if (blueprint.length < 500) throw new Error('Blueprinter returned an incomplete product blueprint.');

  if (failures.length) throw new Error(failures.join('\\n'));
  console.log('PASS: sign-in, AI generation, live preview, AI chat, AI edit, save, export, reload persistence, plugin search, backend connection and Blueprinter URL analysis.');
} finally {
  await browser.close();
}
