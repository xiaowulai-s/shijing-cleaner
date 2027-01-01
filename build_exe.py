# -*- coding: utf-8 -*-
"""
一键重新构建前端并打包独立桌面 exe（不依赖系统全局 Python 包）。
用法：python build_exe.py
"""
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def run(cmd, **kw):
    print('>', ' '.join(str(c) for c in cmd))
    subprocess.run([str(c) for c in cmd], check=True, cwd=str(ROOT), **kw)


def main():
    # 1. 生成共享规则库并构建前端
    run([sys.executable, 'src/make_rulepack.py'])
    run(['node', 'src/build.mjs'])
    run([sys.executable, 'desktop/make_icon.py'])

    # 2. 准备隔离构建环境（Python 3.11/3.12/3.13 标准版均可，推荐 3.13）
    venv = ROOT / '.venv-build'
    py_venv = venv / 'Scripts' / 'python.exe'
    if not py_venv.exists():
        run([sys.executable, '-m', 'venv', str(venv)])
    run([py_venv, '-m', 'pip', 'install', 'pyinstaller>=6.14'])

    # 3. 打包单文件无控制台 exe
    run([
        py_venv, '-m', 'PyInstaller',
        '--noconfirm', '--clean', '--onefile', '--windowed',
        '--name', '拾净电脑清理',
        '--icon', str(ROOT / 'assets' / 'icon.ico'),
        '--paths', str(ROOT / 'desktop'),
        '--add-data', f"{ROOT / 'assets' / 'rulepack.json'};assets",
        '--add-data', f"{ROOT / 'assets' / 'index_live.html'};assets",
        '--distpath', str(ROOT / 'dist'),
        '--workpath', str(ROOT / '.build' / 'pyinstaller'),
        '--specpath', str(ROOT / '.build'),
        str(ROOT / 'desktop' / 'server.py'),
    ])
    exe = ROOT / 'dist' / '拾净电脑清理.exe'
    print('打包完成:', exe, f'({exe.stat().st_size / 1024 / 1024:.2f} MB)')


if __name__ == '__main__':
    main()
