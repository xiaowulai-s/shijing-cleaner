# -*- coding: utf-8 -*-
"""将前端接入本机实时后端（LIVE 模式），同时让静态演示模式使用扩充后的 82 条规则与 23 个 AI 工具元数据。"""
import json
from pathlib import Path

root = Path('D:/Demo/text/shijing-cleaner')
rp = json.loads((root / 'src/rulepack.json').read_text(encoding='utf-8'))

# ---------------- 1) 后端微调 ----------------
ps = root / 'desktop/scanner.py'
s = ps.read_text(encoding='utf-8')
old = "'protected': True, 'protectedBy': 'builtin-live', 'rawProtectedBy': 'builtin-live',"
assert old in s
s = s.replace(old, "'protected': True, 'protectedBy': ('builtin-ai' if spec['cat'] == 'ai' else ('builtin-browser' if spec['cat'] == 'browser' else 'builtin-system')), 'rawProtectedBy': 'builtin-live',")
ps.write_text(s, encoding='utf-8')

ps = root / 'desktop/server.py'
s = ps.read_text(encoding='utf-8')
old = "'scannedFilesTotal': sr.get('scannedFilesTotal', 0),\n            }"
assert old in s
s = s.replace(old, "'scannedFilesTotal': sr.get('scannedFilesTotal', 0),\n                'customRules': list(self.custom_rules),\n            }")
old2 = "            'error': self.scan_error,\n        }"
assert old2 in s
s = s.replace(old2, "            'error': self.scan_error,\n            'diskFreeGB': (sr.get('diskFreeGB') if (sr := self.scan_result) else get_system_drive_free_gb()[0]),\n        }")
ps.write_text(s, encoding='utf-8')

# ---------------- 2) app.js 同步常量 ----------------
pa = root / 'src/app.js'
s = pa.read_text(encoding='utf-8')

def replace_block(s, start_marker, end_marker, new_content):
    a = s.index(start_marker)
    b = s.index(end_marker, a)
    return s[:a] + new_content + s[b:]

rules_for_js = []
for r in rp['rules']:
    d = {k: r[k] for k in ('id', 'cat', 'name', 'owner', 'target', 'logic', 'basis', 'confidence', 'risk', 'ownerType') if k in r}
    if 'tool' in r:
        d['tool'] = r['tool']
    rules_for_js.append(d)

ai_js = json.dumps(rp['aiTools'], ensure_ascii=False, indent=4)
rules_js = json.dumps(rules_for_js, ensure_ascii=False, indent=4)

s = replace_block(s, '  const AI_TOOLS = [', '  const TOOL = {};', '  const AI_TOOLS = ' + ai_js + ';\n')
s = replace_block(s, '  const CLEAN_RULES = [', '  const RULE_MAP = {};', '  const CLEAN_RULES = ' + rules_js + ';\n')
s = s.replace('/* ---------- 清理规则库（48 条） ---------- */', '/* ---------- 清理规则库（82 条，与桌面端后端共享） ---------- */')
s = s.replace("(function () {\n  'use strict';", "(function () {\n  'use strict';\n\n  var LIVE = !!window.__SHIJING_LIVE__;", 1)

# fmtSize / sizeParts 支持 KB
old = """  function fmtSize(mb) {
    if (mb >= 1024) return (mb / 1024).toFixed(2) + ' GB';
    return Math.round(mb) + ' MB';
  }
  function sizeParts(mb, digits) {
    var d = digits == null ? 2 : digits;
    if (mb >= 1024) return { num: (mb / 1024).toFixed(d), unit: 'GB' };
    return { num: String(Math.round(mb)), unit: 'MB' };
  }"""
