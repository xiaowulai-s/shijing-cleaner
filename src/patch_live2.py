# -*- coding: utf-8 -*-
from pathlib import Path

root = Path('D:/Demo/text/shijing-cleaner')
pa = root / 'src/app.js'
s = pa.read_text(encoding='utf-8')

def rep(old, new, cnt=1):
    global s
    assert old in s, 'NOT FOUND: ' + old[:140]
    s = s.replace(old, new, cnt)

# 1) 扫描舞台与实时轮询
rep("""      '<div class="scan-current" id="scanCurrent">' + SCAN_STEPS[0].current + '</div>' +""",
    """      '<div class="scan-current" id="scanCurrent">' + esc(state.liveScanText || SCAN_STEPS[0].current) + '</div>' +
      (LIVE ? '<div class="scan-live-meta" id="scanLiveMeta">正在初始化扫描规则…</div>' : '') +""")
rep("""      '<p class="scan-sub">重点检查 AI 工具的缓存与残留，同时核对临时文件、系统与浏览器缓存、日志、回收站和下载目录。</p>' +""",
    """      '<p class="scan-sub">' + (LIVE ? '本机实时深度扫描：多线程检查 82 条规则与内置保护项，优先排查 AI 工具缓存与更新残留，只读取文件信息。' : '重点检查 AI 工具的缓存与残留，同时核对临时文件、系统与浏览器缓存、日志、回收站和下载目录。') + '</p>' +""")

rep("""  function updateScanDOM(p, idx) {
    var ring = document.getElementById('scanRing');
    if (ring) ring.style.strokeDashoffset = String(414.69 * (1 - p));
    var pct = document.getElementById('scanPct');
    if (pct) pct.textContent = Math.round(p * 100) + '%';
    var cur = document.getElementById('scanCurrent');
    if (cur) cur.textContent = SCAN_STEPS[idx].current;""",
"""  function updateScanDOM(p, idx) {
    var ring = document.getElementById('scanRing');
    if (ring) ring.style.strokeDashoffset = String(414.69 * (1 - p));
    var pct = document.getElementById('scanPct');
    if (pct) pct.textContent = Math.round(p * 100) + '%';
    var cur = document.getElementById('scanCurrent');
    if (cur) cur.textContent = (LIVE && state.liveScanText) ? state.liveScanText : SCAN_STEPS[idx].current;
    if (LIVE && state.liveMetaText) {
      var meta = document.getElementById('scanLiveMeta');
      if (meta) meta.textContent = state.liveMetaText;
    }""")

rep("""  /* ---------- 扫描流程 ---------- */
  function startScan() {
    if (state.scanning) return;""",
"""  /* ---------- 扫描流程 ---------- */
  function startScan() {
    if (state.scanning) return;
    if (LIVE) return startLiveScan();""")

rep("""  function cancelScan() {
    if (state.scanTimer) {""",
"""  function cancelScan() {
    if (LIVE) {
      apiPost('/api/scan/cancel', {}).catch(function () {});
      if (state.scanTimer) { clearInterval(state.scanTimer); state.scanTimer = null; }
      state.scanning = false;
      render();
      showToast('已停止本机扫描', { icon: 'info' });
      return;
    }
    if (state.scanTimer) {""")

