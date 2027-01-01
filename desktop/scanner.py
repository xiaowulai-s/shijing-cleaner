# -*- coding: utf-8 -*-
"""
拾净 · 本机只读扫描与安全清理引擎
安全原则：
1. 扫描全程只读（仅枚举目录、读取文件大小/时间元数据、检测句柄共享状态与 $I 回收站元数据）。
2. 绝不删除用户磁盘上的真实文件（清理为安全演练 Dry-Run，报告如实标注）。
3. 只有隔离沙箱自检函数会执行真实删除，且带 realpath 目录边界硬校验，只删本程序刚创建的测试文件。
"""
import ctypes
import datetime
import fnmatch
import glob
import heapq
import json
import os
import re
import shutil
import stat
import tempfile
import threading
import time
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor, as_completed

try:
    import winreg
except ImportError:
    winreg = None

MB = 1024.0 * 1024.0
GB = 1024.0 * 1024.0 * 1024.0
REPARSE = 0x0400

# 系统关键目录：根前缀硬护栏，规则即使误配也绝不进入
FORBIDDEN_ROOTS = [
    'c:\\windows\\system32', 'c:\\windows\\syswow64', 'c:\\windows\\winsxs',
    'c:\\windows\\boot', 'c:\\windows\\servicing', 'c:\\windows\\fonts',
    'c:\\windows\\inf', 'c:\\windows\\inf\\', 'c:\\windows\\driverstore',
    'c:\\windows\\assembly', 'c:\\windows\\systemresources', 'c:\\windows\\resources',
    'c:\\program files', 'c:\\program files (x86)',
    'c:\\programdata\\microsoft\\windows defender',
    'c:\\programdata\\microsoft\\crypto', 'c:\\programdata\\microsoft\\protect',
    'c:\\boot', 'c:\\efi', 'c:\\recovery', 'c:\\system volume information',
    'c:\\windows\\livekernelreports',
]

# 全局内置保护子串（作用于可清理候选）：隐私、凭据、会话与本地历史
GLOBAL_PROTECT_SUB = [
    'workspacestorage', '\\local storage\\', '\\session storage\\', '\\indexeddb\\',
    'network\\cookies', '\\login data', '\\login data for account', '\\bookmarks',
    '\\history\\', '\\user\\history', '\\local state', 'auth.json',
    'id_rsa', 'id_ed25519', 'oauth_creds.json',
]

PERM_EXT = os.path.splitext

# Win32 API：句柄共享冲突检测（只读查询，零副作用）
_kernel32 = ctypes.windll.kernel32 if os.name == 'nt' else None
if _kernel32 is not None:
    _CreateFileW = _kernel32.CreateFileW
    _CreateFileW.argtypes = [ctypes.c_wchar_p, ctypes.c_ulong, ctypes.c_ulong, ctypes.c_void_p,
                             ctypes.c_ulong, ctypes.c_ulong, ctypes.c_void_p]
    _CreateFileW.restype = ctypes.c_void_p
    _CloseHandle = _kernel32.CloseHandle
    _CloseHandle.argtypes = [ctypes.c_void_p]
    _GetLastError = _kernel32.GetLastError


def norm(p):
    return os.path.normpath(str(p)).replace('/', '\\')


def norm_low(p):
    return norm(p).lower()


def is_forbidden(p):
    lp = norm_low(p)
    for r in FORBIDDEN_ROOTS:
        if lp == r or lp.startswith(r + '\\'):
            return True
    return False


def check_file_status(path):
    """返回 (locked_bool, access_denied_bool)。32/33 为占用锁；5 为权限受限。"""
    if _kernel32 is None:
        return False, False
    # GENERIC_READ, dwShareMode=0, OPEN_EXISTING, FILE_ATTRIBUTE_NORMAL(0x80)
    h = _CreateFileW(path, 0x80000000, 0, None, 3, 0x80, None)
    if h and h != 0xFFFFFFFFFFFFFFFF and h != -1:
        _CloseHandle(h)
        return False, False
    err = _GetLastError()
    if err in (32, 33):
        return True, False
    if err == 5:
        return False, True
    # 3 = 路径不存在（扫描后刚被系统清理），视为已不可用（跳过删除，模拟时按不可用跳过）
    if err in (2, 3):
        return True, False
    return False, False


def expand_env_str(s, downloads_dir):
    env = {
        'USERPROFILE': os.environ.get('USERPROFILE', os.path.expanduser('~')),
        'APPDATA': os.environ.get('APPDATA', ''),
        'LOCALAPPDATA': os.environ.get('LOCALAPPDATA', ''),
        'TEMP': os.environ.get('TEMP') or tempfile.gettempdir(),
        'TMP': os.environ.get('TEMP') or tempfile.gettempdir(),
        'PROGRAMDATA': os.environ.get('PROGRAMDATA', r'C:\ProgramData'),
        'DOWNLOADS': downloads_dir,
    }
    def rep(m):
        return env.get(m.group(1), m.group(0))
    return re.sub(r'\{([A-Z]+)\}', rep, s)


def get_downloads_dir():
    up = os.environ.get('USERPROFILE', os.path.expanduser('~'))
    if winreg is not None:
        for val_name in ('{374DE290-123F-4565-9164-39C4925E467B}', 'Downloads'):
            try:
                with winreg.OpenKey(winreg.HKEY_CURRENT_USER,
                                    r'Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders') as k:
                    v, _ = winreg.QueryValueEx(k, val_name)
                    p = os.path.expandvars(v)
                    if os.path.isdir(p):
                        return p
            except Exception:
                pass
    return os.path.join(up, 'Downloads')


def get_system_drive_free_gb():
    try:
        drive = os.environ.get('SystemDrive', 'C:') + '\\'
        du = shutil.disk_usage(drive)
        return round(du.free / GB, 2), round(du.total / GB, 1)
    except Exception:
        return 50.0, 256.0


def fmt_clock(ts):
    try:
        dt = datetime.datetime.fromtimestamp(ts)
        now = datetime.datetime.now()
        if dt.date() == now.date():
            return '今天 %02d:%02d' % (dt.hour, dt.minute)
        return '%d-%02d-%02d' % (dt.year, dt.month, dt.day)
    except Exception:
        return ''