new = """  function fmtSize(mb) {
    if (mb > 0 && mb < 1) return Math.max(1, Math.round(mb * 1024)) + ' KB';
    if (mb >= 1024) return (mb / 1024).toFixed(2) + ' GB';
    return Math.round(mb) + ' MB';
  }
  function sizeParts(mb, digits) {
    var d = digits == null ? 2 : digits;
    if (mb >= 1024) return { num: (mb / 1024).toFixed(d), unit: 'GB' };
    if (mb > 0 && mb < 1) return { num: String(Math.max(1, Math.round(mb * 1024))), unit: 'KB' };
    return { num: String(Math.round(mb)), unit: 'MB' };
  }
  function allRules() { return state.liveRules || CLEAN_RULES; }
  function apiPost(path, body) {
    return fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {})
    }).then(function (r) { return r.json(); });
  }"""
assert old in s; s = s.replace(old, new)

# getInitialState 增加 live 字段与初始状态
old = """      ruleCat: 'all',
      ruleStatus: 'all',
      ruleQuery: ''
    };"""
new = """      ruleCat: 'all',
      ruleStatus: 'all',
      ruleQuery: '',
      rulesStatus: {},
      liveRules: null,
      filesCache: null,
      filesPage: 1,
      filesPageSize: 50,
      selftestResult: null,
      selftestRunning: false,
      liveScanText: '',
      lockedFilesTotal: 0,
      diskTotalGB: 256
    };"""
assert old in s; s = s.replace(old, new)
old = "  var state = getInitialState();"
new = """  var state = getInitialState();
  if (LIVE) {
    state.items = [];
    state.reports = [];
    state.rules = makeInitialRules().slice(0, 3);
    state.lastCleanReportId = null;
    state.scanAt = new Date();
  }"""
assert old in s; s = s.replace(old, new)

# 顶栏磁盘与实时徽标
old = "    var rem = state.diskRemainingGB.toFixed(1);\n    var remPct = Math.min(100, Math.max(0, Math.round((1 - state.diskRemainingGB / 256) * 100)));"
new = "    var rem = (state.diskRemainingGB || 0).toFixed(1);\n    var diskTotal = state.diskTotalGB || 256;\n    var remPct = Math.min(100, Math.max(0, Math.round((1 - state.diskRemainingGB / diskTotal) * 100)));"
assert old in s; s = s.replace(old, new)
old = "'<div class=\"privacy-chip\" title=\"所有扫描与清理都在本机完成，文件名与内容不会上传。\">' + icon('lock') + '<span class=\"chip-text\">仅本机处理</span></div>' +"
new = "'<div class=\"privacy-chip\" title=\"所有扫描与清理都在本机完成，文件名与内容不会上传。\">' + icon('lock') + '<span class=\"chip-text\">仅本机处理</span></div>' +\n        (LIVE ? '<span class=\"live-badge\" title=\"正在展示这台电脑的真实扫描结果\">' + icon('eye') + '<span>本机实时</span></span>' : '') +"
assert old in s; s = s.replace(old, new)

# 标签计数与文件/规则中的规则数组引用
old = "{ id: 'rules', label: '清理规则', icon: 'rules', count: CLEAN_RULES.length }"
assert old in s; s = s.replace(old, "{ id: 'rules', label: '清理规则', icon: 'rules', count: allRules().length }")

# renderOverview 小修
s = s.replace("'<div class=\"ov-sub\">来自 7 类位置 · ' + eligible.length + ' 组项目 · 含 AI 工具专项检查</div>'", "'<div class=\"ov-sub\">来自 ' + (cats.length || 1) + ' 类位置 · ' + eligible.length + ' 组项目 · 含 AI 工具专项检查</div>'")
old = "'<span class=\"ov-skipped\">' + icon('lock') + ' 跳过 ' + locked.length + ' 项占用中的文件</span>'"
assert old in s
s = s.replace(old, "'<span class=\"ov-skipped\">' + icon('lock') + ' ' + (LIVE ? '跳过 ' + fmtNum(state.lockedFilesTotal) + ' 个占用中的文件' : '跳过 ' + locked.length + ' 项占用中的文件') + '</span>'")

