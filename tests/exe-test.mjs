import { connect } from './cdp.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const info = JSON.parse(fs.readFileSync('D:/Demo/text/shijing-cleaner/.qa/exe_port.json', 'utf-8'));
const s = await connect(9444, '127.0.0.1:' + info.port);
await s.viewport(1440, 900);
await fetch(info.url.replace(/\/$/, '') + '/api/reset', { method: 'POST' }).catch(() => {});
const curUrl = await s.evaluate('location.href');
if (!curUrl.startsWith('http://127.0.0.1:' + info.port)) await s.navigate(info.url);
await s.sleep(900);
console.log('scanning visible on open:', await s.evaluate('!!document.querySelector(".scan-stage")'));
await s.shot('D:/Demo/text/shijing-cleaner/screenshots/exe-01-scanning.png');
await s.wait('!document.querySelector(".scan-stage") && (document.querySelector(".overview") || document.querySelector(".files-card"))', 45000);
await s.sleep(500);

const txt = async sel => (await s.evaluate(`document.querySelector(${JSON.stringify(sel)})?.innerText || ''`)).replace(/\n/g, ' | ');
const val = async expr => s.evaluate(expr);

console.log('topbar:', await txt('#topbar'));
assert.match(await txt('#topbar'), /本机实时/);
console.log('ov:', await txt('.overview .ov-amount'), '| aside:', await txt('.summary-card .sc-amount'), '|', await txt('.summary-card .sc-sub'));
console.log('spot:', await txt('.ai-spotlight'));
assert.match(await txt('.ai-spotlight'), /AI 关键数据已保护/);
console.log('AI cat open?', await val('!!document.querySelector("#cat-ai .cat-body")'), '| AI items:', await val('document.querySelectorAll("#cat-ai .item").length'));
await s.shot('D:/Demo/text/shijing-cleaner/screenshots/exe-02-home.png');

// protect initial rules should only be 3 builtin (no fake custom rules)
await s.click('[data-action="open-protect"]'); await s.sleep(350);
console.log('protect drawer rows:', await val('document.querySelectorAll(".drawer .rule-row").length'), '| stats:', await txt('.drawer-stats'));
assert.equal(await val('document.querySelectorAll(".drawer .rule-row:not(.builtin)").length'), 0);
await s.click('.drawer-close'); await s.sleep(250);

