import { connect } from './cdp.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';

const info = JSON.parse(fs.readFileSync('D:/Demo/text/shijing-cleaner/.qa/exe_port.json', 'utf-8'));
const s = await connect(9444, '127.0.0.1:' + info.port);
await s.viewport(1440, 900);
const txt = async sel => (await s.evaluate(`document.querySelector(${JSON.stringify(sel)})?.innerText || ''`)).replace(/\n/g, ' | ');
const val = async expr => s.evaluate(expr);

// 0. Rescan to get a fresh live list
await s.click('[data-action="set-tab"][data-tab="list"]'); await s.sleep(300);
await s.click('[data-action="rescan"]');
await s.wait('document.querySelector(".scan-stage")', 10000).catch(()=>{});
await s.wait('!document.querySelector(".scan-stage") && document.querySelector(".overview")', 45000); await s.sleep(500);

// 1. Collect real paths from candidate items before preview-clean to verify they stay untouched on disk
await s.click('.summary-card .primary-btn[data-action="open-preview"]'); await s.sleep(400);

// grab real file paths from file query matching clean candidates
const candidatePaths = await val(`fetch('/api/files/query', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({filter:'clean', cat:'all', q:'', rule:null, page:1, pageSize:30})}).then(r=>r.json()).then(d=>d.rows.map(x=>x.path))`);
console.log('checking', candidatePaths.length, 'real cleanable files on disk before exercise...');
const existBefore = candidatePaths.filter(p => fs.existsSync(p));
console.log('existing on disk before:', existBefore.length);
assert.ok(existBefore.length >= 15);

// 2. High-risk selection in preview requires high-ack
const highCountBefore = await val('document.querySelectorAll(".pv-group[data-risk=high] .pv-row input[data-change=modal-item]").length');
console.log('high risk candidate checkboxes in preview:', highCountBefore);
// click a high-risk item checkbox (currently unselected)
const highCbs = await val('[...document.querySelectorAll(".pv-group[data-risk=high] input[data-change=modal-item]")].filter(c=>!c.checked).map(c=>c.dataset.id)');
console.log('unselected high ids:', highCbs);
if (highCbs.length) {
  await s.click(`.pv-row input[data-change="modal-item"][data-id="${highCbs[0]}"]`); await s.sleep(200);
  assert.equal(await val('!!document.querySelector("[data-change=modal-high-ack]")'), true);
  await s.click('[data-change="modal-ack"]'); await s.sleep(150);
  assert.equal(await val('document.querySelector("[data-action=confirm-clean]").disabled'), true);
  console.log('PASS main ack alone NOT enough when high risk selected');
  await s.click('[data-change="modal-high-ack"]'); await s.sleep(150);
  assert.equal(await val('document.querySelector("[data-action=confirm-clean]").disabled'), false);
  console.log('PASS high-risk ack enables confirm, label:', await txt('[data-action="confirm-clean"]'));
  // uncheck it again for clean state
  await s.click(`.pv-row input[data-change="modal-item"][data-id="${highCbs[0]}"]`); await s.sleep(200);
  assert.equal(await val('document.querySelector("[data-change=modal-high-ack]")'), null);
  await s.click('.modal-close'); await s.sleep(200);
} else {
  await s.click('.modal-close'); await s.sleep(200);
  console.log('No high-risk items currently in preview to test (all selected or none present)');
}

// 3. Trigger default clean exercise and verify real files still exist afterwards
await s.click('.summary-card .primary-btn[data-action="open-preview"]'); await s.sleep(300);
await s.click('[data-change="modal-ack"]'); await s.sleep(120);
await s.click('[data-action="confirm-clean"]');
await s.wait('document.querySelector(".report-hero")', 15000); await s.sleep(300);
const stillExist = candidatePaths.filter(p => fs.existsSync(p));
console.log('EXISTENCE CHECK after clean exercise: ' + stillExist.length + '/' + existBefore.length + ' files untouched on disk');
assert.equal(stillExist.length, existBefore.length, 'Files must NOT be deleted in safety dry-run mode');
await s.shot('D:/Demo/text/shijing-cleaner/screenshots/exe-08-dryrun-proof.png');
console.log('PASS disk files 100% untouched after cleanup exercise');

// 4. Close the desktop window via CDP and verify the exe process exits automatically
console.log('PID of exe:', info.pid);
s.close();
// close browser window for this app instance using CDP HTTP /json/close/<id>
const list = JSON.parse((await import('node:child_process')).execSync('curl -s http://127.0.0.1:9444/json/list').toString());
const target = list.find(t => t.type === 'page' && t.url.includes(String(info.port)));
if (target) {
  await fetch('http://127.0.0.1:9444/json/close/' + target.id);
  console.log('sent close to desktop window target', target.id);
}
// poll process existence up to 35s
let exited = false;
for (let i = 0; i < 35; i++) {
  await new Promise(r => setTimeout(r, 1000));
  let alive = false;
  try {
    const out = execSync(`tasklist /FI "PID eq ${info.pid}" /NH`, { encoding: 'utf-8' });
    alive = out.includes(String(info.pid));
  } catch { alive = false; }
  if (!alive) { console.log(`exe process ${info.pid} auto-exited after ~${i + 1}s`); exited = true; break; }
}
assert.equal(exited, true, 'exe should auto-exit after window closed');
console.log('ALL EXTRA EXE CHECKS PASSED');