# 插入 live 核心函数（放在 cancelScan 函数结束后）
marker = "  /* ---------- 渲染：清理报告（同一工作区呈现） ---------- */"
assert marker in s
live_funcs = r'''  function startLiveScan() {
    state.drawer = null;
    state.modal = null;
    state.modalAck = false;
    state.modalHighAck = false;
    state.previewScope = 'all';
    state.scanning = true;
    state.scanPct = 0;
    state.scanStep = 0;
    state.liveScanText = '正在连接本机扫描引擎…';
    state.liveMetaText = '';
    state.filesCache = null;
    render(true);

    apiPost('/api/scan/start', { expiryDays: state.settings.expiryDays }).then(function () {
      var wasFirst = !state.liveRules;
      if (state.scanTimer) clearInterval(state.scanTimer);
      state.scanTimer = setInterval(function () {
        fetch('/api/scan/status', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (st) {
          if (!state.scanning) return;
          if (st.diskFreeGB != null && !state.liveRules) {
            state.diskRemainingGB = st.diskFreeGB;
          }
          if (st.running) {
            state.scanPct = (st.pct || 0) / 100;
            state.liveScanText = st.currentText || '';
            state.liveMetaText = '已检查 ' + (st.doneRules || 0) + ' 项扫描单元 · 覆盖 82 条清理规则与内置保护';
            updateScanDOM(state.scanPct, Math.min(SCAN_STEPS.length - 1, Math.floor(state.scanPct * SCAN_STEPS.length)));
          } else if (st.error) {
            clearInterval(state.scanTimer);
            state.scanTimer = null;
            state.scanning = false;
            render();
            showToast('扫描出错：' + st.error, { icon: 'alert' });
          } else if (st.done && st.result) {
            clearInterval(state.scanTimer);
            state.scanTimer = null;
            applyLiveResult(st.result, wasFirst);
            state.scanning = false;
            render(true);
            var selN = scopeSelected('all').length;
            showToast('本机扫描完成：发现 ' + scopeEligible('all').length + ' 组可清理项，默认勾选低风险 ' + selN + ' 组（' + fmtSize(sum(scopeSelected('all'), 'sizeMB')) + '）', { icon: 'check', duration: 4200 });
          }
        }).catch(function () {});
      }, 200);
    }).catch(function (err) {
      state.scanning = false;
      render();
      showToast('无法连接本地扫描服务：' + err.message, { icon: 'alert' });
    });
  }

  function applyLiveResult(res, expandAi) {
    state.items = res.items || [];
    state.rulesStatus = res.rulesStatus || {};
    if (res.rules && res.rules.length) state.liveRules = res.rules;
    state.lockedFilesTotal = res.lockedFilesTotal || 0;
    state.diskRemainingGB = res.diskFreeGB != null ? res.diskFreeGB : state.diskRemainingGB;
    state.diskTotalGB = res.diskTotalGB || state.diskTotalGB;
    state.scanAt = new Date();
    state.scanDuration = Math.max(1, Math.round(res.scanDuration || 8));
    if (res.customRules) {
      var builtins = state.rules.filter(function (r) { return r.builtin; });
      if (builtins.length < 3) builtins = makeInitialRules().slice(0, 3);
      state.rules = builtins.concat(res.customRules);
    }
    if (expandAi) state.expanded.add('ai');
    state.filesCache = null;
    state.filesPage = 1;
  }

  /* ---------- 实时文件归属：后端筛选 + 分页 ---------- */
  function liveFilesKey() {
    return JSON.stringify({
      f: state.fileFilter, c: state.fileCat, q: state.fileQuery.trim(),
      r: state.fileRule || null, p: state.filesPage, ps: state.filesPageSize
    });
  }

  function fetchLiveFiles() {
    if (!LIVE || state.tab !== 'files' || state.scanning || (state.view !== 'clean')) return;
    var key = liveFilesKey();
    var seq = (state._filesReqSeq || 0) + 1;
    state._filesReqSeq = seq;
    apiPost('/api/files/query', {
      filter: state.fileFilter, cat: state.fileCat, q: state.fileQuery.trim(),
      rule: state.fileRule || null, page: state.filesPage, pageSize: state.filesPageSize
    }).then(function (res) {
      if (seq !== state._filesReqSeq) return;
      res._key = key;
      state.filesCache = res;
      if (state.tab === 'files' && state.view === 'clean' && !state.scanning) {
        render();
      }
    }).catch(function () {});
  }

  function renderLiveFilesTab() {
    var key = liveFilesKey();
    var fc = state.filesCache;
    var fresh = fc && fc._key === key;
    var ruleFilter = state.fileRule || null;
    var q = state.fileQuery;

    var counts = (fc && fresh) ? fc.counts : { all: 0, clean: 0, optional: 0, high: 0, protect: 0, occupied: 0, keep: 0, cleaned: 0 };
    var sumCounts = fc ? (fc.summary && fc.summary.countsAll ? fc.summary.countsAll : {}) : {};
    var sm = fc ? fc.summary || {} : {};

    var catOptions = '<option value="all">全部类别</option>' + CATEGORIES.map(function (c) {
      return '<option value="' + c.id + '"' + (state.fileCat === c.id ? ' selected' : '') + '>' + c.name + '</option>';
    }).join('');

    var chipsOrder = ['all', 'clean', 'optional', 'high', 'protect', 'occupied', 'keep'];
    if ((sumCounts.cleaned || 0) > 0 || state.fileFilter === 'cleaned') chipsOrder.push('cleaned');
    var chips = chipsOrder.map(function (k) {
      var label = k === 'all' ? '全部' : FILE_DECISIONS[k].label;
      var n = k === 'all' ? (counts.all || 0) : (counts[k] || 0);
      var disabled = k !== 'all' && n === 0 && state.fileFilter !== k;
      return '<button class="fchip fchip-' + k + (state.fileFilter === k ? ' is-active' : '') + '" type="button" data-action="file-filter" data-filter="' + k + '"' + (disabled ? ' disabled' : '') + '>' +
        (k !== 'all' ? '<i class="fd-dot ' + FILE_DECISIONS[k].cls + '"></i>' : '') + label + '<b>' + n + '</b></button>';
    }).join('');

    var scopeBar = '';
    if (ruleFilter && RULE_MAP[ruleFilter]) {
      scopeBar = '<div class="file-scope">' + icon('filter') + '<span>当前仅显示规则 <code>' + ruleFilter + '</code>「' + esc(RULE_MAP[ruleFilter].name) + '」命中的真实文件样本</span><button class="link-btn" type="button" data-action="clear-file-rule">清除规则筛选</button></div>';
    }

    var rows = (fresh && fc.rows) ? fc.rows : [];
    rows.forEach(function (r) {
      var it = r.itemId ? findItem(r.itemId) : null;
      r.selectable = !!(it && isSelectable(it));
      r.selected = !!(r.selectable && it.selected);
    });

    var tableHtml = '';
    if (!fresh) {
      tableHtml = '<div class="files-loading" id="filesLoading">' + icon('refresh') + '<span>正在按当前条件查询本机文件样本…</span></div>';
    } else if (rows.length) {
      var body = rows.map(renderFileRow).join('');
      var pageSize = fc.pageSize || state.filesPageSize;
      var startIdx = (fc.page - 1) * pageSize + 1;
      var endIdx = Math.min(fc.total, fc.page * pageSize);
      var maxPage = Math.max(1, Math.ceil(fc.total / pageSize));
      tableHtml = '<div class="files-table-wrap" id="filesScroll">' +
        '<table class="files-table"><thead><tr><th class="ft-check-col"></th><th>文件与路径</th><th>归属对象与依据</th><th>判定与命中规则</th><th class="r">大小 / 修改时间</th></tr></thead><tbody>' + body + '</tbody></table>' +
      '</div>' +
      '<div class="files-pager">' +
        '<span class="fp-info">第 ' + startIdx + '–' + endIdx + ' 条 / 共 ' + fmtNum(fc.total) + ' 条（第 ' + fc.page + ' / ' + maxPage + ' 页）</span>' +
        '<div class="fp-controls">' +
          '<select class="fp-size" data-change="files-page-size" aria-label="每页显示条数">' + [50, 100, 150].map(function (n) { return '<option value="' + n + '"' + (pageSize === n ? ' selected' : '') + '>' + n + ' 条/页</option>'; }).join('') + '</select>' +
          '<button class="btn btn-ghost btn-sm" type="button" data-action="files-page" data-dir="prev"' + (fc.page <= 1 ? ' disabled' : '') + '>上一页</button>' +
          '<button class="btn btn-ghost btn-sm" type="button" data-action="files-page" data-dir="next"' + (endIdx >= fc.total ? ' disabled' : '') + '>下一页</button>' +
        '</div>' +
      '</div>';
    } else {
      tableHtml = '<div class="files-empty">' + icon('search') + '<b>没有符合条件的文件样本</b><span>试试清除搜索关键词、切换判定筛选，或查看全部类别。</span><button class="btn btn-ghost btn-sm" type="button" data-action="file-reset">重置全部筛选</button></div>';
    }

    var totalSamples = sm.sampleTotal || 0;
    var clearPct = sm.clearPct != null ? sm.clearPct : 100;
    var unknownN = sm.unknown || 0;
    var cAll = sm.countsAll || {};
    var junkN = (cAll.clean || 0) + (cAll.optional || 0) + (cAll.high || 0);
    var protKeepN = (cAll.protect || 0) + (cAll.occupied || 0) + (cAll.keep || 0);
    var scanTotalFiles = sm.scannedFilesTotal || 0;

    return (state.lastCleanReportId ? lastCleanBanner() : '') +
      '<div class="clean-grid tab-grid">' +
        '<div class="tab-main">' +
          '<div class="file-stats embed-stats">' +
            '<div class="fstat"><span class="fs-label">' + icon('files') + '逐文件样本库</span><b>' + fmtNum(totalSamples) + '<small>条</small></b><span class="fs-sub">全量统计 ' + fmtNum(scanTotalFiles) + ' 个真实文件</span></div>' +
            '<div class="fstat"><span class="fs-label">' + icon('shield') + '归属明确率</span><b>' + clearPct + '<small>%</small></b><span class="fs-sub">归属不明 ' + unknownN + ' 条 · 全部保留</span></div>' +
            '<div class="fstat"><span class="fs-label">' + icon('filter') + '垃圾样本筛选</span><b>' + fmtNum(junkN) + '<small>条</small></b><span class="fs-sub">建议 ' + (cAll.clean || 0) + ' · 可选 ' + (cAll.optional || 0) + ' · 高 ' + (cAll.high || 0) + '</span></div>' +
            '<div class="fstat"><span class="fs-label">' + icon('lock') + '保护与保留</span><b>' + fmtNum(protKeepN) + '<small>条</small></b><span class="fs-sub">保护 ' + (cAll.protect || 0) + ' · 占用 ' + (cAll.occupied || 0) + ' · 保留 ' + (cAll.keep || 0) + '</span></div>' +
          '</div>' +
          '<section class="card files-card">' +
            '<div class="files-toolbar">' +
              '<div class="files-title"><h2>文件样本清单</h2><span id="filesCount">' + (fresh ? ('显示 ' + rows.length + ' / 筛选出 ' + fmtNum(fc.total) + ' 条') : '查询中…') + '</span>' +
                '<button class="link-btn files-rules-link" type="button" data-action="set-tab" data-tab="rules">' + icon('rules') + ' 查看 ' + allRules().length + ' 条清理规则</button>' +
              '</div>' +
              '<div class="files-controls">' +
                '<div class="search-box">' + icon('search') + '<input id="fileSearch" type="search" placeholder="搜索文件名、路径、归属应用或规则编号…" value="' + esc(q) + '" autocomplete="off" spellcheck="false" aria-label="搜索文件样本"></div>' +
                '<select id="fileCat" class="select-input" data-change="file-cat" aria-label="按类别筛选">' + catOptions + '</select>' +
              '</div>' +
            '</div>' +
            scopeBar +
            '<div class="fchips" role="group" aria-label="按判定结果筛选">' + chips + '</div>' +
            tableHtml +
            '<div class="files-foot">' + icon('info') + ' 每一条都是磁盘上真实存在的文件路径与大小（回收站项目显示原始位置）。样本库按“大文件与最新文件优先”收录代表样本，右侧清单实时显示整组勾选结果。</div>' +
          '</section>' +
        '</div>' +
        '<aside class="clean-aside" aria-label="清理清单">' + renderSummaryCard('all') + '</aside>' +
      '</div>';
  }

  function defaultFileNote(r) {
    if (r.decision === 'clean') return r.selected ? '已随组纳入清理清单' : '建议清理 · 当前未勾选';
    if (r.decision === 'optional') return r.selected ? '中风险已选 · 清理前需确认' : '中风险 · 默认未勾选';
    if (r.decision === 'high') return r.selected ? '高风险已选 · 需额外确认' : '高风险 · 默认未勾选';
    if (r.decision === 'protect') return '受保护，不进入清理清单';
    if (r.decision === 'occupied') return '文件被进程占用或权限受限，自动跳过';
    if (r.decision === 'cleaned') return '已在本机演练清单中移除';
    return '未命中垃圾规则，保守保留';
  }

  function runSelftestUI() {
    if (state.selftestRunning) return;
    state.selftestRunning = true;
    state.selftestResult = null;
    render();
    apiPost('/api/selftest', {}).then(function (res) {
      state.selftestRunning = false;
      state.selftestResult = res;
      render();
    }).catch(function (e) {
      state.selftestRunning = false;
      state.selftestResult = { ok: false, error: e.message };
      render();
    });
  }

'''
s = s.replace(marker, live_funcs + marker, 1)

