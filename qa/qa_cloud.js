// Cloud save: sign up, upload, second device adopts, conflict (keep this device / use online), sign out, wipe.
// Runs against an in-process mock of Supabase Auth + the saves table (no network, no real account).
// Usage: node qa/with_server.js qa/qa_cloud.js     (needs HTTP; set CHROMIUM_PATH if Playwright's own browser is missing)
const { chromium } = require('playwright');
const SB = 'https://bkhcjuftpruwytafrbcz.supabase.co';
const KEY = 'polyglotBistro.v2', AUTH = 'polyglotBistro.auth', SYNC = 'polyglotBistro.sync';
function log(l, ok, x){ console.log((ok?'PASS':'FAIL')+' — '+l+(x!==undefined?' :: '+JSON.stringify(x):'')); if(!ok) process.exitCode=1; }

function mockBackend(){
  const users = {}, rows = {}, sessions = {}; let n = 0; const calls = [];
  const cors = {'access-control-allow-origin':'*','access-control-allow-headers':'apikey, authorization, content-type, prefer, x-client-info','access-control-allow-methods':'GET,POST,PATCH,DELETE,OPTIONS','access-control-expose-headers':'*'};
  const session = u => { const t = 'at-'+u.id+'-'+(++n); sessions[t] = u.id; return {access_token:t, refresh_token:'rt-'+t, expires_in:3600, expires_at:Math.floor(Date.now()/1000)+3600, user:{id:u.id, email:u.email}}; };
  async function handler(route){
    const req = route.request(), url = new URL(req.url()), m = req.method();
    const send = (status, body) => route.fulfill({status, headers:{...cors, 'content-type':'application/json'}, body: body===undefined ? '' : JSON.stringify(body)});
    if(m==='OPTIONS') return route.fulfill({status:204, headers:cors});
    const body = req.postData() ? JSON.parse(req.postData()) : null;
    calls.push(m+' '+url.pathname+url.search);
    if(url.pathname==='/auth/v1/signup'){
      if(users[body.email]) return send(422, {error_code:'user_already_exists', msg:'User already registered'});
      const u = users[body.email] = {id:'00000000-0000-4000-8000-'+String(Object.keys(users).length+1).padStart(12,'0'), email:body.email, pw:body.password};
      return send(200, session(u));
    }
    if(url.pathname==='/auth/v1/token'){
      const u = users[body.email];
      if(url.searchParams.get('grant_type')!=='password' || !u || u.pw!==body.password) return send(400, {error_code:'invalid_credentials', msg:'Invalid login credentials'});
      return send(200, session(u));
    }
    if(url.pathname==='/auth/v1/logout') return send(204);
    if(url.pathname==='/rest/v1/saves'){
      const uid = sessions[(req.headers()['authorization']||'').replace('Bearer ','')];
      if(!uid) return send(401, {message:'JWT expired'});
      if(m==='GET') return send(200, rows[uid] ? [rows[uid]] : []);
      if(m==='POST'){ if(rows[uid]) return send(409, {code:'23505', message:'duplicate key'}); rows[uid] = {data:body.data, rev:1, updated_at:new Date().toISOString()}; return send(201, [rows[uid]]); }
      if(m==='PATCH'){
        if(url.searchParams.get('user_id')!=='eq.'+uid) return send(200, []);
        const want = +(url.searchParams.get('rev')||'').replace('eq.','');
        if(!rows[uid] || rows[uid].rev!==want) return send(200, []);
        rows[uid] = {data:body.data, rev:want+1, updated_at:new Date().toISOString()}; return send(200, [rows[uid]]);
      }
      if(m==='DELETE'){ delete rows[uid]; return send(200, []); }
    }
    return send(404, {message:'not mocked'});
  }
  return {handler, rows, users, calls};
}