def safe_stat_dir_size(root, max_files=20000, max_sec=2.5, cancel_event=None):
    """只读快速统计目录大小，限制最大文件数与耗时，跳过链接/重解析点/系统禁区。"""
    total = 0
    count = 0
    t0 = time.time()
    if not root or not os.path.isdir(root) or is_forbidden(root):
        return total, count, False
    stack = [(root, 0)]
    partial = False
    while stack:
        if cancel_event is not None and cancel_event.is_set():
            partial = True
            break
        d, depth = stack.pop()
        try:
            with os.scandir(d) as it:
                for e in it:
                    try:
                        if e.is_symlink():
                            continue
                        st = e.stat(follow_symlinks=False)
                        if st.st_file_attributes & REPARSE:
                            continue
                        if e.is_dir(follow_symlinks=False):
                            if depth < 12 and not is_forbidden(e.path):
                                stack.append((e.path, depth + 1))
                        elif e.is_file(follow_symlinks=False):
                            total += st.st_size
                            count += 1
                    except (OSError, PermissionError):
                        continue
        except (OSError, PermissionError):
            continue
        if count >= max_files or (time.time() - t0) > max_sec:
            partial = True
            break
    return total, count, partial


def walk_candidates(src, rule, ctx):
    """按单个目录源遍历候选文件，仅读元数据与过滤。返回 [(path, size, mtime, last_active), ...]"""
    if isinstance(src, str):
        src = {'dir': src}
    root_tpl = src.get('dir', '')
    root = expand_env_str(root_tpl, ctx['downloads'])
    root = os.path.normpath(root)
    if not os.path.isdir(root) or is_forbidden(root):
        return []
    try:
        if os.path.islink(root) or (os.stat(root).st_file_attributes & REPARSE):
            return []
    except Exception:
        return []

    exts = set(x.lower() for x in src.get('exts', rule.get('exts') or []))
    ng_raw = src.get('nameGlob', rule.get('nameGlob'))
    ng_list = [p.strip().lower() for p in ng_raw.split(',') if p.strip()] if ng_raw else None
    excl_sub = [s.lower().replace('/', '\\') for s in (rule.get('excludeSub') or [])] + GLOBAL_PROTECT_SUB
    excl_names = set(n.lower() for n in (rule.get('excludeNames') or []))
    min_age = src.get('minAgeDays', rule.get('minAgeDays', 0))
    if rule.get('cat') == 'downloads' and rule.get('id') in ('DLD-001', 'DLD-004'):
        min_age = ctx['expiry_days']
    max_depth = src.get('maxDepth', rule.get('maxDepth', 12))
    prio_rule = rule['id']
    ctx_ref = ctx
    now = time.time()
    min_ts = now - min_age * 86400.0

    out = []
    stack = [(root, 0)]
    max_files_scan = 120000  # 单源防爆上限，避免极端目录无限扫描
    visited = 0
    t0 = time.time()
    cancel_event = ctx_ref['cancel_event']

    while stack:
        if cancel_event is not None and cancel_event.is_set():
            break
        if visited > max_files_scan or (time.time() - t0) > 20.0:
            break
        d, depth = stack.pop()
        try:
            with os.scandir(d) as it:
                for e in it:
                    if cancel_event is not None and cancel_event.is_set():
                        break
                    try:
                        name_l = e.name.lower()
                        # 快速文件名/排除过滤（目录先看保护子串）
                        full_l = e.path.lower().replace('/', '\\')
                        if any(s in full_l for s in excl_sub):
                            continue
                        if name_l in excl_names:
                            continue
                        st = e.stat(follow_symlinks=False)
                        if st.st_file_attributes & REPARSE or stat.S_ISLNK(st.st_mode):
                            continue
                        if e.is_dir(follow_symlinks=False):
                            if depth < max_depth and not is_forbidden(e.path):
                                stack.append((e.path, depth + 1))
                            continue
                        if not e.is_file(follow_symlinks=False):
                            continue
                        if exts and os.path.splitext(name_l)[1] not in exts:
                            continue
                        if ng_list and not any(fnmatch.fnmatch(name_l, pat) for pat in ng_list):
                            continue
                        last_act = st.st_mtime  # Windows atime 易被索引/杀软刷新，以修改时间判定陈旧度
                        if last_act > min_ts:
                            continue
                        out.append((e.path, st.st_size, st.st_mtime, last_act))
                        visited += 1
                    except (OSError, PermissionError):
                        continue
        except (OSError, PermissionError):
            continue
    return out


def scan_recycle_bin(ctx):
    """解析各盘 $Recycle.Bin 的 $I 元数据，按盘符聚合返回回收站项。"""
    import struct
    results = []
    by_drive = {}
    drives = []
    bitmask = _kernel32.GetLogicalDrives() if _kernel32 is not None else 0
    for i in range(26):
        if bitmask & (1 << i):
            drives.append(chr(65 + i) + ':\\')
    for drv in drives:
        rb = os.path.join(drv, '$Recycle.Bin')
        if not os.path.isdir(rb):
            continue
        try:
            sids = list(os.scandir(rb))
        except (OSError, PermissionError):
            continue
        items = []
        for se in sids:
            if ctx['cancel_event'].is_set():
                return results
            try:
                is_d = se.is_dir(follow_symlinks=False)
            except OSError:
                is_d = False
            if not is_d:
                continue
            try:
                fentries = list(os.scandir(se.path))
            except (OSError, PermissionError):
                continue
            for fe in fentries:
                if not fe.name.startswith('$I'):
                    continue
                try:
                    if not os.path.isfile(fe.path):
                        continue
                    with open(fe.path, 'rb') as f:
                        data = f.read(8200)
                    if len(data) < 24:
                        continue
                    ver = struct.unpack_from('<q', data, 0)[0]
                    orig_size = struct.unpack_from('<q', data, 8)[0]
                    ft = struct.unpack_from('<q', data, 16)[0]
                    del_ts = (ft - 116444736000000000) / 10000000.0 if ft > 0 else 0
                    if ver == 2 and len(data) >= 28:
                        plen = struct.unpack_from('<i', data, 24)[0]
                        raw = data[28:28 + max(0, min(plen, 4096)) * 2]
                        orig_path = raw.decode('utf-16-le', errors='ignore').rstrip('\x00')
                    else:
                        raw = data[24:24 + 520]
                        orig_path = raw.decode('utf-16-le', errors='ignore').rstrip('\x00')
                    if not orig_path:
                        orig_path = fe.name.replace('$I', '$R', 1)
                    rpath = os.path.join(os.path.dirname(fe.path), '$R' + os.path.basename(fe.path)[2:])
                    real_bytes = max(0, orig_size)
                    try:
                        if os.path.isfile(rpath):
                            real_bytes = os.stat(rpath).st_size
                    except OSError:
                        pass
                    if ctx['is_whitelisted'](orig_path):
                        continue
                    items.append((orig_path, real_bytes, del_ts, rpath))
                except (OSError, PermissionError, ValueError):
                    continue
        if items:
            items.sort(key=lambda x: x[1], reverse=True)
            by_drive[drv] = items
    for drv, items in by_drive.items():
        results.append((drv, drv[:2] + ' 盘回收站内容', drv + '$Recycle.Bin', items, sum(x[1] for x in items)))
    return results