# renderFilesTab 中 live 分支的钩子：在 setTab / 事件处显式调 fetchLiveFiles
rep("""    if (tab === 'files') {
      state.fileRule = null;
      state._fileScrollReset = true;
    }
    render(true);""",
"""    if (tab === 'files') {
      state.fileRule = null;
      state.filesPage = 1;
      state._fileScrollReset = true;
    }
    render(true);
    if (LIVE && tab === 'files') fetchLiveFiles();""")

rep("""    state.fileRule = ruleId;
    state.fileFilter = 'all';
    state.fileCat = 'all';
    state.fileQuery = '';
    state._fileScrollReset = true;
    state.modal = null;
    render(true);""",
"""    state.fileRule = ruleId;
    state.fileFilter = 'all';
    state.fileCat = 'all';
    state.fileQuery = '';
    state.filesPage = 1;
    state._fileScrollReset = true;
    state.modal = null;
    render(true);
    if (LIVE) fetchLiveFiles();""")

# onClick 中文件筛选动作后补 fetchLiveFiles
rep("""      case 'file-filter': state.fileFilter = el.dataset.filter; state._fileScrollReset = true; render(); break;
      case 'clear-file-rule': state.fileRule = null; state._fileScrollReset = true; render(); break;
      case 'file-reset': state.fileRule = null; state.fileFilter = 'all'; state.fileCat = 'all'; state.fileQuery = ''; state._fileScrollReset = true; render(); break;""",
"""      case 'file-filter': state.fileFilter = el.dataset.filter; state.filesPage = 1; state._fileScrollReset = true; render(); if (LIVE) fetchLiveFiles(); break;
      case 'clear-file-rule': state.fileRule = null; state.filesPage = 1; state._fileScrollReset = true; render(); if (LIVE) fetchLiveFiles(); break;
      case 'file-reset': state.fileRule = null; state.fileFilter = 'all'; state.fileCat = 'all'; state.fileQuery = ''; state.filesPage = 1; state._fileScrollReset = true; render(); if (LIVE) fetchLiveFiles(); break;
      case 'files-page':
        if (el.disabled) break;
        state.filesPage = Math.max(1, state.filesPage + (el.dataset.dir === 'next' ? 1 : -1));
        state._fileScrollReset = true; render(); if (LIVE) fetchLiveFiles(); break;
      case 'run-selftest': runSelftestUI(); break;
      case 'quit-app':
        state.shuttingDown = true;
        showToast('正在退出拾净…', { icon: 'check' });
        apiPost('/api/quit', {}).then(function () { document.body.innerHTML = '<div style="font:16px/1.8 sans-serif;padding:60px;color:#0F6B54">拾净已退出，可以直接关闭此窗口。</div>'; }).catch(function () {});
        break;""")

