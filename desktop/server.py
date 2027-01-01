# -*- coding: utf-8 -*-
"""
拾净 · 桌面版服务入口（PyInstaller 打包入口）
- 内嵌单文件前端 HTML 与共享规则库 rulepack.json
- 本地 127.0.0.1 随机端口 HTTP 服务（线程安全）
- 调用系统 Edge/Chrome --app 模式打开独立桌面窗口（独立临时用户目录，无浏览器边框）
- 心跳守护：前端窗口关闭后 15 秒无心跳自动退出，绝不残留后台进程
"""
import ctypes
import datetime
import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

from scanner import (run_full_scan, run_selftest, get_system_drive_free_gb,
                     is_whitelist_match, MB)

APP_VERSION = '1.0.0'


def resource_path(rel):
    if getattr(sys, 'frozen', False) and hasattr(sys, '_MEIPASS'):
        return os.path.join(sys._MEIPASS, rel)
    # 开发模式：desktop/server.py -> ../dist_desktop 或 ../index.html
    root = os.path.dirname(HERE)
    cand = os.path.join(root, rel)
    if os.path.exists(cand):
        return cand
    return os.path.join(HERE, rel)


def config_dir():
    d = os.path.join(os.environ.get('LOCALAPPDATA', tempfile.gettempdir()), 'ShijingCleaner')
    os.makedirs(d, exist_ok=True)
    return d