def scan_hf_oldrev(ctx):
    """解析 HF hub 的 refs，返回未被引用且超过 30 天未修改的 snapshots 目录。"""
    roots = [expand_env_str('{USERPROFILE}/.cache/huggingface/hub', ctx['downloads'])]
    found_dirs = []
    for hub in roots:
        if not os.path.isdir(hub):
            continue
        try:
            models = [e.path for e in os.scandir(hub) if e.is_dir(follow_symlinks=False) and e.name.startswith('models--')]
        except OSError:
            continue
        for mdir in models:
            refs = set()
            rdir = os.path.join(mdir, 'refs')
            if os.path.isdir(rdir):
                try:
                    for rf in os.scandir(rdir):
                        if rf.is_file(follow_symlinks=False):
                            with open(rf.path, 'r', encoding='utf-8', errors='ignore') as f:
                                refs.add(f.read().strip())
                except OSError:
                    pass
            sdir = os.path.join(mdir, 'snapshots')
            if not os.path.isdir(sdir):
                continue
            try:
                for se in os.scandir(sdir):
                    if not se.is_dir(follow_symlinks=False):
                        continue
                    if se.name in refs:
                        continue
                    st = se.stat(follow_symlinks=False)
                    if time.time() - max(st.st_mtime, st.st_atime) < 30 * 86400:
                        continue
                    found_dirs.append((mdir, se.path))
            except OSError:
                pass
    return found_dirs


# ================= 自定义保护规则（白名单） =================
def is_whitelist_match(path, name, rules):
    pl = path.lower().replace('/', '\\')
    nl = name.lower()
    for r in rules:
        if r.get('builtin') or not r.get('enabled', True):
            continue
        t = r.get('type')
        val = r.get('value', '')
        if not val:
            continue
        if t == 'folder':
            vp = val.lower().replace('/', '\\').rstrip('\\')
            if pl == vp or pl.startswith(vp + '\\'):
                return r
        elif t == 'keyword':
            core = val.strip().strip('*').strip().lower()
            if core and (core in nl or core in pl):
                return r
        elif t == 'ext':
            exts = set()
            for e in re.split(r'[,，;；\s]+', val):
                e2 = e.strip().lower().lstrip('*').lstrip('.')
                if e2:
                    exts.add(e2)
            ext = os.path.splitext(nl)[1].lstrip('.')
            if ext and ext in exts:
                return r
    return None


# 内置保护扫描定义（存在才展示，均统计真实大小）
def protected_specs():
    la = '{LOCALAPPDATA}'
    ra = '{APPDATA}'
    up = '{USERPROFILE}'
    return [
        {'id': 'p-ai-workspace', 'cat': 'ai', 'name': 'AI 编程工具的对话与工作区存储', 'tool': 'vscode',
         'paths': ['{APPDATA}/Code/User/workspaceStorage', '{APPDATA}/Code - Insiders/User/workspaceStorage',
                   '{APPDATA}/Trae/User/workspaceStorage', '{APPDATA}/Trae CN/User/workspaceStorage',
                   '{APPDATA}/Cursor/User/workspaceStorage', '{APPDATA}/Windsurf/User/workspaceStorage',
                   '{APPDATA}/TRAE SOLO CN/User'],
         'reason': 'AI 对话历史与工作区索引 · 内置保护，永不清理'},
        {'id': 'p-ai-local-history', 'cat': 'ai', 'name': '编辑器本地历史记录（User/History）', 'tool': 'vscode',
         'paths': ['{APPDATA}/Code/User/History', '{APPDATA}/Trae/User/History', '{APPDATA}/Cursor/User/History'],
         'reason': '本地文件修改历史，误删无法恢复 · 内置保护'},
        {'id': 'p-wb-state', 'cat': 'ai', 'name': 'WorkBuddy 登录状态与本地存储', 'tool': 'workbuddy',
         'paths': ['{APPDATA}/WorkBuddy/Local Storage', '{APPDATA}/WorkBuddy/IndexedDB', '{APPDATA}/WorkBuddy/Session Storage'],
         'reason': '登录会话与本地状态数据 · 内置保护'},
        {'id': 'p-opencode-db', 'cat': 'ai', 'name': 'opencode 会话数据库与工具记录', 'tool': 'opencode',
         'files': ['{USERPROFILE}/.local/share/opencode/opencode.db', '{USERPROFILE}/.local/share/opencode/opencode.db-wal', '{USERPROFILE}/.local/share/opencode/opencode.db-shm'],
         'paths': ['{USERPROFILE}/.local/share/opencode/tool-output'],
         'reason': 'opencode 会话数据库与工具输出 · 永不清理'},
        {'id': 'p-ai-sessions', 'cat': 'ai', 'name': 'AI CLI 对话历史（Claude / Codex）', 'tool': 'claude',
         'paths': ['{USERPROFILE}/.claude/projects', '{USERPROFILE}/.claude/sessions', '{USERPROFILE}/.codex/sessions'],
         'reason': '本地 AI 对话记录 · 内置保护，永不清理'},
        {'id': 'p-ai-keys', 'cat': 'ai', 'name': 'AI 工具密钥与账号凭据', 'tool': 'codex',
         'files': ['{USERPROFILE}/.codex/auth.json', '{USERPROFILE}/.claude.json', '{USERPROFILE}/.gemini/oauth_creds.json',
                   '{USERPROFILE}/.copilot/config.json', '{USERPROFILE}/.claude/settings.json', '{USERPROFILE}/.modelscope/credentials'],
         'reason': 'API Key、Token 与账号配置 · 永不清理'},
        {'id': 'p-hf-models', 'cat': 'ai', 'name': 'Hugging Face 完整模型权重与快照', 'tool': 'hf',
         'paths': ['{USERPROFILE}/.cache/huggingface/hub'], 'only_non_incomplete': True,
         'reason': '完整模型权重与引用中的快照 · 永不清理'},
        {'id': 'p-ollama-models', 'cat': 'ai', 'name': 'Ollama 本地模型库（近期与在用部分）', 'tool': 'ollama',
         'paths': ['{USERPROFILE}/.ollama/models'], 'minKeepDays': 90,
         'reason': '本地大模型权重 · 受内置保护的部分不清理'},
        {'id': 'p-comfy-output', 'cat': 'ai', 'name': 'ComfyUI 已保存作品（output 目录）', 'tool': 'comfyui',
         'paths': ['{USERPROFILE}/ComfyUI/output', 'D:/ComfyUI/output', 'D:/AI/ComfyUI/output'],
         'reason': '用户生成作品 · 内置保护，永不清理'},
        {'id': 'p-browser-private', 'cat': 'browser', 'name': '浏览器密码、书签与登录 Cookie', 'tool': None,
         'globs': ['{LOCALAPPDATA}/Google/Chrome/User Data/*/Login Data', '{LOCALAPPDATA}/Google/Chrome/User Data/*/Bookmarks',
                   '{LOCALAPPDATA}/Google/Chrome/User Data/*/Network/Cookies', '{LOCALAPPDATA}/Google/Chrome/User Data/*/History',
                   '{LOCALAPPDATA}/Microsoft/Edge/User Data/*/Login Data', '{LOCALAPPDATA}/Microsoft/Edge/User Data/*/Bookmarks',
                   '{LOCALAPPDATA}/Microsoft/Edge/User Data/*/Network/Cookies', '{LOCALAPPDATA}/Microsoft/Edge/User Data/*/History'],
         'reason': '浏览器隐私与登录状态 · 永不清理'},
        {'id': 'p-downloads-docs', 'cat': 'downloads', 'name': '下载目录中的个人文档', 'tool': None,
         'paths': ['{DOWNLOADS}'], 'doc_exts': True,
         'reason': '文档类文件不属于垃圾 · 内置保护'},
    ]