rep("""      case 'confirm-reset': location.reload(); break;""",
"""      case 'confirm-reset':
        if (LIVE) { apiPost('/api/reset', {}).finally(function () { location.reload(); }); }
        else location.reload();
        break;""")

# onChange file-cat / files-page-size / file-toggle live 适配
rep("""      case 'file-cat': state.fileCat = el.value; state._fileScrollReset = true; render(); break;""",
"""      case 'file-cat': state.fileCat = el.value; state.filesPage = 1; state._fileScrollReset = true; render(); if (LIVE) fetchLiveFiles(); break;
      case 'files-page-size': state.filesPageSize = Number(el.value) || 50; state.filesPage = 1; state._fileScrollReset = true; render(); if (LIVE) fetchLiveFiles(); break;""")

# file-toggle 同步 cache
old = """      case 'file-toggle': {
        var fit = findItem(id);
        if (!fit || !isSelectable(fit)) return;
        fit.selected = !!el.checked;"""
new = """      case 'file-toggle': {
        var fit = findItem(id);
        if (!fit || !isSelectable(fit)) return;
        fit.selected = !!el.checked;
        if (LIVE && state.filesCache && state.filesCache.rows) {
          state.filesCache.rows.forEach(function (r) { if (r.itemId === id) r.selected = fit.selected; });
        }"""
