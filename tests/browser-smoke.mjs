import { chromium } from 'playwright';
const errors = [];
const failedRequests = [];
const browser = await chromium.launch({headless:true,args:['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage']});
try {
  const page = await browser.newPage({viewport:{width:1440,height:900}});
  page.on('pageerror', error => errors.push(error.stack || error.message));
  page.on('console', message => { if(message.type()==='error') errors.push(message.text()); });
  page.on('requestfailed', request => failedRequests.push(request.url()+' :: '+request.failure()?.errorText));
  const response = await page.goto('http://127.0.0.1:4173/index.html',{waitUntil:'domcontentloaded'});
  if(!response?.ok()) throw new Error('Page load failed: '+response?.status());
  await page.waitForTimeout(2500);
  const visual = await page.evaluate(() => {
    const canvas=document.querySelector('#view'),top=document.querySelector('.top'),left=document.querySelector('.telemetry'),controls=document.querySelector('.controls');
    const ctx=canvas?.getContext('webgl2')||canvas?.getContext('webgl');
    return {canvas:!!canvas&&canvas.width>0&&canvas.height>0,webgl:!!ctx,topPosition:getComputedStyle(top).position,panelPosition:getComputedStyle(left).position,controlsPosition:getComputedStyle(controls).position,stylesheetLoaded:[...document.styleSheets].some(s=>s.href?.endsWith('/style.css')),engineText:document.querySelector('#engine')?.textContent};
  });
  if(!visual.canvas||!visual.webgl) throw new Error('3D canvas/WebGL not ready: '+JSON.stringify(visual));
  if(visual.topPosition!=='absolute'||visual.panelPosition!=='absolute'||visual.controlsPosition!=='absolute') throw new Error('HUD layout CSS not applied: '+JSON.stringify(visual));
  if(!visual.stylesheetLoaded) throw new Error('Stylesheet not loaded: '+JSON.stringify(visual));
  await page.locator('#engine').click();
  if(await page.locator('#engine').textContent()!=='关闭') throw new Error('Engine button did not update state');
  await page.keyboard.press('i');
  if(await page.locator('#engine').textContent()!=='启动') throw new Error('Keyboard I did not toggle engine');
  await page.keyboard.press('h');
  if(!(await page.locator('#modal').isVisible())) throw new Error('Keyboard H did not open help modal');
  await page.keyboard.press('h');
  if(await page.locator('#modal').isVisible()) throw new Error('Keyboard H did not close help modal');
  await page.locator('#camera').selectOption('cockpit');
  await page.locator('#flightMode').selectOption('training');
  if(errors.length||failedRequests.length) throw new Error('Browser errors: '+JSON.stringify(errors)+'; failed requests: '+JSON.stringify(failedRequests));
  console.log('SKYBOUND browser smoke test passed: '+JSON.stringify(visual));
} finally { await browser.close(); }