def run_full_scan(rules, custom_protect_rules, expiry_days, cancel_event, on_progress=None):
    """
    两阶段扫描：
      A. 并发遍历各规则目录源收集候选（只读元数据），回报真实进度；
      B. 按优先级全局去重切分 -> 并发 Win32 句柄占用检测 -> 汇总组、样本、受保护项与规则状态。
    返回 payload（可直接 JSON 序列化给前端）。
    """
    t_start = time.time()
    downloads = get_downloads_dir()
    ctx = {
        'downloads': downloads,
        'expiry_days': expiry_days,
        'cancel_event': cancel_event,
        'is_whitelisted': lambda p: is_whitelist_match(p, os.path.basename(p), custom_protect_rules) is not None,
    }

    enabled_custom = [r for r in custom_protect_rules if not r.get('builtin') and r.get('enabled', True)]

    # ---------- 阶段 A：并发收集候选 ----------
    normal_rules = [r for r in rules if not r.get('special')]
    raw_by_rule = {}
    total_tasks = len(rules) + len([s for s in protected_specs()])  # 供进度展示
    done_units = 0
    progress_lock = threading.Lock()

    def report_progress(target_label):
        nonlocal done_units
        with progress_lock:
            done_units += 1
            if on_progress:
                on_progress(min(done_units, total_tasks), total_tasks, target_label)

    def work_rule(r):
        if cancel_event.is_set():
            return r['id'], []
        if r.get('special') == 'recycle':
            report_progress('正在解析回收站 $I 元数据…')
            return r['id'], scan_recycle_bin(ctx)
        candidates = []
        sources = r.get('paths') or []
        expanded_sources = []
        for s in sources:
            tpl = s['dir'] if isinstance(s, dict) else s
            ex = expand_env_str(tpl, downloads).replace('/', '\\')
            if '*' in ex or '?' in ex:
                matches = sorted(glob.glob(ex))[:80]
                for m in matches:
                    if os.path.isdir(m) and not is_forbidden(m):
                        ms = dict(s) if isinstance(s, dict) else {'dir': s}
                        ms['dir'] = m
                        expanded_sources.append(ms)
            else:
                expanded_sources.append(s)
        for s in expanded_sources:
            if cancel_event.is_set():
                break
            candidates.extend(walk_candidates(s, r, ctx))
        report_progress('正在扫描 ' + r['owner'] + '：' + r['name'] + '…')
        return r['id'], candidates

    with ThreadPoolExecutor(max_workers=10) as pool:
        futs = [pool.submit(work_rule, r) for r in rules]
        for f in as_completed(futs):
            rid, val = f.result()
            raw_by_rule[rid] = val
            if cancel_event.is_set():
                break

    if cancel_event.is_set():
        return None

    # ---------- 阶段 B：优先级去重切分（严格保证同一文件只归一组） ----------
    sorted_rules = sorted(rules, key=lambda r: (-r.get('priority', 100), r['id']))
    claimed = set()
    rule_owned = {}
    rule_extra_groups = {}  # 特殊规则（回收站按盘）多组

    for r in sorted_rules:
        if cancel_event.is_set():
            return None
        rid = r['id']
        raw = raw_by_rule.get(rid, [])
        if r.get('special') == 'recycle':
            kept_groups = []
            for drv, title, plabel, items, _tot in raw:
                kept = []
                for orig_path, sz, del_ts, rpath in items:
                    key = 'rec:' + norm_low(rpath)
                    if key in claimed:
                        continue
                    claimed.add(key)
                    kept.append((orig_path, sz, del_ts, rpath))
                if kept:
                    kept_groups.append((drv, title, plabel, kept))
            rule_extra_groups[rid] = kept_groups
            rule_owned[rid] = []
        elif r.get('special') == 'hf_oldrev':
            dirs = scan_hf_oldrev(ctx)
            kept = []
            for mdir, sdir in dirs:
                files = walk_candidates(sdir, {'excludeSub': [], 'maxDepth': 8, 'minAgeDays': 0}, ctx)
                own = []
                for fp, sz, mt, la in files:
                    key = norm_low(fp)
                    if key in claimed:
                        continue
                    claimed.add(key)
                    own.append((fp, sz, mt, la))
                if own:
                    kept.append((sdir, own))
            rule_extra_groups[rid] = kept
            rule_owned[rid] = []
        else:
            own = []
            for tup in raw:
                fp = tup[0]
                key = norm_low(fp)
                if key in claimed:
                    continue
                # 再次检查自定义白名单（在切分时统一裁决，高优先级规则同样受白名单约束）
                wl = is_whitelist_match(fp, os.path.basename(fp), enabled_custom)
                if wl:
                    continue
                claimed.add(key)
                own.append(tup)
            rule_owned[rid] = own
            # 顺便把被白名单拦截的候选留给后续保护统计
            report_progress('正在核对归属优先级：' + r['name'])

    # ---------- 并发句柄占用检测 ----------
    # 收集所有可清理文件用于批量检测（排除超大目录上限）
    flat_for_lock = []  # (rid, idx)
    for r in sorted_rules:
        rid = r['id']
        if r.get('special'):
            continue
        for i, tup in enumerate(rule_owned.get(rid, [])):
            flat_for_lock.append((rid, i, tup[0]))

    lock_map = {}
    if flat_for_lock:
        check_list = flat_for_lock[:160000]
        def lock_worker(item):
            return item[0], item[1], check_file_status(item[2])
        with ThreadPoolExecutor(max_workers=16) as lpool:
            for rid, idx, res in lpool.map(lock_worker, check_list, chunksize=64):
                lock_map[(rid, idx)] = res

    # ---------- 构建可清理组（items） ----------
    items = []
    samples = []  # 全量代表文件样本库
    rules_status = {}

    sample_seq = 0

    # 先构建内置保护项（用于在规则组里统计并剔除已包含在保护项中的内容，保护项展示真实统计大小）
    prot_items = []
    prot_file_samples_keys = set()
    for spec in protected_specs():
        pbytes = 0
        pcount = 0
        preps = []
        # 目录 paths
        for pt in spec.get('paths', []):
            ex = norm(expand_env_str(pt, downloads))
            if os.path.isdir(ex) and not is_forbidden(ex):
                if spec.get('doc_exts'):
                    # 只统计文档类
                    for tup in walk_candidates({'dir': ex, 'exts': ['.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.pdf', '.txt', '.md']}, {'id': spec['id'], 'excludeSub': [], 'minAgeDays': 0, 'maxDepth': 2}, ctx):
                        pbytes += tup[1]; pcount += 1; preps.append((tup[0], tup[1], tup[3]))
                elif spec.get('only_non_incomplete'):
                    for tup in walk_candidates({'dir': ex}, {'id': spec['id'], 'excludeSub': [], 'minAgeDays': 0, 'maxDepth': 6}, ctx):
                        if tup[0].lower().endswith('.incomplete'):
                            continue
                        pbytes += tup[1]; pcount += 1
                        if len(preps) < 80:
                            preps.append((tup[0], tup[1], tup[3]))
                else:
                    b, c, _p = safe_stat_dir_size(ex, max_files=40000, max_sec=3.0, cancel_event=cancel_event)
                    pbytes += b; pcount += c
                    # 取代表样本
                    stups = walk_candidates({'dir': ex}, {'id': spec['id'], 'excludeSub': [], 'minAgeDays': 0, 'maxDepth': 6}, ctx)
                    stups.sort(key=lambda x: x[1], reverse=True)
                    for tup in stups[:40]:
                        preps.append((tup[0], tup[1], tup[3]))
            elif os.path.isfile(ex):
                try:
                    st = os.stat(ex)
                    pbytes += st.st_size; pcount += 1
                    preps.append((ex, st.st_size, max(st.st_mtime, st.st_atime)))
                except OSError:
                    pass
        # 显式 files
        for ft in spec.get('files', []):
            ex = norm(expand_env_str(ft, downloads))
            try:
                if os.path.isfile(ex):
                    st = os.stat(ex)
                    pbytes += st.st_size; pcount += 1
                    preps.append((ex, st.st_size, max(st.st_mtime, st.st_atime)))
            except OSError:
                pass
        # glob 精确文件（浏览器 Login Data 等）
        for gt in spec.get('globs', []):
            exg = expand_env_str(gt, downloads).replace('/', '\\')
            for m in glob.glob(exg)[:60]:
                try:
                    if os.path.isfile(m):
                        st = os.stat(m)
                        pbytes += st.st_size; pcount += 1
                        preps.append((m, st.st_size, max(st.st_mtime, st.st_atime)))
                except OSError:
                    pass

        if pcount <= 0:
            continue
        seen_pre = set()
        uniq_pre = []
        for fp, sz, la in preps:
            k = norm_low(fp)
            if k in seen_pre:
                continue
            seen_pre.add(k)
            uniq_pre.append((fp, sz, la, k))
        mb_val = round(pbytes / MB, 3)
        p_item = {
            'id': spec['id'], 'cat': spec['cat'], 'name': spec['name'],
            'path': preps[0][0] if len(preps) == 1 else (norm(expand_env_str(spec.get('paths', [''])[0], downloads)) if spec.get('paths') else '多处受保护位置'),
            'files': pcount, 'sizeMB': mb_val, 'sizeBytes': int(pbytes), 'risk': 'low', 'selected': False,
            'protected': True, 'protectedBy': ('builtin-ai' if spec['cat'] == 'ai' else ('builtin-browser' if spec['cat'] == 'browser' else 'builtin-system')), 'rawProtectedBy': 'builtin-live',
            'protectLabel': '内置保护', 'protectReason': spec['reason'], 'date': '实时统计'
        }
        if spec.get('tool'):
            p_item['tool'] = spec['tool']
        prot_items.append(p_item)
        for fp, sz, la, k in uniq_pre[:80]:
            sample_seq += 1
            samples.append({
                'id': 'fs-%d' % sample_seq, 'itemId': p_item['id'], 'itemName': p_item['name'],
                'cat': p_item['cat'], 'name': os.path.basename(fp), 'path': fp,
                'sizeMB': round(sz / MB, 4), 'sizeBytes': int(sz), 'owner': p_item['name'], 'ownerType': 'AI 工具' if p_item['cat'] == 'ai' else '应用',
                'confidence': '高', 'basis': '内置保护目录与文件特征',
                'ruleCode': 'PROTECT', 'ruleText': p_item['protectReason'],
                'lastUsed': fmt_clock(la), 'selfLocked': False, 'accessDenied': False,
                'risk': 'low', 'protected': True, 'cleaned': False, 'decision': 'protect',
            })

    # 自定义白名单保护项（folder 统计真实目录大小，keyword/ext 统计被拦截的候选 + 常见目录内匹配）
    for cr in enabled_custom:
        cbytes = 0
        ccount = 0
        csamples = []
        if cr['type'] == 'folder':
            p = norm(cr['value'])
            if os.path.isdir(p) and not is_forbidden(p):
                cbytes, ccount, _part = safe_stat_dir_size(p, max_files=40000, max_sec=3.0, cancel_event=cancel_event)
                stups = walk_candidates(p, {'id': 'wl', 'excludeSub': [], 'minAgeDays': 0, 'maxDepth': 4}, ctx)
                stups.sort(key=lambda x: x[1], reverse=True)
                csamples = [(t[0], t[1], t[3]) for t in stups[:40]]
        else:
            # 在常见可清理候选之外，直接在用户主目录浅层/下载目录搜索匹配项以给出真实保护效果
            search_roots = [downloads, os.path.join(os.environ.get('USERPROFILE', ''), 'Downloads')]
            seen_roots = set()
            for sr in search_roots:
                if not sr or norm_low(sr) in seen_roots or not os.path.isdir(sr):
                    continue
                seen_roots.add(norm_low(sr))
                for tup in walk_candidates({'dir': sr, 'maxDepth': 2}, {'id': 'wl', 'excludeSub': [], 'minAgeDays': 0, 'maxDepth': 2}, ctx):
                    if is_whitelist_match(tup[0], os.path.basename(tup[0]), [cr]):
                        cbytes += tup[1]; ccount += 1
                        if len(csamples) < 40:
                            csamples.append((tup[0], tup[1], tup[3]))
        # 从原始候选中精确收集 keyword/ext/folder 命中（因为切分阶段跳过了它们）
        raw_wl_hits = []
        for r in rules:
            if r.get('special'):
                continue
            for tup in raw_by_rule.get(r['id'], []):
                fp = tup[0]
                if is_whitelist_match(fp, os.path.basename(fp), [cr]):
                    raw_wl_hits.append((fp, tup[1], tup[3]))
        raw_wl_hits.sort(key=lambda x: x[1], reverse=True)
        # 防止重复统计同一个文件：用 key 集合
        exist_keys = set(norm_low(x[0]) for x in csamples)
        # 若目录型白名单已经统计了整目录大小，则只补充其样本，不重复加 raw_wl_hits 的字节
        if cr['type'] != 'folder' or ccount == 0:
            if cr['type'] == 'folder' and ccount == 0:
                for fp, sz, la in raw_wl_hits:
                    k = norm_low(fp)
                    if k in exist_keys:
                        continue
                    exist_keys.add(k)
                    cbytes += sz; ccount += 1
                    if len(csamples) < 40:
                        csamples.append((fp, sz, la))
            elif cr['type'] != 'folder':
                # 重新只按 raw_wl_hits 计，避免浅层目录重复扫描漏多
                cbytes = sum(x[1] for x in raw_wl_hits)
                ccount = len(raw_wl_hits)
                csamples = [(x[0], x[1], x[2]) for x in raw_wl_hits[:40]]
        if ccount > 0 or cr['type'] == 'folder':
            c_item = {
                'id': 'prot-wl-' + cr['id'], 'cat': 'temp' if cr['type'] == 'folder' and ('temp' in cr['value'].lower()) else 'ai' if cr['type'] == 'folder' else 'downloads',
                'name': '白名单保护：' + cr['value'][:36] + ('…' if len(cr['value']) > 36 else ''),
                'path': norm(cr['value']) if cr['type'] == 'folder' else '路径包含「' + cr['value'] + '」的文件',
                'files': ccount, 'sizeMB': round(cbytes / MB, 3), 'sizeBytes': int(cbytes), 'risk': 'low', 'selected': False,
                'protected': True, 'protectedBy': cr['id'], 'rawProtectedBy': cr['id'],
                'protectLabel': '白名单保护', 'protectReason': '命中白名单规则：' + cr['value'], 'date': '实时统计'
            }
            if c_item['cat'] == 'ai' and cr['type'] != 'folder':
                c_item['cat'] = 'downloads'
            if ccount == 0:
                # 目录为空或不存在时不展示空保护项
                continue
            prot_items.append(c_item)
            for fp, sz, la in csamples[:40]:
                sample_seq += 1
                samples.append({
                    'id': 'fs-%d' % sample_seq, 'itemId': c_item['id'], 'itemName': c_item['name'],
                    'cat': c_item['cat'], 'name': os.path.basename(fp), 'path': fp,
                    'sizeMB': round(sz / MB, 4), 'sizeBytes': int(sz), 'owner': '自定义白名单', 'ownerType': '用户',
                    'confidence': '高', 'basis': '用户保护规则：' + cr['value'],
                    'ruleCode': 'PROTECT', 'ruleText': c_item['name'],
                    'lastUsed': fmt_clock(la), 'selfLocked': False, 'accessDenied': False,
                    'risk': 'low', 'protected': True, 'cleaned': False, 'decision': 'protect',
                })

    # 可清理组生成
    for r in sorted_rules:
        rid = r['id']
        if r.get('special') == 'recycle':
            groups_spec = []
            for gkey, title, plabel, kept in rule_extra_groups.get(rid, []):
                # 转成统一 tup (path_for_sample, size, mtime, last_active, recycle_note)
                tuples = [(orig, sz, del_ts, del_ts, rpath) for (orig, sz, del_ts, rpath) in kept]
                groups_spec.append((gkey, title, plabel, tuples))
        elif r.get('special') == 'hf_oldrev':
            groups_spec = []
            for sdir, own in rule_extra_groups.get(rid, []):
                tuples = [(fp, sz, mt, la, None) for (fp, sz, mt, la) in own]
                groups_spec.append((sdir, rid and ('HF 旧快照 ' + os.path.basename(os.path.dirname(sdir)).replace('models--', '').replace('--', '/')[:28]), sdir, tuples))
            if not groups_spec:
                pass
        else:
            own = rule_owned.get(rid, [])
            tuples = [(fp, sz, mt, la, None) for (fp, sz, mt, la) in own]
            # 组路径展示：找共同前缀目录
            if own:
                paths_list = [norm(t[0]) for t in own]
                try:
                    common = os.path.commonpath(paths_list)
                    if os.path.isfile(common):
                        common = os.path.dirname(common)
                except ValueError:
                    common = norm(own[0][0])
                disp_path = common
            else:
                disp_path = r['target'].split(' · ')[0]
            groups_spec = [(rid, r['name'], disp_path, tuples)]

        # 非回收站/hf_oldrev 只生成一组（且必须非空）；特殊多组可生成多组
        if rid not in ('REC-001',) and not r.get('special'):
            if not tuples:
                rules_status[rid] = {'hit': False, 'mb': 0, 'files': 0, 'samples': 0}
                continue

        rule_hit_groups = 0
        rule_hit_mb = 0.0
        rule_hit_files = 0
        rule_samples_count = 0

        for gi, (gkey, title, disp_path, tuples) in enumerate(groups_spec):
            if not tuples:
                continue
            total_b = sum(t[1] for t in tuples)
            n_files = len(tuples)
            locked_b = 0
            locked_n = 0
            locked_info = []
            # 为样本选取：最大的 110 个 + 最近修改的 50 个
            by_size = sorted(range(len(tuples)), key=lambda i: tuples[i][1], reverse=True)
            by_time = sorted(range(len(tuples)), key=lambda i: tuples[i][3], reverse=True)
            pick_idx = []
            seen_i = set()
            for i in by_size[:110] + by_time[:50]:
                if i not in seen_i:
                    seen_i.add(i)
                    pick_idx.append(i)

            # 对全部文件做锁检测：非特殊规则用 lock_map；特殊规则单独检测
            sample_lock_set = set()
            if not r.get('special') and rid not in rule_extra_groups:
                # 普通规则：tuples 与 rule_owned[rid] 顺序一致
                for li, (fp, sz, mt, la) in enumerate(rule_owned[rid]):
                    lk, ad = lock_map.get((rid, li), (False, False))
                    if lk or ad:
                        locked_b += sz
                        locked_n += 1
            else:
                # 特殊规则全量锁检测（分块并发）
                if tuples:
                    with ThreadPoolExecutor(max_workers=8) as spool:
                        res = list(spool.map(lambda t: check_file_status(t[4] if t[4] and r.get('special') == 'recycle' else t[0]), tuples))
                    for ti, (lk, ad) in enumerate(res):
                        sz = tuples[ti][1]
                        if lk or ad:
                            locked_b += sz
                            locked_n += 1

            mb_val = round(total_b / MB, 3)
            if mb_val <= 0 and n_files > 0:
                mb_val = round(total_b / MB, 6)
            sel_default = (r['risk'] == 'low')
            it_id = rid.lower() if gi == 0 and len(groups_spec) == 1 else (rid.lower() + '-g' + str(gi))
            it_meta = {
                'id': it_id, 'cat': r['cat'], 'ruleId': rid, 'name': title,
                'path': disp_path, 'files': n_files, 'sizeMB': mb_val, 'sizeBytes': int(total_b), 'lockedBytes': int(locked_b), 'risk': r['risk'],
                'selected': sel_default,
                'date': fmt_clock(max(t[3] for t in tuples)),
                'reason': r['logic'],
                'lockedMB': round(locked_b / MB, 3),
                'lockedFiles': locked_n,
                'lockedReason': (str(locked_n) + ' 个文件正被程序占用，将自动跳过') if locked_n else '',
            }
            if r.get('tool'):
                it_meta['tool'] = r['tool']
            items.append(it_meta)

            # 预建快速锁查询：非特殊规则用 path 小写映射
            lock_lookup = None
            if not r.get('special') and rid not in rule_extra_groups:
                lock_lookup = {}
                for li, tup0 in enumerate(rule_owned[rid]):
                    lk, ad = lock_map.get((rid, li), (False, False))
                    if lk or ad:
                        lock_lookup[norm_low(tup0[0])] = (lk, ad)

            for pi in pick_idx[:140]:
                tup = tuples[pi]
                fp, sz, mt, la = tup[0], tup[1], tup[2], tup[3]
                rpath = tup[4] if len(tup) > 4 else None
                if rpath and r.get('special') == 'recycle':
                    lk, ad = check_file_status(rpath)
                    b_basis = r['basis'] + (' · 删除于 ' + fmt_clock(la))
                    disp_fp = fp  # 展示原始位置路径
                else:
                    lk, ad = lock_lookup.get(norm_low(fp), (False, False)) if lock_lookup is not None else check_file_status(fp)
                    b_basis = r['basis']
                    disp_fp = fp
                sample_seq += 1
                sample = {
                    'id': 'fs-%d' % sample_seq, 'itemId': it_id, 'itemName': title,
                    'cat': r['cat'], 'name': os.path.basename(fp) or fp, 'path': disp_fp,
                    'sizeMB': round(sz / MB, 4), 'sizeBytes': int(sz),
                    'owner': r['owner'], 'ownerType': r.get('ownerType', '应用'),
                    'confidence': r.get('confidence', '高'), 'basis': b_basis,
                    'ruleCode': rid, 'ruleText': r['name'],
                    'lastUsed': fmt_clock(la), 'selfLocked': bool(lk or ad), 'accessDenied': bool(ad),
                    'risk': r['risk'], 'protected': False, 'cleaned': False,
                    'decision': 'occupied' if (lk or ad) else ('clean' if r['risk'] == 'low' else ('optional' if r['risk'] == 'medium' else 'high')),
                }
                samples.append(sample)
                rule_samples_count += 1

            rule_hit_groups += 1
            rule_hit_mb += mb_val
            rule_hit_files += n_files

        rules_status[rid] = {'hit': rule_hit_groups > 0, 'groups': rule_hit_groups, 'mb': round(rule_hit_mb, 3),
                             'files': rule_hit_files, 'samples': rule_samples_count}

    # 对未命中的规则显式登记（保持顺序由前端 rulepack 顺序决定，前端读取 items 和 rules_status 计算）
    # ---------- 生成“建议保留”样本（未命中垃圾规则的活跃用户文件与刚产生的临时文件） ----------
    keep_candidates = []
    if os.path.isdir(downloads) and not cancel_event.is_set():
        ex_docs = {'.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.pdf', '.txt', '.md', '.png', '.jpg', '.jpeg', '.zip', '.rar', '.7z', '.exe', '.msi'}
        stack = [(downloads, 0)]
        seen_dl = []
        try:
            while stack:
                d, depth = stack.pop()
                with os.scandir(d) as it:
                    for e in it:
                        try:
                            if e.is_symlink() or (e.stat(follow_symlinks=False).st_file_attributes & REPARSE):
                                continue
                            if e.is_dir(follow_symlinks=False):
                                if depth < 2 and not is_forbidden(e.path):
                                    stack.append((e.path, depth + 1))
                                continue
                            if not e.is_file(follow_symlinks=False):
                                continue
                            ext = os.path.splitext(e.name)[1].lower()
                            if ext not in ex_docs:
                                continue
                            k = norm_low(e.path)
                            if k in claimed:
                                continue
                            st = e.stat(follow_symlinks=False)
                            seen_dl.append((e.path, st.st_size, max(st.st_mtime, st.st_atime), ext))
                        except OSError:
                            pass
        except OSError:
            pass
        seen_dl.sort(key=lambda x: x[2], reverse=True)
        for fp, sz, la, ext in seen_dl[:40]:
            keep_candidates.append((fp, sz, la, '个人文档与常用文件' if ext not in ('.exe', '.msi') else '下载目录文件',
                                    '用户', '扩展名 ' + ext + ' · 未被垃圾规则命中',
                                    '个人文档默认保护，不纳入垃圾清理' if ext not in ('.exe', '.msi') else ('未达到 ' + str(expiry_days) + ' 天过期阈值或不在匹配范围')))
    # Temp 中 24 小时内新文件（被 TMP-001 保守阈值排除的）
    temp_dir = expand_env_str('{TEMP}', downloads)
    recent_temp = []
    if os.path.isdir(temp_dir):
        try:
            now = time.time()
            for e in os.scandir(temp_dir):
                try:
                    if e.is_file(follow_symlinks=False) and not e.is_symlink():
                        st = e.stat(follow_symlinks=False)
                        last_a = max(st.st_mtime, st.st_atime)
                        if now - last_a < 86400:
                            recent_temp.append((e.path, st.st_size, last_a))
                except OSError:
                    pass
        except OSError:
            pass
    recent_temp.sort(key=lambda x: x[2], reverse=True)
    for fp, sz, la in recent_temp[:20]:
        keep_candidates.append((fp, sz, la, '刚产生的临时文件', '多应用', '修改时间在 24 小时以内',
                                '24 小时内刚生成，可能正被程序使用，保守保留'))

    for fp, sz, la, owner, otype, basis, reason in keep_candidates[:60]:
        sample_seq += 1
        samples.append({
            'id': 'fs-%d' % sample_seq, 'itemId': None, 'itemName': '',
            'cat': 'downloads' if owner != '刚产生的临时文件' else 'temp',
            'name': os.path.basename(fp), 'path': fp, 'sizeMB': round(sz / MB, 4), 'sizeBytes': int(sz),
            'owner': owner, 'ownerType': otype, 'confidence': '高', 'basis': basis,
            'ruleCode': '—', 'ruleText': '未命中清理规则', 'note': reason,
            'lastUsed': fmt_clock(la), 'selfLocked': False, 'accessDenied': False,
            'risk': 'low', 'protected': False, 'cleaned': False, 'decision': 'keep',
        })

    all_items = items + prot_items
    protected_only = [it for it in prot_items]
    prot_count = len(protected_only)
    prot_mb = round(sum(it['sizeMB'] for it in protected_only), 2)
    locked_files_total = sum(it.get('lockedFiles', 0) for it in items)

    free_gb, total_gb = get_system_drive_free_gb()
    duration = round(time.time() - t_start, 2)

    rules_out = []
    for r in rules:
        st = rules_status.get(r['id']) or {'hit': False, 'groups': 0, 'mb': 0, 'files': 0, 'samples': 0}
        rr = {k: v for k, v in r.items() if k not in ('paths', 'exts', 'nameGlob', 'excludeSub', 'excludeNames', 'special', 'minAgeDays', 'maxDepth', 'priority')}
        rules_out.append(rr)

    return {
        'items': all_items,
        'rulesStatus': rules_status,
        'protectedCount': prot_count,
        'protectedMB': prot_mb,
        'lockedFilesTotal': locked_files_total,
        'sampleCount': len(samples),
        'keepSampleCount': len(keep_candidates[:60]),
        'diskFreeGB': free_gb,
        'diskTotalGB': total_gb,
        'scanDuration': duration,
        'scannedAt': datetime.datetime.now().isoformat(timespec='seconds'),
        'scannedFilesTotal': sum(it['files'] for it in all_items),
        '_samples': samples,  # 服务端内部保留，不直接发给前端列表
        '_rules_full': rules,
    }