assert old in s; s = s.replace(old, new)

# handleSearchInput fileSearch live 防抖
rep("""    if (target.id === 'fileSearch') {
      state.fileQuery = target.value;
      state._fileScrollReset = true;
      render();""",
"""    if (target.id === 'fileSearch') {
      state.fileQuery = target.value;
      state.filesPage = 1;
      state._fileScrollReset = true;
      render();
      if (LIVE) {
        if (state._fileSearchTimer) clearTimeout(state._fileSearchTimer);
        state._fileSearchTimer = setTimeout(function () { state._fileSearchTimer = null; fetchLiveFiles(); }, 240);
      }""")

# 预览弹窗 live 提示
rep("""          '<div class="pv-note">' + icon('info') + ' 回收站内容清空后无法恢复；模型权重与下载文件删除后需要重新获取；其余缓存会在再次使用时自动重建。</div>' +""",
"""          '<div class="pv-note">' + icon('info') + ' 回收站内容清空后无法恢复；模型权重与下载文件删除后需要重新获取；其余缓存会在再次使用时自动重建。</div>' +
          (LIVE ? '<div class="pv-live-note">' + icon('shield') + ' 安全演练模式：本程序绝不删除磁盘上的真实文件。确认后将按真实文件归属与占用状态测算释放空间并生成报告，用于完整验证清理流程。</div>' : '') +""")

# startCleaning live 分支
rep("""    var items = selected.slice();
    var steps = [];""",
"""    var items = selected.slice();
    var livePromise = null;
    if (LIVE) {
      livePromise = apiPost('/api/clean', { ids: items.map(function (i) { return i.id; }) });
    }
    var steps = [];""")
rep("""      startedAt: performance.now(), duration: duration, returnToTab: state.previewReturnTab || state.tab || 'list', timer: null
    };""",
"""      startedAt: performance.now(), duration: duration, returnToTab: state.previewReturnTab || state.tab || 'list', timer: null,
      livePromise: livePromise
    };""")
rep("""    var duration = Math.max(2400, Math.min(4200, 2100 + items.length * 120));""",
"""    var duration = LIVE ? 2400 : Math.max(2400, Math.min(4200, 2100 + items.length * 120));""")