# renderAiSpotlight 动态工具胶囊重写
a = s.index('  function renderAiSpotlight() {')
b = s.index('  function syncIndeterminate() {', a)
new_spot = '''  function renderAiSpotlight() {
    var aiItems = state.items.filter(function (i) { return i.cat === 'ai'; });
    var eligible = aiItems.filter(isSelectable);
    var totalMB = sum(eligible, 'sizeMB');
    var totalFiles = sum(eligible, 'files');
    var r = riskTotals(eligible);
    var selMB = sum(eligible.filter(function (i) { return i.selected; }), 'sizeMB');
    var prot = aiItems.filter(function (i) { return i.protected; });
    var protMB = sum(prot, 'sizeMB');
    var parts = sizeParts(totalMB, 2);

    /* 按本机实际扫描到的工具聚合胶囊 */
    var toolMap = {};
    eligible.forEach(function (it) {
      var tid = it.tool || ('owner:' + it.owner);
      if (!toolMap[tid]) toolMap[tid] = { id: tid, mb: 0, name: it.owner, color: null, hasProt: false };
      toolMap[tid].mb += it.sizeMB;
      if (it.tool && TOOL[it.tool]) {
        toolMap[tid].name = TOOL[it.tool].name;
        toolMap[tid].color = TOOL[it.tool].color;
      }
    });
    prot.forEach(function (it) {
      var tid = it.tool || ('owner:' + it.owner);
      if (!toolMap[tid]) toolMap[tid] = { id: tid, mb: 0, name: (it.tool && TOOL[it.tool] ? TOOL[it.tool].name : it.owner), color: (it.tool && TOOL[it.tool] ? TOOL[it.tool].color : '#7C7697'), hasProt: true, protOnly: true };
      else if (!toolMap[tid].name) toolMap[tid].name = it.owner;
    });
    var tlist = Object.keys(toolMap).map(function (k) { return toolMap[k]; }).sort(function (x, y) { return (y.mb - x.mb) || (x.protOnly ? 1 : 0) - (y.protOnly ? 1 : 0); });
    var activeToolN = tlist.filter(function (t) { return !t.protOnly; }).length;
    var shown = tlist.slice(0, 14);
    var chips = shown.map(function (t) {
      return '<span class="ai-tool-chip' + (t.protOnly ? ' is-prot' : '') + '" title="' + esc(t.name) + (t.mb > 0 ? ' · 可清理 ' + fmtSize(t.mb) : '') + '">' +
        '<i style="background:' + (t.color || '#6C56D9') + '"></i>' + esc(t.name) + (t.protOnly ? ' · 已保护' : '') + '</span>';
    }).join('');
    if (tlist.length > shown.length) chips += '<span class="ai-tool-chip is-prot">+' + (tlist.length - shown.length) + '</span>';
    if (!chips) chips = '<span class="ai-tool-chip is-prot">AI 缓存已清理干净，受保护数据保持不变</span>';

    var labelN = activeToolN || tlist.length || 0;

    return '<section class="ai-spotlight" aria-label="AI 工具专项">' +
      '<div class="ai-spot-left">' +
        '<div class="ai-spot-kicker">' + icon('spark') + ' 重点 · AI 工具专项 <span>' + (labelN ? labelN + ' 个工具/来源' : '深度排查') + '</span></div>' +
        '<div class="ai-spot-main"><b>' + eligible.length + ' 组可清理</b><span>已选 ' + fmtSize(selMB) + ' · 低 ' + fmtSize(r.low) + ' / 中 ' + fmtSize(r.medium) + ' / 高 ' + fmtSize(r.high) + '</span></div>' +
        '<div class="ai-spot-tools">' + chips + '</div>' +
        '<div class="ai-spot-protect">' + icon('shield') + '<span>AI 关键数据已保护 ' + prot.length + ' 项 · ' + fmtSize(protMB) + '（对话/工作区、密钥凭据、会话记录与模型权重）</span></div>' +
      '</div>' +
      '<div class="ai-spot-right">' +
        '<div class="ai-spot-amount"><span class="num">' + parts.num + '</span><span class="unit">' + parts.unit + '</span></div>' +
        '<div class="ai-spot-files">' + fmtNum(totalFiles) + ' 个文件 · ' + labelN + ' 个工具来源</div>' +
        '<button class="btn btn-ghost btn-sm ai-spot-btn" type="button" data-action="jump-cat" data-cat="ai">查看 AI 明细 ' + icon('arrow-right') + '</button>' +
      '</div>' +
    '</section>';
  }

'''
s = s[:a] + new_spot + s[b:]