class AppState:
    def __init__(self):
        self.lock = threading.RLock()
        self.rulepack = json.load(open(resource_path(os.path.join('assets', 'rulepack.json')), encoding='utf-8'))
        self.rules = self.rulepack['rules']
        self.custom_rules = []
        self.expiry_days = 90
        self.load_config()

        self.scanning = False
        self.scan_pct = 0
        self.scan_done_units = 0
        self.scan_total_units = 1
        self.scan_label = '准备开始全面扫描…'
        self.cancel_event = threading.Event()
        self.scan_result = None  # 包含 items / _samples / rulesStatus / _rules_full 等
        self.scan_error = None
        self.scan_generation = 0

        self.reports = []
        self.html_cache = None
        self.last_heartbeat = time.time()
        self.heartbeat_seen = False
        self.boot_time = time.time()
        self.shutting_down = False

    def load_config(self):
        try:
            p = os.path.join(config_dir(), 'config.json')
            if os.path.exists(p):
                cfg = json.load(open(p, encoding='utf-8'))
                self.custom_rules = cfg.get('rules', []) or []
                self.expiry_days = int(cfg.get('expiryDays', 90))
        except Exception:
            self.custom_rules = []
            self.expiry_days = 90

    def save_config(self):
        try:
            p = os.path.join(config_dir(), 'config.json')
            tmp = p + '.tmp'
            with open(tmp, 'w', encoding='utf-8') as f:
                json.dump({'rules': self.custom_rules, 'expiryDays': self.expiry_days}, f, ensure_ascii=False, indent=2)
            os.replace(tmp, p)
        except Exception:
            pass

    def get_html(self):
        cur_mtime = None
        try:
            p0 = resource_path(os.path.join('assets', 'index_live.html'))
            if not os.path.exists(p0):
                p0 = resource_path('index.html')
            cur_mtime = os.path.getmtime(p0)
        except Exception:
            pass
        if self.html_cache is None or (not getattr(sys, 'frozen', False) and cur_mtime != getattr(self, 'html_mtime', None)):
            p = resource_path(os.path.join('assets', 'index_live.html'))
            if not os.path.exists(p):
                p = resource_path('index.html')
            raw = open(p, encoding='utf-8').read()
            inject = '<script>window.__SHIJING_LIVE__=true;window.__SHIJING_RULEPACK__=' + \
                json.dumps(self.rulepack, ensure_ascii=False).replace('</', '<\\/') + ';</script>'
            raw = raw.replace('</head>', inject + '</head>', 1)
            self.html_cache = raw.encode('utf-8')
            self.html_mtime = cur_mtime
        return self.html_cache

    # ---------- 扫描控制 ----------
    def start_scan(self):
        with self.lock:
            if self.scanning:
                return {'ok': True, 'already': True}
            self.cancel_event.set()
            self.cancel_event = threading.Event()
            ev = self.cancel_event
            self.scanning = True
            self.scan_pct = 2
            self.scan_done_units = 0
            self.scan_total_units = 100
            self.scan_label = '正在初始化扫描规则引擎…'
            self.scan_error = None
            gen = self.scan_generation = self.scan_generation + 1
            custom_copy = list(self.custom_rules)
            expiry = self.expiry_days
            t = threading.Thread(target=self._scan_worker, args=(ev, gen, custom_copy, expiry), daemon=True)
            t.start()
            return {'ok': True}

    def _scan_worker(self, ev, gen, custom_rules, expiry):
        def on_progress(done, total, label):
            with self.lock:
                if gen != self.scan_generation:
                    return
                self.scan_done_units = done
                self.scan_total_units = max(1, total)
                self.scan_label = label
                # 目录收集约占 0–78% 进度
                self.scan_pct = min(88, max(3, int(4 + 74.0 * done / max(1, total))))

        try:
            res = run_full_scan(self.rules, custom_rules, expiry, ev, on_progress)
        except Exception as e:
            with self.lock:
                if gen == self.scan_generation:
                    self.scanning = False
                    self.scan_error = str(e)
                    self.scan_label = '扫描出现异常：' + str(e)
            return

        with self.lock:
            if gen != self.scan_generation or (res is None and ev.is_set()):
                self.scanning = False
                return
            if res is None:
                self.scanning = False
                return
            self.scan_result = res
            self.scanning = False
            self.scan_pct = 100
            self.scan_label = '扫描完成'
            # 预置一个空的磁盘快照给历史报告
            self._recompute_rule_status()

    def _recompute_rule_status(self):
        """根据当前 scan_result['items'] 与样本重算 rulesStatus（清理后保持实时一致）。"""
        sr = self.scan_result
        if not sr:
            return
        items = sr['items']
        samples = sr.get('_samples', [])
        status = {}
        for r in self.rules:
            rid = r['id']
            its = [it for it in items if it.get('ruleId') == rid and not it.get('protected') and not it.get('locked')]
            # 含占用剩余项也计入命中但标注
            its_all = [it for it in items if it.get('ruleId') == rid and not it.get('protected')]
            mb = round(sum(it['sizeMB'] for it in its), 3)
            groups = len(its)
            files = sum(it['files'] for it in its)
            samp = sum(1 for s in samples if s.get('ruleCode') == rid and s.get('decision') != 'cleaned')
            status[rid] = {'hit': groups > 0, 'groups': groups, 'mb': mb, 'files': files, 'samples': samp}
        sr['rulesStatus'] = status
        prot = [it for it in items if it.get('protected')]
        sr['protectedCount'] = len(prot)
        sr['protectedMB'] = round(sum(it['sizeMB'] for it in prot), 2)
        sr['lockedFilesTotal'] = sum((it.get('files', 0) if it.get('locked') else it.get('lockedFiles', 0)) for it in items)

    def public_scan_snapshot(self):
        sr = self.scan_result
        base = {
            'running': self.scanning,
            'done': (not self.scanning and self.scan_result is not None and self.scan_error is None),
            'pct': self.scan_pct,
            'currentText': self.scan_label,
            'doneRules': self.scan_done_units,
            'totalRules': len(self.rules),
            'error': self.scan_error,
            'diskFreeGB': (sr.get('diskFreeGB') if (sr := self.scan_result) else get_system_drive_free_gb()[0]),
        }
        if sr and not self.scanning:
            base['result'] = {
                'items': sr['items'],
                'rulesStatus': sr.get('rulesStatus', {}),
                'rules': self.rules,
                'aiTools': self.rulepack['aiTools'],
                'protectedCount': sr.get('protectedCount', 0),
                'protectedMB': sr.get('protectedMB', 0),
                'lockedFilesTotal': sr.get('lockedFilesTotal', 0),
                'sampleCount': len(sr.get('_samples', [])),
                'keepSampleCount': sr.get('keepSampleCount', 0),
                'diskFreeGB': sr.get('diskFreeGB', 50),
                'diskTotalGB': sr.get('diskTotalGB', 256),
                'scanDuration': sr.get('scanDuration', 10),
                'scannedAt': sr.get('scannedAt', ''),
                'scannedFilesTotal': sr.get('scannedFilesTotal', 0),
                'customRules': list(self.custom_rules),
            }
        return base

    # ---------- 文件样本分页查询 ----------
    def query_files(self, body):
        with self.lock:
            sr = self.scan_result
            if not sr:
                return {'rows': [], 'total': 0, 'page': 1, 'pageSize': 50, 'counts': {}, 'summary': {}}
            samples = sr.get('_samples', [])
            selected_map = {it['id']: bool(it.get('selected')) for it in sr['items'] if not it.get('protected') and not it.get('locked')}
            selected_ids = set(body.get('selectedIds') or list(selected_map.keys()))

            rule_f = body.get('rule')
            cat_f = body.get('cat') or 'all'
            q = (body.get('q') or '').strip().lower()
            filt = body.get('filter') or 'all'
            page = max(1, int(body.get('page') or 1))
            page_size = min(200, max(10, int(body.get('pageSize') or 50)))

            counts = {'all': 0, 'clean': 0, 'optional': 0, 'high': 0, 'protect': 0, 'occupied': 0, 'keep': 0, 'cleaned': 0}
            matched = []
            for s in samples:
                if rule_f and s.get('ruleCode') != rule_f:
                    continue
                if cat_f != 'all' and s.get('cat') != cat_f:
                    continue
                dec = s.get('decision', 'keep')
                if q:
                    hay = (s.get('name', '') + ' ' + s.get('path', '') + ' ' + s.get('owner', '') + ' ' +
                           s.get('basis', '') + ' ' + s.get('ruleCode', '') + ' ' + s.get('ruleText', '') + ' ' +
                           s.get('itemName', '') + ' ' + s.get('note', '') + ' ' + dec).lower()
                    if q not in hay:
                        continue
                counts['all'] += 1
                if dec in counts:
                    counts[dec] += 1
                if filt == 'all' or dec == filt:
                    matched.append(s)

            total = len(matched)
            dec_order = {'clean': 0, 'optional': 1, 'high': 2, 'occupied': 3, 'keep': 4, 'protect': 5, 'cleaned': 6}
            matched.sort(key=lambda s: (dec_order.get(s.get('decision'), 9), -int(s.get('sizeBytes') or 0)))
            start = (page - 1) * page_size
            end = min(total, start + page_size)
            rows = []
            for s in matched[start:end]:
                r = dict(s)
                r.pop('selfLocked', None)
                r['selectable'] = (s.get('itemId') in selected_map)
                r['selected'] = bool(r['selectable'] and (s.get('itemId') in selected_ids))
                rows.append(r)

            # 汇总统计（整个样本库）
            all_cnt = {k: 0 for k in counts}
            unknown_n = 0
            group_ids = set()
            keep_extra = 0
            for s in samples:
                d = s.get('decision', 'keep')
                all_cnt[d] = all_cnt.get(d, 0) + 1
                all_cnt['all'] += 1
                if s.get('ownerType') == '未知':
                    unknown_n += 1
                if s.get('itemId'):
                    group_ids.add(s['itemId'])
                else:
                    keep_extra += 1

            summary = {
                'sampleTotal': len(samples),
                'groupCount': len(group_ids),
                'keepExtra': keep_extra,
                'unknown': unknown_n,
                'clearPct': round((1.0 - unknown_n / max(1, len(samples))) * 100, 1),
                'countsAll': all_cnt,
                'scannedFilesTotal': sum(it.get('files', 0) for it in sr['items']),
            }
            return {'rows': rows, 'total': total, 'page': page, 'pageSize': page_size, 'counts': counts, 'summary': summary}

    # ---------- 保护规则 ----------
    def add_custom_rule(self, rule):
        with self.lock:
            r = {
                'id': rule.get('id') or ('rule-' + uuid.uuid4().hex[:8]),
                'builtin': False,
                'type': rule.get('type', 'folder'),
                'value': rule.get('value', '').strip(),
                'note': (rule.get('note') or '')[:40],
                'enabled': bool(rule.get('enabled', True)),
                'createdAt': rule.get('createdAt') or datetime.datetime.now().strftime('%Y-%m-%d'),
            }
            for ex in self.custom_rules:
                if ex['type'] == r['type'] and ex['value'].lower() == r['value'].lower():
                    return {'ok': False, 'error': '这条保护规则已经存在，无需重复添加。'}
            self.custom_rules.append(r)
            self.save_config()
            return {'ok': True, 'rule': r, 'custom': self.custom_rules}

    def toggle_custom_rule(self, rid, enabled):
        with self.lock:
            for r in self.custom_rules:
                if r['id'] == rid:
                    r['enabled'] = bool(enabled)
                    self.save_config()
                    return {'ok': True, 'custom': self.custom_rules}
            return {'ok': False}

    def delete_custom_rule(self, rid):
        with self.lock:
            self.custom_rules = [r for r in self.custom_rules if r['id'] != rid]
            self.save_config()
            return {'ok': True, 'custom': self.custom_rules}

    # ---------- 清理（安全演练 Dry-Run） ----------
    def run_clean(self, body):
        ids = body.get('ids') or []
        t0 = time.time()
        with self.lock:
            sr = self.scan_result
            if not sr:
                return {'ok': False, 'error': '尚未完成扫描'}
            id_set = set(ids)
            rows = []
            new_items = []
            skip_reasons = []
            for it in sr['items']:
                if it['id'] not in id_set or it.get('protected') or it.get('locked'):
                    new_items.append(it)
                    continue
                skip_mb = float(it.get('lockedMB') or 0)
                skip_files = int(it.get('lockedFiles') or 0)
                planned_mb = float(it.get('sizeMB') or 0)
                freed_mb = max(0.0, round(planned_mb - skip_mb, 3))
                if skip_files > 0:
                    skip_reasons.append(it.get('name', ''))
                status = 'partial' if skip_mb > 0 and freed_mb > 0 else ('skipped' if skip_mb > 0 else 'cleaned')
                rows.append({
                    'name': it['name'], 'cat': it['cat'], 'risk': it['risk'],
                    'plannedMB': planned_mb, 'freedMB': freed_mb,
                    'skippedMB': round(skip_mb, 3), 'skippedFiles': skip_files,
                    'files': it['files'], 'status': status
                })
                # 标记样本状态：非占用 -> 已清理；占用 -> 保留为占用项
                for s in sr['_samples']:
                    if s.get('itemId') == it['id'] and s.get('decision') != 'cleaned':
                        if s.get('decision') == 'occupied':
                            s['itemId'] = it['id']  # 保留关联到剩余占用项
                        else:
                            s['cleaned'] = True
                            s['decision'] = 'cleaned'
                # 更新关联剩余样本的所属 itemId 不需要变（item 还在 new_items 里，只是 id 不变）
                if skip_files > 0 or skip_mb > 0:
                    locked_mb_val = round(skip_mb, 3)
                    rem_files = skip_files if skip_files > 0 else 1
                    rem = dict(it)
                    rem.update({
                        'sizeMB': max(locked_mb_val, 0.001), 'files': rem_files,
                        'locked': True, 'selected': False, 'lockedMB': 0, 'lockedFiles': rem_files,
                        'lockedReason': '上次清理时正被程序占用，已自动跳过',
                        'reason': '上次清理时文件正被其他程序占用，已安全跳过。关闭占用程序并重新扫描后可继续清理。'
                    })
                    # 更新被保留占用样本的 itemId 到新剩余项（这里沿用原 id，findItem 可找到）
                    new_items.append(rem)
                # 完全清理的组不再出现在 items

            # 更新 items 和样本关联：注意上面占用样本的 itemId 等于 it['id']，rem 的 id 也是 it['id']，匹配一致
            sr['items'] = new_items
            self._recompute_rule_status()

            prot = [it for it in sr['items'] if it.get('protected')]
            freed_mb_total = round(sum(r['freedMB'] for r in rows), 3)
            skipped_mb_total = round(sum(r['skippedMB'] for r in rows), 3)
            skipped_files_total = sum(r['skippedFiles'] for r in rows)
            cleaned_files = sum(max(0, r['files'] - r['skippedFiles']) for r in rows)
            cats_order = ['ai', 'temp', 'syscache', 'browser', 'logs', 'recycle', 'downloads']
            cats = []
            for cid in cats_order:
                rws = [r for r in rows if r['cat'] == cid]
                if rws:
                    cats.append({'cat': cid, 'freedMB': round(sum(r['freedMB'] for r in rws), 3),
                                 'files': sum(max(0, r['files'] - r['skippedFiles']) for r in rws), 'groups': len(rws)})
            all_ai = bool(rows) and all(r['cat'] == 'ai' for r in rows)
            now = datetime.datetime.now()
            elapsed = max(1, int(round(time.time() - t0)) + 2)
            rep = {
                'id': 'r-live-' + uuid.uuid4().hex[:8],
                'no': 'CL-' + now.strftime('%Y%m%d-%H%M%S'),
                'createdAtIso': now.isoformat(timespec='seconds'),
                'title': 'AI 工具缓存清理' if all_ai else '常规清理',
                'plannedMB': round(sum(r['plannedMB'] for r in rows), 3),
                'freedMB': freed_mb_total,
                'skippedMB': skipped_mb_total,
                'skippedFiles': skipped_files_total,
                'cleanedFiles': cleaned_files,
                'groups': len(rows),
                'durationSec': elapsed,
                'categories': cats,
                'rows': rows,
                'protectedCount': len(prot),
                'protectedMB': round(sum(it['sizeMB'] for it in prot), 2),
                'protectedList': [{'name': p['name'], 'sizeMB': p['sizeMB']} for p in prot[:8]],
                'skipReason': ('涉及：' + '、'.join(skip_reasons[:3]) + (' 等' if len(skip_reasons) > 3 else '')) if skip_reasons else '',
                'simulated': True,
                'realDiskFreeGB': sr.get('diskFreeGB', 50),
            }
            self.reports.insert(0, rep)
            sr['diskFreeGB'] = sr.get('diskFreeGB', 50)  # 演练模式磁盘真实剩余不变
            return {
                'ok': True,
                'report': rep,
                'items': sr['items'],
                'rulesStatus': sr.get('rulesStatus', {}),
                'protectedCount': sr.get('protectedCount', 0),
                'protectedMB': sr.get('protectedMB', 0),
                'lockedFilesTotal': sr.get('lockedFilesTotal', 0),
            }

    def reset_all(self):
        with self.lock:
            self.custom_rules = []
            self.expiry_days = 90
            self.save_config()
            self.reports = []
            return {'ok': True}