# finishCleaning live 分支
rep("""  function finishCleaning() {
    var c = state.cleaning;
    if (!c) return;""",
"""  function finishCleaning() {
    var c = state.cleaning;
    if (!c) return;
    if (LIVE && c.livePromise) {
      var returnTab = c.returnToTab || 'list';
      var planned = c.plannedMB;
      c.livePromise.then(function (res) {
        if (!res || !res.ok) {
          state.cleaning = null;
          state.modal = null;
          render();
          showToast('清理演练未能完成：' + ((res && res.error) || '未知错误'), { icon: 'alert' });
          return;
        }
        var r = res.report;
        r.createdAt = new Date(r.createdAtIso || Date.now());
        state.items = res.items || [];
        state.rulesStatus = res.rulesStatus || state.rulesStatus;
        state.lockedFilesTotal = res.lockedFilesTotal || 0;
        state.reports.unshift(r);
        state.currentReport = r;
        state.reportReturnTab = returnTab;
        state.lastCleanReportId = r.id;
        state.view = 'report';
        state.drawer = null;
        state.cleaning = null;
        state.modal = null;
        state.modalAck = false;
        state.modalHighAck = false;
        state.previewScope = 'all';
        state.catFilter = 'all';
        state.filesCache = null;
        render(true);
      }).catch(function (e) {
        state.cleaning = null;
        state.modal = null;
        render();
        showToast('清理请求异常：' + e.message, { icon: 'alert' });
      });
      return;
    }""")

# 报告页演练标识
rep("""          '<span class="hero-badge">' + icon('check') + ' 清理完成 · ' + r.title + '</span>' +""",
"""          '<span class="hero-badge">' + icon('check') + ' ' + (r.simulated ? '安全演练完成（未删除真实文件） · ' : '清理完成 · ') + r.title + '</span>' +""")
rep("""          skipBlock +
        '</div>' +""",
"""          skipBlock +
          (r.simulated ? '<div class="live-dryrun-box">' + icon('shield') + '<span>当前为安全演练模式：以上空间为按本机真实文件逐项核算的<strong>可释放测算值</strong>，磁盘上的真实文件均保持原样。如需验证真实文件删除与占用跳过能力，请打开顶栏「设置 → 隔离沙箱真实删除自检」。</span></div>' : '') +
        '</div>' +""")
rep("""    lines.push('本报告由拾净在本机生成，不会上传任何路径或文件名。');
    lines.push('提示：本页面为交互原型，所有清理均为本地模拟。');""",
"""    if (r.simulated) {
      lines.push('【模式说明】本次为安全演练：未删除磁盘上的任何真实文件，所有数字均为基于真实扫描的精确测算。');
    }
    lines.push('本报告由拾净在本机生成，不会上传任何路径或文件名。');""")

# lastCleanBanner live 文案
rep("""      '<div class="db-text"><b>上次清理释放了 ' + fmtSize(r.freedMB) + '</b> · ' + r.groups + ' 组项目' +""",
"""      '<div class="db-text"><b>' + (LIVE ? '上次演练测算可释放 ' : '上次清理释放了 ') + fmtSize(r.freedMB) + '</b>' + (LIVE ? '（未删除真实文件）' : '') + ' · ' + r.groups + ' 组项目' +""")

# 保护规则同步后端（fire-and-forget）
rep("""    state.rules.splice(3, 0, rule);
    state.modal = null;""",
"""    var insertIdx = state.rules.filter(function (r) { return r.builtin; }).length;
    state.rules.splice(insertIdx, 0, rule);
    if (LIVE) {
      apiPost('/api/protect/add', { rule: rule }).then(function (res) {
        if (res && res.ok === false) showToast(res.error || '规则未被接受', { icon: 'alert' });
      });
    }
    state.modal = null;""")
rep("""    rule.enabled = !!enabled;
    render();""",
"""    rule.enabled = !!enabled;
    if (LIVE) apiPost('/api/protect/toggle', { id: id, enabled: !!enabled });
    render();""")
rep("""    var rule = state.rules[idx];
    state.rules.splice(idx, 1);""",
"""    var rule = state.rules[idx];
    state.rules.splice(idx, 1);
    if (LIVE) apiPost('/api/protect/delete', { id: id });""")
rep("""    state.rules.splice(at, 0, d.rule);
    hideToast();""",
"""    state.rules.splice(at, 0, d.rule);
    if (LIVE) apiPost('/api/protect/add', { rule: d.rule });
    hideToast();""")

# 历史抽屉空状态
rep("""        '<div class="dhist-list">' + rows + '</div>' +""",
"""        '<div class="dhist-list">' + (rows || '<div class="cat-empty">本机还没有清理记录。完成一次清理演练后，报告会显示在这里。</div>') + '</div>' +""")

