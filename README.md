<div align="center">

# 拾净 · Shijing Cleaner

**先看清，再清理。只清理确定无用的。**

一款重点检查 **AI 工具缓存与垃圾**、支持 **逐文件归属排查** 的 Windows 清理工作台。

![平台](https://img.shields.io/badge/平台-Windows%2010%20%2F%2011-0F6B54?style=flat-square)
![规则](https://img.shields.io/badge/清理规则-82%20条%20(42%20条AI专项)-6C56D9?style=flat-square)
![形态](https://img.shields.io/badge/独立程序-单文件%20EXE%20免安装-2F6FB5?style=flat-square)
![安全](https://img.shields.io/badge/安全红线-主流程安全演练%20不删真实文件-D39A3C?style=flat-square)

</div>

---

## ✨ 核心亮点

- **重点盯住 AI 工具垃圾**：深度检查本机安装的 AI 编程助手、桌面大模型、AI CLI 与本地模型运行环境——例如 WorkBuddy、opencode、ZCode、Trae 系列、VS Code + Copilot、Cursor、Claude / Claude Code、ChatGPT、Codex、Gemini / Antigravity、腾讯元宝、TabNine、ComfyUI、LM Studio、Hugging Face / ModelScope / Ollama，以及 AI 开发常用的 `pip / uv / npm / npx` 包缓存和 Electron 更新器残留的旧安装包。
- **后台扫描竭尽全面**：**82 条清理规则**（AI 专项 42 条 + 系统与其他 40 条），10 线程并发遍历 → 按规则优先级全局去重（同一文件绝不重复计大小）→ 16 线程调用 Win32 API 检测文件句柄占用锁，全程只读、不修改任何文件。在本机实测 **10 秒左右**即可完成全量扫描。
- **逐文件排查真实归属**：每条文件样本都是磁盘上真实存在的路径与大小，展示归属应用、归属依据、置信度、命中规则编号与文件级判定结果；支持按判定筛选、类别筛选、关键词防抖搜索和服务端分页。
- **操作越简单越好，不搞一堆页面**：**只有一个清理工作台**（清理清单 / 逐文件归属 / 清理规则三个标签同页切换；保护规则与清理记录是右侧抽屉）。双击 exe 后**自动开始扫描**，默认只勾选低风险项，你只需 **预览清单 → 勾选确认 → 看报告**。

---

## 🖼️ 界面实拍

![拾净单页工作台](screenshots/exe-02-home.png)

| 逐文件归属排查 | 清理结果报告（安全演练） |
| :---: | :---: |
| ![逐文件归属](screenshots/exe-03-files.png) | ![结果报告](screenshots/exe-08-dryrun-proof.png) |

---

## 🚀 快速开始

### 方式一：运行独立桌面版（推荐，真实扫描本机）

1. 下载可执行程序（二选一，约 **9.4 MB**，单文件免安装）：
   - **Releases 一键下载（推荐）**：前往 [Releases v1.0.0](https://github.com/xiaowulai-s/shijing-cleaner/releases/tag/v1.0.0) 或 [最新 Release](https://github.com/xiaowulai-s/shijing-cleaner/releases/latest) 下载 `shijing-cleaner-1.0.0.exe`。
   - 仓库内直接下载：[`dist/拾净电脑清理.exe`](dist/拾净电脑清理.exe)。
2. 双击运行，自动弹出独立桌面窗口并开始全面后台扫描。
3. 扫描完成后默认已勾选低风险项，点击右侧 **「预览清理清单」**，核对并勾选确认后即可查看报告。
4. 退出：直接关闭窗口即可（后台进程会在十几秒内自动退出，不残留），或在 **设置 → 退出拾净** 立即退出。

> 窗口依赖系统自带的 Microsoft Edge（找不到则回退 Chrome）的 `--app` 模式呈现，Windows 10/11 开箱即用。

### 方式二：纯前端交互原型（内置演示数据）

直接用浏览器打开根目录的 [`index.html`](index.html)，无需后端，离线体验完整的分类筛选、预览确认、风险二次确认、报告导出与保护规则交互。

---

## 🛡️ 安全设计：如何避免误删

| 防线 | 机制 |
| --- | --- |
| 内置一票否决 | AI 对话历史与工作区存储（`workspaceStorage`）、本地历史（`History`）、API 密钥与凭据（`auth.json` 等）、会话数据库（如 `opencode.db`）、浏览器密码书签 Cookie、下载目录中的个人文档全部锁定保护 |
| 系统目录硬护栏 | `System32`、`SysWOW64`、`WinSxS`、`Program Files`、驱动存储等 14 个系统关键区域由根前缀硬护栏强制拒绝扫描，即使规则误配也不进入 |
| 自定义白名单 | 支持按 **文件夹路径 / 关键词 / 扩展名** 添加保护规则，持久化保存；点「重新扫描并应用」后真实拦截并转为受保护项展示 |
| 占用自动跳过 | 通过 Win32 `CreateFileW(shareMode=0)` 检测句柄锁与权限受限，正在运行的程序锁定的文件自动跳过并写入报告，绝不强杀进程 |
| 时间与风险保守 | `%TEMP%` 只清超过 24 小时未修改的文件；中风险默认不选，高风险默认不选且**必须在预览中额外勾选高风险确认** |
| 目录边界保护 | 跳过符号链接与重解析点（Junction），防止顺着链接扫到其他位置 |

### ⚠️ 关于“清理”的安全边界说明（重要）

本仓库提供的 `拾净电脑清理.exe` 是**安全验证构建**：

- **主流程为安全演练（Dry-Run）**：执行完整的预览、确认、进度、报告与导出流程，报告中的金额和跳过数量来自真实扫描核算，但**不会删除磁盘上的任何真实文件**，报告顶部和导出文本中均明确标注「安全演练（未删除真实文件）」。
- **真实删除能力验证**：点击 **设置 → 隔离沙箱真实删除自检**，程序会在专属隔离目录（`%LOCALAPPDATA%\ShijingCleaner\selftest_sandbox`）中真实创建 30 个测试文件并真实锁定其中 5 个，随后调用真实删除函数——精确删除 25 个、自动跳过 5 个锁定文件，收尾清理 0 残留。自检只在沙箱内进行，与你的个人文件完全隔离。

---

## 🧹 清理规则覆盖（共 82 条）

| 类别 | 规则数 | 代表性内容 |
| :--- | :---: | :--- |
| **AI 工具缓存（重点）** | **42** | WorkBuddy / opencode / ZCode / Antigravity 更新器安装残留与界面缓存、Trae 系列缓存与日志、VS Code / Copilot / Cursor / Claude / ChatGPT 缓存、各 AI CLI 日志与临时文件、HF / ModelScope 未完成分片、Ollama 长期未用模型层、pip / uv / npm / npx 缓存 |
| 临时文件 | 8 | 用户临时目录（>24h）、崩溃转储与缩略图、WER 归档/队列、系统 Temp、Office 旧恢复副本、INetCache、Crashpad 报告 |
| 系统缓存 | 8 | DirectX / 字体缓存、传递优化、Windows 更新下载缓存、NVIDIA / AMD / Intel 着色器缓存、Windows.old、ccache 编译缓存 |
| 浏览器缓存 | 10 | Chrome、Edge（含多 Profile）、Service Worker CacheStorage、Firefox、Brave、360、QQ、搜狗、夸克、Opera |
| 应用日志 | 8 | Roaming / Local 应用日志、npm / Gradle 构建日志、安装日志、Docker 日志、CBS / DISM、显卡日志、Squirrel 残留 |
| 回收站 | 1（按盘拆组） | 解析 `$I` 二进制元数据还原原始路径与删除时间，逐文件核对 |
| 过期下载 | 5 | 旧安装包、废弃 `.crdownload/.part` 下载分片、重复命名压缩包副本、过期视频、过期 ISO 镜像（按设定天数判定） |

完整规则参数定义在 [`src/rulepack.json`](src/rulepack.json)（前后端共用同一份规则库），详细规则说明见 [`设计说明.md`](设计说明.md)。

---

## 📂 目录结构

```text
shijing-cleaner/
├── dist/
│   └── 拾净电脑清理.exe     # 可直接双击运行的独立单文件桌面程序（9.4 MB）
├── index.html               # 纯前端演示版（双击即可离线体验，内置模拟数据）
├── assets/                  # 图标、共享规则库 rulepack.json、实时版页面模板
├── desktop/                 # Python 桌面端源码
│   ├── server.py            # 本地 HTTP 服务、API 路由、窗口拉起与心跳自动退出守护
│   ├── scanner.py           # 多线程扫描引擎、句柄锁检测、$I 回收站解析、沙箱自检
│   └── make_icon.py         # 纯标准库超采样生成品牌图标 icon.ico
├── src/                     # 前端源码与共享规则定义
│   ├── app.js               # 单页工作台逻辑（支持 LIVE 实时模式与静态演示模式）
│   ├── styles.css           # 样式与响应式适配
│   ├── rulepack.json        # 82 条规则与 AI 工具元数据（生成产物）
│   ├── make_rulepack.py     # 规则库生成脚本
│   └── build.mjs            # 单文件前端构建脚本
├── screenshots/             # 桌面版真实窗口实拍截图
├── tests/                   # CDP 自动化测试脚本（真实窗口端到端回归）
├── build_exe.py             # 一键构建前端并打包独立 EXE 的脚本
└── 设计说明.md              # 完整产品设计与技术实现文档
```

> 本地 Python 虚拟环境（`.venv-build/`）、PyInstaller 中间产物（`.build/`）与测试浏览器临时配置（`.qa/`）属于环境缓存，已通过 `.gitignore` 排除，不推入仓库。

---

## 🔧 从源码重新打包 EXE

要求：Windows、Python **3.13 标准版**（或 3.11/3.12）、Node.js。

```bash
python build_exe.py
```

脚本会自动完成：生成规则库 → 构建前端 → 生成图标 → 在隔离环境 `.venv-build` 中安装新版 PyInstaller → 打包单文件 `dist/拾净电脑清理.exe`。

> **踩坑提示**：请勿使用 PyInstaller 6.13 搭配 Python 3.14 打包，会因 `PyConfig` 结构变更报错 `Failed to allocate PyConfig structure! Unsupported python version?`；使用 Python 3.13 + PyInstaller ≥ 6.14（当前使用 6.22.3）即可稳定打包。

仅重新构建前端单文件：

```bash
python src/make_rulepack.py
node src/build.mjs
```

---

## ✅ 实测验证摘要

在本机真实 exe 桌面窗口中完成的端到端自动化测试结果：

- 全机扫描约 10 秒完成，识别出 **47 组可清理项（约 9.65 GB）**，其中 **AI 相关 28 组约 1.66 GB**，默认勾选低风险约 **3.71 GB**。
- 白名单关键词 `ccache` 测试：重扫后 142 MB（4,976 个文件）编译缓存被完整拦截并从清理清单移除，删除规则并重扫后恢复。
- 清理演练释放测算 3.64 GB，真实跳过 **57 个被程序锁定的文件（91 MB）**；演练前后对比 30 个真实候选文件在磁盘上 **30/30 全部保留、0 删除**。
- 高风险二次确认、文件筛选分页搜索、规则跳转联动、历史报告回看、沙箱真实删除自检全部通过，窗口 **0 控制台错误**；关闭窗口后进程自动退出。