# ruleState 支持 live rulesStatus
old = """  function ruleState(rule, allFiles) {
    var items = state.items.filter(function (it) { return it.ruleId === rule.id && isSelectable(it); });"""
new = """  function ruleState(rule, allFiles) {
    if (LIVE && state.rulesStatus) {
      var st = state.rulesStatus[rule.id];
      var its = state.items.filter(function (it) { return it.ruleId === rule.id && isSelectable(it); });
      if (st) {
        return { hit: !!st.hit && its.length > 0, items: its, groups: st.groups || its.length, mb: its.length ? st.mb : 0, samples: st.samples || 0 };
      }
      return { hit: false, items: [], groups: 0, mb: 0, samples: 0 };
    }
    var items = state.items.filter(function (it) { return it.ruleId === rule.id && isSelectable(it); });"""
assert old in s; s = s.replace(old, new)

# renderRulesTab 内 CLEAN_RULES 改 RULES_LIST
a = s.index('  function renderRulesTab() {')
b = s.index('  /* ---------- 渲染：扫描舞台 ---------- */', a)
seg = s[a:b]
seg = seg.replace('  function renderRulesTab() {\n', '  function renderRulesTab() {\n    var RULES_LIST = allRules();\n', 1)
seg = seg.replace('CLEAN_RULES', 'RULES_LIST')
seg = seg.replace("var neverMatched = r.logic.indexOf('本次未') !== -1;", "var neverMatched = LIVE || r.logic.indexOf('本次未') !== -1;")
seg = seg.replace("('路径不存在或版本不匹配' : '已清理或目标文件不存在')", "('本机未发现符合规则的文件' : '已清理或目标文件不存在')")
seg = seg.replace("'路径不存在或版本不匹配'", "'本机未发现符合规则的文件'")
seg = seg.replace('7 个类别 · 覆盖 9 个 AI 工具与系统位置', '7 个类别 · 覆盖 20+ AI 工具与系统缓存')
s = s[:a] + seg + s[b:]

# renderFilesTab 分流 live + 规则数动态 + 文件行显示优化
old = "  function renderFilesTab() {\n    var all = getFileRecords();"
assert old in s
s = s.replace(old, "  function renderFilesTab() {\n    if (LIVE) return renderLiveFilesTab();\n    var all = getFileRecords();", 1)
s = s.replace("' 查看 ' + CLEAN_RULES.length + ' 条清理规则'", "' 查看 ' + allRules().length + ' 条清理规则'")
old = """      '<td class="ft-decision-col"><div class="ft-decision"><span class="fd-badge ' + dec.cls + '">' + dec.label + '</span>' + ruleHtml + '</div><div class="ft-decision-note">' + esc(r.note) + '</div></td>' +
      '<td class="ft-size-col"><b>' + fmtSize(r.sizeMB) + '</b><span>' + esc(r.lastUsed) + '</span></td>' +"""
new = """      '<td class="ft-decision-col"><div class="ft-decision"><span class="fd-badge ' + dec.cls + '">' + dec.label + '</span>' + ruleHtml + '</div><div class="ft-decision-note">' + esc(r.note || defaultFileNote(r)) + '</div></td>' +
      '<td class="ft-size-col"><b>' + fmtSize(r.sizeBytes != null ? r.sizeBytes / 1048576 : r.sizeMB) + '</b><span>' + esc(r.lastUsed) + '</span></td>' +"""
assert old in s; s = s.replace(old, new)

pa.write_text(s, encoding='utf-8')
print('part 1 applied OK')