# 设置弹窗 live 内容
rep("""    return '<div class="modal-backdrop" data-action="modal-backdrop">' +
      '<div class="modal modal-md" role="dialog" aria-modal="true" aria-labelledby="settingsTitle">' +""",
"""    var liveBlock = '';
    if (LIVE) {
      var stRes = state.selftestResult;
      var stHtml = '';
      if (state.selftestRunning) {
        stHtml = '<div class="st-result running">正在隔离目录真实生成测试文件并执行删除与锁定跳过测试…</div>';
      } else if (stRes) {
        if (stRes.ok) {
          stHtml = '<div class="st-result ok">' + icon('check') + '<div><b>真实删除自检通过</b><span>隔离沙箱真实创建 ' + stRes.createdFiles + ' 个文件（' + stRes.createdMB + ' MB）→ 真实删除 ' + stRes.deletedFiles + ' 个（' + stRes.deletedMB + ' MB）→ 锁定中的 ' + stRes.skippedLockedFiles + ' 个文件被自动跳过 → 释放锁后清理剩余测试文件，沙箱已清空（0 残留）。</span></div></div>';
        } else {
          stHtml = '<div class="st-result fail">' + icon('alert') + '<div><b>自检未通过</b><span>' + esc(stRes.error || '请重试') + '</span></div></div>';
        }
      }
      liveBlock = '<div class="mset-selftest">' +
        '<div class="mset-row" style="border-top:0;padding-bottom:8px"><div class="mset-main"><b>隔离沙箱真实删除自检</b><span>只操作程序自建目录 %LOCALAPPDATA%\\ShijingCleaner\\selftest_sandbox，验证真实文件写入、删除和进程占用跳过；绝不触碰你的文件。</span></div><button class="btn btn-ghost btn-sm" type="button" data-action="run-selftest"' + (state.selftestRunning ? ' disabled' : '') + '>' + icon('tool') + ' 运行真实自检</button></div>' +
        stHtml +
      '</div>';
    }
    return '<div class="modal-backdrop" data-action="modal-backdrop">' +
      '<div class="modal modal-md' + (LIVE ? ' modal-live-settings' : '') + '" role="dialog" aria-modal="true" aria-labelledby="settingsTitle">' +""")
rep("""          '<div class="mset-safety">' + icon('shield') + '<span>清理前始终预览并确认、中高风险默认不勾选、白名单与 14 个系统关键目录永不触碰、占用文件绝不强删——这些安全原则不提供关闭入口。</span></div>' +""",
"""          '<div class="mset-safety">' + icon('shield') + '<span>' + (LIVE ? '本机实时模式：扫描真实读取本机目录；主清理流程为安全演练（不删除真实文件）。白名单、AI 关键数据与系统关键目录在扫描阶段强制锁定。' : '清理前始终预览并确认、中高风险默认不勾选、白名单与 14 个系统关键目录永不触碰、占用文件绝不强删——这些安全原则不提供关闭入口。') + '</span></div>' +
          liveBlock +""")
rep("""        '<div class="modal-foot settings-foot"><span>拾净 1.0 · 所有扫描与清理只在本机完成</span><button class="btn btn-primary" type="button" data-action="close-modal">完成</button></div>' +""",
"""        '<div class="modal-foot settings-foot"><span>拾净 1.0 · 所有扫描与数据均只在本机处理</span><div class="settings-foot-btns">' + (LIVE ? '<button class="btn btn-ghost btn-sm" type="button" data-action="quit-app">' + icon('close') + ' 退出拾净</button>' : '') + '<button class="btn btn-primary" type="button" data-action="close-modal">完成</button></div></div>' +""")
rep("""    var rulesOn = enabledRuleCount();
    var desc = r.desc;""", """    var rulesOn = enabledRuleCount();
    var desc = r.desc;""", 1) if "    var rulesOn = enabledRuleCount();\n    var desc = r.desc;" in s else None

# init 增加 live 心跳与自动扫描
rep("""    render(true);
  }

  if (document.readyState === 'loading')""",
"""    render(true);
    if (LIVE) {
      apiPost('/api/heartbeat', {}).catch(function () {});
      setInterval(function () {
        if (!state.shuttingDown) apiPost('/api/heartbeat', {}).catch(function () {});
      }, 4000);
      startScan();
    }
  }

  if (document.readyState === 'loading')""")

pa.write_text(s, encoding='utf-8')