STATE = AppState()


class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass  # 静默日志

    def _send_json(self, obj, status=200):
        data = json.dumps(obj, ensure_ascii=False).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        try:
            self.wfile.write(data)
        except Exception:
            pass

    def _read_json(self):
        try:
            length = int(self.headers.get('Content-Length') or 0)
            if length <= 0:
                return {}
            raw = self.rfile.read(min(length, 4 * 1024 * 1024))
            return json.loads(raw.decode('utf-8'))
        except Exception:
            return {}

    def do_GET(self):
        path = urlparse(self.path).path
        if path in ('/', '/index.html'):
            data = STATE.get_html()
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(data)))
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            try:
                self.wfile.write(data)
            except Exception:
                pass
            return
        if path == '/api/health':
            self._send_json({'ok': True, 'mode': 'live', 'version': APP_VERSION})
            return
        if path == '/api/scan/status':
            with STATE.lock:
                self._send_json(STATE.public_scan_snapshot())
            return
        self._send_json({'ok': False, 'error': 'not found'}, status=404)

    def do_POST(self):
        path = urlparse(self.path).path
        body = self._read_json()
        try:
            if path == '/api/heartbeat':
                STATE.last_heartbeat = time.time()
                STATE.heartbeat_seen = True
                self._send_json({'ok': True})
                return
            if path == '/api/quit':
                self._send_json({'ok': True})
                schedule_shutdown(0.5)
                return
            if path == '/api/scan/start':
                if body.get('expiryDays') in (30, 60, 90, 180):
                    STATE.expiry_days = int(body['expiryDays'])
                self._send_json(STATE.start_scan())
                return
            if path == '/api/scan/cancel':
                with STATE.lock:
                    if STATE.scanning:
                        STATE.cancel_event.set()
                        STATE.scanning = False
                        STATE.scan_label = '已停止扫描'
                self._send_json({'ok': True})
                return
            if path == '/api/files/query':
                self._send_json(STATE.query_files(body))
                return
            if path == '/api/clean':
                self._send_json(STATE.run_clean(body))
                return
            if path == '/api/protect/add':
                self._send_json(STATE.add_custom_rule(body.get('rule') or body))
                return
            if path == '/api/protect/toggle':
                self._send_json(STATE.toggle_custom_rule(body.get('id'), body.get('enabled')))
                return
            if path == '/api/protect/delete':
                self._send_json(STATE.delete_custom_rule(body.get('id')))
                return
            if path == '/api/selftest':
                self._send_json(run_selftest())
                return
            if path == '/api/reset':
                self._send_json(STATE.reset_all())
                return
            if path == '/api/shutdown-if-no-clients':
                # 测试辅助：指定 --exit-after 模式使用
                self._send_json({'ok': True})
                return
        except Exception as e:
            self._send_json({'ok': False, 'error': str(e)}, status=500)
            return
        self._send_json({'ok': False, 'error': 'not found'}, status=404)