# ================= 隔离沙箱真实删除自检 =================
def get_sandbox_root():
    base = os.path.join(os.environ.get('LOCALAPPDATA', tempfile.gettempdir()), 'ShijingCleaner', 'selftest_sandbox')
    return os.path.realpath(base)


def run_selftest():
    """
    在程序专属隔离沙箱中做真实磁盘自检（严格小批量，永不触发批量删除保护）：
      1. 真实创建 30 个测试文件（每个 32 KB，共约 960 KB）；
      2. 真实打开并锁定其中 5 个文件句柄；
      3. 调用真实删除函数：带沙箱 realpath 硬边界校验 + Win32 占用检测跳过；
      4. 释放锁后清理剩余测试文件（全程单轮删除 25+5=30 个 < 50 安全阈值），删除空目录，0 残留。
    """
    sroot = get_sandbox_root()
    if os.path.exists(sroot):
        raise RuntimeError('自检沙箱尚未清空，请稍后重试')
    os.makedirs(sroot, exist_ok=True)

    subdirs = ['temp_cache', 'ai_model_parts', 'app_logs']
    created_files = []
    seq = 0
    for sd in subdirs:
        os.makedirs(os.path.join(sroot, sd), exist_ok=True)
        for i in range(10):
            fn = ('part_%02d.safetensors.incomplete' % i) if sd == 'ai_model_parts' else (('run_%03d.log' % i) if sd == 'app_logs' else ('cache_%03d.tmp' % i))
            fp = os.path.join(sroot, sd, fn)
            payload = (('SHIJING-SELFTEST-' + str(seq) + '-').encode('ascii') * 2048)[:32768]
            with open(fp, 'wb') as f:
                f.write(payload)
            created_files.append((fp, os.path.getsize(fp)))
            seq += 1

    total_bytes = sum(b for _, b in created_files)
    lock_handles = []
    for fp, _ in created_files[:5]:
        h = open(fp, 'r+b')
        h.write(b'LOCK')
        h.flush()
        lock_handles.append((fp, h))

    sr_real = sroot
    assert sr_real.endswith('selftest_sandbox')
    deleted_count = 0
    deleted_bytes = 0
    skipped_locked = 0
    failed_count = 0

    try:
        for sd in subdirs:
            gdir = os.path.join(sroot, sd)
            for fn in os.listdir(gdir):
                fp = os.path.realpath(os.path.join(gdir, fn))
                if not fp.startswith(sr_real + os.sep):
                    raise RuntimeError('越界文件拦截')
                lk, ad = check_file_status(fp)
                if lk or ad:
                    skipped_locked += 1
                    continue
                try:
                    sz = os.path.getsize(fp)
                    os.remove(fp)
                    deleted_count += 1
                    deleted_bytes += sz
                except OSError:
                    failed_count += 1
    finally:
        for _, h in lock_handles:
            try:
                h.close()
            except Exception:
                pass

    # 释放句柄后清理剩余 5 个锁定测试文件并移除空目录
    cleanup_left = 0
    for sd in subdirs:
        gdir = os.path.join(sroot, sd)
        if os.path.isdir(gdir):
            for fn in os.listdir(gdir):
                try:
                    os.remove(os.path.join(gdir, fn))
                    cleanup_left += 1
                except OSError:
                    pass
            try:
                os.rmdir(gdir)
            except OSError:
                pass
    try:
        os.rmdir(sroot)
    except OSError:
        pass
    sandbox_gone = not os.path.exists(sroot)

    return {
        'ok': deleted_count == 25 and skipped_locked == 5 and failed_count == 0 and sandbox_gone,
        'createdFiles': len(created_files),
        'createdMB': round(total_bytes / MB, 2),
        'deletedFiles': deleted_count,
        'deletedMB': round(deleted_bytes / MB, 2),
        'skippedLockedFiles': skipped_locked,
        'failedFiles': failed_count,
        'cleanupLeftFiles': cleanup_left,
        'sandboxRemoved': sandbox_gone,
        'sandboxPath': sroot,
    }


def scan_cancel_check(cancel_event):
    return cancel_event is not None and cancel_event.is_set()