# 样式补充
ps = root / 'src/styles.css'
css = ps.read_text(encoding='utf-8')
css += '''
/* ---------- 本机实时模式补充 ---------- */
.live-badge{display:inline-flex;align-items:center;gap:4px;height:28px;padding:0 9px;border-radius:999px;background:#EFEBFB;color:#5A45C4;font-size:11px;font-weight:700;border:1px solid #DED7F6;white-space:nowrap}
.live-badge .ic{width:13px;height:13px}
.scan-live-meta{font-size:12px;color:var(--faint);margin-top:8px;font-family:var(--mono)}
.pv-live-note{display:flex;align-items:flex-start;gap:7px;margin-top:8px;padding:9px 12px;border-radius:11px;background:#F3F0FC;border:1px solid #DED7F6;color:#4F4295;font-size:11.5px;line-height:1.6}
.pv-live-note .ic{width:14px;height:14px;margin-top:2px;flex:0 0 14px}
.live-dryrun-box{display:flex;align-items:flex-start;gap:8px;margin-top:14px;padding:11px 13px;border-radius:12px;background:#F3F8F5;border:1px solid #D8EADF;color:#356353;font-size:11.5px;line-height:1.65;max-width:780px}
.live-dryrun-box .ic{width:15px;height:15px;margin-top:2px;flex:0 0 15px;color:var(--pine)}
.live-dryrun-box strong{color:#1E5B46}
.files-pager{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:10px 2px 0;font-size:11.5px;color:var(--muted)}
.fp-info{font-family:var(--num);letter-spacing:0}
.fp-controls{display:flex;align-items:center;gap:6px}
.fp-size{height:29px;border-radius:8px;border:1px solid var(--line-strong);background:#fff;padding:0 6px;font-size:11px;color:var(--ink-2);font-family:inherit;cursor:pointer}
.files-loading{display:flex;align-items:center;justify-content:center;gap:9px;min-height:300px;border:1px solid var(--line);border-radius:14px;background:#FCFBF8;color:var(--muted);font-size:12.5px}
.files-loading .ic{width:18px;height:18px;color:var(--pine);animation:spin 1.4s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}
.mset-selftest{border-top:1px solid var(--line);margin-top:4px;padding-top:4px}
.mset-selftest .mset-row{align-items:flex-start}
.st-result{display:flex;align-items:flex-start;gap:8px;padding:10px 12px;border-radius:11px;font-size:11.5px;line-height:1.65;margin-bottom:6px}
.st-result .ic{width:15px;height:15px;margin-top:2px;flex:0 0 15px}
.st-result.ok{background:#EDF7F1;border:1px solid #CBE8D8;color:#275F4A}
.st-result.ok b{display:block;font-size:12px;margin-bottom:2px}
.st-result.fail{background:#FBEFEA;border:1px solid #F0D2C8;color:#8E3B2C}
.st-result.running{background:#F4F3EF;border:1px solid var(--line);color:var(--muted)}
.settings-foot-btns{display:flex;align-items:center;gap:8px}
.modal-live-settings .modal-body{max-height:calc(100vh - 200px);overflow-y:auto}
@media (max-width:860px){.live-badge span{display:none}.live-badge{padding:0 6px}}
'''
ps.write_text(css, encoding='utf-8')

# index.template.html favicon & meta
pt = root / 'src/index.template.html'
t = pt.read_text(encoding='utf-8')
old = '<title>拾净 · 电脑垃圾清理工具</title>'
assert old in t
svg_fav = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 42 42'%3E%3Crect width='42' height='42' rx='11' fill='%230F6B54'/%3E%3Cpath d='M21 10.5a10.5 10.5 0 1 1-9.1 5.3' fill='none' stroke='%23F4FFFA' stroke-width='3.2' stroke-linecap='round'/%3E%3Cpath d='M21 15.5l1.5 3.8 3.8 1.5-3.8 1.5-1.5 3.8-1.5-3.8-3.8-1.5 3.8-1.5z' fill='%23F4FFFA'/%3E%3C/svg%3E"
t = t.replace(old, '<title>拾净 · 电脑清理</title>\n<link rel="icon" type="image/svg+xml" href="' + svg_fav + '">\n<meta name="theme-color" content="#0F6B54">')
t = t.replace('逐文件确认归属，48 条清理规则覆盖', '逐文件确认归属，82 条清理规则覆盖')
pt.write_text(t, encoding='utf-8')

# build.mjs 同步输出 assets/index_live.html 和 assets/rulepack.json
pb = root / 'src/build.mjs'
b = pb.read_text(encoding='utf-8')
if 'index_live.html' not in b:
    b = b.replace("console.log('built', out,", """const assetsDir = path.join(root, 'assets');
fs.mkdirSync(assetsDir, { recursive: true });
fs.writeFileSync(path.join(assetsDir, 'index_live.html'), html, 'utf8');
fs.copyFileSync(path.join(dir, 'rulepack.json'), path.join(assetsDir, 'rulepack.json'));
console.log('built', out,""")
    pb.write_text(b, encoding='utf-8')

print('part 2 applied OK')