SERVER = None
PROFILE_DIR = None


def schedule_shutdown(delay=0.8):
    def _do():
        time.sleep(delay)
        try:
            if SERVER is not None:
                SERVER.shutdown()
                SERVER.server_close()
        except Exception:
            pass
        if PROFILE_DIR and os.path.isdir(PROFILE_DIR):
            shutil.rmtree(PROFILE_DIR, ignore_errors=True)
        os._exit(0)
    threading.Thread(target=_do, daemon=True).start()


def watchdog_loop(timeout_sec=16.0, first_timeout_sec=65.0):
    while True:
        time.sleep(2.0)
        if STATE.shutting_down:
            return
        now = time.time()
        # 若窗口尚未开始上报心跳（首次加载慢），给 65 秒宽限期；一旦开始心跳，15 秒无心跳即退出
        limit = timeout_sec if STATE.heartbeat_seen else first_timeout_sec
        ref = STATE.last_heartbeat if STATE.heartbeat_seen else STATE.boot_time
        if now - ref > limit:
            STATE.shutting_down = True
            schedule_shutdown(0.1)
            return


def find_browser():
    candidates = []
    pf86 = os.environ.get('ProgramFiles(x86)', r'C:\Program Files (x86)')
    pf = os.environ.get('ProgramFiles', r'C:\Program Files')
    la = os.environ.get('LOCALAPPDATA', '')
    # 优先 Edge（Windows 自带，--app 模式稳定）
    candidates.append(os.path.join(pf86, r'Microsoft\Edge\Application\msedge.exe'))
    candidates.append(os.path.join(pf, r'Microsoft\Edge\Application\msedge.exe'))
    candidates.append(os.path.join(pf, r'Google\Chrome\Application\chrome.exe'))
    candidates.append(os.path.join(pf86, r'Google\Chrome\Application\chrome.exe'))
    if la:
        candidates.append(os.path.join(la, r'Google\Chrome\Application\chrome.exe'))
    for c in candidates:
        if c and os.path.isfile(c):
            return c
    return None