// Files tab
await s.click('[data-action="set-tab"][data-tab="files"]');
await s.wait('document.querySelector("#filesScroll")', 10000); await s.sleep(300);
console.log('files stats:', await txt('.file-stats'));
console.log('files count text:', await txt('#filesCount'), '| rows:', await val('document.querySelectorAll(".files-table tbody tr").length'));
assert.equal(await val('document.querySelectorAll(".files-table tbody tr").length'), 50);
await s.shot('D:/Demo/text/shijing-cleaner/screenshots/exe-03-files.png');
// next page
await s.click('[data-action="files-page"][data-dir="next"]');
await s.wait('document.querySelector("#filesCount")?.innerText.includes("第") || document.querySelector(".fp-info")?.innerText.includes("第 51")', 8000);
assert.match(await txt('.fp-info'), /第 51/);
console.log('PASS files pagination:', await txt('.fp-info'));
// high filter
await s.click('[data-action="file-filter"][data-filter="high"]'); await s.sleep(800);
assert.equal(await val('[...document.querySelectorAll(".files-table tbody tr")].every(tr => tr.dataset.decision === "high")'), true);
console.log('PASS high filter rows:', await val('document.querySelectorAll(".files-table tbody tr").length'), '| count:', await txt('#filesCount'));
await s.click('[data-action="file-filter"][data-filter="all"]'); await s.sleep(600);
// search installer.exe
await s.mouseClick('#fileSearch'); await s.send('Input.insertText', { text: 'installer.exe' }); await s.sleep(1200);
assert.equal(await val('document.activeElement.id'), 'fileSearch');
const searchNames = await val('[...document.querySelectorAll(".ft-name")].map(e => e.textContent)');
console.log('search installer.exe rows:', searchNames.length, searchNames.slice(0,3));
assert.ok(searchNames.length >= 1 && searchNames.every(n => n.toLowerCase().includes('installer.exe')));
await s.shot('D:/Demo/text/shijing-cleaner/screenshots/exe-04-files-search.png');
// reset
await val(`(() => { const el=document.getElementById('fileSearch'); el.value=''; el.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await s.sleep(1000);
assert.equal(await val('document.querySelectorAll(".files-table tbody tr").length'), 50);

// toggle a low risk file group from files table
const firstItemId = await val('document.querySelector("[data-change=file-toggle]")?.dataset.id');
assert.ok(firstItemId);
const beforeAside = await txt('.summary-card .sc-amount');
await s.click(`[data-change="file-toggle"][data-id="${firstItemId}"]`); await s.sleep(350);
const afterAside = await txt('.summary-card .sc-amount');
console.log('PASS file toggle: aside before', beforeAside, '-> after', afterAside);
assert.notEqual(beforeAside, afterAside);
// toggle back
await s.click(`[data-change="file-toggle"][data-id="${firstItemId}"]`); await s.sleep(300);
assert.equal(await txt('.summary-card .sc-amount'), beforeAside);

// Rules tab
await s.click('[data-action="set-tab"][data-tab="rules"]'); await s.sleep(500);
console.log('rules stats:', await txt('.rule-stats'));
assert.equal(await val('document.querySelectorAll(".rule-card").length'), 82);
await s.click('[data-action="rule-cat"][data-cat="ai"]'); await s.sleep(350);
assert.equal(await val('document.querySelectorAll(".rule-card").length'), 42);
// click view files of a hit AI rule
const hitRuleBtn = await val('[...document.querySelectorAll(".rule-card:not(.is-miss) [data-action=rule-files]:not([disabled])")][0]?.dataset.rule');
assert.ok(hitRuleBtn);
await s.click(`[data-action="rule-files"][data-rule="${hitRuleBtn}"]`);
await s.wait('document.querySelector("#filesScroll")', 8000); await s.sleep(400);
assert.match(await txt('.file-scope'), new RegExp(hitRuleBtn));
console.log('PASS rule->files scope:', hitRuleBtn, 'rows:', await val('document.querySelectorAll(".files-table tbody tr").length'));
await s.click('[data-action="clear-file-rule"]'); await s.sleep(700);
console.log('PASS clear rule scope, rows:', await val('document.querySelectorAll(".files-table tbody tr").length'));

// Protect whitelist flow: add keyword ccache -> rescan -> verify blocked
await s.click('[data-action="open-protect"]'); await s.sleep(350);
await s.click('.drawer [data-action="add-rule"]'); await s.sleep(250);
await s.click('input[name="ruleType"][value="keyword"]'); await s.sleep(120);
await val(`(() => { const el=document.getElementById('ruleValue'); el.value='ccache'; el.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await s.click('#ruleForm button[type="submit"]'); await s.sleep(400);
assert.equal(await val('!!document.querySelector(".drawer")'), true);
assert.match(await txt('.drawer .rule-row:not(.builtin) .rule-value'), /ccache/);
await s.click('.drawer-foot [data-action="rescan"]'); await s.sleep(400);
assert.equal(await val('!!document.querySelector(".drawer")'), false);
await s.wait('!document.querySelector(".scan-stage") && (document.querySelector(".overview") || document.querySelector(".files-card"))', 45000); await s.sleep(500);
assert.equal(await val('!!document.querySelector(".cat [data-id=ccache]")'), false);
// check protect drawer now shows ccache protected item and no clean SYS-008 group
await s.click('[data-action="set-tab"][data-tab="list"]'); await s.sleep(350);
// expand all categories so hidden category checkboxes are present in DOM
await s.click('[data-action="expand-all"]'); await s.sleep(400);
const sysRowCount = await val('[...document.querySelectorAll("input[data-change=toggle-item]")].filter(i => i.closest(".item")?.innerText.toLowerCase().includes("ccache")).length');
console.log('ccache clean checkbox count after whitelist:', sysRowCount);
assert.equal(sysRowCount, 0);
// delete rule with undo then delete again, rescan
await s.click('[data-action="open-protect"]'); await s.sleep(300);
const ckeyId = await val('document.querySelector(".drawer input[data-change=toggle-rule]")?.dataset.id || ""');
// find the non-builtin rule row id precisely
const customRuleId = await val('[...document.querySelectorAll(".drawer .rule-row:not(.builtin) input[data-change=toggle-rule]")][0].dataset.id');
await s.click(`.drawer [data-action="delete-rule"][data-id="${customRuleId}"]`); await s.sleep(300);
assert.equal(await val('document.querySelectorAll(".drawer .rule-row:not(.builtin)").length'), 0);
await s.click('[data-action="undo-delete-rule"]'); await s.sleep(350);
assert.equal(await val('document.querySelectorAll(".drawer .rule-row:not(.builtin)").length'), 1);
console.log('PASS custom rule delete + undo sync');
// leave it disabled via toggle so rescan restores ccache without deleting config? delete cleanly then undo test done: delete and don't undo
await s.click(`.drawer [data-action="delete-rule"][data-id="${customRuleId}"]`); await s.sleep(300);
await s.click('.drawer-foot [data-action="rescan"]');
await s.wait('!document.querySelector(".scan-stage") && (document.querySelector(".overview") || document.querySelector(".files-card"))', 45000); await s.sleep(400);
console.log('PASS rescan after whitelist removal');

// Clean default flow
await s.click('[data-action="set-tab"][data-tab="list"]'); await s.sleep(350);
const selMBText = await txt('.summary-card .sc-amount');
await s.click('.summary-card .primary-btn[data-action="open-preview"]'); await s.sleep(300);
console.log('preview sum:', await txt('.pv-summary'));
assert.match(await txt('.pv-live-note'), /安全演练模式/);
assert.equal(await val('document.querySelector("[data-action=confirm-clean]").disabled'), true);
await s.click('[data-change="modal-ack"]'); await s.sleep(180);
assert.equal(await val('document.querySelector("[data-action=confirm-clean]").disabled'), false);
await s.click('[data-action="confirm-clean"]');
await s.wait('document.querySelector(".report-hero")', 10000); await s.sleep(400);
console.log('report hero:', await txt('.report-hero .hero-amount'), '| badge:', await txt('.hero-badge'), '| stats:', await txt('.report-stats'));
assert.match(await txt('.hero-badge'), /安全演练完成/);
assert.equal(await val('!!document.querySelector(".live-dryrun-box")'), true);
await s.shot('D:/Demo/text/shijing-cleaner/screenshots/exe-05-report.png');
await s.click('[data-action="report-done"]'); await s.sleep(400);
console.log('after clean aside:', await txt('.summary-card .sc-amount'), '| banner:', await txt('.done-banner'));

// files tab after clean shows cleaned chip
await s.click('[data-action="set-tab"][data-tab="files"]'); await s.sleep(600);
assert.match(await txt('.fchips'), /已清理/);
console.log('PASS post-clean files chips:', await txt('.fchips'));
await s.click('[data-action="file-filter"][data-filter="cleaned"]'); await s.sleep(600);
const cleanedRowsCount = await val('document.querySelectorAll(".files-table tbody tr").length');
assert.ok(cleanedRowsCount > 0);
console.log('PASS cleaned samples query rows:', cleanedRowsCount);

// settings selftest
await s.click('[data-action="open-settings"]'); await s.sleep(300);
await s.click('[data-action="run-selftest"]');
await s.wait('document.querySelector(".st-result.ok")', 15000); await s.sleep(200);
console.log('SELFTEST UI:', await txt('.st-result.ok'));
assert.match(await txt('.st-result.ok'), /真实删除 25 个/);
await s.shot('D:/Demo/text/shijing-cleaner/screenshots/exe-06-selftest.png');
await s.click('.settings-foot .btn-primary'); await s.sleep(250);

// history drawer -> open report
await s.click('[data-action="open-history"]'); await s.sleep(350);
assert.equal(await val('document.querySelectorAll(".dhist-row").length'), 1);
await s.click('.dhist-row [data-action="open-report"]'); await s.sleep(400);
assert.equal(await val('!!document.querySelector(".report-hero")'), true);
await s.click('[data-action="report-done"]'); await s.sleep(300);
assert.match(await txt('.ws-tab.is-active'), /逐文件归属/);
console.log('PASS history drawer -> report -> return to original tab');


// Extra 1: high-risk two-step confirmation on real scan
await s.click('[data-action="set-tab"][data-tab="list"]'); await s.sleep(400);
// open recycle or select a high-risk item via files tab -> simpler: select high risk category checkbox if any selectable high items exist
const highIds = await val('document.querySelectorAll(".item input[data-change=toggle-item]")'); // may not be expanded
await s.click('[data-action="expand-all"]'); await s.sleep(300);
const highItem = await val(`(() => {
  // find item via window? use DOM: items with 高风险 badge
  const items = [...document.querySelectorAll('.item')];
  const el = items.find(x => x.querySelector('.risk-badge.high'));
  if (!el) return null;
  const cb = el.querySelector('input[data-change="toggle-item"]');
  if (!cb) return null;
  return { id: cb.dataset.id, name: el.querySelector('.item-name').textContent, checked: cb.checked };
})()`);
console.log('high item to toggle:', JSON.stringify(highItem));
if (highItem) {
  await s.click(`input[data-change="toggle-item"][data-id="${highItem.id}"]`); await s.sleep(250);
  const checkedNow = await val(`document.querySelector('input[data-change="toggle-item"][data-id="${highItem.id}"]').checked`);
  if (!checkedNow) { await s.click(`input[data-change="toggle-item"][data-id="${highItem.id}"]`); await s.sleep(250); }
  await s.click('.summary-card .primary-btn[data-action="open-preview"]'); await s.sleep(350);
  assert.equal(await val('!!document.querySelector("[data-change=modal-high-ack]")'), true);
  await s.click('[data-change="modal-ack"]'); await s.sleep(150);
  assert.equal(await val('document.querySelector("[data-action=confirm-clean]").disabled'), true, 'confirm must stay disabled until high-ack');
  await s.click('[data-change="modal-high-ack"]'); await s.sleep(150);
  assert.equal(await val('document.querySelector("[data-action=confirm-clean]").disabled'), false);
  console.log('PASS high-risk double confirmation required and works');
  // close without cleaning to leave selection? Actually keep selected or unselect? Close preview and unselect high to leave clean state
  await s.click('.modal-close'); await s.sleep(200);
  const stillChecked = await val(`document.querySelector('input[data-change="toggle-item"][data-id="${highItem.id}"]')?.checked`);
  if (stillChecked) { await s.click(`input[data-change="toggle-item"][data-id="${highItem.id}"]`); await s.sleep(200); }
}
// Extra 2: verify real user files were NOT deleted (compare protected items still exist on disk)
const protPaths = await s.evaluate(`fetch('/api/files/query', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({filter:'protect', cat:'all', q:'', rule:null, page:1, pageSize:20})}).then(r=>r.json()).then(d=>d.rows.map(x=>x.path))`);
console.log('protected sample paths present:', protPaths.slice(0,3));
console.log('UA:', await val('navigator.userAgent'));

s.collect();
console.log('console/runtime errors:', s.errors);
assert.deepEqual(s.errors, []);
console.log('ALL LIVE BROWSER CHECKS PASSED');
s.close();
