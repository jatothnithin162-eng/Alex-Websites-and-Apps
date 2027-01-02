import { chromium } from 'playwright';

const base = 'https://jatothnithin162-eng.github.io/Alex-Websites-and-Apps/';
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ acceptDownloads: true });
await page.addInitScript(() => {
  window.__alexStopCaptureCalls = 0;
  window.__alexCaptureShouldReject = false;
  window.Capacitor = { Plugins: { AlexScreenCapture: {
    addListener: async () => ({ remove() {} }),
    startCapture: async () => { if (window.__alexCaptureShouldReject) throw new Error('Permission denied by test.'); },
    stopCapture: async () => { window.__alexStopCaptureCalls += 1; }
  } } };
});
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
  await page.locator('[data-view="share"]').click();
  await page.locator('#startShare').click();
  await page.waitForFunction(() => (document.querySelector('#shareMessage')?.textContent || '').includes('Approve Android screen capture'));
  await page.locator('#stopShare').click();
  const nativeStopCalls = await page.evaluate(() => window.__alexStopCaptureCalls);
  if (nativeStopCalls !== 1) throw new Error('Native screen capture stop was not called before the first frame.');
  await page.evaluate(() => { window.__alexCaptureShouldReject = true; });
  await page.locator('#startShare').click();
  await page.waitForFunction(() => (document.querySelector('#shareMessage')?.textContent || '').includes('Android screen capture could not start'));
  if (!(await page.locator('#startShare').isEnabled()) || !(await page.locator('#stopShare').isDisabled())) {
    throw new Error('Screen-sharing controls did not recover after Android permission denial.');
  }
  await page.locator('[data-view="ai"]').click();
  await page.locator('#aiVoiceLanguage').selectOption('lmn-IN');
  await page.locator('#startAiChatVoice').click();
  await page.waitForFunction(() => (document.querySelector('#aiChatAnswer')?.textContent || '').includes('Lambadi / Banjara speech recognition is not verified'));
  await page.evaluate(() => { Object.defineProperty(window.speechSynthesis, 'getVoices', { configurable: true, value: () => [] }); });
  await page.locator('#aiVoiceLanguage').selectOption('lmn-IN');
  await page.locator('#testAiVoice').click();
  await page.waitForFunction(() => (document.querySelector('#aiVoiceStatus')?.textContent || '').includes('No installed speech voice was found for lmn-IN'));
  await page.locator('#aiVoiceLanguage').selectOption('en-IN');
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
  let buildStatus = await page.locator('#aiMessage').textContent();
  for (let retry = 0; retry < 3 && /high demand|temporarily unavailable|503|rate limit|already running/i.test(buildStatus); retry++) {
    if (/already running/i.test(buildStatus)) {
      // A previous cloud job may still be active. Poll it instead of starting a
      // second job for the same user, which the Worker correctly rejects.
      await page.waitForFunction(() => {
        const status = document.querySelector('#aiMessage')?.textContent || '';
        return status.includes('AI build complete') || status.includes('AI build failed:') || status.includes('Generation failed:') || status.includes('Could not refresh AI build status:') || /high demand|temporarily unavailable|503|rate limit/i.test(status);
      }, null, { timeout: 180000 });
      buildStatus = await page.locator('#aiMessage').textContent();
      if (!/high demand|temporarily unavailable|503|rate limit/i.test(buildStatus)) continue;
    }
    await page.waitForTimeout(8000 * (retry + 1));
    await page.locator('#generateBtn').click();
    await page.waitForFunction(() => {
      const status = document.querySelector('#aiMessage')?.textContent || '';
      return status.includes('AI build complete') || status.includes('AI build failed:') || status.includes('Generation failed:') || status.includes('Could not refresh AI build status:');
    }, null, { timeout: 180000 });
    buildStatus = await page.locator('#aiMessage').textContent();
  }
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
  let editStatus = await page.locator('#aiMessage').textContent();
  if (editStatus.includes('high demand') || editStatus.includes('temporarily unavailable') || editStatus.includes('503')) {
    await page.waitForTimeout(5000);
    await page.locator('#applyAiChanges').click();
    await page.waitForFunction(() => {
      const text = document.querySelector('#aiMessage')?.textContent || '';
      return text.startsWith('Multi-file changes applied.') || text.startsWith('Could not apply changes:');
    }, null, { timeout: 180000 });
    editStatus = await page.locator('#aiMessage').textContent();
  }
  if (!editStatus.startsWith('Multi-file changes applied.')) throw new Error(editStatus);

  await page.locator('#saveAiProject').click();
  if (!(await page.locator('#aiMessage').textContent()).includes('Project saved')) throw new Error('Save project failed.');
  const downloadPromise = page.waitForEvent('download');
  await page.locator('#downloadProject').click();
  const download = await downloadPromise;
  if (!download.suggestedFilename().endsWith('.json')) throw new Error('Project export did not produce JSON.');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('[data-view="projects"]').click();
  await page.waitForFunction(() => { const status = document.querySelector('#projectSyncStatus')?.textContent || ''; return status.startsWith('✓ Synced') || status.startsWith('Cloud sync pending:') || status.startsWith('Cloud sync unavailable:'); }, null, { timeout: 90000 });
  const cloudSyncStatus = await page.locator('#projectSyncStatus').textContent();
  if (!cloudSyncStatus.startsWith('✓ Synced')) throw new Error('Authenticated cloud project sync failed: ' + cloudSyncStatus);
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
  await page.locator('#view-blueprint details summary').click();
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

  await page.locator('[data-view="share"]').click();
  await page.locator('#voiceLanguage').selectOption('lmn-IN');
  await page.locator('#startVoice').click();
  await page.waitForFunction(() => (document.querySelector('#voiceStatus')?.textContent || '').includes('Lambadi / Banjara speech recognition is not verified'));
  await page.locator('#voiceLanguage').selectOption('te-IN');
  const screenshotJpeg = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAoHBwgHBgoICAgLCgoLDhgQDg0NDh0VFhEYIx8lJCIfIiEmKzcvJik0KSEiMEExNDk7Pj4+JS5ESUM8SDc9Pjv/2wBDAQoLCw4NDhwQEBw7KCIoOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozv/wAARCAAIAAgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDOooor7I+ZP//Z', 'base64');
  await page.locator('#screenShotFile').setInputFiles({ name: 'alex-screen.jpg', mimeType: 'image/jpeg', buffer: screenshotJpeg });
  await page.waitForFunction(() => (document.querySelector('#shareMessage')?.textContent || '').includes('Screenshot loaded'));
  await page.locator('#askScreen').click();
  await page.waitForFunction(() => {
    const status = document.querySelector('#shareAiStatus')?.textContent || '';
    return status.includes('Alex replied') || status.includes('AI connection error:');
  }, null, { timeout: 120000 });
  const screenStatus = await page.locator('#shareAiStatus').textContent();
  if (!screenStatus.includes('Alex replied')) throw new Error('Screen screenshot analysis failed: ' + screenStatus);
  await page.locator('#voiceLanguage').selectOption('te-IN');
  await page.locator('#voiceGender').selectOption('male');
  await page.locator('#testVoice').click();
  await page.waitForFunction(() => (document.querySelector('#voiceStatus')?.textContent || '').includes('No installed speech voice was found for te-IN'));
  await page.locator('#saveVoicePrefs').click();
  const voicePrefs = await page.evaluate(() => JSON.parse(localStorage.getItem('alex_screen_share_voice_v1') || '{}'));
  if (voicePrefs.language !== 'te-IN' || voicePrefs.gender !== 'male') throw new Error('Screen Sharing voice preferences did not persist.');

  if (failures.length) throw new Error(failures.join('\\n'));
  console.log('PASS: sign-in, AI generation, live preview, AI chat, AI edit, save, export, reload persistence, authenticated cloud project sync, plugin search, backend connection, Blueprinter URL analysis, screenshot analysis and voice preferences.');
} finally {
  await browser.close();
}