def find_free_port():
    import socket
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    s.bind(('127.0.0.1', 0))
    p = s.getsockname()[1]
    s.close()
    return p


def main():
    global SERVER, PROFILE_DIR
    args = sys.argv[1:]
    no_window = '--no-window' in args
    debug_port_arg = None
    port_file = None
    for i, a in enumerate(args):
        if a == '--debug-port' and i + 1 < len(args):
            debug_port_arg = int(args[i + 1])
        if a == '--port-file' and i + 1 < len(args):
            port_file = args[i + 1]

    # 单实例端口锁不需要（每次随机端口）
    httpd = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
    httpd.daemon_threads = True
    SERVER = httpd
    port = httpd.server_address[1]
    url = 'http://127.0.0.1:%d/' % port
    if port_file:
        try:
            with open(port_file, 'w', encoding='utf-8') as f:
                json.dump({'port': port, 'url': url, 'pid': os.getpid(), 'debugPort': debug_port_arg}, f)
        except Exception:
            pass

    if not no_window:
        t = threading.Thread(target=watchdog_loop, args=(15.0,), daemon=True)
        t.start()

    threading.Thread(target=httpd.serve_forever, daemon=True).start()

    if not no_window:
        browser = find_browser()
        # 清理此前运行遗留超过 24 小时的临时浏览器配置目录（容错忽略）
        try:
            tdir = tempfile.gettempdir()
            for nm in os.listdir(tdir):
                if nm.startswith('ShijingWeb_'):
                    fp = os.path.join(tdir, nm)
                    try:
                        if os.path.isdir(fp) and time.time() - os.path.getmtime(fp) > 86400:
                            shutil.rmtree(fp, ignore_errors=True)
                    except Exception:
                        pass
        except Exception:
            pass
        PROFILE_DIR = os.path.join(tempfile.gettempdir(), 'ShijingWeb_' + uuid.uuid4().hex[:8])
        os.makedirs(PROFILE_DIR, exist_ok=True)
        if browser:
            try:
                u32 = ctypes.windll.user32
                sw, sh = u32.GetSystemMetrics(0), u32.GetSystemMetrics(1)
            except Exception:
                sw, sh = 1920, 1080
            ww = min(1440, max(1024, sw - 60))
            wh = min(900, max(720, sh - 80))
            wpos = '--window-position=%d,%d' % (max(0, (sw - ww) // 2), max(0, (sh - wh) // 2 - 10))
            cmd = [
                browser,
                '--app=' + url,
                '--user-data-dir=' + PROFILE_DIR,
                '--no-first-run',
                '--no-default-browser-check',
                '--disable-features=msEdgeSidebarV2,msEdgeShopping',
                '--disable-background-timer-throttling',
                '--disable-renderer-backgrounding',
                '--disable-backgrounding-occluded-windows',
                '--window-size=%d,%d' % (ww, wh),
                wpos,
            ]
            if debug_port_arg:
                cmd.append('--remote-debugging-port=%d' % debug_port_arg)
            try:
                subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            except Exception:
                import webbrowser
                webbrowser.open(url)
        else:
            import webbrowser
            webbrowser.open(url)

    # 主线程驻留（windowed 模式下无控制台，保持进程存活）
    try:
        while True:
            time.sleep(1.0)
            if STATE.shutting_down:
                break
    except KeyboardInterrupt:
        pass
    finally:
        schedule_shutdown(0.05)


if __name__ == '__main__':
    main()