(async () => {
  const be = mockBackend();
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  const base = process.env.QA_URL + '/qa/hub-qa-wrapped.html';
  async function device(){
    const ctx = await browser.newContext({ viewport: { width: 430, height: 900 } });
    await ctx.route(SB + '/**', be.handler);
    const page = await ctx.newPage();
    page.on('pageerror', e => { console.log('PAGE ERROR:', e.message); process.exitCode = 1; });
    await page.goto(base); await page.waitForFunction(() => window.__QA); return page;
  }
  const until = async (page, fn, arg, ms = 6000) => { try{ await page.waitForFunction(fn, arg, {timeout:ms}); return true; }catch(e){ return false; } };
  const btnText = page => page.locator('#btn-cloud').innerText();
  const flush = page => page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  const openPanel = async page => { if(await page.locator('#cloud-overlay').isHidden()) await page.click('#btn-cloud'); };
  const rowOf = () => Object.values(be.rows)[0];

  // 1. signed out: button present, panel shows the sign-in form, nothing is sent to the server
  const A = await device();
  log('header has a Cloud button and no cloud traffic before sign-in', /Cloud/.test(await btnText(A)) && !/✓|⚠/.test(await btnText(A)) && be.calls.length === 0, {txt: await btnText(A), calls: be.calls});
  await A.click('#btn-cloud');
  log('panel shows email + password fields', await A.locator('#cloud-email').count() === 1 && await A.locator('#cloud-pass').count() === 1);
  await A.fill('#cloud-email', 'a@example.com'); await A.fill('#cloud-pass', 'short');
  await A.click('#btn-cloud-in');
  log('a short password is refused before any request', /8/.test(await A.locator('#cloud-msg').innerText()) && be.calls.length === 0);
  await A.fill('#cloud-pass', 'correct horse battery');
  await A.click('#btn-cloud-in');
  await until(A, () => /Wrong/.test(document.querySelector('#cloud-msg').textContent));
  log('sign-in with an unknown account explains itself', /Wrong email or password/.test(await A.locator('#cloud-msg').innerText()));

  // 2. create account: progress uploads, status goes green
  await A.evaluate(() => { const Q = window.__QA; Q.save.xp = 500; Q.save.stats.relaysCleared = 3; Q.persist(); });
  await A.click('#btn-cloud-up');
  const ok1 = await until(A, () => /✓/.test(document.querySelector('#btn-cloud').textContent));
  const r1 = rowOf();
  log('create account uploads this device\'s save as revision 1', ok1 && r1 && r1.rev === 1 && r1.data.xp === 500 && r1.data.stats.relaysCleared === 3, {txt: await btnText(A), rev: r1 && r1.rev});
  log('panel now shows the account, with the email set as text', (await A.locator('#cloud-who').innerText()) === 'a@example.com');
  const stored = await A.evaluate(([K, AU]) => ({ save: localStorage.getItem(K), auth: !!localStorage.getItem(AU) }), [KEY, AUTH]);
  log('session token is kept outside the save (not in the transfer code source)', stored.auth && !/access_token|refresh_token/.test(stored.save));

  // 3. a change uploads (page hide flushes immediately)
  await A.evaluate(() => { const Q = window.__QA; Q.save.xp = 900; Q.persist(); });
  await flush(A);
  log('a change made after sign-in is uploaded when the page is hidden', await until(A, () => /✓/.test(document.querySelector('#btn-cloud').textContent)) && rowOf().rev === 2 && rowOf().data.xp === 900, {rev: rowOf().rev});

  // 4. second device, empty: sign-in adopts the online save and reloads into it
  const B = await device();
  await B.click('#btn-cloud'); await B.fill('#cloud-email', 'a@example.com'); await B.fill('#cloud-pass', 'correct horse battery'); await B.click('#btn-cloud-in');
  const adopted = await until(B, ([K]) => { try{ return JSON.parse(localStorage.getItem(K)).xp === 900; }catch(e){ return false; } }, [KEY]);
  await B.waitForFunction(() => window.__QA); await B.waitForTimeout(400);
  const bsync = await B.evaluate(([S]) => JSON.parse(localStorage.getItem(S)), [SYNC]);
  log('a fresh device signs in and loads the online progress', adopted && bsync.rev === 2 && bsync.dirty === false, bsync);
  await until(B, () => /✓/.test(document.querySelector('#btn-cloud').textContent));
  log('after the reload it shows as synced', /✓/.test(await btnText(B)), await btnText(B));

  // 5a. the second device only booted (a boot-time save bumps the revision), then this one plays: it is further along, so it just wins
  await until(B, () => /✓/.test(document.querySelector('#btn-cloud').textContent)); await B.waitForTimeout(800);
  const setStats = (page, xp, relays) => page.evaluate(([x, r]) => { const Q = window.__QA; Q.save.stats.xpLifetime = x; Q.save.stats.relaysCleared = r; Q.persist(); }, [xp, relays]);
  await setStats(A, 2000, 3); await flush(A);
  const won = await until(A, () => /✓/.test(document.querySelector('#btn-cloud').textContent)); await A.waitForTimeout(300);
  log('further along on every counter: uploads over a moved revision with no prompt', won && rowOf().data.stats.xpLifetime === 2000 && await A.locator('.cloud-choice').count() === 0, {xp: rowOf().data.stats.xpLifetime, rev: rowOf().rev});

  // 5b. real divergence: A clears more relays, B earns more XP. B is the second to upload and gets a choice; nothing is overwritten
  await setStats(A, 2000, 10); await flush(A); await until(A, () => /✓/.test(document.querySelector('#btn-cloud').textContent)); await A.waitForTimeout(300);
  await setStats(B, 3000, 3); await flush(B);
  const conflict = await until(B, () => /⚠/.test(document.querySelector('#btn-cloud').textContent));
  log('diverged: B shows a conflict and the online save is untouched', conflict && rowOf().data.stats.relaysCleared === 10 && rowOf().data.stats.xpLifetime === 2000, {relays: rowOf().data.stats.relaysCleared, xp: rowOf().data.stats.xpLifetime});
  await openPanel(B);
  log('conflict panel offers both choices with both summaries', await B.locator('.cloud-choice').count() === 1 && await B.locator('#btn-cloud-use').count() === 1 && await B.locator('#btn-cloud-keep').count() === 1 && /10 relays/.test(await B.locator('#cloud-body').innerText()), await B.locator('#cloud-body').innerText());
  await B.click('#btn-cloud-keep');
  const kept = await until(B, () => /✓/.test(document.querySelector('#btn-cloud').textContent));
  log('"Keep this device\'s save" replaces the online save', kept && rowOf().data.stats.xpLifetime === 3000 && rowOf().data.stats.relaysCleared === 3, {xp: rowOf().data.stats.xpLifetime, relays: rowOf().data.stats.relaysCleared});

  // 6. A diverges again; "use the online save" reloads it into B's progress and leaves the online copy alone
  await setStats(A, 2000, 11); await flush(A);
  const aConflict = await until(A, () => /⚠/.test(document.querySelector('#btn-cloud').textContent));
  const revBefore = rowOf().rev;
  await openPanel(A); await A.click('#btn-cloud-use');
  const took = await until(A, ([K]) => { try{ return JSON.parse(localStorage.getItem(K)).stats.xpLifetime === 3000; }catch(e){ return false; } }, [KEY]);
  log('"Use the online save" replaces this device and the online save is unchanged', aConflict && took && rowOf().rev === revBefore && rowOf().data.stats.relaysCleared === 3, {rev: rowOf().rev, revBefore});
  await A.waitForTimeout(1200); await A.waitForFunction(() => window.__QA); await A.waitForTimeout(500);   // the adopt reload fires 500 ms after the save is written

  // 7. wipe while signed in removes the online copy first, then the device (the reload re-creates an empty row, not the old progress)
  await A.evaluate(() => { setTimeout(() => window.__QA.wipeSave(), 0); }); await A.waitForTimeout(1500);
  await A.waitForFunction(() => window.__QA); await until(A, () => /✓/.test(document.querySelector('#btn-cloud').textContent));
  log('wipe deletes the online save; the next load starts clean instead of refilling', rowOf() && rowOf().data.stats.relaysCleared === 0 && rowOf().data.xp === 0 && rowOf().rev === 1, {rev: rowOf() && rowOf().rev});

  // 8. sign out keeps the device's progress and forgets the session
  await A.evaluate(() => { const Q = window.__QA; Q.save.xp = 77; Q.persist(); });
  await openPanel(A); await A.click('#btn-cloud-out');
  const after = await A.evaluate(([K, AU, S]) => ({ xp: JSON.parse(localStorage.getItem(K)).xp, auth: localStorage.getItem(AU), sync: localStorage.getItem(S) }), [KEY, AUTH, SYNC]);
  log('sign out clears the session, keeps the local save', after.xp === 77 && after.auth === null && after.sync === null && await A.locator('#cloud-email').count() === 1, after);

  // 9. offline: a failed upload leaves the save dirty locally and shows a warning, no page error
  const C = await device();
  await openPanel(C); await C.fill('#cloud-email', 'c@example.com'); await C.fill('#cloud-pass', 'another good password'); await C.click('#btn-cloud-up');
  await until(C, () => /✓/.test(document.querySelector('#btn-cloud').textContent));
  await C.context().route(SB + '/rest/**', r => r.abort());
  await C.evaluate(() => { const Q = window.__QA; Q.save.xp = 5; Q.persist(); }); await flush(C);
  log('network failure shows a warning and keeps the change queued', await until(C, () => /⚠/.test(document.querySelector('#btn-cloud').textContent)) && (await C.evaluate(([S]) => JSON.parse(localStorage.getItem(S)).dirty, [SYNC])) === true);

  await browser.close();
})();
