/* ==========================================================================
   拾净 · 交互原型逻辑（原生 JS，无依赖）
   说明：所有扫描与清理均为本地模拟，不会读取或删除真实文件。
   ========================================================================== */
(function () {
  'use strict';

  var LIVE = !!window.__SHIJING_LIVE__;

  /* ---------- 静态数据 ---------- */
  const CATEGORIES = [
    { id: 'ai', name: 'AI 工具缓存', icon: 'spark', color: '#6C56D9', soft: '#EFECFB', tag: '重点', desc: 'Cursor、VS Code、Claude、ChatGPT、ComfyUI 与本地模型缓存、下载残留的专项检查' },
    { id: 'temp', name: '临时文件', icon: 'stopwatch', color: '#2F9E82', soft: '#E5F4EF', desc: '程序运行产生的临时副本与缩略图缓存，重启后大多不再需要' },
    { id: 'syscache', name: '系统缓存', icon: 'layers', color: '#4F8FB5', soft: '#E8F1F7', desc: 'Windows 更新、字体与着色器缓存，清理后会按需重建' },
    { id: 'browser', name: '浏览器缓存', icon: 'globe', color: '#D39A3C', soft: '#FAF0DF', desc: '网页图片、脚本与离线数据，不会清除书签、密码和登录状态' },
    { id: 'logs', name: '应用日志', icon: 'doc', color: '#7C8A9A', soft: '#EEF1F3', desc: '应用运行、安装与构建日志，排查完问题后通常无需保留' },
    { id: 'recycle', name: '回收站', icon: 'trash', color: '#D27B5E', soft: '#FAEDE7', desc: '已删除但尚未永久移除的文件，清空后无法恢复' },
    { id: 'downloads', name: '过期下载', icon: 'download', color: '#BE5F72', soft: '#F8EAEE', desc: '下载目录中超过 {expiry} 天未打开的文件，可能仍有保留价值' }
  ];
  const CAT = {};
  CATEGORIES.forEach(function (c) { CAT[c.id] = c; });

  const AI_TOOLS = [
    {
        "id": "workbuddy",
        "name": "WorkBuddy",
        "mark": "WB",
        "color": "#0F6B54",
        "bg": "#E4F2EB",
        "kind": "桌面智能体"
    },
    {
        "id": "opencode",
        "name": "opencode",
        "mark": "OC",
        "color": "#2E2E3A",
        "bg": "#ECECF3",
        "kind": "AI 编程智能体"
    },
    {
        "id": "zcode",
        "name": "ZCode",
        "mark": "ZC",
        "color": "#4A5FD9",
        "bg": "#ECEFFB",
        "kind": "AI 编程 IDE"
    },
    {
        "id": "trae",
        "name": "Trae / SOLO",
        "mark": "Tr",
        "color": "#3B82A6",
        "bg": "#E8F2F8",
        "kind": "AI 编程 IDE"
    },
    {
        "id": "vscode",
        "name": "VS Code + Copilot",
        "mark": "VS",
        "color": "#2F6FB5",
        "bg": "#E8F0FA",
        "kind": "AI 编程助手"
    },
    {
        "id": "cursor",
        "name": "Cursor",
        "mark": "C",
        "color": "#2E2E3A",
        "bg": "#ECECF3",
        "kind": "AI 编程助手"
    },
    {
        "id": "claude",
        "name": "Claude / Claude Code",
        "mark": "Cl",
        "color": "#B4603C",
        "bg": "#F7ECE5",
        "kind": "AI 助手与 CLI"
    },
    {
        "id": "chatgpt",
        "name": "ChatGPT",
        "mark": "G",
        "color": "#1E7F6B",
        "bg": "#E6F2EE",
        "kind": "桌面 AI 助手"
    },
    {
        "id": "codex",
        "name": "OpenAI Codex",
        "mark": "Cx",
        "color": "#1E7F6B",
        "bg": "#E6F2EE",
        "kind": "AI 编程 CLI"
    },
    {
        "id": "gemini",
        "name": "Gemini / Antigravity",
        "mark": "Gm",
        "color": "#4666D6",
        "bg": "#EAEFFC",
        "kind": "AI CLI 与 IDE"
    },
    {
        "id": "codebuddy",
        "name": "CodeBuddy / Copilot",
        "mark": "CB",
        "color": "#356AE6",
        "bg": "#EBF1FD",
        "kind": "AI 编程插件"
    },
    {
        "id": "windsurf",
        "name": "Windsurf",
        "mark": "W",
        "color": "#0D9488",
        "bg": "#E6F7F5",
        "kind": "AI 编程 IDE"
    },
    {
        "id": "yuanbao",
        "name": "腾讯元宝",
        "mark": "YB",
        "color": "#2B7DE9",
        "bg": "#E9F2FD",
        "kind": "国产桌面 AI"
    },
    {
        "id": "doubao",
        "name": "豆包",
        "mark": "豆",
        "color": "#3B6EF6",
        "bg": "#ECF1FE",
        "kind": "国产桌面 AI"
    },
    {
        "id": "kimi",
        "name": "Kimi / 通义 / Qoder",
        "mark": "K",
        "color": "#5B4BC4",
        "bg": "#F0EEFC",
        "kind": "国产 AI 工具"
    },
    {
        "id": "tabnine",
        "name": "TabNine",
        "mark": "TN",
        "color": "#6A45B8",
        "bg": "#F0EBFA",
        "kind": "AI 代码补全"
    },
    {
        "id": "comfyui",
        "name": "ComfyUI",
        "mark": "Co",
        "color": "#6C56D9",
        "bg": "#EFECFB",
        "kind": "AI 图像工作流"
    },
    {
        "id": "lmstudio",
        "name": "LM Studio",
        "mark": "LM",
        "color": "#4670A8",
        "bg": "#E9F0F8",
        "kind": "本地模型工具"
    },
    {
        "id": "hf",
        "name": "Hugging Face",
        "mark": "HF",
        "color": "#B8861A",
        "bg": "#FBF1D9",
        "kind": "模型下载缓存"
    },
    {
        "id": "modelscope",
        "name": "ModelScope 魔搭",
        "mark": "MS",
        "color": "#BF642C",
        "bg": "#FBEDE3",
        "kind": "模型下载缓存"
    },
    {
        "id": "ollama",
        "name": "Ollama",
        "mark": "O",
        "color": "#4A4F57",
        "bg": "#ECEEF0",
        "kind": "本地大模型运行时"
    },
    {
        "id": "pip",
        "name": "pip (Python 包缓存)",
        "mark": "Py",
        "color": "#3E6E8E",
        "bg": "#EAF2F7",
        "kind": "AI 开发依赖缓存"
    },
    {
        "id": "uv",
        "name": "uv 包缓存",
        "mark": "uv",
        "color": "#6E56CF",
        "bg": "#F0EDFC",
        "kind": "AI 开发依赖缓存"
    },
    {
        "id": "npm",
        "name": "npm / npx 缓存",
        "mark": "npm",
        "color": "#C43B2B",
        "bg": "#FBECEA",
        "kind": "AI CLI 依赖缓存"
    }
];
  const TOOL = {};
  AI_TOOLS.forEach(function (t) { TOOL[t.id] = t; });

  const SCAN_STEPS = [
    { id: 'ai', name: 'AI 工具缓存', current: '正在检查 Cursor、Copilot、Claude、ChatGPT 与本地模型缓存…' },
    { id: 'temp', name: '临时文件', current: '正在检查用户临时目录与缩略图缓存…' },
    { id: 'syscache', name: '系统缓存', current: '正在检查 Windows 更新、字体与着色器缓存…' },
    { id: 'browser', name: '浏览器缓存', current: '正在检查 Chrome 与 Edge 的网页缓存…' },
    { id: 'logs', name: '应用日志', current: '正在检查应用运行、安装与构建日志…' },
    { id: 'recycle', name: '回收站', current: '正在读取回收站项目与删除时间…' },
    { id: 'downloads', name: '过期下载', current: '正在比对下载目录的最近访问时间…' }
  ];

  const RISK = {
    low: { label: '低风险', dot: '#3E9E80', desc: '可自动重建，不影响个人数据' },
    medium: { label: '中风险', dot: '#D08C27', desc: '可能仍有保留价值，请逐项确认' },
    high: { label: '高风险', dot: '#C85543', desc: '清理后无法恢复，可能需要重新下载' }
  };

  const RULE_TYPE_META = {
    folder: { label: '文件夹路径', ph: '例如 D:\\Work\\客户资料', hint: '该文件夹及其子目录中的文件不会进入扫描结果或清理清单。' },
    keyword: { label: '关键词', ph: '例如 合同', hint: '文件名包含该关键词的文件将受到保护，首尾的 * 通配符会自动补全。' },
    ext: { label: '扩展名', ph: '例如 .psd, .ai, .c4d', hint: '多个扩展名用逗号分隔；同类型文件都不会进入清理清单。' }
  };

  /* ---------- 清理规则库（82 条，与桌面端后端共享） ---------- */
  const CLEAN_RULES = [
    {
        "id": "AI-001",
        "cat": "ai",
        "name": "WorkBuddy 界面与资源缓存",
        "owner": "WorkBuddy",
        "target": "%APPDATA%\\WorkBuddy\\Cache · CachedData · Code Cache",
        "logic": "仅清理 Chromium 界面缓存与代码编译缓存；对话记录、User 存储、Local Storage 与登录状态受保护。",
        "basis": "Electron 目录签名 + 进程路径",
        "confidence": "高",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "workbuddy"
    },
    {
        "id": "AI-002",
        "cat": "ai",
        "name": "WorkBuddy 多会话分区缓存",
        "owner": "WorkBuddy",
        "target": "%APPDATA%\\WorkBuddy\\Partitions\\*\\Cache",
        "logic": "仅匹配各分区下的 Cache / Code Cache / GPUCache；分区内的 Local Storage、IndexedDB 与 Cookie 不触碰。",
        "basis": "Partitions 目录结构",
        "confidence": "高",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "workbuddy"
    },
    {
        "id": "AI-003",
        "cat": "ai",
        "name": "WorkBuddy 崩溃报告与运行日志",
        "owner": "WorkBuddy",
        "target": "%APPDATA%\\WorkBuddy\\CrashReport · logs",
        "logic": "崩溃转储与运行日志不影响会话记录与配置；正在写入的日志会因句柄占用自动跳过。",
        "basis": "日志目录签名 + 文件头",
        "confidence": "高",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "workbuddy"
    },
    {
        "id": "AI-004",
        "cat": "ai",
        "name": "WorkBuddy 桌面更新器下载残留",
        "owner": "WorkBuddy Updater",
        "target": "%LOCALAPPDATA%\\@genieworkbuddy-desktop-updater",
        "logic": "安装完成后遗留的旧版更新安装包，超过 3 天未变动且排除 pending 待安装目录；再次升级会自动重新下载。",
        "basis": "Electron Updater 目录签名 + 时间戳",
        "confidence": "高",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "workbuddy"
    },
    {
        "id": "AI-005",
        "cat": "ai",
        "name": "opencode 桌面端缓存",
        "owner": "opencode",
        "target": "%APPDATA%\\ai.opencode.desktop\\Cache · compile-cache",
        "logic": "界面缓存、着色器与编译缓存（compile-cache）重启后自动重建；会话数据库与本地存储不在范围内。",
        "basis": "目录签名 + 应用标识",
        "confidence": "高",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "opencode"
    },
    {
        "id": "AI-006",
        "cat": "ai",
        "name": "opencode 运行日志与崩溃转储",
        "owner": "opencode",
        "target": "%USERPROFILE%\\.local\\share\\opencode\\log · Crashpad",
        "logic": "opencode 运行日志与桌面端崩溃转储；opencode.db 会话数据库、tool-output 与 repos 均受保护。",
        "basis": "官方日志目录约定",
        "confidence": "高",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "opencode"
    },
    {
        "id": "AI-007",
        "cat": "ai",
        "name": "opencode 可重建运行时组件缓存",
        "owner": "opencode",
        "target": "%USERPROFILE%\\.cache\\opencode\\bin",
        "logic": "opencode 自动下载的运行时二进制缓存；超过 14 天未使用才纳入，删除后下次需要时会重新下载。",
        "basis": "缓存目录签名 + 时间戳",
        "confidence": "高",
        "risk": "medium",
        "ownerType": "AI 工具",
        "tool": "opencode"
    },
    {
        "id": "AI-008",
        "cat": "ai",
        "name": "opencode 桌面更新器下载残留",
        "owner": "opencode Updater",
        "target": "%LOCALAPPDATA%\\@opencodedesktop-updater",
        "logic": "已安装版本遗留的更新安装包，排除 pending 目录且仅处理超过 3 天的文件。",
        "basis": "Updater 目录签名 + 时间戳",
        "confidence": "高",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "opencode"
    },
    {
        "id": "AI-009",
        "cat": "ai",
        "name": "ZCode 界面缓存与性能遥测",
        "owner": "ZCode",
        "target": "%APPDATA%\\ZCode\\rum-electron-store · Cache",
        "logic": "界面缓存与 RUM 性能监控数据可清理；session 目录、登录态与用户配置受保护。",
        "basis": "目录签名 + 文件用途",
        "confidence": "高",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "zcode"
    },
    {
        "id": "AI-010",
        "cat": "ai",
        "name": "ZCode 桌面更新器下载残留",
        "owner": "ZCode Updater",
        "target": "%LOCALAPPDATA%\\@zcodedesktop-updater",
        "logic": "ZCode 旧更新安装包缓存，超过 3 天且排除 pending 目录。",
        "basis": "Updater 目录签名 + 时间戳",
        "confidence": "高",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "zcode"
    },
    {
        "id": "AI-011",
        "cat": "ai",
        "name": "Trae 界面与扩展包缓存",
        "owner": "Trae",
        "target": "%APPDATA%\\Trae\\Cache · CachedExtensionVSIXs",
        "logic": "仅清理界面缓存、GPU 缓存与扩展安装包缓存；workspaceStorage、History、ModularData 与 AI 会话数据受保护。",
        "basis": "目录签名（白名单式精确子目录）",
        "confidence": "高",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "trae"
    },
    {
        "id": "AI-012",
        "cat": "ai",
        "name": "Trae 运行日志",
        "owner": "Trae",
        "target": "%APPDATA%\\Trae\\logs",
        "logic": "编辑器与 AI 插件运行日志；不影响项目文件、对话历史与设置。",
        "basis": "日志目录签名",
        "confidence": "高",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "trae"
    },
    {
        "id": "AI-013",
        "cat": "ai",
        "name": "Trae CN 界面与扩展包缓存",
        "owner": "Trae CN",
        "target": "%APPDATA%\\Trae CN\\Cache · CachedExtensionVSIXs",
        "logic": "Trae 国内版界面与扩展包缓存；workspaceStorage 与 History 等用户数据不进入匹配范围。",
        "basis": "目录签名 + 进程路径",
        "confidence": "高",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "trae"
    },
    {
        "id": "AI-014",
        "cat": "ai",
        "name": "TRAE SOLO 日志与界面缓存",
        "owner": "TRAE SOLO CN",
        "target": "%APPDATA%\\TRAE SOLO CN\\logs · Cache",
        "logic": "TRAE SOLO 的运行日志与界面缓存；Workspaces、IndexedDB 与 Local Storage 受保护。",
        "basis": "目录签名",
        "confidence": "高",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "trae"
    },
    {
        "id": "AI-015",
        "cat": "ai",
        "name": "VS Code 与 Copilot 编译缓存",
        "owner": "VS Code / Copilot",
        "target": "%APPDATA%\\Code\\CachedData",
        "logic": "扩展宿主与 TypeScript 编译缓存 CachedData，重启编辑器自动重建；workspaceStorage 与 Copilot 对话受保护。",
        "basis": "目录签名 + 扩展缓存结构",
        "confidence": "高",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "vscode"
    },
    {
        "id": "AI-016",
        "cat": "ai",
        "name": "VS Code 界面与 GPU 缓存",
        "owner": "VS Code / Copilot",
        "target": "%APPDATA%\\Code\\Cache · Code Cache",
        "logic": "界面网络缓存、JS 编译缓存与 GPU 缓存；不清除扩展源码、设置、本地历史（History）与工作区数据。",
        "basis": "Chromium 缓存目录签名",
        "confidence": "高",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "vscode"
    },
    {
        "id": "AI-017",
        "cat": "ai",
        "name": "VS Code 扩展 VSIX 安装包缓存",
        "owner": "VS Code",
        "target": "%APPDATA%\\Code\\CachedExtensionVSIXs",
        "logic": "扩展市场下载的 VSIX 安装包副本；已安装的扩展不受影响，回退版本时会重新下载。",
        "basis": "VS Code 缓存命名",
        "confidence": "中",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "vscode"
    },
    {
        "id": "AI-018",
        "cat": "ai",
        "name": "Cursor 扩展与索引缓存",
        "owner": "Cursor",
        "target": "%APPDATA%\\Cursor\\CachedData",
        "logic": "代码索引编译缓存与扩展宿主缓存；对话历史与工作区存储不在匹配目录内。",
        "basis": "目录签名 + 进程路径",
        "confidence": "高",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "cursor"
    },
    {
        "id": "AI-019",
        "cat": "ai",
        "name": "Cursor 编辑器缓存",
        "owner": "Cursor",
        "target": "%APPDATA%\\Cursor\\Cache · Code Cache",
        "logic": "界面资源与 GPU 缓存，可自动重建，不影响登录状态。",
        "basis": "目录签名",
        "confidence": "高",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "cursor"
    },
    {
        "id": "AI-020",
        "cat": "ai",
        "name": "Claude 桌面端缓存",
        "owner": "Claude",
        "target": "%LOCALAPPDATA%\\AnthropicClaude\\Cache",
        "logic": "桌面端界面与网页资源缓存；Local Storage、会话记录与登录凭据受保护。",
        "basis": "目录签名 + 应用标识",
        "confidence": "高",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "claude"
    },
    {
        "id": "AI-021",
        "cat": "ai",
        "name": "ChatGPT 桌面端缓存",
        "owner": "ChatGPT",
        "target": "%APPDATA%\\ChatGPT\\Cache",
        "logic": "桌面端预加载与界面缓存；不触碰本地会话、Cookie 与账号凭据。",
        "basis": "目录签名 + 应用标识",
        "confidence": "高",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "chatgpt"
    },
    {
        "id": "AI-022",
        "cat": "ai",
        "name": "Windsurf 缓存",
        "owner": "Windsurf",
        "target": "%APPDATA%\\Windsurf\\Cache · CachedData",
        "logic": "与 VS Code 系相同的缓存目录签名；未安装时该规则自然不命中。",
        "basis": "目录签名",
        "confidence": "中",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "windsurf"
    },
    {
        "id": "AI-023",
        "cat": "ai",
        "name": "Claude Code CLI 下载缓存",
        "owner": "Claude Code",
        "target": "%LOCALAPPDATA%\\claude-cli-nodejs\\Cache",
        "logic": "CLI 自动更新下载的压缩包与解压缓存；会话记录（~/.claude/projects）与配置受保护。",
        "basis": "官方 CLI 缓存路径",
        "confidence": "高",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "claude"
    },
    {
        "id": "AI-024",
        "cat": "ai",
        "name": "Claude Code 遥测与临时文件",
        "owner": "Claude Code",
        "target": "%USERPROFILE%\\.claude\\telemetry · tmp",
        "logic": "遥测统计日志与临时文件；projects 对话历史、sessions、backups 与 settings.json 受保护。",
        "basis": "官方目录用途约定",
        "confidence": "高",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "claude"
    },
    {
        "id": "AI-025",
        "cat": "ai",
        "name": "OpenAI Codex 临时与日志目录",
        "owner": "OpenAI Codex",
        "target": "%USERPROFILE%\\.codex\\tmp · log",
        "logic": "仅匹配 codex 的 tmp 与 log 子目录；auth.json 密钥、config.toml 配置及 *.sqlite 状态数据库受保护。",
        "basis": "目录签名 + 精确子目录",
        "confidence": "高",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "codex"
    },
    {
        "id": "AI-026",
        "cat": "ai",
        "name": "Gemini CLI 与 Antigravity 缓存",
        "owner": "Gemini / Antigravity",
        "target": "%USERPROFILE%\\.gemini\\cache · %APPDATA%\\Antigravity\\Cache",
        "logic": "Gemini CLI 临时缓存与 Antigravity IDE 界面缓存；登录凭据与项目配置受保护。",
        "basis": "目录签名",
        "confidence": "高",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "gemini"
    },
    {
        "id": "AI-027",
        "cat": "ai",
        "name": "Antigravity 更新器下载残留",
        "owner": "Antigravity Updater",
        "target": "%LOCALAPPDATA%\\antigravity-updater",
        "logic": "AI IDE 自动更新器下载的旧安装包，超过 3 天且排除 pending 目录。",
        "basis": "Updater 目录签名 + 时间戳",
        "confidence": "高",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "gemini"
    },
    {
        "id": "AI-028",
        "cat": "ai",
        "name": "Copilot 与 CodeBuddy 插件日志",
        "owner": "Copilot / CodeBuddy",
        "target": "%USERPROFILE%\\.copilot\\logs · .codebuddy\\logs",
        "logic": "AI 编程插件运行日志与诊断报告；session-state、installed-plugins 与配置文件受保护。",
        "basis": "日志目录签名",
        "confidence": "高",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "codebuddy"
    },
    {
        "id": "AI-029",
        "cat": "ai",
        "name": "腾讯元宝桌面端缓存",
        "owner": "腾讯元宝",
        "target": "%LOCALAPPDATA%\\com.tencent.yuanbao\\EBWebView\\Default\\Cache",
        "logic": "WebView2 网页资源与脚本缓存；Cookie、Local Storage 与登录状态受保护。",
        "basis": "WebView2 目录结构",
        "confidence": "高",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "yuanbao"
    },
    {
        "id": "AI-030",
        "cat": "ai",
        "name": "TabNine 监控与运行日志",
        "owner": "TabNine",
        "target": "%APPDATA%\\TabNine\\monitoring · logs",
        "logic": "TabNine 监控指标与运行日志；模型配置与已下载的服务端程序不匹配。",
        "basis": "目录签名",
        "confidence": "高",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "tabnine"
    },
    {
        "id": "AI-031",
        "cat": "ai",
        "name": "豆包桌面端缓存",
        "owner": "豆包",
        "target": "%APPDATA%\\Doubao\\Cache",
        "logic": "桌面端界面与资源缓存；账号凭据与会话记录受保护；未安装则不命中。",
        "basis": "应用缓存目录签名",
        "confidence": "中",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "doubao"
    },
    {
        "id": "AI-032",
        "cat": "ai",
        "name": "Kimi / 通义灵码 / Qoder 缓存",
        "owner": "Kimi / 通义 / Qoder",
        "target": "%APPDATA%\\Kimi\\Cache · .lingma\\cache",
        "logic": "国产 AI 客户端与 IDE 插件缓存目录；未安装时对应路径不命中，命中项仅含缓存。",
        "basis": "应用缓存目录签名",
        "confidence": "中",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "kimi"
    },
    {
        "id": "AI-033",
        "cat": "ai",
        "name": "ComfyUI 临时预览与中间图",
        "owner": "ComfyUI",
        "target": "ComfyUI\\temp\\**",
        "logic": "只匹配 temp 目录中的预览与中间图；output 作品、input 素材与工作流 JSON 受保护。",
        "basis": "工作流目录标记",
        "confidence": "高",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "comfyui"
    },
    {
        "id": "AI-034",
        "cat": "ai",
        "name": "LM Studio 运行日志与转储",
        "owner": "LM Studio",
        "target": "%USERPROFILE%\\.lmstudio\\logs",
        "logic": "运行日志与崩溃转储；模型库（models）、聊天记录与配置不在清理范围内。",
        "basis": "目录签名",
        "confidence": "高",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "lmstudio"
    },
    {
        "id": "AI-035",
        "cat": "ai",
        "name": "Hugging Face 未完成下载分片",
        "owner": "Hugging Face",
        "target": "%USERPROFILE%\\.cache\\huggingface\\hub\\**\\*.incomplete",
        "logic": "中断下载残留的 .incomplete 分片与锁文件；正在被下载器占用的分片会检测句柄并跳过。",
        "basis": "HF Hub 缓存结构 + 分片后缀",
        "confidence": "高",
        "risk": "medium",
        "ownerType": "AI 工具",
        "tool": "hf"
    },
    {
        "id": "AI-036",
        "cat": "ai",
        "name": "ModelScope 未完成下载分片",
        "owner": "ModelScope 魔搭",
        "target": "%USERPROFILE%\\.cache\\modelscope\\**\\*.incomplete",
        "logic": "未完成模型或数据集下载分片；完整快照与 blobs 中的有效模型权重不匹配。",
        "basis": "ModelScope 缓存结构",
        "confidence": "高",
        "risk": "medium",
        "ownerType": "AI 工具",
        "tool": "modelscope"
    },
    {
        "id": "AI-037",
        "cat": "ai",
        "name": "Hugging Face 未被引用旧修订",
        "owner": "Hugging Face",
        "target": "%USERPROFILE%\\.cache\\huggingface\\hub\\models--*\\snapshots\\<旧修订>",
        "logic": "解析 refs 引用，仅匹配未被默认分支引用且超过 30 天未修改的旧快照目录；当前使用中的快照受保护。",
        "basis": "refs 引用关系解析 + 时间戳",
        "confidence": "高",
        "risk": "high",
        "ownerType": "AI 工具",
        "tool": "hf"
    },
    {
        "id": "AI-038",
        "cat": "ai",
        "name": "Ollama 长期未使用模型层",
        "owner": "Ollama",
        "target": "%USERPROFILE%\\.ollama\\models\\blobs",
        "logic": "超过 90 天未读写的模型权重层；再次使用需重新 pull 数 GB 文件，因此高风险默认不勾选。",
        "basis": "blobs 目录 + 最后活动时间",
        "confidence": "高",
        "risk": "high",
        "ownerType": "AI 工具",
        "tool": "ollama"
    },
    {
        "id": "AI-039",
        "cat": "ai",
        "name": "pip 包缓存（AI 依赖 wheel）",
        "owner": "pip (Python)",
        "target": "%LOCALAPPDATA%\\pip\\cache",
        "logic": "安装 torch、transformers 等库时下载的 wheel 缓存；清理后下次安装需重新下载，不影响已装环境。",
        "basis": "pip 官方缓存目录",
        "confidence": "高",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "pip"
    },
    {
        "id": "AI-040",
        "cat": "ai",
        "name": "uv 包管理器缓存",
        "owner": "uv",
        "target": "%LOCALAPPDATA%\\uv\\cache",
        "logic": "uv 下载与解包的 Python 包缓存（AI 开发常用），删除后由 uv 按需重建，不影响现有虚拟环境。",
        "basis": "uv 官方缓存目录",
        "confidence": "高",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "uv"
    },
    {
        "id": "AI-041",
        "cat": "ai",
        "name": "npm 包缓存（AI CLI 依赖）",
        "owner": "npm",
        "target": "%LOCALAPPDATA%\\npm-cache\\_cacache",
        "logic": "Claude Code、Codex 等 npm 分发的 AI CLI 及其依赖安装包缓存；清理不影响已全局安装的 CLI。",
        "basis": "npm 缓存目录签名",
        "confidence": "高",
        "risk": "low",
        "ownerType": "AI 工具",
        "tool": "npm"
    },
    {
        "id": "AI-042",
        "cat": "ai",
        "name": "npx 临时执行包缓存",
        "owner": "npx (npm exec)",
        "target": "%LOCALAPPDATA%\\npm-cache\\_npx",
        "logic": "npx 临时下载执行的包副本；再次执行同一命令会重新拉取最新版本，因此标中风险默认不勾选。",
        "basis": "npx 缓存目录签名",
        "confidence": "高",
        "risk": "medium",
        "ownerType": "AI 工具",
        "tool": "npm"
    },
    {
        "id": "TMP-001",
        "cat": "temp",
        "name": "用户临时文件（超过 24 小时）",
        "owner": "多应用共用",
        "target": "%TEMP%\\**",
        "logic": "只匹配超过 24 小时未修改/访问的临时文件，并跳过被进程占用及命中白名单的文件。",
        "basis": "路径归一化 + 句柄锁检测",
        "confidence": "高",
        "risk": "low",
        "ownerType": "多应用"
    },
    {
        "id": "TMP-002",
        "cat": "temp",
        "name": "崩溃转储与缩略图缓存",
        "owner": "Windows / 资源管理器",
        "target": "%LOCALAPPDATA%\\CrashDumps · thumbcache_*.db",
        "logic": "应用崩溃转储（.dmp）与可重建的缩略图/图标数据库；不匹配用户文档。",
        "basis": "目录签名 + 文件名通配",
        "confidence": "高",
        "risk": "low",
        "ownerType": "系统"
    },
    {
        "id": "TMP-003",
        "cat": "temp",
        "name": "Windows 错误报告归档（WER）",
        "owner": "Windows 错误报告",
        "target": "C://ProgramData//Microsoft//Windows//WER//ReportArchive",
        "logic": "超过 7 天的已归档错误报告；ReportQueue 正在上报的项单独按中风险处理。",
        "basis": "WER 归档结构 + 时间戳",
        "confidence": "高",
        "risk": "low",
        "ownerType": "系统"
    },
    {
        "id": "TMP-004",
        "cat": "temp",
        "name": "系统临时目录",
        "owner": "Windows 系统服务",
        "target": "C://Windows//Temp//**",
        "logic": "系统服务写入的临时文件；超过 24 小时且未被更新进程占用才纳入，可能需要管理员权限。",
        "basis": "系统临时目录签名",
        "confidence": "高",
        "risk": "medium",
        "ownerType": "系统"
    },
    {
        "id": "TMP-005",
        "cat": "temp",
        "name": "Office 旧自动恢复副本",
        "owner": "Microsoft Office",
        "target": "%APPDATA%\\Microsoft\\Word\\*.asd",
        "logic": "超过 14 天的 Word/Excel 自动恢复文件（.asd/.wbk）；若仍有未保存文档请谨慎勾选。",
        "basis": "Office 自动恢复命名 + 时间戳",
        "confidence": "中",
        "risk": "medium",
        "ownerType": "应用"
    },
    {
        "id": "TMP-006",
        "cat": "temp",
        "name": "WER 待上报错误队列",
        "owner": "Windows 错误报告",
        "target": "C://ProgramData//Microsoft//Windows//WER//ReportQueue",
        "logic": "超过 3 天仍未完成上报的错误报告队列；正在写入的报告会被锁定跳过。",
        "basis": "WER ReportQueue 结构",
        "confidence": "高",
        "risk": "medium",
        "ownerType": "系统"
    },
    {
        "id": "TMP-007",
        "cat": "temp",
        "name": "系统网络临时缓存（INetCache）",
        "owner": "Windows 网络组件",
        "target": "%LOCALAPPDATA%\\Microsoft\\Windows\\INetCache",
        "logic": "系统组件与旧式网络控件使用的临时 Internet 文件缓存，可由系统重建。",
        "basis": "系统缓存目录签名",
        "confidence": "高",
        "risk": "low",
        "ownerType": "系统"
    },
    {
        "id": "TMP-008",
        "cat": "temp",
        "name": "非 AI 应用崩溃转储（Crashpad）",
        "owner": "多应用共用",
        "target": "%APPDATA%\\*\\Crashpad\\reports",
        "logic": "匹配其他桌面应用的 Crashpad 崩溃转储报告；AI 应用的同名目录已由高优先级 AI 规则单独归属。",
        "basis": "Crashpad 目录结构 + 扩展名",
        "confidence": "高",
        "risk": "low",
        "ownerType": "多应用"
    },
    {
        "id": "SYS-001",
        "cat": "syscache",
        "name": "DirectX 与字体着色器缓存",
        "owner": "Windows / 显卡驱动",
        "target": "%LOCALAPPDATA%\\D3DSCache",
        "logic": "Direct3D 管线与字体渲染缓存，首次运行游戏或应用时会自动重建。",
        "basis": "目录签名",
        "confidence": "高",
        "risk": "low",
        "ownerType": "系统"
    },
    {
        "id": "SYS-002",
        "cat": "syscache",
        "name": "Windows 传递优化缓存",
        "owner": "Windows 更新",
        "target": "DeliveryOptimization\\Cache",
        "logic": "P2P 更新分发的缓存文件，可安全清理，不影响已安装补丁与更新历史。",
        "basis": "系统缓存目录签名",
        "confidence": "高",
        "risk": "low",
        "ownerType": "系统"
    },
    {
        "id": "SYS-003",
        "cat": "syscache",
        "name": "Windows 更新下载缓存",
        "owner": "Windows 更新",
        "target": "C://Windows//SoftwareDistribution//Download",
        "logic": "已下载更新安装包缓存；正在下载或安装中的文件会被锁定跳过，可能需要管理员权限。",
        "basis": "更新目录签名 + 时间戳",
        "confidence": "高",
        "risk": "medium",
        "ownerType": "系统"
    },
    {
        "id": "SYS-004",
        "cat": "syscache",
        "name": "NVIDIA 着色器缓存",
        "owner": "NVIDIA 驱动",
        "target": "%LOCALAPPDATA%\\NVIDIA\\DXCache · GLCache",
        "logic": "NVIDIA 显卡 DirectX/OpenGL 着色器缓存，游戏或渲染器首次启动时重新编译。",
        "basis": "显卡厂商缓存目录签名",
        "confidence": "高",
        "risk": "low",
        "ownerType": "系统"
    },
    {
        "id": "SYS-005",
        "cat": "syscache",
        "name": "AMD 着色器缓存",
        "owner": "AMD 驱动",
        "target": "%LOCALAPPDATA%\\AMD\\DxCache",
        "logic": "AMD 显卡着色器缓存，可自动重建；未检测到则显示未命中。",
        "basis": "显卡厂商目录签名",
        "confidence": "中",
        "risk": "low",
        "ownerType": "系统"
    },
    {
        "id": "SYS-006",
        "cat": "syscache",
        "name": "Intel 显卡着色器缓存",
        "owner": "Intel 显卡驱动",
        "target": "%LOCALAPPDATA%\\Intel\\ShaderCache",
        "logic": "Intel 核显着色器缓存，可安全重建；未检测到则不产生清理项。",
        "basis": "显卡厂商目录签名",
        "confidence": "中",
        "risk": "low",
        "ownerType": "系统"
    },
    {
        "id": "SYS-007",
        "cat": "syscache",
        "name": "旧版 Windows 升级备份（Windows.old）",
        "owner": "Windows 升级",
        "target": "C://Windows.old//**",
        "logic": "系统大版本升级前的完整备份；删除后将无法回滚到上一版本，需管理员权限，高风险默认不勾选。",
        "basis": "升级备份目录签名",
        "confidence": "高",
        "risk": "high",
        "ownerType": "系统"
    },
    {
        "id": "SYS-008",
        "cat": "syscache",
        "name": "C/C++ 与 CUDA 编译缓存（ccache）",
        "owner": "ccache 编译器缓存",
        "target": "%LOCALAPPDATA%\\ccache",
        "logic": "C++ / CUDA（如编译 llama.cpp、vLLM 内核）编译器缓存，删除后下次编译稍慢，不影响源码与产物。",
        "basis": "ccache 目录签名",
        "confidence": "高",
        "risk": "low",
        "ownerType": "系统"
    },
    {
        "id": "WEB-001",
        "cat": "browser",
        "name": "Chrome 缓存与代码缓存",
        "owner": "Google Chrome",
        "target": "Chrome\\User Data\\*\\Cache",
        "logic": "匹配所有 Profile（Default / Profile N）的 Cache 与 Code Cache；密码、书签、历史与 Cookie 受保护。",
        "basis": "User Data 目录结构 + 进程路径",
        "confidence": "高",
        "risk": "low",
        "ownerType": "应用"
    },
    {
        "id": "WEB-002",
        "cat": "browser",
        "name": "Edge 网页与代码缓存",
        "owner": "Microsoft Edge",
        "target": "Edge\\User Data\\*\\Cache",
        "logic": "Edge 各 Profile 的网页资源与脚本缓存；收藏夹、密码与登录状态不在匹配路径内。",
        "basis": "User Data 目录结构",
        "confidence": "高",
        "risk": "low",
        "ownerType": "应用"
    },
    {
        "id": "WEB-003",
        "cat": "browser",
        "name": "浏览器离线站点缓存（Service Worker）",
        "owner": "Chrome / Edge",
        "target": "Service Worker\\CacheStorage",
        "logic": "仅清理 CacheStorage 离线网页资源；IndexedDB 中的应用数据与账号数据不触碰，清理后需联网重载。",
        "basis": "Service Worker 目录结构",
        "confidence": "高",
        "risk": "medium",
        "ownerType": "应用"
    },
    {
        "id": "WEB-004",
        "cat": "browser",
        "name": "Firefox 网页缓存（cache2）",
        "owner": "Mozilla Firefox",
        "target": "Profiles\\*\\cache2",
        "logic": "仅匹配 cache2 网络缓存目录；places.sqlite（书签历史）与 logins.json（密码）受保护。",
        "basis": "Firefox Profile 结构",
        "confidence": "高",
        "risk": "low",
        "ownerType": "应用"
    },
    {
        "id": "WEB-005",
        "cat": "browser",
        "name": "Brave 浏览器缓存",
        "owner": "Brave",
        "target": "Brave-Browser\\User Data\\*\\Cache",
        "logic": "Brave 网页与脚本缓存；未安装时不命中。",
        "basis": "User Data 目录结构",
        "confidence": "高",
        "risk": "low",
        "ownerType": "应用"
    },
    {
        "id": "WEB-006",
        "cat": "browser",
        "name": "360 浏览器缓存",
        "owner": "360 安全/极速浏览器",
        "target": "360Chrome\\User Data\\Default\\Cache",
        "logic": "360 安全浏览器与极速浏览器的网页缓存目录；书签与密码文件不匹配。",
        "basis": "浏览器配置目录签名",
        "confidence": "中",
        "risk": "low",
        "ownerType": "应用"
    },
    {
        "id": "WEB-007",
        "cat": "browser",
        "name": "QQ 浏览器缓存",
        "owner": "QQ 浏览器",
        "target": "QQBrowser\\User Data\\*\\Cache",
        "logic": "QQ 浏览器网页与代码缓存；未安装时不命中。",
        "basis": "User Data 目录结构",
        "confidence": "中",
        "risk": "low",
        "ownerType": "应用"
    },
    {
        "id": "WEB-008",
        "cat": "browser",
        "name": "搜狗浏览器缓存",
        "owner": "搜狗浏览器",
        "target": "SogouExplorer\\Webkit\\Cache",
        "logic": "搜狗高速浏览器缓存目录；未安装时不命中。",
        "basis": "浏览器缓存目录签名",
        "confidence": "低",
        "risk": "low",
        "ownerType": "应用"
    },
    {
        "id": "WEB-009",
        "cat": "browser",
        "name": "夸克浏览器缓存",
        "owner": "夸克浏览器",
        "target": "Quark\\User Data\\*\\Cache",
        "logic": "夸克桌面浏览器网页缓存；登录状态与书签受保护。",
        "basis": "User Data 目录结构",
        "confidence": "中",
        "risk": "low",
        "ownerType": "应用"
    },
    {
        "id": "WEB-010",
        "cat": "browser",
        "name": "Opera 浏览器缓存",
        "owner": "Opera",
        "target": "Opera Software\\*\\Cache",
        "logic": "Opera Stable 与 Opera GX 的缓存目录；未安装时不命中。",
        "basis": "Opera 目录结构",
        "confidence": "中",
        "risk": "low",
        "ownerType": "应用"
    },
    {
        "id": "LOG-001",
        "cat": "logs",
        "name": "应用运行与调试日志（Roaming）",
        "owner": "多应用共用",
        "target": "%APPDATA%\\*\\logs\\*.log",
        "logic": "各桌面应用 Roaming 目录下 logs 文件夹中的 .log 文件；AI 工具日志已由高优先级 AI 规则单独归属。",
        "basis": "logs 目录签名 + 扩展名",
        "confidence": "高",
        "risk": "low",
        "ownerType": "应用"
    },
    {
        "id": "LOG-002",
        "cat": "logs",
        "name": "应用运行与调试日志（Local）",
        "owner": "多应用共用",
        "target": "%LOCALAPPDATA%\\*\\logs\\*.log",
        "logic": "Local 下应用 logs 目录的 .log 文件；系统 Windows 目录、浏览器与已被 AI 规则占用的日志不重复计算。",
        "basis": "logs 目录签名 + 去重",
        "confidence": "高",
        "risk": "low",
        "ownerType": "应用"
    },
    {
        "id": "LOG-003",
        "cat": "logs",
        "name": "开发工具构建日志",
        "owner": "npm / pip / Gradle",
        "target": "npm-cache\\_logs · .gradle\\daemon",
        "logic": "npm 安装日志与 Gradle 构建守护进程日志；不触碰依赖包缓存（_cacache 由 AI 规则单独判定）与项目源码。",
        "basis": "包管理器日志目录",
        "confidence": "高",
        "risk": "low",
        "ownerType": "应用"
    },
    {
        "id": "LOG-004",
        "cat": "logs",
        "name": "软件安装与更新日志",
        "owner": "Windows Installer / 安装器",
        "target": "Package Manager\\Logs · Installers\\logs",
        "logic": "软件包管理器与安装器的安装/卸载日志，便于排查安装失败后通常无需长期保留。",
        "basis": "安装日志目录签名",
        "confidence": "高",
        "risk": "low",
        "ownerType": "系统"
    },
    {
        "id": "LOG-005",
        "cat": "logs",
        "name": "Docker Desktop 运行日志",
        "owner": "Docker Desktop",
        "target": "%LOCALAPPDATA%\\Docker\\log\\*.log",
        "logic": "仅匹配 Docker log 目录中的 .log 文本日志；虚拟机磁盘（.vhdx）、镜像、容器与配置绝不触碰。",
        "basis": "Docker 日志目录 + 扩展名",
        "confidence": "高",
        "risk": "low",
        "ownerType": "应用"
    },
    {
        "id": "LOG-006",
        "cat": "logs",
        "name": "Windows 组件与更新日志（CBS / DISM）",
        "owner": "Windows 组件服务",
        "target": "C://Windows//Logs//CBS//*.log",
        "logic": "系统更新与组件服务日志，排查 Windows 更新问题时会用到；清理需要管理员权限。",
        "basis": "系统日志目录 + 扩展名",
        "confidence": "高",
        "risk": "medium",
        "ownerType": "系统"
    },
    {
        "id": "LOG-007",
        "cat": "logs",
        "name": "显卡与硬件驱动安装日志",
        "owner": "NVIDIA / 硬件驱动",
        "target": "NVIDIA Corporation\\Downloader\\*.log",
        "logic": "显卡驱动下载器与安装程序留下的文本日志；不匹配驱动安装包本体。",
        "basis": "驱动日志目录 + 扩展名",
        "confidence": "高",
        "risk": "low",
        "ownerType": "应用"
    },
    {
        "id": "LOG-008",
        "cat": "logs",
        "name": "Squirrel 更新临时残留",
        "owner": "Squirrel 更新框架",
        "target": "%LOCALAPPDATA%\\SquirrelTemp",
        "logic": "Electron 应用 Squirrel 更新框架遗留的临时下载与解压文件，超过 7 天未使用。",
        "basis": "SquirrelTemp 目录签名",
        "confidence": "高",
        "risk": "low",
        "ownerType": "应用"
    },
    {
        "id": "REC-001",
        "cat": "recycle",
        "name": "回收站内容（按原始位置核对）",
        "owner": "Windows 回收站",
        "target": "各盘 \\$Recycle.Bin\\SID\\$I*",
        "logic": "逐个解析 $I 元数据还原原始文件名、原路径与删除时间；清空后不可恢复，默认不勾选。",
        "basis": "$I 元数据二进制解析",
        "confidence": "高",
        "risk": "medium",
        "ownerType": "系统"
    },
    {
        "id": "DLD-001",
        "cat": "downloads",
        "name": "旧安装包（超过设定天数未使用）",
        "owner": "用户下载目录",
        "target": "Downloads\\*.exe · *.msi",
        "logic": "按设置中的过期天数判定，仅匹配下载目录中的可执行/MSI 安装包；文档、图片、压缩包不匹配。",
        "basis": "扩展名 + 最后活动时间",
        "confidence": "高",
        "risk": "high",
        "ownerType": "用户"
    },
    {
        "id": "DLD-002",
        "cat": "downloads",
        "name": "废弃的未完成下载分片",
        "owner": "浏览器下载残留",
        "target": "Downloads\\*.crdownload · *.part",
        "logic": "浏览器或下载工具异常中断留下的 .crdownload / .part 临时分片，超过 7 天且未被下载器占用。",
        "basis": "下载分片后缀 + 句柄检测",
        "confidence": "高",
        "risk": "low",
        "ownerType": "用户"
    },
    {
        "id": "DLD-003",
        "cat": "downloads",
        "name": "重复下载的安装包与压缩包副本",
        "owner": "用户下载目录",
        "target": "Downloads\\* (1).zip · * (1).exe",
        "logic": "文件名带「(数字)」副本标记的安装包或压缩包（不碰文档类），超过 30 天未使用；逐项确认后清理。",
        "basis": "副本命名规则 + 扩展名限制",
        "confidence": "中",
        "risk": "medium",
        "ownerType": "用户"
    },
    {
        "id": "DLD-004",
        "cat": "downloads",
        "name": "过期课程视频与大媒体文件",
        "owner": "用户下载目录",
        "target": "Downloads\\*.mp4 · *.mkv",
        "logic": "下载目录中超过设定天数未使用的视频文件；可能仍有观看或学习用途，默认不勾选。",
        "basis": "媒体扩展名 + 时间阈值",
        "confidence": "高",
        "risk": "medium",
        "ownerType": "用户"
    },
    {
        "id": "DLD-005",
        "cat": "downloads",
        "name": "过期磁盘镜像（ISO / IMG）",
        "owner": "用户下载目录",
        "target": "Downloads\\*.iso",
        "logic": "超过 180 天未使用的系统或软件镜像；重新获取成本较高，高风险默认不勾选。",
        "basis": "镜像扩展名 + 180 天阈值",
        "confidence": "高",
        "risk": "high",
        "ownerType": "用户"
    }
];
  const RULE_MAP = {};
  CLEAN_RULES.forEach(function (r) { RULE_MAP[r.id] = r; });

  /* ---------- 逐文件归属与判定 ---------- */
  const FILE_DECISIONS = {
    clean: { label: '建议清理', cls: 'clean' },
    optional: { label: '可选清理', cls: 'optional' },
    high: { label: '高风险', cls: 'high' },
    protect: { label: '受保护', cls: 'protect' },
    occupied: { label: '占用中', cls: 'occupied' },
    keep: { label: '建议保留', cls: 'keep' },
    cleaned: { label: '已清理', cls: 'cleaned' }
  };

  /* 每个归属组抽取 2–4 个代表文件；第二个数字为占该组大小的比例，最后一项自动取剩余值 */
  const FILE_ATLAS = {
    'ai-cursor-ext': { owner: 'Cursor', ownerType: 'AI 工具', confidence: '高', basis: '目录签名 + Cursor.exe 进程路径', files: [['cursor.extensions.index.db', 0.48], ['cpptools.ipch', 0.33], ['copilot.vsix.cache', 0.11], ['cursor.index.sst']] },
    'ai-cursor-cache': { owner: 'Cursor', ownerType: 'AI 工具', confidence: '高', basis: '目录签名 + Cursor.exe 进程路径', files: [['Cache\\Cache_Data\\data_0', 0.38], ['Cache\\Cache_Data\\data_1', 0.33], ['Code Cache\\js\\index', 0.18], ['GPUCache\\data_0']] },
    'ai-vscode-cache': { owner: 'VS Code / Copilot', ownerType: 'AI 工具', confidence: '高', basis: '目录签名 + Code.exe 进程路径', files: [['CachedData\\a1b2c3\\node_modules\\typescript\\lib\\tsc.js', 0.46], ['CachedData\\d4e5f6\\ms-vscode.cpptools\\cpptools.js', 0.32], ['CachedData\\7a8b9c\\github.copilot\\dist\\extension.js', 0.14], ['CachedData\\0d1e2f\\node_modules\\typescript\\lib\\tsserver.js']] },
    'ai-claude-cache': { owner: 'Claude', ownerType: 'AI 工具', confidence: '高', basis: '目录签名 + AnthropicClaude 应用标识', files: [['Cache\\Cache_Data\\data_0', 0.42], ['Cache\\Cache_Data\\f_00001a', 0.34], ['GPUCache\\data_1', 0.16], ['Code Cache\\js\\index']] },
    'ai-chatgpt-cache': { owner: 'ChatGPT', ownerType: 'AI 工具', confidence: '高', basis: '目录签名 + 应用包标识', files: [['Cache\\Cache_Data\\f_000012', 0.40], ['GPUCache\\data_0', 0.33], ['Code Cache\\js\\index', 0.17], ['Cache\\Cache_Data\\f_000013']] },
    'ai-comfy-temp': { owner: 'ComfyUI', ownerType: 'AI 工具', confidence: '高', basis: '工作流目录标记 + 最近运行记录', files: [['ComfyUI_temp_kx9a_00001_.png', 0.38], ['ComfyUI_temp_kx9a_00002_.png', 0.33], ['animated_preview_00001.webp', 0.20], ['preview_cache_00003.png']] },
    'ai-lmstudio-logs': { owner: 'LM Studio', ownerType: 'AI 工具', confidence: '高', basis: '目录签名 + .lmstudio 标识文件', files: [['main.log', 0.44], ['renderer.log', 0.33], ['crashpad.log', 0.16], ['lmstudio-updater.log']] },
    'ai-hf-partial': { owner: 'Hugging Face', ownerType: 'AI 工具', confidence: '高', basis: 'HF Hub 缓存结构 + 分片后缀', files: [['models--Qwen--Qwen2.5-Coder-7B\\model-00001-of-00004.safetensors.incomplete', 0.44], ['model-00002-of-00004.safetensors.incomplete', 0.38], ['model-00003-of-00004.safetensors.incomplete', 0.11], ['download.lock', 0.04], ['model-00004-of-00004.safetensors.incomplete']] },
    'ai-hf-oldrev': { owner: 'Hugging Face', ownerType: 'AI 工具', confidence: '中', basis: 'snapshots 引用解析（未被工作流引用）', files: [['models--Qwen--Qwen2.5-Coder-7B\\snapshots\\a91c3d\\model.safetensors', 0.65], ['models--deepseek--DeepSeek-R1-7B\\snapshots\\7b21e0\\model.safetensors', 0.25], ['models--Qwen--Qwen2.5-Coder-7B\\snapshots\\a91c3d\\config.json']] },
    'ai-ms-partial': { owner: 'ModelScope', ownerType: 'AI 工具', confidence: '高', basis: 'ModelScope 缓存结构 + .incomplete 后缀', files: [['models--Qwen--Qwen2.5-7B\\train.parquet.incomplete', 0.55], ['models--Qwen--Qwen2.5-7B\\val.parquet.incomplete', 0.35], ['models--Qwen--Qwen2.5-7B\\download.lock']] },
    'ai-ollama-unused': { owner: 'Ollama', ownerType: 'AI 工具', confidence: '高', basis: 'Ollama manifest + 最近调用记录', files: [['blobs\\sha256-91ab...c41e (qwen2.5-coder:7b)', 0.64], ['blobs\\sha256-4d02...8f7a (llama3.2:3b)', 0.24], ['blobs\\sha256-b7e1...20aa (llama3.2:3b)', 0.08], ['blobs\\sha256-0f3c...11d2']] },
    'p-cursor-history': { owner: 'Cursor', ownerType: 'AI 工具', confidence: '高', basis: 'workspaceStorage 结构 + 内置保护', files: [['workspaceStorage\\a1b2c3\\state.vscdb', 0.58], ['workspaceStorage\\d4e5f6\\state.vscdb', 0.20], ['workspaceStorage\\a1b2c3\\chatEditingSessions.json']] },
    'p-vscode-chat': { owner: 'VS Code / Copilot', ownerType: 'AI 工具', confidence: '高', basis: 'workspaceStorage 结构 + Copilot 扩展目录', files: [['workspaceStorage\\9f8e7d\\state.vscdb', 0.56], ['workspaceStorage\\7a6b5c\\GitHub.copilot-chat\\chatSessions.json', 0.31], ['globalStorage\\state.vscdb']] },
    'p-ai-keys': { owner: '多工具共用', ownerType: 'AI 工具', confidence: '高', basis: '凭据文件名与路径特征', files: [['C:\\Users\\Lin\\.cursor\\.env', 0.33], ['C:\\Users\\Lin\\.claude\\config.json', 0.25], ['C:\\Users\\Lin\\.codex\\auth.json', 0.17], ['C:\\Users\\Lin\\.vscode\\settings.json（AI 密钥字段）', 0.10], ['C:\\Users\\Lin\\.modelscope\\credentials']] },
    'p-hf-snapshots': { owner: 'Hugging Face', ownerType: 'AI 工具', confidence: '高', basis: '当前工作流引用 + 内置保护', files: [['models--Qwen--Qwen2.5-Coder-7B\\snapshots\\f4c2a1\\model-00001-of-00004.safetensors', 0.62], ['model-00002-of-00004.safetensors']] },
    'p-ollama-active': { owner: 'Ollama', ownerType: 'AI 工具', confidence: '高', basis: 'manifest + 最近 7 天调用记录', files: [['blobs\\sha256-8f3a...c91d (qwen2.5-coder:14b 第 1 层)', 0.43], ['blobs\\sha256-2b7c...e4a0 (第 2 层)', 0.34], ['blobs\\sha256-6d1f...9b3c (第 3 层)', 0.19], ['manifests\\registry.ollama.ai\\library\\qwen2.5-coder\\14b']] },
    'p-comfy-output': { owner: 'ComfyUI', ownerType: 'AI 工具', confidence: '高', basis: 'output 目录 + 白名单规则', files: [['2026-12-31\\海报终稿_00001_.png', 0.45], ['2026-12-30\\产品图_00003_.png', 0.32], ['2026-12-29\\分镜草图_00007_.png', 0.18], ['workflow_cache_index.json']] },
    'p-browser-private': { owner: 'Chrome / Edge', ownerType: '应用', confidence: '高', basis: '浏览器配置目录 + 隐私数据文件名', files: [['Login Data', 0.55], ['Bookmarks', 0.30], ['Login Data For Account']] },
    'p-grad-log': { owner: '用户项目（毕业设计）', ownerType: '用户', confidence: '高', basis: '白名单路径 + 项目目录标记', files: [['D:\\Study\\毕业设计\\实验数据\\run_2026-12-30.log', 0.55], ['D:\\Study\\毕业设计\\实验数据\\run_2026-12-29.log', 0.40], ['D:\\Study\\毕业设计\\实验数据\\run_2026-12-28.log']] },

    'temp-user': { owner: '多应用共用', ownerType: '多应用', confidence: '中', basis: '路径归一化（%TEMP%）+ 无单一归属', files: [['a8f3c2b1.tmp', 0.37], ['chrome_installer.log.tmp', 0.29], ['~DF8A21.tmp', 0.19], ['wct1A2F.tmp']] },
    'temp-dump': { owner: '多应用 / 资源管理器', ownerType: '多应用', confidence: '中', basis: '转储文件头 + 缩略图数据库命名', files: [['AppCrash_Cursor_20261228.dmp', 0.55], ['AppCrash_Code_20261219.dmp', 0.31], ['thumbcache_256.db']] },
    'temp-wer': { owner: 'Windows 错误报告 (WER)', ownerType: '系统', confidence: '高', basis: 'WER 归档结构 + 超过 14 天未修改', files: [['AppCrash_Code.exe\\Report.wer', 0.43], ['AppCrash_explorer.exe\\Report.wer', 0.31], ['AppHang_WeChat.exe\\Report.wer', 0.17], ['AppCrash_Code.exe\\memory.hdmp']] },
    'temp-sys': { owner: 'Windows 系统服务', ownerType: '系统', confidence: '高', basis: 'C:\\Windows\\Temp 目录签名', files: [['Microsoft\\Windows\\WER\\temp\\{GUID}.dmp', 0.45], ['MpCmdRun.log', 0.33], ['wctB2C4.tmp']] },
    'temp-office': { owner: 'Microsoft Office', ownerType: '应用', confidence: '中', basis: 'Word 自动恢复副本命名 + 超过 14 天', files: [['~WRL0003.tmp', 0.46], ['~WRL0005.tmp', 0.33], ['AutoRecovery\\~$开题报告.docx']] },
    'temp-locked': { owner: '多应用共用', ownerType: '多应用', confidence: '高', basis: '文件句柄占用检测', files: [['~DF9A12.tmp（正在被 Word 使用）', 0.62], ['~DF9A13.tmp']] },

    'sys-winupdate': { owner: 'Windows 更新', ownerType: '系统', confidence: '高', basis: 'SoftwareDistribution 目录 + 更新历史交叉验证', files: [['windows11.0-kb5041234-x64.msu', 0.58], ['windows11.0-kb5045678-x64.msu', 0.27], ['windows11.0-kb5040001-x64.cab']] },
    'sys-shader': { owner: 'Windows / GPU 驱动', ownerType: '系统', confidence: '高', basis: 'D3DSCache / FontCache 目录签名', files: [['D3DSCache\\3a5f9c\\shader_0.bin', 0.44], ['D3DSCache\\7b2e11\\shader_1.bin', 0.33], ['FontCache\\FontCache3.0.dat']] },
    'sys-delivery': { owner: 'Windows 更新（传递优化）', ownerType: '系统', confidence: '高', basis: 'DeliveryOptimization 目录签名', files: [['Cache\\a7f3c2\\f_000001.dat', 0.56], ['Cache\\b2d4e1\\f_000002.dat', 0.32], ['Cache\\c9a1b0\\f_000003.dat']] },
    'sys-winold': { owner: 'Windows 升级', ownerType: '系统', confidence: '高', basis: 'Windows.old 目录签名 + 升级完成时间', files: [['Windows\\WinSxS\\Backup\\amd64_microsoft-windows...\\f_0001', 0.48], ['Users\\Lin\\AppData\\Local\\Packages\\...\\f_0002', 0.30], ['Program Files\\OldApp\\data.pak']] },

    'br-chrome': { owner: 'Google Chrome', ownerType: '应用', confidence: '高', basis: 'User Data 配置目录 + Chrome.exe 进程', files: [['Cache\\Cache_Data\\f_0000a1', 0.36], ['Code Cache\\js\\index', 0.27], ['Cache\\Cache_Data\\f_0000a2（被占用）', 0.11], ['GPUCache\\data_0']] },
    'br-edge': { owner: 'Microsoft Edge', ownerType: '应用', confidence: '高', basis: 'User Data 配置目录 + msedge.exe 进程', files: [['Cache\\Cache_Data\\f_0000b1', 0.41], ['Code Cache\\js\\index', 0.30], ['GPUCache\\data_1']] },
    'br-offline': { owner: 'Chrome / Edge', ownerType: '应用', confidence: '中', basis: 'Service Worker 目录结构', files: [['Service Worker\\CacheStorage\\a1b2c3\\index', 0.55], ['Service Worker\\ScriptCache\\b2c3d4\\index']] },
    'br-firefox': { owner: 'Mozilla Firefox', ownerType: '应用', confidence: '高', basis: 'Firefox 配置目录 + firefox.exe 进程', files: [['cache2\\entries\\A1B2C3D4', 0.43], ['cache2\\entries\\E5F6A7B8', 0.34], ['cache2\\doomed\\9C8D7E6F']] },

    'log-app': { owner: '多应用共用', ownerType: '多应用', confidence: '中', basis: 'logs 目录签名 + 日志文件头', files: [['Cursor\\logs\\main.log', 0.38], ['WeChat\\logs\\app_20261231.log', 0.33], ['Docker Desktop\\logs\\renderer.log', 0.19], ['Slack\\logs\\webapp.log']] },
    'log-install': { owner: 'Windows Installer / 安装器', ownerType: '多应用', confidence: '中', basis: '安装器日志目录 + 安装记录', files: [['Installers\\logs\\vcredist_20261219.log', 0.52], ['Installers\\logs\\node_msi_20261208.log', 0.33], ['Installers\\logs\\python_20261126.log']] },
    'log-build': { owner: 'npm / pip / Gradle', ownerType: '多应用', confidence: '高', basis: '包管理器目录签名 + 日志命名', files: [['npm-cache\\_logs\\2026-12-30T10_12_44_000Z-debug-0.log', 0.42], ['.gradle\\daemon\\8.7\\daemon-18392.out.log', 0.34], ['pip\\build\\wheel_20261229.log']] },
    'log-cbs': { owner: 'Windows 组件服务 (CBS)', ownerType: '系统', confidence: '高', basis: 'C:\\Windows\\Logs\\CBS 目录签名', files: [['CBS\\CBS.log', 0.62], ['DISM\\dism.log', 0.24], ['CBS\\CbsPersist_20261227.log']] },
    'log-docker': { owner: 'Docker Desktop', ownerType: '应用', confidence: '高', basis: 'Docker 目录签名 + com.docker.backend 进程', files: [['host\\com.docker.backend.exe.log', 0.44], ['host\\vpnkit.log', 0.32], ['vm\\dockerd.log']] },
    'log-locked': { owner: '未知应用（正在写入）', ownerType: '多应用', confidence: '高', basis: '文件句柄占用检测', files: [['app.log（正在写入）', 0.72], ['app.log.1']] },

    'rec-1': { owner: 'Windows 回收站', ownerType: '系统', confidence: '高', basis: '$I 元数据：原始路径 + 删除时间', files: [['开题报告_终稿.docx']] },
    'rec-2': { owner: 'Windows 回收站', ownerType: '系统', confidence: '高', basis: '$I 元数据：原始路径 + 删除时间', files: [['团建活动素材.zip']] },
    'rec-3': { owner: 'Windows 回收站', ownerType: '系统', confidence: '高', basis: '$I 元数据：原始路径 + 删除时间', files: [['屏幕录制_2026-12-18.mp4']] },
    'rec-4': { owner: 'Windows 回收站', ownerType: '系统', confidence: '高', basis: '$I 元数据：原始路径 + 删除时间', files: [['旧版显卡驱动备份']] },
    'rec-5': { owner: 'Windows 回收站', ownerType: '系统', confidence: '高', basis: '$I 元数据：原始路径 + 删除时间', files: [['2026 年度总结_草稿.pptx']] },

    'dl-installer': { owner: '用户下载（安装包）', ownerType: '用户', confidence: '高', basis: 'PE 版本信息 + 最近访问时间', files: [['Setup_Node20.exe', 0.42], ['Setup_Python312.exe', 0.31], ['Setup_Git2.46.exe', 0.14], ['Setup_VSCode.exe', 0.07], ['Setup_OldApp.exe']] },
    'dl-zips': { owner: '用户下载（压缩包）', ownerType: '用户', confidence: '中', basis: '文件名相似度 + 最近访问时间', files: [['项目备份 (1).zip', 0.46], ['素材包_下载副本.zip', 0.28], ['2025 年度资料 (2).zip', 0.16], ['旧版工具合集.zip']] },
    'dl-videos': { owner: '用户下载（课程视频）', ownerType: '用户', confidence: '高', basis: '媒体元数据 + 最近访问时间', files: [['第3章-总线与接口.mp4', 0.58], ['第4章-存储器系统.mp4']] },
    'dl-dupes': { owner: '用户下载（重复副本）', ownerType: '用户', confidence: '高', basis: 'SHA-256 完全一致 + 保留最旧一份', files: [['课程资料 (1).pdf', 0.37], ['项目模板 (1).zip', 0.29], ['设计素材 - 副本.zip', 0.19], ['报告终稿 - 副本.docx']] }
  };

  /* 未被规则命中、但被排查过的文件：用于展示“保守保留 / 归属不明” */
  const KEEP_FILES = [
    { id: 'keep-tax', name: '2026 报税材料.xlsx', path: 'C:\\Users\\Lin\\Downloads\\2026 报税材料.xlsx', cat: 'downloads', sizeMB: 18, owner: '用户文档', ownerType: '用户', confidence: '高', basis: '最近访问 2 天前 + 扩展名 .xlsx', reason: '仍在活跃使用，不满足过期下载阈值。', lastUsed: '2 天前' },
    { id: 'keep-unknown-exe', name: 'projectX_setup.exe', path: 'C:\\Users\\Lin\\Downloads\\projectX_setup.exe', cat: 'downloads', sizeMB: 46, owner: '归属不明', ownerType: '未知', confidence: '低', basis: '无有效数字签名，PE 版本信息缺失', reason: '发布者与用途无法确认，按保守策略保留并提示用户自行确认。', lastUsed: '23 天前' },
    { id: 'keep-unknown-doc', name: '会议纪要_终版.docx', path: 'C:\\Users\\Lin\\AppData\\Local\\Temp\\会议纪要_终版.docx', cat: 'temp', sizeMB: 3, owner: '归属不明', ownerType: '未知', confidence: '中', basis: '用户文档特征 + 30 分钟内修改', reason: '疑似用户文档且刚被修改，保守保留并提示用户自行确认。', lastUsed: '12 分钟前' },
    { id: 'keep-unknown-tmp', name: '~DF3A9C.tmp', path: 'C:\\Users\\Lin\\AppData\\Local\\Temp\\~DF3A9C.tmp', cat: 'temp', sizeMB: 12, owner: '归属不明', ownerType: '未知', confidence: '低', basis: 'Office 临时文件命名，但无进程句柄', reason: '无法确认所属文档与进程，保留并提示用户。', lastUsed: '今天 20:55' }
  ];

  /* ---------- 初始数据 ---------- */
  function makeInitialItems() {
    return [
      /* ===== AI 工具缓存：可清理 ===== */
      { id: 'ai-cursor-ext', cat: 'ai', tool: 'cursor', ruleId: 'AI-001', name: 'Cursor 扩展与索引缓存', path: 'C:\\Users\\Lin\\AppData\\Roaming\\Cursor\\CachedData', files: 1204, sizeMB: 860, risk: 'low', selected: true, date: '今天 20:42', reason: '代码索引与扩展缓存，重启后自动重建；不包含对话历史与工作区设置。' },
      { id: 'ai-cursor-cache', cat: 'ai', tool: 'cursor', ruleId: 'AI-002', name: 'Cursor 编辑器缓存', path: 'C:\\Users\\Lin\\AppData\\Roaming\\Cursor\\Cache', files: 512, sizeMB: 164, risk: 'low', selected: true, date: '今天 20:41', reason: '界面与网络资源缓存，可自动重建，不影响登录状态与代码。' },
      { id: 'ai-vscode-cache', cat: 'ai', tool: 'vscode', ruleId: 'AI-005', name: 'VS Code 与 Copilot 缓存', path: 'C:\\Users\\Lin\\AppData\\Roaming\\Code\\CachedData', files: 1460, sizeMB: 728, risk: 'low', selected: true, date: '今天 20:36', reason: '编辑器编译缓存与扩展宿主缓存，重启后自动重建；不包含 Copilot 对话历史、工作区存储与设置。' },
      { id: 'ai-claude-cache', cat: 'ai', tool: 'claude', ruleId: 'AI-003', name: 'Claude 桌面端缓存', path: 'C:\\Users\\Lin\\AppData\\Local\\AnthropicClaude\\Cache', files: 328, sizeMB: 486, risk: 'low', selected: true, date: '今天 20:18', reason: '桌面端界面与网页资源缓存，不包含登录状态与对话记录。' },
      { id: 'ai-chatgpt-cache', cat: 'ai', tool: 'chatgpt', ruleId: 'AI-004', name: 'ChatGPT 桌面端缓存', path: 'C:\\Users\\Lin\\AppData\\Roaming\\ChatGPT\\Cache', files: 286, sizeMB: 372, risk: 'low', selected: true, date: '今天 19:56', reason: '界面资源与预加载缓存，不包含账号凭据与本地会话。' },
      { id: 'ai-comfy-temp', cat: 'ai', tool: 'comfyui', ruleId: 'AI-006', name: 'ComfyUI 临时预览与中间图', path: 'D:\\AI\\ComfyUI\\temp', files: 214, sizeMB: 386, risk: 'low', selected: true, date: '今天 18:04', reason: '工作流运行的中间预览图，不影响 output 目录中已保存的作品。' },
      { id: 'ai-lmstudio-logs', cat: 'ai', tool: 'lmstudio', ruleId: 'AI-007', name: 'LM Studio 运行日志与崩溃转储', path: 'C:\\Users\\Lin\\.lmstudio\\logs', files: 96, sizeMB: 148, risk: 'low', selected: true, date: '2026-12-30', reason: '运行与错误日志，删除后不影响模型库、聊天记录和配置。' },
      { id: 'ai-ms-partial', cat: 'ai', tool: 'modelscope', ruleId: 'AI-010', name: 'ModelScope 未完成下载分片', path: 'C:\\Users\\Lin\\.cache\\modelscope\\hub\\models--*\\*.incomplete', files: 3, sizeMB: 268, risk: 'medium', selected: false, date: '2026-12-18', reason: '未完成的模型或数据集下载分片与锁文件，继续下载时会重新生成。' },
      { id: 'ai-hf-partial', cat: 'ai', tool: 'hf', ruleId: 'AI-008', name: 'Hugging Face 未完成下载分片', path: 'C:\\Users\\Lin\\.cache\\huggingface\\hub\\models--*.incomplete', files: 5, sizeMB: 428, risk: 'medium', selected: false, date: '2026-11-08', reason: '中断的模型下载残留（.incomplete 分片），继续下载时会重新生成。' },
      { id: 'ai-hf-oldrev', cat: 'ai', tool: 'hf', ruleId: 'AI-009', name: 'Hugging Face 未被引用的旧修订', path: 'C:\\Users\\Lin\\.cache\\huggingface\\hub\\models--*\\snapshots', files: 3, sizeMB: 1268, risk: 'high', selected: false, date: '2026-10-19', reason: '没有任何工作流引用的旧版本模型权重；清理后若需回退版本要重新下载。' },
      { id: 'ai-ollama-unused', cat: 'ai', tool: 'ollama', ruleId: 'AI-011', name: 'Ollama 长期未使用的模型', path: 'C:\\Users\\Lin\\.ollama\\models\\blobs', files: 4, sizeMB: 2380, risk: 'high', selected: false, date: '2026-09-27', reason: '超过 90 天未被本地调用；再次使用需要重新下载数 GB 权重。' },
      /* ===== AI 工具缓存：受保护 ===== */
      { id: 'p-cursor-history', cat: 'ai', tool: 'cursor', name: 'Cursor 对话历史与工作区存储', path: 'C:\\Users\\Lin\\AppData\\Roaming\\Cursor\\User\\workspaceStorage', files: 184, sizeMB: 318, risk: 'low', selected: false, protected: true, rawProtectedBy: 'builtin-ai', protectedBy: 'builtin-ai', protectLabel: '内置保护', protectReason: 'AI 对话与工作区数据 · 永不清理', date: '今天 20:42' },
      { id: 'p-vscode-chat', cat: 'ai', tool: 'vscode', name: 'Copilot 对话历史与工作区存储', path: 'C:\\Users\\Lin\\AppData\\Roaming\\Code\\User\\workspaceStorage', files: 210, sizeMB: 264, risk: 'low', selected: false, protected: true, rawProtectedBy: 'builtin-ai', protectedBy: 'builtin-ai', protectLabel: '内置保护', protectReason: 'AI 对话与工作区数据 · 永不清理', date: '今天 20:36' },
      { id: 'p-ai-keys', cat: 'ai', tool: 'all', name: 'AI 工具密钥与配置', path: 'C:\\Users\\Lin\\.cursor\\.env · C:\\Users\\Lin\\.claude\\config.json', files: 14, sizeMB: 12, risk: 'low', selected: false, protected: true, rawProtectedBy: 'builtin-ai', protectedBy: 'builtin-ai', protectLabel: '内置保护', protectReason: '密钥与凭据 · 永不清理', date: '今天 20:40' },
      { id: 'p-hf-snapshots', cat: 'ai', tool: 'hf', name: 'Hugging Face 使用中的模型快照', path: 'C:\\Users\\Lin\\.cache\\huggingface\\hub\\models--Qwen--Qwen2.5-Coder-7B', files: 42, sizeMB: 4620, risk: 'low', selected: false, protected: true, rawProtectedBy: 'builtin-ai', protectedBy: 'builtin-ai', protectLabel: '内置保护', protectReason: '当前被 3 个工作流引用的模型 · 永不清理', date: '2026-12-29' },
      { id: 'p-ollama-active', cat: 'ai', tool: 'ollama', name: 'Ollama 当前使用的模型', path: 'C:\\Users\\Lin\\.ollama\\models\\blobs\\sha256-8f3a…', files: 6, sizeMB: 8940, risk: 'low', selected: false, protected: true, rawProtectedBy: 'builtin-ai', protectedBy: 'builtin-ai', protectLabel: '内置保护', protectReason: '最近 7 天仍被调用 · 永不清理', date: '今天 09:12' },
      { id: 'p-comfy-output', cat: 'ai', tool: 'comfyui', name: 'ComfyUI 已保存作品（output 目录）', path: 'D:\\AI\\ComfyUI\\output', files: 146, sizeMB: 6920, risk: 'high', releasedRisk: 'high', selected: false, protected: true, rawProtectedBy: 'rule-ai-output', protectedBy: 'rule-ai-output', protectLabel: '白名单保护', protectReason: '命中白名单：D:\\AI\\ComfyUI\\output', date: '今天 18:04' },

      /* ===== 临时文件 ===== */
      { id: 'temp-user', cat: 'temp', ruleId: 'TMP-001', name: '用户临时文件', path: 'C:\\Users\\Lin\\AppData\\Local\\Temp', files: 1284, sizeMB: 2240, risk: 'low', selected: true, date: '今天 14:22', reason: '程序运行时写入的临时副本，关闭后通常不再需要，可由系统自动重建。' },
      { id: 'temp-dump', cat: 'temp', ruleId: 'TMP-002', name: '崩溃转储与缩略图缓存', path: 'C:\\Users\\Lin\\AppData\\Local\\CrashDumps', files: 19, sizeMB: 742, risk: 'low', selected: true, date: '今天 12:06', reason: '程序崩溃转储与资源管理器缩略图缓存，系统会按需自动重建。' },
      { id: 'temp-wer', cat: 'temp', ruleId: 'TMP-003', name: 'Windows 错误报告队列（WER）', path: 'C:\\ProgramData\\Microsoft\\Windows\\WER\\ReportArchive', files: 34, sizeMB: 214, risk: 'low', selected: true, date: '2026-12-30', reason: '已归档的系统与应用错误报告，超过 14 天且已完成上传，可由系统重新生成。' },
      { id: 'temp-sys', cat: 'temp', ruleId: 'TMP-004', name: '系统临时目录', path: 'C:\\Windows\\Temp', files: 46, sizeMB: 418, risk: 'medium', selected: false, date: '今天 09:10', reason: '系统服务写入的临时文件；若系统更新正在进行，清理会被自动跳过。' },
      { id: 'temp-office', cat: 'temp', ruleId: 'TMP-005', name: 'Office 旧自动恢复副本', path: 'C:\\Users\\Lin\\AppData\\Roaming\\Microsoft\\Word', files: 12, sizeMB: 96, risk: 'medium', selected: false, date: '2026-12-12', reason: '超过 14 天的 Word 自动恢复副本（.asd）；若仍有未保存的文档，可能需要保留。' },
      { id: 'temp-locked', cat: 'temp', name: '程序占用中的临时文件', path: 'C:\\Users\\Lin\\AppData\\Local\\Temp\\~DF*.tmp', files: 2, sizeMB: 190, risk: 'low', selected: false, locked: true, lockedFiles: 2, lockedReason: '正被 2 个进程占用，已自动跳过', date: '今天 21:00' },

      /* ===== 系统缓存 ===== */
      { id: 'sys-winupdate', cat: 'syscache', ruleId: 'SYS-003', name: 'Windows 更新缓存', path: 'C:\\Windows\\SoftwareDistribution\\Download', files: 8, sizeMB: 1120, risk: 'medium', selected: false, date: '2026-12-19', reason: '已安装更新的安装包缓存，清理不影响已安装的更新；需要管理员权限。' },
      { id: 'sys-shader', cat: 'syscache', ruleId: 'SYS-001', name: '字体与着色器缓存', path: 'C:\\Users\\Lin\\AppData\\Local\\D3DSCache', files: 361, sizeMB: 386, risk: 'low', selected: true, date: '今天 18:40', reason: '显卡与字体渲染缓存，游戏或应用首次启动时会自动重建。' },
      { id: 'sys-delivery', cat: 'syscache', ruleId: 'SYS-002', name: '传递优化缓存', path: 'C:\\Windows\\ServiceProfiles\\...\\DeliveryOptimization\\Cache', files: 42, sizeMB: 208, risk: 'low', selected: true, date: '2026-12-26', reason: 'Windows 更新点对点分发的缓存文件，可安全重建。' },
      { id: 'sys-winold', cat: 'syscache', ruleId: 'SYS-004', name: '旧版 Windows 升级残留（Windows.old）', path: 'C:\\Windows.old', files: 18204, sizeMB: 3840, risk: 'high', selected: false, date: '2026-12-02', reason: '系统升级前的旧版本备份，可用于回滚到上一版本；超过 10 天后通常不再需要，清理后无法回滚，需要管理员权限。' },

      /* ===== 浏览器缓存 ===== */
      { id: 'br-chrome', cat: 'browser', ruleId: 'WEB-001', name: 'Chrome 缓存与代码缓存', path: 'C:\\Users\\Lin\\AppData\\Local\\Google\\Chrome\\User Data\\Default\\Cache', files: 2846, sizeMB: 1320, risk: 'low', selected: true, date: '今天 20:58', lockedMB: 18, lockedFiles: 2, lockedReason: 'Chrome 正在运行，2 个缓存文件被占用', reason: '网页图片、脚本与编译缓存；不会清除书签、密码或登录状态。' },
      { id: 'br-edge', cat: 'browser', ruleId: 'WEB-002', name: 'Edge 网页缓存', path: 'C:\\Users\\Lin\\AppData\\Local\\Microsoft\\Edge\\User Data\\Default\\Cache', files: 1926, sizeMB: 742, risk: 'low', selected: true, date: '今天 20:51', reason: '网页资源缓存，清理后首次加载略慢，随后会自动重建。' },
      { id: 'br-offline', cat: 'browser', ruleId: 'WEB-003', name: '浏览器离线站点数据', path: 'C:\\Users\\Lin\\AppData\\Roaming\\...\\Default\\Service Worker', files: 128, sizeMB: 318, risk: 'low', selected: true, date: '2026-12-30', reason: '离线网页与预加载数据，清理后需联网重新加载，不影响登录状态。' },
      { id: 'br-firefox', cat: 'browser', ruleId: 'WEB-004', name: 'Firefox 网页缓存', path: 'C:\\Users\\Lin\\AppData\\Local\\Mozilla\\Firefox\\Profiles\\*.default-release\\cache2', files: 1024, sizeMB: 512, risk: 'low', selected: true, date: '今天 20:47', reason: '网页资源缓存，清理后首次加载略慢；不会影响书签、密码与登录状态。' },
      { id: 'p-browser-private', cat: 'browser', name: '已保存的密码、书签与登录状态', path: 'C:\\Users\\Lin\\AppData\\Local\\...\\Default\\Login Data', files: 24, sizeMB: 46, risk: 'low', releasedRisk: 'high', selected: false, protected: true, rawProtectedBy: 'builtin-browser', protectedBy: 'builtin-browser', protectLabel: '内置保护', protectReason: '浏览器隐私数据 · 永不清理', date: '今天 20:58' },

      /* ===== 应用日志 ===== */
      { id: 'log-app', cat: 'logs', ruleId: 'LOG-001', name: '应用运行与调试日志', path: 'C:\\Users\\Lin\\AppData\\Roaming\\*\\logs', files: 438, sizeMB: 622, risk: 'low', selected: true, date: '今天 19:22', reason: '应用运行产生的调试与错误日志，不影响应用数据与设置。' },
      { id: 'log-install', cat: 'logs', ruleId: 'LOG-002', name: '安装与更新日志', path: 'C:\\Users\\Lin\\AppData\\Local\\Installers\\logs', files: 112, sizeMB: 264, risk: 'low', selected: true, date: '2026-12-29', reason: '软件安装与更新过程的记录文件，排查完问题后通常无需保留。' },
      { id: 'log-build', cat: 'logs', ruleId: 'LOG-003', name: '开发工具构建日志', path: 'C:\\Users\\Lin\\AppData\\Local\\npm-cache\\_logs', files: 68, sizeMB: 356, risk: 'low', selected: true, date: '2026-12-30', reason: 'npm、pip 与 Gradle 的构建输出日志，删除后不影响项目源码与依赖。' },
      { id: 'log-cbs', cat: 'logs', ruleId: 'LOG-004', name: 'Windows 更新与组件日志（CBS / DISM）', path: 'C:\\Windows\\Logs\\CBS', files: 22, sizeMB: 248, risk: 'medium', selected: false, date: '2026-12-27', reason: '系统更新与组件服务日志；排查系统问题时有用，清理通常需要管理员权限。' },
      { id: 'log-docker', cat: 'logs', ruleId: 'LOG-005', name: 'Docker Desktop 运行日志', path: 'C:\\Users\\Lin\\AppData\\Local\\Docker\\log\\host', files: 48, sizeMB: 412, risk: 'low', selected: true, date: '今天 15:18', reason: 'Docker 宿主与桌面端运行日志，不影响镜像、容器、卷与设置。' },
      { id: 'log-locked', cat: 'logs', name: '正在写入的日志', path: 'C:\\Users\\Lin\\AppData\\Local\\Journal\\app.log', files: 3, sizeMB: 32, risk: 'low', selected: false, locked: true, lockedFiles: 3, lockedReason: '1 个进程正在写入，已自动跳过', date: '今天 21:00' },
      { id: 'p-grad-log', cat: 'logs', name: '毕业设计 · 实验运行日志', path: 'D:\\Study\\毕业设计\\实验数据\\run_2026-12-30.log', files: 6, sizeMB: 18, risk: 'low', releasedRisk: 'low', selected: false, protected: true, rawProtectedBy: 'rule-grad', protectedBy: 'rule-grad', protectLabel: '白名单保护', protectReason: '命中白名单：D:\\Study\\毕业设计', date: '2026-12-30' },

      /* ===== 回收站 ===== */
      { id: 'rec-1', cat: 'recycle', ruleId: 'REC-001', name: '开题报告_终稿.docx', path: 'C:\\$Recycle.Bin\\S-1-5-21-…\\$R8A2K1.docx', files: 1, sizeMB: 24, risk: 'medium', selected: false, date: '12月29日', reason: '位于回收站，清空后无法恢复。删除时间：2026-12-29 16:42。' },
      { id: 'rec-2', cat: 'recycle', ruleId: 'REC-001', name: '团建活动素材.zip', path: 'C:\\$Recycle.Bin\\S-1-5-21-…\\$R4C9P2.zip', files: 1, sizeMB: 486, risk: 'medium', selected: false, date: '12月20日', reason: '位于回收站，清空后无法恢复。删除时间：2026-12-20 11:08。' },
      { id: 'rec-3', cat: 'recycle', ruleId: 'REC-001', name: '屏幕录制_2026-12-18.mp4', path: 'C:\\$Recycle.Bin\\S-1-5-21-…\\$R7M3V8.mp4', files: 1, sizeMB: 1284, risk: 'medium', selected: false, date: '12月18日', reason: '位于回收站，清空后无法恢复。删除时间：2026-12-18 22:31。' },
      { id: 'rec-4', cat: 'recycle', ruleId: 'REC-001', name: '旧版显卡驱动备份', path: 'C:\\$Recycle.Bin\\S-1-5-21-…\\$R2D6B4', files: 1, sizeMB: 512, risk: 'medium', selected: false, date: '12月11日', reason: '位于回收站，清空后无法恢复。删除时间：2026-12-11 09:17。' },
      { id: 'rec-5', cat: 'recycle', ruleId: 'REC-001', name: '2026 年度总结_草稿.pptx', path: 'C:\\$Recycle.Bin\\S-1-5-21-…\\$R9S1W5.pptx', files: 1, sizeMB: 36, risk: 'medium', selected: false, date: '12月8日', reason: '位于回收站，清空后无法恢复。删除时间：2026-12-08 15:03。' },

      /* ===== 过期下载 ===== */
      { id: 'dl-installer', cat: 'downloads', ruleId: 'DLD-001', name: '旧安装包（6 个）', path: 'C:\\Users\\Lin\\Downloads\\Setup_*.exe', files: 6, sizeMB: 1274, risk: 'high', selected: false, date: '2026-05-12', reason: '下载目录中超过 90 天未打开（最近访问 2026-05-12），重新下载通常可恢复。' },
      { id: 'dl-zips', cat: 'downloads', ruleId: 'DLD-002', name: '重复下载的压缩包（4 个）', path: 'C:\\Users\\Lin\\Downloads\\*.zip', files: 4, sizeMB: 486, risk: 'high', selected: false, date: '2026-06-03', reason: '与现有文件重复，且超过 90 天未打开；清理后无法恢复。' },
      { id: 'dl-videos', cat: 'downloads', ruleId: 'DLD-003', name: '过期课程视频与素材', path: 'C:\\Users\\Lin\\Downloads\\第3章-总线与接口.mp4', files: 9, sizeMB: 286, risk: 'medium', selected: false, date: '2026-08-21', reason: '超过 90 天未打开（最近访问 2026-08-21），可能仍有学习用途。' },
      { id: 'dl-dupes', cat: 'downloads', ruleId: 'DLD-004', name: '重复文件副本（SHA-256 一致）', path: 'C:\\Users\\Lin\\Downloads\\* (1).*', files: 8, sizeMB: 612, risk: 'medium', selected: false, date: '2026-07-14', reason: '与下载目录中另一份文件内容哈希完全一致，保留最旧的一份；清理前请确认不需要多份副本。' }
    ];
  }

  function makeInitialRules() {
    return [
      { id: 'builtin-ai', builtin: true, type: 'ai', icon: 'spark', title: 'AI 关键数据', desc: 'AI 对话历史、工作区存储、密钥与凭据、正在引用的模型权重，任何情况下都不参与清理', enabled: true },
      { id: 'builtin-browser', builtin: true, type: 'browser', icon: 'globe', title: '浏览器隐私数据', desc: '书签、密码、历史记录、Cookie 与登录状态，任何情况下都不参与清理', enabled: true },
      { id: 'builtin-system', builtin: true, type: 'system', icon: 'lock', title: '系统关键目录', desc: 'Windows、System32、WinSxS、Program Files、驱动与注册表等 14 个目录不扫描、不触碰', enabled: true },
      { id: 'rule-ai-output', builtin: false, type: 'folder', value: 'D:\\AI\\ComfyUI\\output', note: 'ComfyUI 已保存的作品', enabled: true, createdAt: '2026-12-10' },
      { id: 'rule-grad', builtin: false, type: 'folder', value: 'D:\\Study\\毕业设计', note: '毕业论文、实验数据与参考资料', enabled: true, createdAt: '2026-11-02' },
      { id: 'rule-work', builtin: false, type: 'folder', value: 'D:\\Work\\客户交付', note: '客户交付文档与源文件', enabled: true, createdAt: '2026-10-18' },
      { id: 'rule-contract', builtin: false, type: 'keyword', value: '*合同*', note: '文件名包含“合同”的文件', enabled: true, createdAt: '2026-09-26' },
      { id: 'rule-design', builtin: false, type: 'ext', value: '*.psd, *.ai, *.c4d', note: '设计源文件', enabled: true, createdAt: '2026-09-12' }
    ];
  }

  /* ---------- 报告种子数据 ---------- */
  function reportRow(name, cat, risk, sizeMB, files, extra) {
    var r = { name: name, cat: cat, risk: risk, plannedMB: sizeMB, freedMB: sizeMB, skippedMB: 0, skippedFiles: 0, files: files, status: 'cleaned' };
    if (extra) {
      Object.keys(extra).forEach(function (k) { r[k] = extra[k]; });
      if (r.skippedMB > 0) {
        r.freedMB = r.plannedMB - r.skippedMB;
        r.status = r.freedMB > 0 ? 'partial' : 'skipped';
      }
    }
    return r;
  }

  function aggregateCategories(rows) {
    var map = {};
    rows.forEach(function (r) {
      if (!map[r.cat]) map[r.cat] = { cat: r.cat, freedMB: 0, groups: 0, files: 0 };
      var c = map[r.cat];
      c.freedMB += r.freedMB;
      c.groups += 1;
      c.files += Math.max(0, (r.files || 0) - (r.skippedFiles || 0));
    });
    return Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) { return b.freedMB - a.freedMB; });
  }

  function assembleReport(cfg) {
    var rows = cfg.rows;
    var freedMB = 0, plannedMB = 0, skippedMB = 0, skippedFiles = 0, cleanedFiles = 0;
    rows.forEach(function (r) {
      freedMB += r.freedMB;
      plannedMB += r.plannedMB;
      skippedMB += r.skippedMB || 0;
      skippedFiles += r.skippedFiles || 0;
      cleanedFiles += Math.max(0, (r.files || 0) - (r.skippedFiles || 0));
    });
    return {
      id: cfg.id, no: cfg.no, createdAt: cfg.createdAt, title: cfg.title || '常规清理',
      plannedMB: plannedMB, freedMB: freedMB, skippedMB: skippedMB, skippedFiles: skippedFiles,
      cleanedFiles: cleanedFiles, groups: rows.length, durationSec: cfg.durationSec || 8,
      categories: aggregateCategories(rows), rows: rows,
      protectedCount: 8, protectedMB: 21138, protectedList: [], skipReason: cfg.skipReason || ''
    };
  }

  function makeSeedReports() {
    var r1 = assembleReport({
      id: 'seed-1228', no: 'CL-20261228-2014', createdAt: new Date(2026, 11, 28, 20, 14), title: '常规清理', durationSec: 14,
      rows: [
        reportRow('用户临时文件', 'temp', 'low', 1460, 1020),
        reportRow('崩溃转储与缩略图缓存', 'temp', 'low', 720, 283),
        reportRow('Chrome 网页缓存', 'browser', 'low', 1280, 1120),
        reportRow('浏览器离线站点数据', 'browser', 'low', 300, 140),
        reportRow('Edge 网页缓存', 'browser', 'low', 780, 680),
        reportRow('应用运行日志', 'logs', 'low', 920, 520),
        reportRow('字体与着色器缓存', 'syscache', 'low', 430, 361),
        reportRow('传递优化缓存', 'syscache', 'low', 350, 42),
        reportRow('回收站中的旧安装包', 'recycle', 'medium', 500, 2)
      ]
    });
    var r2 = assembleReport({
      id: 'seed-1221', no: 'CL-20261221-0932', createdAt: new Date(2026, 11, 21, 9, 32), title: 'AI 工具缓存清理', durationSec: 9,
      rows: [
        reportRow('Cursor 扩展与索引缓存', 'ai', 'low', 1180, 1460),
        reportRow('Cursor 编辑器缓存', 'ai', 'low', 240, 600),
        reportRow('Claude 桌面端缓存', 'ai', 'low', 980, 520),
        reportRow('ChatGPT 桌面端缓存', 'ai', 'low', 900, 510),
        reportRow('ComfyUI 临时预览与中间图', 'ai', 'low', 648, 360),
        reportRow('LM Studio 缓存与运行日志', 'ai', 'low', 360, 240)
      ]
    });
    var r3 = assembleReport({
      id: 'seed-1208', no: 'CL-20261208-1805', createdAt: new Date(2026, 11, 8, 18, 5), title: '常规清理', durationSec: 11,
      rows: [
        reportRow('用户临时文件', 'temp', 'low', 2100, 1240),
        reportRow('崩溃转储与缩略图缓存', 'temp', 'low', 640, 207),
        reportRow('系统临时目录', 'temp', 'medium', 380, 40),
        reportRow('Chrome 缓存与代码缓存', 'browser', 'low', 1520, 1180),
        reportRow('Edge 网页缓存', 'browser', 'low', 960, 690),
        reportRow('应用运行日志', 'logs', 'low', 820, 380),
        reportRow('安装与更新日志', 'logs', 'low', 390, 60),
        reportRow('Windows 更新缓存', 'syscache', 'medium', 1080, 8),
        reportRow('回收站中的视频与压缩包', 'recycle', 'medium', 1428, 4)
      ]
    });
    return [r1, r2, r3];
  }

  /* ---------- 状态 ---------- */
  var BASE_ITEMS = makeInitialItems();
  var BASE_ITEM_MAP = {};
  BASE_ITEMS.forEach(function (it) { BASE_ITEM_MAP[it.id] = it; });

  function getInitialState() {
    return {
      view: 'clean',
      tab: 'list',
      drawer: null,
      _drawerScrollReset: false,
      catFilter: 'all',
      expanded: new Set(),
      items: makeInitialItems(),
      rules: makeInitialRules(),
      reports: makeSeedReports(),
      currentReport: null,
      reportReturn: 'clean',
      reportIsNew: false,
      scanAt: new Date(),
      scanDuration: 18,
      scanning: false,
      scanPct: 0,
      scanStep: 0,
      scanTimer: null,
      modal: null,
      modalAck: false,
      modalHighAck: false,
      previewScope: 'all',
      previewReturnTab: 'list',
      reportReturnTab: 'list',
      cleaning: null,
      lastCleanReportId: null,
      diskRemainingGB: 46.1,
      settings: { expiryDays: 90, reduceMotion: false },
      newRuleType: 'folder',
      lastDeletedRule: null,
      fileFilter: 'all',
      fileCat: 'all',
      fileQuery: '',
      fileRule: null,
      _fileScrollReset: false,
      ruleCat: 'all',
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
    };
  }

  var state = getInitialState();
  if (LIVE) {
    state.items = [];
    state.reports = [];
    state.rules = makeInitialRules().slice(0, 3);
    state.lastCleanReportId = null;
    state.scanAt = new Date();
  }
  var toastTimer = null;

  /* ---------- 小工具 ---------- */
  function icon(name, cls) {
    return '<svg class="ic' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><use href="#i-' + name + '"></use></svg>';
  }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function sum(arr, key) {
    var t = 0;
    for (var i = 0; i < arr.length; i++) t += (key ? (arr[i][key] || 0) : arr[i]);
    return t;
  }
  function fmtNum(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function fmtSize(mb) {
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
  }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function fmtTime(d) { return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function fmtDateTime(d) { return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + fmtTime(d); }
  function fmtFull(d) { return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + fmtTime(d); }
  function fmtDateNumeric(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function makeReportNo(d) {
    return 'CL-' + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '-' + pad2(d.getHours()) + pad2(d.getMinutes());
  }
  function isSelectable(it) { return !it.protected && !it.locked; }
  function findItem(id) {
    for (var i = 0; i < state.items.length; i++) if (state.items[i].id === id) return state.items[i];
    return null;
  }
  function protectedItems() { return state.items.filter(function (it) { return it.protected; }); }
  function lockedItems() { return state.items.filter(function (it) { return it.locked; }); }
  function scopeEligible(scope) {
    return state.items.filter(function (it) { return isSelectable(it) && (scope !== 'ai' || it.cat === 'ai'); });
  }
  function scopeSelected(scope) {
    return scopeEligible(scope).filter(function (it) { return it.selected; });
  }
  function riskTotals(items) {
    var r = { low: 0, medium: 0, high: 0 };
    items.forEach(function (it) { r[it.risk] += it.sizeMB; });
    return r;
  }
  function highestRisk(items) {
    if (items.some(function (i) { return i.risk === 'high'; })) return 'high';
    if (items.some(function (i) { return i.risk === 'medium'; })) return 'medium';
    return items.length ? 'low' : null;
  }
  function catDesc(cat) {
    if (cat.id === 'downloads') return '下载目录中超过 ' + state.settings.expiryDays + ' 天未打开的文件，可能仍有保留价值';
    return cat.desc;
  }
  function reasonOf(it) {
    var r = it.reason || '';
    if (it.cat === 'downloads') r = r.replace(/超过 \d+ 天/g, '超过 ' + state.settings.expiryDays + ' 天');
    return r;
  }
  function catById(id) { return CAT[id] || { name: id, color: '#999', icon: 'file', soft: '#eee' }; }
  function toolById(id) { return TOOL[id] || null; }
  function enabledRuleCount() { return state.rules.filter(function (r) { return r.builtin || r.enabled; }).length; }
  function ruleHitItems(rule) {
    return state.items.filter(function (it) { return it.protected && it.protectedBy === rule.id; });
  }
  function applyMotionPref() {
    document.documentElement.classList.toggle('reduce-motion', !!state.settings.reduceMotion);
  }
  /* ---------- 渲染：单页外壳（顶栏 + 标签页） ---------- */
  function brandMarkSvg() {
    return '<svg viewBox="0 0 42 42" aria-hidden="true"><defs><linearGradient id="brandGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3BB893"/><stop offset="1" stop-color="#0C5F4A"/></linearGradient></defs>' +
      '<rect width="42" height="42" rx="13" fill="url(#brandGrad)"/>' +
      '<circle cx="21" cy="21" r="11" fill="none" stroke="rgba(255,255,255,.2)" stroke-width="3"/>' +
      '<path d="M21 10.5a10.5 10.5 0 1 1-9.1 5.3" fill="none" stroke="#F4FFFA" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M21 15.9l1.5 3.6 3.6 1.5-3.6 1.5-1.5 3.6-1.5-3.6-3.6-1.5 3.6-1.5 1.5-3.6z" fill="#F4FFFA"/></svg>';
  }

  function renderTopbar() {
    var tb = document.getElementById('topbar');
    if (!tb) return;
    var rem = (state.diskRemainingGB || 0).toFixed(1);
    var diskTotal = state.diskTotalGB || 256;
    var remPct = Math.min(100, Math.max(0, Math.round((1 - state.diskRemainingGB / diskTotal) * 100)));
    var rulesOn = enabledRuleCount();
    tb.innerHTML =
      '<div class="tb-left">' +
        '<div class="tb-brand" aria-label="拾净">' +
          '<span class="tb-logo">' + brandMarkSvg() + '</span>' +
          '<span class="tb-brand-text"><span class="tb-brand-name">拾净</span><span class="tb-brand-sub">只清理确定无用的</span></span>' +
        '</div>' +
        '<span class="tb-sep"></span>' +
        '<div class="drive-chip" title="系统盘 C: 剩余 ' + rem + ' GB / 256 GB">' +
          '<span class="dc-name">C 盘</span>' +
          '<span class="dc-bar"><i style="width:' + remPct + '%"></i></span>' +
          '<span class="dc-text">剩余 ' + rem + ' GB</span>' +
          '<span class="dc-pct">' + remPct + '%</span>' +
        '</div>' +
      '</div>' +
      '<div class="tb-right">' +
        '<div class="privacy-chip" title="所有扫描与清理都在本机完成，文件名与内容不会上传。">' + icon('lock') + '<span class="chip-text">仅本机处理</span></div>' +
        (LIVE ? '<span class="live-badge" title="正在展示这台电脑的真实扫描结果">' + icon('eye') + '<span>本机实时</span></span>' : '') +
        '<button class="top-tool" type="button" data-action="open-protect" title="保护规则与白名单">' + icon('shield') + '<span class="tt-label">保护规则</span><span class="tt-count" id="topProtectCount">' + rulesOn + '</span></button>' +
        '<button class="top-tool" type="button" data-action="open-history" title="清理记录与报告">' + icon('clock') + '<span class="tt-label">清理记录</span><span class="tt-count" id="topHistoryCount">' + state.reports.length + '</span></button>' +
        '<button class="ic-btn top-tool-icon" type="button" data-action="open-settings" title="设置" aria-label="打开设置">' + icon('sliders') + '</button>' +
        '<span class="tb-sep short"></span>' +
        '<button class="ic-btn top-tool-icon" type="button" data-action="open-risk" title="风险等级与安全说明" aria-label="风险等级与安全说明">' + icon('help') + '</button>' +
      '</div>';
  }

  function render(resetScroll) {
    var mainEl = document.getElementById('main');
    if (!mainEl) return;
    var focusId = (document.activeElement && (document.activeElement.id === 'fileSearch' || document.activeElement.id === 'ruleSearch')) ? document.activeElement.id : null;
    var keep = resetScroll ? 0 : mainEl.scrollTop;
    var oldPv = document.getElementById('pvList');
    var pvScroll = oldPv ? oldPv.scrollTop : 0;
    var oldFiles = document.getElementById('filesScroll');
    var fileScroll = oldFiles ? oldFiles.scrollTop : 0;
    var oldDrawer = document.getElementById('drawerScroll');
    var drawerScroll = oldDrawer ? oldDrawer.scrollTop : 0;

    renderTopbar();

    if (state.scanning) {
      mainEl.innerHTML = renderScanStage();
    } else if (state.view === 'report' && state.currentReport) {
      mainEl.innerHTML = renderReport();
    } else {
      state.view = 'clean';
      mainEl.innerHTML = renderMain();
    }

    mainEl.scrollTop = keep;
    renderModal();
    renderDrawer();
    syncIndeterminate();
    var newPv = document.getElementById('pvList');
    if (newPv && pvScroll) newPv.scrollTop = pvScroll;
    var newFiles = document.getElementById('filesScroll');
    if (newFiles && fileScroll && !state._fileScrollReset) newFiles.scrollTop = fileScroll;
    state._fileScrollReset = false;
    var newDrawer = document.getElementById('drawerScroll');
    if (newDrawer && drawerScroll && !state._drawerScrollReset) newDrawer.scrollTop = drawerScroll;
    state._drawerScrollReset = false;
    if (focusId) {
      var fEl2 = document.getElementById(focusId);
      if (fEl2) {
        fEl2.focus({ preventScroll: true });
        try { fEl2.setSelectionRange(fEl2.value.length, fEl2.value.length); } catch (e2) {}
      }
    }
  }

  function renderTabs() {
    var tab = state.tab || 'list';
    var eligibleN = scopeEligible('all').length;
    var sampleN = LIVE ? (state.liveSampleCount || (state.filesCache && state.filesCache.summary ? state.filesCache.summary.sampleTotal : 0) || '…') : getFileRecords().length;
    var tabs = [
      { id: 'list', label: '清理清单', icon: 'leaf', count: eligibleN },
      { id: 'files', label: '逐文件归属', icon: 'search', count: sampleN },
      { id: 'rules', label: '清理规则', icon: 'rules', count: allRules().length }
    ];
    return '<div class="ws-tabs-bar">' +
      '<div class="ws-tabs" role="tablist" aria-label="清理工作台">' + tabs.map(function (t) {
        var on = tab === t.id;
        return '<button class="ws-tab' + (on ? ' is-active' : '') + '" type="button" role="tab" aria-selected="' + (on ? 'true' : 'false') + '" data-action="set-tab" data-tab="' + t.id + '">' +
          icon(t.icon) + '<span>' + t.label + '</span><b>' + t.count + '</b></button>';
      }).join('') + '</div>' +
      '<span class="ws-tabs-hint">选垃圾 → 核归属 → 看规则，都在这一页完成</span>' +
    '</div>';
  }

  function renderMainHead() {
    return '<div class="page-head main-head">' +
      '<div>' +
        '<div class="eyebrow"><span class="live-dot"></span>扫描完成 · ' + fmtDateTime(state.scanAt) + ' · 用时 ' + state.scanDuration + ' 秒</div>' +
        '<h1>电脑清理</h1>' +
        '<p class="page-sub">逐文件确认归属，AI 工具缓存单独深度检查。所有功能只为一件事：把垃圾选对，把重要文件留住。</p>' +
      '</div>' +
      '<div class="head-actions"><button class="btn btn-ghost" type="button" data-action="rescan">' + icon('refresh') + ' 重新扫描</button></div>' +
    '</div>';
  }

  function renderMain() {
    var tab = state.tab || 'list';
    var body;
    if (tab === 'files') body = renderFilesTab();
    else if (tab === 'rules') body = renderRulesTab();
    else body = renderListTab();
    return '<div class="page main-page">' + renderMainHead() + renderTabs() + body + '</div>';
  }

  function renderListTab() {
    var eligible = scopeEligible('all');
    var tabHead = state.lastCleanReportId ? lastCleanBanner() : '';
    if (!eligible.length) {
      var prot = protectedItems();
      var locked = lockedItems();
      var lockedFiles = sum(locked, 'files');
      var protMB = sum(prot, 'sizeMB');
      return '<div class="tab-single">' + tabHead +
        '<div class="card empty-clean">' +
          '<div class="empty-art">' + icon('leaf') + '</div>' +
          '<h2>电脑已经很干净了</h2>' +
          '<p>当前没有可清理的缓存、日志或残留文件。' + (prot.length ? prot.length + ' 项重要数据仍受保护' : '') + (locked.length ? '，' + lockedFiles + ' 个占用中的文件已安全跳过' : '') + '。</p>' +
          '<div class="empty-actions">' +
            '<button class="btn btn-primary" type="button" data-action="rescan">' + icon('refresh') + ' 重新扫描</button>' +
            '<button class="btn btn-ghost" type="button" data-action="open-protect">' + icon('shield') + ' 查看保护规则</button>' +
          '</div>' +
          '<div class="empty-stats"><span>已保护 ' + prot.length + ' 项 · ' + fmtSize(protMB) + '</span><span>系统关键目录 0 次触碰</span><span>没有强制删除任何文件</span></div>' +
        '</div>' +
      '</div>';
    }
    return tabHead +
      '<div class="clean-grid">' +
        renderOverview(eligible) +
        renderAiSpotlight() +
        renderCategoryCard() +
        renderSafetyStrip() +
        '<aside class="clean-aside" aria-label="清理清单">' + renderSummaryCard('all') + '</aside>' +
      '</div>';
  }

  function renderAiSpotlight() {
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
        '<div class="ai-spot-files">' + fmtNum(totalFiles) + ' 个文件 · 覆盖 ' + labelN + ' 个工具/来源</div>' +
        '<button class="btn btn-ghost btn-sm ai-spot-btn" type="button" data-action="jump-cat" data-cat="ai">查看 AI 明细 ' + icon('arrow-right') + '</button>' +
      '</div>' +
    '</section>';
  }

  function syncIndeterminate() {
    var list = document.querySelectorAll('input[data-indet="1"]');
    for (var i = 0; i < list.length; i++) list[i].indeterminate = true;
  }

  /* ---------- 渲染：清理清单 ---------- */
  function lastCleanBanner() {
    if (!state.lastCleanReportId) return '';
    var r = null;
    for (var i = 0; i < state.reports.length; i++) if (state.reports[i].id === state.lastCleanReportId) r = state.reports[i];
    if (!r) return '';
    return '<div class="done-banner">' +
      '<span class="db-ic">' + icon('check') + '</span>' +
      '<div class="db-text"><b>' + (LIVE ? '上次演练测算可释放 ' : '上次清理释放了 ') + fmtSize(r.freedMB) + '</b>' + (LIVE ? '（未删除真实文件）' : '') + ' · ' + r.groups + ' 组项目' + (r.skippedFiles > 0 ? '，' + r.skippedFiles + ' 个占用文件已跳过' : '，全部清理完成') + '</div>' +
      '<button class="link-btn" type="button" data-action="open-report" data-id="' + r.id + '">查看报告 ' + icon('arrow-right') + '</button>' +
    '</div>';
  }

  function renderOverview(eligible) {
    var total = sum(eligible, 'sizeMB');
    var parts = sizeParts(total, 1);
    var risks = riskTotals(eligible);
    var cats = CATEGORIES.map(function (c) {
      var arr = eligible.filter(function (it) { return it.cat === c.id; });
      return { cat: c, mb: sum(arr, 'sizeMB') };
    }).filter(function (x) { return x.mb > 0; });

    var segs = cats.map(function (x) {
      return '<span class="stack-seg" style="flex:' + x.mb + ' 1 0;background:' + x.cat.color + '" title="' + x.cat.name + ' ' + fmtSize(x.mb) + '"></span>';
    }).join('');
    var legend = cats.map(function (x) {
      return '<button class="legend-item" type="button" data-action="jump-cat" data-cat="' + x.cat.id + '" title="查看「' + x.cat.name + '」明细">' +
        '<span class="legend-dot" style="background:' + x.cat.color + '"></span>' +
        '<span class="legend-name">' + x.cat.name + '</span><b>' + fmtSize(x.mb) + '</b></button>';
    }).join('');

    var prot = protectedItems();
    var locked = lockedItems();
    var protMB = sum(prot, 'sizeMB');

    return '<section class="overview card" aria-label="扫描概览">' +
      '<div class="ov-top">' +
        '<div class="ov-main">' +
          '<div class="ov-label">' + icon('spark') + ' 可清理空间</div>' +
          '<div class="ov-amount"><span class="num">' + parts.num + '</span><span class="unit">' + parts.unit + '</span></div>' +
          '<div class="ov-sub">来自 ' + (cats.length || 1) + ' 类位置 · ' + eligible.length + ' 组项目 · 含 AI 工具专项检查</div>' +
        '</div>' +
        '<div class="risk-box" aria-label="风险等级分布">' +
          '<div class="risk-box-head"><span>风险等级分布</span><button class="mini-info" type="button" data-action="open-risk" title="查看风险等级说明" aria-label="查看风险等级说明">' + icon('info') + '</button></div>' +
          '<div class="risk-line low"><span class="dot"></span><span class="rl-label">低风险 · 推荐清理</span><b>' + fmtSize(risks.low) + '</b></div>' +
          '<div class="risk-line medium"><span class="dot"></span><span class="rl-label">中风险 · 逐项确认</span><b>' + fmtSize(risks.medium) + '</b></div>' +
          '<div class="risk-line high"><span class="dot"></span><span class="rl-label">高风险 · 默认不选</span><b>' + fmtSize(risks.high) + '</b></div>' +
        '</div>' +
      '</div>' +
      '<div class="stack-wrap">' +
        '<div class="stack-bar" aria-hidden="true">' + segs + '</div>' +
        '<div class="stack-legend">' + legend + '</div>' +
      '</div>' +
      '<div class="ov-foot">' +
        '<button class="ov-protect" type="button" data-action="nav" data-view="protect">' + icon('shield') +
          '<span>已保护 ' + prot.length + ' 项重要数据（' + fmtSize(protMB) + '）</span><span class="arr">查看保护规则 →</span>' +
        '</button>' +
        '<span class="ov-skipped">' + icon('lock') + ' ' + (LIVE ? '跳过 ' + fmtNum(state.lockedFilesTotal) + ' 个占用中的文件' : '跳过 ' + locked.length + ' 项占用中的文件') + '</span>' +
      '</div>' +
    '</section>';
  }

  function categoryData() {
    return CATEGORIES.map(function (cat) {
      var items = state.items.filter(function (i) { return i.cat === cat.id; });
      var eligible = items.filter(isSelectable);
      var locked = items.filter(function (i) { return i.locked; });
      var prot = items.filter(function (i) { return i.protected; });
      return { cat: cat, items: items, eligible: eligible, locked: locked, prot: prot, totalMB: sum(eligible, 'sizeMB'), risk: highestRisk(eligible) };
    }).filter(function (c) { return c.eligible.length > 0 || c.locked.length > 0; });
  }

  function visibleCategories() {
    var cats = categoryData();
    if (state.catFilter !== 'all') {
      var stillThere = cats.some(function (c) { return c.risk === state.catFilter; });
      if (!stillThere) state.catFilter = 'all';
    }
    return {
      all: cats,
      visible: state.catFilter === 'all' ? cats : cats.filter(function (c) { return c.risk === state.catFilter; })
    };
  }

  function renderCategoryCard() {
    var data = visibleCategories();
    var cats = data.all;
    var visible = data.visible;
    var counts = {
      all: cats.length,
      low: cats.filter(function (c) { return c.risk === 'low'; }).length,
      medium: cats.filter(function (c) { return c.risk === 'medium'; }).length,
      high: cats.filter(function (c) { return c.risk === 'high'; }).length
    };
    var filters = [['all', '全部'], ['low', '低风险'], ['medium', '中风险'], ['high', '高风险']];
    var chips = filters.map(function (f) {
      var disabled = f[0] !== 'all' && counts[f[0]] === 0;
      return '<button class="chip' + (state.catFilter === f[0] ? ' is-active' : '') + '" type="button" data-action="filter-cat" data-filter="' + f[0] + '"' + (disabled ? ' disabled' : '') + '>' + f[1] + '<b>' + counts[f[0]] + '</b></button>';
    }).join('');

    var expandable = visible.filter(function (c) { return c.eligible.length > 0; });
    var allOpen = expandable.length > 0 && expandable.every(function (c) { return state.expanded.has(c.cat.id); });

    var rows = visible.map(renderCategoryRow).join('');
    if (!rows) {
      rows = '<div class="cat-empty">这个风险等级下暂时没有项目，试试其他筛选。</div>';
    }

    return '<section class="cat-card card" aria-label="按类别查看">' +
      '<div class="cat-card-head">' +
        '<div><h2>按类别查看</h2><span class="sub">展开可逐项核对；勾选框只影响当前类别。</span></div>' +
        '<div class="cat-tools">' +
          '<div class="filter-chips" role="group" aria-label="按风险筛选">' + chips + '</div>' +
          '<button class="expand-all" type="button" data-action="expand-all">' + (allOpen ? '全部收起' : '全部展开') + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="cat-list">' + rows + '</div>' +
    '</section>';
  }

  function renderCategoryRow(c) {
    var id = c.cat.id;
    var open = state.expanded.has(id);
    var disabled = c.eligible.length === 0;
    var selCount = c.eligible.filter(function (i) { return i.selected; }).length;
    var allSel = c.eligible.length > 0 && selCount === c.eligible.length;
    var indet = selCount > 0 && !allSel;

    var riskBadge = c.risk
      ? '<span class="risk-badge ' + c.risk + '">' + RISK[c.risk].label + '</span>'
      : '<span class="risk-badge neutral">仅剩占用项</span>';

    var metaPieces = [];
    metaPieces.push(c.eligible.length + ' 组');
    if (c.locked.length) metaPieces.push(c.locked.length + ' 项占用');
    if (c.prot.length) metaPieces.push(c.prot.length + ' 项已保护');

    var body = '';
    if (open) {
      var itemHtml = c.items.map(renderItemRow).join('');
      body = '<div class="cat-body">' + itemHtml + '</div>';
    }

    return '<div class="cat' + (id === 'ai' ? ' is-ai' : '') + '" id="cat-' + id + '" data-cat="' + id + '">' +
      '<div class="cat-head">' +
        '<label class="cb" title="' + (disabled ? '没有可清理项' : '选择或取消该类别全部可清理项') + '">' +
          '<input type="checkbox" data-change="toggle-cat" data-id="' + id + '"' + (allSel ? ' checked' : '') + (disabled ? ' disabled' : '') + ' data-indet="' + (indet ? '1' : '0') + '" aria-label="选择' + c.cat.name + '全部可清理项">' +
          '<span class="cb-box">' + icon('check') + '<span class="cb-dash"></span></span>' +
        '</label>' +
        '<button class="cat-toggle" type="button" data-action="toggle-expand" data-id="' + id + '" aria-expanded="' + (open ? 'true' : 'false') + '" aria-controls="cat-body-' + id + '">' +
          '<span class="cat-icon" style="--cat-color:' + c.cat.color + ';--cat-soft:' + c.cat.soft + '">' + icon(c.cat.icon) + '</span>' +
          '<span class="cat-info">' +
            '<span class="cat-name-row"><span class="cat-name">' + c.cat.name + '</span>' + (c.cat.tag ? '<span class="mini-tag ai">' + c.cat.tag + '</span>' : '') + riskBadge + '</span>' +
            '<span class="cat-desc">' + catDesc(c.cat) + '</span>' +
          '</span>' +
          '<span class="cat-meta"><span class="cat-size">' + (c.totalMB > 0 ? fmtSize(c.totalMB) : '—') + '</span><span class="cat-count">' + metaPieces.join(' · ') + '</span></span>' +
          '<span class="cat-chev">' + icon('chevron') + '</span>' +
        '</button>' +
      '</div>' +
      body +
    '</div>';
  }

  function renderItemRow(it) {
    if (it.protected) {
      return '<div class="item is-locked is-protected" title="' + esc(it.protectReason) + '">' +
        '<span class="item-state">' + icon('lock') + '</span>' +
        '<div class="item-main">' +
          '<div class="item-title"><span class="item-name">' + esc(it.name) + '</span><span class="mini-tag protect">' + esc(it.protectLabel || '已保护') + '</span></div>' +
          '<div class="item-sub"><span class="mono" title="' + esc(it.path) + '">' + esc(it.path) + '</span><span class="dot-sep">·</span><span class="sub-note">' + esc(it.protectReason) + '</span></div>' +
        '</div>' +
        '<div class="item-side"><span class="item-size">' + fmtSize(it.sizeMB) + '</span><span class="item-date">' + esc(it.date || '') + '</span></div>' +
      '</div>';
    }
    if (it.locked) {
      return '<div class="item is-locked is-occupied" title="' + esc(it.lockedReason) + '">' +
        '<span class="item-state">' + icon('lock') + '</span>' +
        '<div class="item-main">' +
          '<div class="item-title"><span class="item-name">' + esc(it.name) + '</span><span class="mini-tag locked">占用中</span></div>' +
          '<div class="item-sub"><span class="mono" title="' + esc(it.path) + '">' + esc(it.path) + '</span><span class="dot-sep">·</span><span class="sub-note">' + esc(it.lockedReason) + '</span></div>' +
        '</div>' +
        '<div class="item-side"><span class="item-size">' + fmtSize(it.sizeMB) + '</span><span class="item-date">' + esc(it.date || '') + '</span></div>' +
      '</div>';
    }
    return '<label class="item' + (it.selected ? ' is-selected' : '') + '" title="' + esc(it.reason || '') + '">' +
      '<span class="cb">' +
        '<input type="checkbox" data-change="toggle-item" data-id="' + it.id + '"' + (it.selected ? ' checked' : '') + ' aria-label="选择 ' + esc(it.name) + '">' +
        '<span class="cb-box">' + icon('check') + '<span class="cb-dash"></span></span>' +
      '</span>' +
      '<div class="item-main">' +
        '<div class="item-title"><span class="item-name">' + esc(it.name) + '</span><span class="risk-badge ' + it.risk + '">' + RISK[it.risk].label + '</span>' + (it.lockedMB ? '<span class="mini-tag locked">' + fmtSize(it.lockedMB) + ' 暂被占用</span>' : '') + '</div>' +
        '<div class="item-sub"><span class="mono" title="' + esc(it.path) + '">' + esc(it.path) + '</span><span class="dot-sep">·</span><span class="files">' + fmtNum(it.files) + ' 个文件</span></div>' +
      '</div>' +
      '<div class="item-side"><span class="item-size">' + fmtSize(it.sizeMB) + '</span><span class="item-date">' + esc(it.date || '') + '</span></div>' +
    '</label>';
  }

  function renderSafetyStrip() {
    return '<div class="safety-strip">' +
      '<span class="ss-icon">' + icon('shield') + '</span>' +
      '<div class="ss-text"><b>清理的底线是不误删。</b><span>系统关键目录永不清洗；白名单与 AI 关键数据一票否决；中高风险默认不勾选；确认前必须预览。</span></div>' +
      '<button class="link-btn" type="button" data-action="open-risk">了解安全机制 ' + icon('arrow-right') + '</button>' +
    '</div>';
  }

  /* ---------- 渲染：清理清单（all / ai 共用） ---------- */
  function advisoryFor(scope, r, planMB) {
    if (planMB <= 0) return { cls: 'neutral', icon: 'info', text: '勾选想要清理的项目，这里会实时汇总。' };
    if (r.high > 0) {
      var extra = r.medium > 0 ? '与 ' + fmtSize(r.medium) + ' 中风险内容' : '';
      return { cls: 'danger', icon: 'alert', text: '已选 ' + fmtSize(r.high) + ' 高风险内容' + extra + '，清理后无法恢复，预览时需额外确认。' };
    }
    if (r.medium > 0) {
      return { cls: 'warn', icon: 'alert', text: '已选 ' + fmtSize(r.medium) + ' 中风险内容，请逐项确认回收站、更新缓存或长期未用的文件确实可以清理。' };
    }
    if (scope === 'ai') {
      return { cls: 'safe', icon: 'shield', text: '当前仅包含低风险 AI 缓存，重启或再次使用时会自动重建。' };
    }
    return { cls: 'safe', icon: 'shield', text: '当前仅包含低风险项，均为可自动重建的缓存、日志与临时文件。' };
  }

  function renderSummaryCard(scope) {
    var eligible = scopeEligible(scope);
    var selected = eligible.filter(function (i) { return i.selected; });
    var planMB = sum(selected, 'sizeMB');
    var files = sum(selected, 'files');
    var parts = sizeParts(planMB, 2);
    var r = riskTotals(selected);
    var allSelected = state.items.filter(function (i) { return isSelectable(i) && i.selected; });
    var allSelMB = sum(allSelected, 'sizeMB');
    var nonAiMB = sum(allSelected.filter(function (i) { return i.cat !== 'ai'; }), 'sizeMB');
    var adv = advisoryFor(scope, r, planMB);

    var bd = [];
    if (scope === 'ai') {
      bd = AI_TOOLS.map(function (t) {
        var mb = sum(selected.filter(function (i) { return i.tool === t.id; }), 'sizeMB');
        return { name: t.name, color: t.color, mb: mb };
      }).filter(function (x) { return x.mb > 0; });
    } else {
      bd = CATEGORIES.map(function (c) {
        var mb = sum(selected.filter(function (i) { return i.cat === c.id; }), 'sizeMB');
        return { name: c.name, color: c.color, mb: mb };
      }).filter(function (x) { return x.mb > 0; });
    }
    var bdHtml = bd.length
      ? bd.map(function (x) {
          return '<div class="sc-row"><span class="rdot" style="background:' + x.color + '"></span><span class="rname">' + x.name + '</span><span class="rval">' + fmtSize(x.mb) + '</span></div>';
        }).join('')
      : '<div class="sc-empty">还没有勾选任何项目。<br>可展开类别逐项选择，或直接勾选整个类别。</div>';

    var skipMB = sum(selected.filter(function (i) { return i.lockedMB > 0; }), 'lockedMB');
    var skipItem = selected.filter(function (i) { return i.lockedMB > 0; })[0];
    var skipHtml = (skipMB > 0 && skipItem)
      ? '<div class="sc-skip">' + icon('lock') + '<span>' + esc(skipItem.lockedReason) + '，清理时会自动跳过这 ' + fmtSize(skipMB) + '。</span></div>'
      : '';

    var base = planMB || 1;
    var meter = '<div class="sc-meter" aria-hidden="true">' +
      (r.low > 0 ? '<i style="width:' + (r.low / base * 100) + '%;background:#3E9E80"></i>' : '') +
      (r.medium > 0 ? '<i style="width:' + (r.medium / base * 100) + '%;background:#D08C27"></i>' : '') +
      (r.high > 0 ? '<i style="width:' + (r.high / base * 100) + '%;background:#C85543"></i>' : '') +
    '</div>';

    var riskLine = '<div class="sc-risk">' +
      '<span><i style="background:#3E9E80"></i>低 <b>' + fmtSize(r.low) + '</b></span>' +
      '<span><i style="background:#D08C27"></i>中 <b>' + fmtSize(r.medium) + '</b></span>' +
      '<span><i style="background:#C85543"></i>高 <b>' + fmtSize(r.high) + '</b></span>' +
    '</div>';

    var prot = protectedItems();
    var protMB = sum(prot, 'sizeMB');
    var foot = '<div class="sc-foot">' + icon('shield') + '<span class="sf-text">已保护 ' + prot.length + ' 项 · ' + fmtSize(protMB) + '</span><button class="link-btn" type="button" data-action="nav" data-view="protect">管理</button></div>';

    var button;
    if (scope === 'ai') {
      button = '<button class="primary-btn violet" type="button" data-action="open-preview" data-scope="ai"' + (planMB <= 0 ? ' disabled' : '') + '>仅清理 AI 缓存 ' + icon('arrow-right') + '</button>' +
        '<div class="sc-next">' + (planMB > 0 ? '只处理 AI 项目，其他已选项目保持不变' : 'AI 缓存已清理干净，或有待勾选的项目') + '</div>' +
        (nonAiMB > 0 && planMB > 0
          ? '<div class="ai-alt"><button class="link-btn" type="button" data-action="open-preview" data-scope="all">查看全部已选项目 · <b>' + fmtSize(allSelMB) + '</b></button></div>'
          : '');
    } else {
      button = '<button class="primary-btn" type="button" data-action="open-preview" data-scope="all"' + (planMB <= 0 ? ' disabled' : '') + '>预览清理清单 ' + icon('arrow-right') + '</button>' +
        '<div class="sc-next">' + (planMB > 0 ? '下一步：逐项核对，再确认清理' : '请先勾选要清理的项目') + '</div>';
    }

    return '<div class="summary-card card' + (scope === 'ai' ? ' ai-summary' : '') + '">' +
      '<div class="sc-main">' +
        '<div class="sc-head"><span class="sc-title">' + (scope === 'ai' ? 'AI 清理清单' : '清理清单') + '</span><span class="sc-pill">' + (scope === 'ai' ? 'AI 专项' : '已选 ' + selected.length + ' 组') + '</span></div>' +
        '<div class="sc-amount"><span class="num">' + parts.num + '</span><span class="unit">' + parts.unit + '</span></div>' +
        '<div class="sc-sub">预计释放空间 · ' + (scope === 'ai' ? '已选 ' + selected.length + ' 组 · ' : '') + fmtNum(files) + ' 个文件</div>' +
        meter + riskLine +
        '<div class="sc-breakdown">' + bdHtml + '</div>' +
        skipHtml +
      '</div>' +
      '<div class="sc-side">' +
        '<div class="advisory ' + adv.cls + '">' + icon(adv.icon) + '<span>' + adv.text + '</span></div>' +
        button + foot +
      '</div>' +
    '</div>';
  }

  /* ---------- 逐文件归属记录 ---------- */
  var OWNER_CLASS = { 'AI 工具': 'ai', '系统': 'sys', '应用': 'app', '多应用': 'shared', '用户': 'user', '未知': 'unknown' };

  function getFileRecords() {
    var records = [];
    BASE_ITEMS.forEach(function (base) {
      var atlas = FILE_ATLAS[base.id];
      if (!atlas) return;
      var live = findItem(base.id);
      var src = live || base;
      var cleaned = !live;
      var totalMB = Math.max(0, src.sizeMB || 0);
      var decision, ruleCode, ruleText, note;

      if (cleaned) {
        decision = 'cleaned';
        ruleCode = base.ruleId || '—';
        ruleText = base.ruleId && RULE_MAP[base.ruleId] ? RULE_MAP[base.ruleId].name : '已解除保护并清理';
        note = '已清理完成';
      } else if (src.protected) {
        decision = 'protect';
        ruleCode = 'PROTECT';
        ruleText = src.protectReason || '受保护';
        note = '受保护，不进入清理清单';
      } else if (src.locked) {
        decision = 'occupied';
        ruleCode = 'LOCK';
        ruleText = src.lockedReason || '占用中，已自动跳过';
        note = '已跳过，不参与清理';
      } else {
        decision = src.risk === 'low' ? 'clean' : (src.risk === 'medium' ? 'optional' : 'high');
        ruleCode = src.ruleId || '—';
        var rule = ruleCode !== '—' ? RULE_MAP[ruleCode] : null;
        ruleText = rule ? rule.name : '未命中清理规则';
        if (src.selected) note = '已随组纳入清理清单';
        else if (src.risk === 'high') note = '默认未纳入 · 高风险';
        else if (src.risk === 'medium') note = '默认未纳入 · 需确认';
        else note = '未纳入清理清单';
      }
      if (cleaned) note = '已清理完成';

      var allocated = 0;
      var files = atlas.files;
      files.forEach(function (sample, idx) {
        var rel = sample[0];
        var share = sample[1];
        var size;
        if (idx === files.length - 1) {
          size = Math.max(0, totalMB - allocated);
        } else {
          var f = (typeof share === 'number' && share > 0) ? share : (1 / files.length);
          size = Math.max(0, Math.round(totalMB * f));
          allocated += size;
        }
        var fullPath, fname;
        if (/^[A-Za-z]:\\/.test(rel)) {
          fullPath = rel;
          fname = rel.split('\\').pop();
        } else {
          fullPath = base.path + '\\' + rel;
          fname = rel.split('\\').pop();
        }
        records.push({
          id: base.id + '-' + idx, itemId: base.id, itemName: src.name, cat: base.cat,
          name: fname, path: fullPath, sizeMB: size,
          owner: atlas.owner, ownerType: atlas.ownerType, basis: atlas.basis, confidence: atlas.confidence,
          decision: decision, ruleCode: ruleCode, ruleText: ruleText, note: note,
          selectable: !cleaned && isSelectable(src), selected: !cleaned && isSelectable(src) && !!src.selected,
          live: !!live, risk: src.risk, lastUsed: base.date || ''
        });
      });
    });
    KEEP_FILES.forEach(function (k) {
      records.push({
        id: k.id, itemId: null, itemName: '', cat: k.cat, name: k.name, path: k.path, sizeMB: k.sizeMB,
        owner: k.owner, ownerType: k.ownerType, basis: k.basis, confidence: k.confidence,
        decision: 'keep', ruleCode: '—', ruleText: '未命中清理规则', note: '未命中规则，保守保留',
        selectable: false, selected: false, live: true, risk: null, lastUsed: k.lastUsed || ''
      });
    });
    return records;
  }

  /* ---------- 渲染：逐文件归属排查 ---------- */
  function renderFilesTab() {
    if (LIVE) return renderLiveFilesTab();
    var all = getFileRecords();
    var ruleFilter = state.fileRule && RULE_MAP[state.fileRule] ? RULE_MAP[state.fileRule] : null;
    if (!ruleFilter) state.fileRule = null;
    var q = state.fileQuery.trim().toLowerCase();

    function passBase(r) {
      if (ruleFilter && r.ruleCode !== ruleFilter.id) return false;
      if (state.fileCat !== 'all' && r.cat !== state.fileCat) return false;
      if (q) {
        var hay = (r.name + ' ' + r.path + ' ' + r.owner + ' ' + r.basis + ' ' + r.ruleCode + ' ' + r.ruleText + ' ' + r.itemName + ' ' + r.decision).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    }
    var scoped = all.filter(passBase);
    var counts = { all: scoped.length };
    Object.keys(FILE_DECISIONS).forEach(function (k) { counts[k] = 0; });
    scoped.forEach(function (r) { counts[r.decision] = (counts[r.decision] || 0) + 1; });
    var active = state.fileFilter;
    var rows = active === 'all' ? scoped : scoped.filter(function (r) { return r.decision === active; });

    /* 顶部统计基于全部样本 */
    var total = all.length;
    var groupCount = {};
    var extraKeep = 0;
    all.forEach(function (r) {
      if (r.itemId) groupCount[r.itemId] = 1;
      else extraKeep += 1;
    });
    var scanGroupN = Object.keys(groupCount).length;
    var unknown = all.filter(function (r) { return r.ownerType === '未知'; }).length;
    var clearPct = total ? ((1 - unknown / total) * 100).toFixed(1) : '0.0';
    var stat = function (k) { return all.filter(function (r) { return r.decision === k; }).length; };
    var cleanN = stat('clean'), optN = stat('optional'), highN = stat('high'), protN = stat('protect'), occN = stat('occupied'), keepN = stat('keep'), cleanedN = stat('cleaned');

    var searchVal = esc(state.fileQuery);
    var catOptions = '<option value="all">全部类别</option>' + CATEGORIES.map(function (c) {
      return '<option value="' + c.id + '"' + (state.fileCat === c.id ? ' selected' : '') + '>' + c.name + '</option>';
    }).join('');

    var chipsOrder = ['all', 'clean', 'optional', 'high', 'protect', 'occupied', 'keep'];
    if (cleanedN > 0 || active === 'cleaned') chipsOrder.push('cleaned');
    var chips = chipsOrder.map(function (k) {
      var label = k === 'all' ? '全部' : FILE_DECISIONS[k].label;
      var n = k === 'all' ? counts.all : counts[k];
      var disabled = k !== 'all' && n === 0 && active !== k;
      return '<button class="fchip fchip-' + k + (active === k ? ' is-active' : '') + '" type="button" data-action="file-filter" data-filter="' + k + '"' + (disabled ? ' disabled' : '') + '>' +
        (k !== 'all' ? '<i class="fd-dot ' + FILE_DECISIONS[k].cls + '"></i>' : '') + label + '<b>' + n + '</b></button>';
    }).join('');

    var scopeBar = '';
    if (ruleFilter) {
      scopeBar = '<div class="file-scope">' + icon('filter') + '<span>当前仅显示规则 <code>' + ruleFilter.id + '</code>「' + esc(ruleFilter.name) + '」命中的文件样本</span><button class="link-btn" type="button" data-action="clear-file-rule">清除规则筛选</button></div>';
    }

    var tableHtml = '';
    if (rows.length) {
      var body = rows.map(renderFileRow).join('');
      tableHtml = '<div class="files-table-wrap" id="filesScroll">' +
        '<table class="files-table"><thead><tr><th class="ft-check-col"></th><th>文件与路径</th><th>归属对象与依据</th><th>判定与命中规则</th><th class="r">大小 / 最近使用</th></tr></thead><tbody>' + body + '</tbody></table>' +
      '</div>';
    } else {
      tableHtml = '<div class="files-empty">' + icon('search') + '<b>没有符合条件的文件样本</b><span>试试清除搜索关键词、切换判定筛选，或查看全部类别。</span><button class="btn btn-ghost btn-sm" type="button" data-action="file-reset">重置全部筛选</button></div>';
    }

    return (state.lastCleanReportId ? lastCleanBanner() : '') +
      '<div class="clean-grid tab-grid">' +
        '<div class="tab-main">' +
          '<div class="file-stats embed-stats">' +
            '<div class="fstat"><span class="fs-label">' + icon('files') + '逐文件样本</span><b>' + total + '<small>条</small></b><span class="fs-sub">' + scanGroupN + ' 个扫描组 · 另有 ' + extraKeep + ' 条独立保留</span></div>' +
            '<div class="fstat"><span class="fs-label">' + icon('shield') + '归属明确率</span><b>' + clearPct + '<small>%</small></b><span class="fs-sub">归属不明 ' + unknown + ' 条，全部保留</span></div>' +
            '<div class="fstat"><span class="fs-label">' + icon('filter') + '垃圾筛选</span><b>' + (cleanN + optN + highN) + '<small>条</small></b><span class="fs-sub">清理 ' + cleanN + ' · 可选 ' + optN + ' · 高风险 ' + highN + '</span></div>' +
            '<div class="fstat"><span class="fs-label">' + icon('lock') + '保护与保留</span><b>' + (protN + occN + keepN) + '<small>条</small></b><span class="fs-sub">保护 ' + protN + ' · 占用 ' + occN + ' · 保留 ' + keepN + (cleanedN > 0 ? ' · 已清理 ' + cleanedN : '') + '</span></div>' +
          '</div>' +
          '<section class="card files-card">' +
            '<div class="files-toolbar">' +
              '<div class="files-title"><h2>文件样本清单</h2><span id="filesCount">显示 ' + rows.length + ' / 共 ' + scoped.length + ' 条</span>' +
                '<button class="link-btn files-rules-link" type="button" data-action="set-tab" data-tab="rules">' + icon('rules') + ' 查看 ' + CLEAN_RULES.length + ' 条清理规则</button>' +
              '</div>' +
              '<div class="files-controls">' +
                '<div class="search-box">' + icon('search') + '<input id="fileSearch" type="search" placeholder="搜索文件名、路径、归属应用或规则编号…" value="' + searchVal + '" autocomplete="off" spellcheck="false" aria-label="搜索文件样本"></div>' +
                '<select id="fileCat" class="select-input" data-change="file-cat" aria-label="按类别筛选">' + catOptions + '</select>' +
              '</div>' +
            '</div>' +
            scopeBar +
            '<div class="fchips" role="group" aria-label="按判定结果筛选">' + chips + '</div>' +
            tableHtml +
            '<div class="files-foot">' + icon('info') + ' 每个归属组抽取 2–4 个代表文件；同组其余文件按同一归属与规则批量判定。文件级勾选会联动所属清理组，右侧清单同步更新。</div>' +
          '</section>' +
        '</div>' +
        '<aside class="clean-aside" aria-label="清理清单">' + renderSummaryCard('all') + '</aside>' +
      '</div>';
  }

  function renderFileRow(r) {
    var dec = FILE_DECISIONS[r.decision] || FILE_DECISIONS.keep;
    var ocls = OWNER_CLASS[r.ownerType] || 'shared';
    var checkCell;
    if (r.selectable) {
      checkCell = '<label class="cb" title="同组文件共享勾选：点击将整组加入或移出清理清单"><input type="checkbox" data-change="file-toggle" data-id="' + r.itemId + '" data-file="' + r.id + '"' + (r.selected ? ' checked' : '') + ' aria-label="将 ' + esc(r.itemName) + ' 整组纳入或移出清理清单"><span class="cb-box">' + icon('check') + '<span class="cb-dash"></span></span></label>';
    } else if (r.decision === 'protect') {
      checkCell = '<span class="ft-state-ic protect" title="受保护，不进入清理清单">' + icon('shield') + '</span>';
    } else if (r.decision === 'occupied') {
      checkCell = '<span class="ft-state-ic occupied" title="占用中，已自动跳过">' + icon('lock') + '</span>';
    } else if (r.decision === 'keep') {
      checkCell = '<span class="ft-state-ic keep" title="未命中规则，保守保留">' + icon('leaf') + '</span>';
    } else {
      checkCell = '<span class="ft-state-ic cleaned" title="已清理完成">' + icon('check') + '</span>';
    }
    var codeLabel = r.ruleCode === 'PROTECT' ? '保护规则' : (r.ruleCode === 'LOCK' ? '占用检测' : r.ruleCode);
    var codeClass = r.ruleCode === 'PROTECT' ? ' protect' : (r.ruleCode === 'LOCK' ? ' lock' : (r.ruleCode === '—' ? ' none' : ''));
    var ruleHtml = r.ruleCode === '—'
      ? '<span class="ft-rule-name">' + esc(r.ruleText) + '</span>'
      : '<span class="ft-rule-code' + codeClass + '">' + esc(codeLabel) + '</span><span class="ft-rule-name">' + esc(r.ruleText) + '</span>';
    return '<tr data-item="' + (r.itemId || 'extra') + '" data-decision="' + r.decision + '" class="' + (r.selectable ? '' : 'is-static') + (r.decision === 'cleaned' ? ' is-cleaned' : '') + (r.selected ? ' is-selected' : '') + '">' +
      '<td class="ft-check-col">' + checkCell + '</td>' +
      '<td class="ft-file-col"><div class="ft-name" title="' + esc(r.name) + '">' + esc(r.name) + '</div><div class="ft-path mono" title="' + esc(r.path) + '">' + esc(r.path) + '</div></td>' +
      '<td class="ft-owner-col"><div class="ft-owner"><span class="owner-dot ' + ocls + '"></span><span class="owner-name">' + esc(r.owner) + '</span><span class="conf-badge ' + (r.confidence === '高' ? 'high' : r.confidence === '中' ? 'mid' : 'low') + '">' + r.confidence + '置信</span></div><div class="ft-basis" title="' + esc(r.basis) + '">' + esc(r.basis) + '</div></td>' +
      '<td class="ft-decision-col"><div class="ft-decision"><span class="fd-badge ' + dec.cls + '">' + dec.label + '</span>' + ruleHtml + '</div><div class="ft-decision-note">' + esc(r.note || defaultFileNote(r)) + '</div></td>' +
      '<td class="ft-size-col"><b>' + fmtSize(r.sizeBytes != null ? r.sizeBytes / 1048576 : r.sizeMB) + '</b><span>' + esc(r.lastUsed) + '</span></td>' +
    '</tr>';
  }

  /* ---------- 渲染：清理规则库 ---------- */
  function ruleState(rule, allFiles) {
    if (LIVE && state.rulesStatus) {
      var st = state.rulesStatus[rule.id];
      var its = state.items.filter(function (it) { return it.ruleId === rule.id && isSelectable(it); });
      if (st) {
        return { hit: !!st.hit && its.length > 0, items: its, groups: st.groups || its.length, mb: its.length ? st.mb : 0, samples: st.samples || 0 };
      }
      return { hit: false, items: [], groups: 0, mb: 0, samples: 0 };
    }
    var items = state.items.filter(function (it) { return it.ruleId === rule.id && isSelectable(it); });
    var samples = 0;
    if (allFiles && items.length) {
      samples = allFiles.filter(function (f) { return f.ruleCode === rule.id && f.decision !== 'cleaned'; }).length;
    }
    return { hit: items.length > 0, items: items, groups: items.length, mb: sum(items, 'sizeMB'), samples: samples };
  }

  function renderRulesTab() {
    var RULES_LIST = allRules();
    var allFiles = getFileRecords();
    var cache = {};
    RULES_LIST.forEach(function (r) { cache[r.id] = ruleState(r, allFiles); });

    var total = RULES_LIST.length;
    var hitRules = RULES_LIST.filter(function (r) { return cache[r.id].hit; });
    var missRules = total - hitRules.length;
    var hitGroups = hitRules.reduce(function (n, r) { return n + cache[r.id].groups; }, 0);
    var hitMB = hitRules.reduce(function (n, r) { return n + cache[r.id].mb; }, 0);
    var highRules = RULES_LIST.filter(function (r) { return r.risk === 'high'; }).length;

    var catCounts = { all: total };
    CATEGORIES.forEach(function (c) { catCounts[c.id] = RULES_LIST.filter(function (r) { return r.cat === c.id; }).length; });
    var q = state.ruleQuery.trim().toLowerCase();

    function passText(r) {
      if (!q) return true;
      var hay = (r.id + ' ' + r.name + ' ' + r.owner + ' ' + r.target + ' ' + r.logic + ' ' + r.basis + ' ' + catById(r.cat).name).toLowerCase();
      return hay.indexOf(q) !== -1;
    }
    var afterCat = RULES_LIST.filter(function (r) { return (state.ruleCat === 'all' || r.cat === state.ruleCat) && passText(r); });
    var statusCounts = { all: afterCat.length, hit: 0, miss: 0 };
    afterCat.forEach(function (r) { if (cache[r.id].hit) statusCounts.hit += 1; else statusCounts.miss += 1; });
    var shown = afterCat.filter(function (r) {
      if (state.ruleStatus === 'hit') return cache[r.id].hit;
      if (state.ruleStatus === 'miss') return !cache[r.id].hit;
      return true;
    });

    var catChips = [{ id: 'all', name: '全部' }].concat(CATEGORIES).map(function (c) {
      var n = catCounts[c.id] || 0;
      return '<button class="fchip rule-cat-chip' + (state.ruleCat === c.id ? ' is-active' : '') + '" type="button" data-action="rule-cat" data-cat="' + c.id + '">' + c.name + '<b>' + n + '</b></button>';
    }).join('');

    var cards = shown.map(function (r) {
      var d = cache[r.id];
      var cat = catById(r.cat);
      var miss = !d.hit;
      var defLabel = r.risk === 'low' ? '默认勾选' : (r.risk === 'medium' ? '不勾选 · 需确认' : '不勾选 · 需额外确认');
      var neverMatched = LIVE || r.logic.indexOf('本次未') !== -1;
      var resultHtml = miss
        ? '<b>' + (neverMatched ? '本次未发现匹配' : '已无剩余文件') + '</b><span>' + (neverMatched ? '本机未发现符合规则的文件' : '已清理或目标文件不存在') + '</span>'
        : '<b>命中 ' + d.groups + ' 组 · ' + fmtSize(d.mb) + '</b><span>' + d.samples + ' 条文件样本可核对</span>';
      return '<article class="rule-card' + (miss ? ' is-miss' : '') + '" id="rule-' + r.id + '">' +
        '<div class="rc-head">' +
          '<span class="rule-code">' + r.id + '</span>' +
          '<div class="rc-title"><h3>' + esc(r.name) + '</h3><div class="rc-tags"><span class="risk-badge ' + r.risk + '">' + RISK[r.risk].label + '</span><span class="mini-tag cat-tag" style="--c:' + cat.color + ';--s:' + cat.soft + '">' + cat.name + '</span><span class="mini-tag ' + (miss ? 'off' : 'hit') + '">' + (miss ? '当前未命中' : '当前命中') + '</span>' + (r.confidence === '中' ? '<span class="mini-tag conf">置信度中</span>' : '') + '</div></div>' +
          '<div class="rc-result">' + resultHtml + '</div>' +
          '<button class="btn btn-ghost btn-sm" type="button" data-action="rule-files" data-rule="' + r.id + '"' + (miss ? ' disabled' : '') + '>查看文件 ' + icon('arrow-right') + '</button>' +
        '</div>' +
        '<div class="rc-target"><span>目标</span><code>' + esc(r.target) + '</code></div>' +
        '<div class="rc-meta">' +
          '<div><span>归属对象</span><b>' + esc(r.owner) + '</b></div>' +
          '<div><span>归属依据</span><b>' + esc(r.basis) + '</b></div>' +
          '<div><span>置信度</span><b>' + r.confidence + '</b></div>' +
          '<div><span>默认动作</span><b>' + defLabel + '</b></div>' +
        '</div>' +
        '<p class="rc-logic"><span>判定逻辑</span>' + esc(r.logic) + '</p>' +
      '</article>';
    }).join('');

    return '<div class="tab-single rules-tab">' +
      '<div class="rule-stats">' +
        '<div class="fstat"><span class="fs-label">' + icon('rules') + '清理规则</span><b>' + total + '<small>条</small></b><span class="fs-sub">7 个类别 · 覆盖 20+ AI 工具与系统缓存</span></div>' +
        '<div class="fstat"><span class="fs-label">' + icon('check') + '当前命中</span><b>' + hitRules.length + '<small>条</small></b><span class="fs-sub">覆盖 ' + hitGroups + ' 个清理组 · ' + fmtSize(hitMB) + '</span></div>' +
        '<div class="fstat"><span class="fs-label">' + icon('search') + '当前未命中</span><b>' + missRules + '<small>条</small></b><span class="fs-sub">路径不存在、版本不匹配或已清理完毕</span></div>' +
        '<div class="fstat"><span class="fs-label">' + icon('alert') + '高风险规则</span><b>' + highRules + '<small>条</small></b><span class="fs-sub">始终默认不选，清理时需额外确认</span></div>' +
      '</div>' +
      '<section class="card rules-lib">' +
        '<div class="rules-intro">' + icon('info') + ' 每条规则都绑定目标路径、归属依据、判定逻辑与置信度。规则只负责发现与建议，是否清理仍由你在预览中确认。</div>' +
        '<div class="rules-lib-top">' +
          '<div class="rule-cat-chips" role="group" aria-label="按类别筛选规则">' + catChips + '</div>' +
          '<div class="rules-tools">' +
            '<div class="search-box">' + icon('search') + '<input id="ruleSearch" type="search" placeholder="搜索规则名称、目标路径、归属对象或编号…" value="' + esc(state.ruleQuery) + '" autocomplete="off" spellcheck="false" aria-label="搜索清理规则"></div>' +
            '<div class="rseg" role="group" aria-label="按命中状态筛选">' +
              '<button type="button" class="' + (state.ruleStatus === 'all' ? 'is-active' : '') + '" data-action="rule-status" data-status="all">全部 <b>' + statusCounts.all + '</b></button>' +
              '<button type="button" class="' + (state.ruleStatus === 'hit' ? 'is-active' : '') + '" data-action="rule-status" data-status="hit">当前命中 <b>' + statusCounts.hit + '</b></button>' +
              '<button type="button" class="' + (state.ruleStatus === 'miss' ? 'is-active' : '') + '" data-action="rule-status" data-status="miss">未命中 <b>' + statusCounts.miss + '</b></button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="rules-count">显示 ' + shown.length + ' / 共 ' + afterCat.length + ' 条规则' + (q ? '（已按关键词筛选）' : '') + '</div>' +
        (shown.length ? '<div class="rule-cards">' + cards + '</div>' : '<div class="files-empty">' + icon('search') + '<b>没有符合条件的规则</b><span>试试清除搜索关键词、切换类别或查看「全部」状态。</span><button class="btn btn-ghost btn-sm" type="button" data-action="rules-reset">重置规则筛选</button></div>') +
      '</section>' +
    '</div>';
  }

  /* ---------- 渲染：扫描舞台 ---------- */
  function renderScanStage() {
    return '<div class="scan-stage"><div class="scan-card" role="status" aria-live="polite">' +
      '<div class="scan-visual">' +
        '<svg viewBox="0 0 160 160" aria-hidden="true"><defs><linearGradient id="scanGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6BC5A8"/><stop offset="1" stop-color="#5B48C6"/></linearGradient></defs>' +
        '<circle class="scan-ring-bg" cx="80" cy="80" r="66"/><circle class="scan-ring-fg" id="scanRing" cx="80" cy="80" r="66"/></svg>' +
        '<div class="scan-core">' + icon('spark') + '<span class="scan-pct" id="scanPct">0%</span><span class="scan-label">正在扫描</span></div>' +
      '</div>' +
      '<div class="scan-eyebrow">深度扫描 · 只读检查</div>' +
      '<div class="scan-title">正在找出可以安全清理的内容…</div>' +
      '<p class="scan-sub">' + (LIVE ? '本机实时深度扫描：多线程检查 82 条规则与内置保护项，优先排查 AI 工具缓存与更新残留，只读取文件信息。' : '重点检查 AI 工具的缓存与残留，同时核对临时文件、系统与浏览器缓存、日志、回收站和下载目录。') + '</p>' +
      '<div class="scan-current" id="scanCurrent">' + esc(state.liveScanText || SCAN_STEPS[0].current) + '</div>' +
      (LIVE ? '<div class="scan-live-meta" id="scanLiveMeta">正在初始化扫描规则…</div>' : '') +
      '<div class="scan-steps">' + SCAN_STEPS.map(function (s, i) {
        return '<div class="scan-step' + (i === 0 ? ' active' : '') + '" data-i="' + i + '"><span class="mark"></span><span class="step-name">' + s.name + '</span></div>';
      }).join('') + '</div>' +
      '<div class="scan-actions"><button class="scan-cancel" type="button" data-action="cancel-scan">停止扫描</button><span class="scan-privacy">' + icon('lock') + ' 只读取文件信息，不修改、不上传</span></div>' +
    '</div></div>';
  }

  function updateScanDOM(p, idx) {
    var ring = document.getElementById('scanRing');
    if (ring) ring.style.strokeDashoffset = String(414.69 * (1 - p));
    var pct = document.getElementById('scanPct');
    if (pct) pct.textContent = Math.round(p * 100) + '%';
    var cur = document.getElementById('scanCurrent');
    if (cur) cur.textContent = (LIVE && state.liveScanText) ? state.liveScanText : SCAN_STEPS[idx].current;
    if (LIVE && state.liveMetaText) {
      var meta = document.getElementById('scanLiveMeta');
      if (meta) meta.textContent = state.liveMetaText;
    }
    var steps = document.querySelectorAll('.scan-step');
    for (var i = 0; i < steps.length; i++) {
      var n = Number(steps[i].dataset.i);
      steps[i].classList.toggle('done', n < idx || p >= 1);
      steps[i].classList.toggle('active', n === idx && p < 1);
    }
  }

  /* ---------- 扫描流程 ---------- */
  function startScan() {
    if (state.scanning) return;
    if (LIVE) return startLiveScan();
    if (state.view === 'report') {
      state.currentReport = null;
      state.view = 'clean';
    }
    state.drawer = null;
    state.modal = null;
    state.modalAck = false;
    state.modalHighAck = false;
    state.previewScope = 'all';
    state.scanning = true;
    state.scanPct = 0;
    state.scanStep = 0;
    render(true);
    var t0 = performance.now();
    var dur = 3200;
    var n = SCAN_STEPS.length;
    state.scanTimer = setInterval(function () {
      var p = Math.min(1, (performance.now() - t0) / dur);
      var idx = Math.min(n - 1, Math.floor(p * n));
      state.scanPct = p;
      state.scanStep = idx;
      updateScanDOM(p, idx);
      if (p >= 1) {
        clearInterval(state.scanTimer);
        state.scanTimer = null;
        finishScan();
      }
    }, 60);
  }

  function refreshProtectionFromRules() {
    state.items.forEach(function (it) {
      if (!it.rawProtectedBy) return;
      var rule = null;
      for (var i = 0; i < state.rules.length; i++) if (state.rules[i].id === it.rawProtectedBy) rule = state.rules[i];
      var active = !!(rule && (rule.builtin || rule.enabled));
      if (active) {
        it.protected = true;
        it.protectedBy = rule.id;
        it.selected = false;
      } else if (it.protected) {
        it.protected = false;
        it.protectedBy = null;
        if (it.releasedRisk) it.risk = it.releasedRisk;
        it.selected = false;
      }
    });
  }

  function finishScan() {
    state.scanning = false;
    state.scanAt = new Date();
    state.scanDuration = 16;
    refreshProtectionFromRules();
    render(true);
    showToast('扫描完成，已按最新保护规则重新检查', { icon: 'check' });
  }

  function cancelScan() {
    if (LIVE) {
      apiPost('/api/scan/cancel', {}).catch(function () {});
      if (state.scanTimer) { clearInterval(state.scanTimer); state.scanTimer = null; }
      state.scanning = false;
      render();
      showToast('已停止本机扫描', { icon: 'info' });
      return;
    }
    if (state.scanTimer) {
      clearInterval(state.scanTimer);
      state.scanTimer = null;
    }
    state.scanning = false;
    render();
    showToast('已停止扫描，保留上一次的结果', { icon: 'info' });
  }

  function startLiveScan() {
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
    if (res.sampleCount != null) state.liveSampleCount = res.sampleCount;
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

  /* ---------- 渲染：清理报告（同一工作区呈现） ---------- */
  function renderReport() {
    var r = state.currentReport;
    var retTab = state.reportReturnTab || 'list';
    var backLabel = retTab === 'files' ? '返回逐文件归属' : (retTab === 'rules' ? '返回清理规则' : '返回清理清单');
    var isAi = r.title.indexOf('AI') !== -1 || (r.categories.length === 1 && r.categories[0].cat === 'ai');
    var parts = sizeParts(r.freedMB, 2);
    var prot = protectedItems();
    var protectedList = r.protectedList && r.protectedList.length ? r.protectedList : (r.id && r.id.indexOf('r-') === 0 ? prot.map(function (p) { return { name: p.name, sizeMB: p.sizeMB }; }) : []);

    var skipBlock = '';
    if (r.skippedFiles > 0) {
      skipBlock = '<div class="skip-callout">' + icon('alert') +
        '<div><b>' + r.skippedFiles + ' 个文件被占用，已安全跳过（' + fmtSize(r.skippedMB) + '）</b>' +
        '<span>' + (r.skipReason ? esc(r.skipReason) + '。' : '') + '关闭占用程序后重新扫描即可继续清理；拾净不会强制结束进程，也不会删除正在写入的文件。</span></div>' +
      '</div>';
    } else {
      skipBlock = '<div class="done-note">' + icon('check') + ' 清单中的项目已全部清理，没有文件被跳过。</div>';
    }

    var catTotal = r.freedMB || 1;
    var catRows = r.categories.map(function (c) {
      var cat = catById(c.cat);
      var pct = Math.max(4, Math.round(c.freedMB / catTotal * 100));
      return '<div class="rcat">' +
        '<div class="rcat-top"><span class="rcat-dot" style="background:' + cat.color + '"></span><span class="rcat-name">' + cat.name + '</span><span class="rcat-meta">' + c.groups + ' 组 · ' + fmtNum(c.files) + ' 个文件</span><span class="rcat-val">' + fmtSize(c.freedMB) + '</span></div>' +
        '<div class="rcat-bar"><i style="width:' + pct + '%;background:' + cat.color + '"></i></div>' +
      '</div>';
    }).join('');

    var protNames = protectedList.length
      ? protectedList.slice(0, 4).map(function (p) { return p.name; }).join('、') + (protectedList.length > 4 ? ' 等' : '')
      : 'AI 关键数据、浏览器隐私、系统关键目录与自定义白名单';

    var guardRows = '<div class="guard-row"><span class="guard-ic blue">' + icon('shield') + '</span><div class="guard-main"><b>白名单与内置保护</b><span>' + esc(protNames) + '</span></div><span class="guard-state blue">' + r.protectedCount + ' 项 · ' + fmtSize(r.protectedMB) + '</span></div>' +
      '<div class="guard-row"><span class="guard-ic amber">' + icon('lock') + '</span><div class="guard-main"><b>占用或正在写入的文件</b><span>' + (r.skippedFiles > 0 ? esc(r.skipReason || '被进程占用，已自动跳过') : '本次没有文件被占用') + '</span></div><span class="guard-state ' + (r.skippedFiles > 0 ? 'warn' : 'ok') + '">' + (r.skippedFiles > 0 ? r.skippedFiles + ' 个 · ' + fmtSize(r.skippedMB) : '0 个') + '</span></div>' +
      '<div class="guard-row"><span class="guard-ic green">' + icon('check') + '</span><div class="guard-main"><b>系统关键目录</b><span>System32、WinSxS、Program Files、驱动与注册表等 14 个目录</span></div><span class="guard-state ok">0 次触碰</span></div>' +
      '<div class="guard-row"><span class="guard-ic violet">' + icon('lock') + '</span><div class="guard-main"><b>清理失败</b><span>权限不足或路径异常导致的失败</span></div><span class="guard-state ok">0 项</span></div>';

    var detailRows = r.rows.map(function (row) {
      var cat = catById(row.cat);
      var statusLabel = row.status === 'partial' ? '部分清理' : (row.status === 'skipped' ? '已跳过' : '已清理');
      var statusClass = row.status === 'cleaned' ? 'cleaned' : 'partial';
      var sizeHtml = fmtSize(row.freedMB) + (row.skippedMB > 0 ? '<small>跳过 ' + fmtSize(row.skippedMB) + '</small>' : '');
      return '<tr>' +
        '<td><div class="rd-name"><i style="background:' + cat.color + '"></i><b>' + esc(row.name) + '</b></div></td>' +
        '<td class="rd-cat">' + cat.name + '</td>' +
        '<td><span class="risk-badge ' + row.risk + '">' + RISK[row.risk].label + '</span></td>' +
        '<td><span class="rd-result ' + statusClass + '">' + icon(row.status === 'cleaned' ? 'check' : 'alert') + statusLabel + '</span></td>' +
        '<td class="r"><span class="rd-size">' + sizeHtml + '</span></td>' +
      '</tr>';
    }).join('');

    return '<div class="page report-page">' +
      '<div class="report-topbar">' +
        '<button class="btn btn-text" type="button" data-action="report-back">' + icon('arrow-left') + ' ' + backLabel + '</button>' +
        '<span class="report-no">报告编号 ' + r.no + '</span>' +
      '</div>' +
      '<section class="report-hero' + (isAi ? ' violet' : '') + '">' +
        '<div class="hero-main">' +
          '<span class="hero-badge">' + icon('check') + ' ' + (r.simulated ? '安全演练完成（未删除真实文件） · ' : '清理完成 · ') + r.title + '</span>' +
          '<div class="hero-amount"><span class="num">' + parts.num + '</span><span class="unit">' + parts.unit + '</span></div>' +
          '<div class="hero-caption">' + (r.simulated ? '测算可释放空间' : '已释放空间') + '<span class="sep">·</span>' + fmtFull(r.createdAt) + '<span class="sep">·</span>用时 ' + r.durationSec + ' 秒</div>' +
          skipBlock +
          (r.simulated ? '<div class="live-dryrun-box">' + icon('shield') + '<span>当前为安全演练模式：以上空间为按本机真实文件逐项核算的<strong>可释放测算值</strong>，磁盘上的真实文件均保持原样。如需验证真实文件删除与占用跳过能力，请打开顶栏「设置 → 隔离沙箱真实删除自检」。</span></div>' : '') +
        '</div>' +
        '<div class="hero-seal" aria-hidden="true">' +
          '<svg viewBox="0 0 160 160"><circle class="seal-bg" cx="80" cy="80" r="74"/><circle class="seal-bg" cx="80" cy="80" r="60" stroke-dasharray="2 6"/><circle class="seal-ring" cx="80" cy="80" r="74"/></svg>' +
          '<div class="seal-core">' + icon('shield') + '</div>' +
        '</div>' +
      '</section>' +
      '<div class="report-stats">' +
        '<div class="rstat"><span class="rs-label">已清理项目</span><b>' + r.groups + '<small>组</small></b></div>' +
        '<div class="rstat"><span class="rs-label">已清理文件</span><b>' + fmtNum(r.cleanedFiles) + '<small>个</small></b></div>' +
        '<div class="rstat"><span class="rs-label">跳过文件</span><b>' + r.skippedFiles + '<small>' + (r.skippedFiles > 0 ? '个 · ' + fmtSize(r.skippedMB) : '个') + '</small></b></div>' +
        '<div class="rstat"><span class="rs-label">受保护数据</span><b>' + r.protectedCount + '<small>项 · ' + fmtSize(r.protectedMB) + '</small></b></div>' +
      '</div>' +
      '<div class="report-grid">' +
        '<section class="report-card card"><h2>释放空间构成</h2><div class="rc-sub">按类别统计实际释放空间，共 ' + r.categories.length + ' 类</div>' + catRows + '</section>' +
        '<section class="report-card card"><h2>安全守护</h2><div class="rc-sub">这些内容没有被触碰，也不会被误删</div><div class="guard-list">' + guardRows + '</div></section>' +
      '</div>' +
      '<section class="card report-detail">' +
        '<div class="rd-head"><h2>清理明细</h2><span>共 ' + r.rows.length + ' 项 · 按执行顺序排列</span></div>' +
        '<div class="rd-scroll"><table class="rd-table"><thead><tr><th>项目</th><th>类别</th><th>风险</th><th>结果</th><th class="r">大小</th></tr></thead><tbody>' + detailRows + '</tbody></table></div>' +
      '</section>' +
      '<div class="report-actions">' +
        '<button class="btn btn-ghost" type="button" data-action="export-report">' + icon('download') + ' 导出报告</button>' +
        '<button class="btn btn-primary" type="button" data-action="report-done">完成 ' + icon('arrow-right') + '</button>' +
      '</div>' +
    '</div>';
  }

  /* ---------- 渲染：弹窗 ---------- */
  function renderModal() {
    var root = document.getElementById('modal-root');
    if (!root) return;
    document.body.classList.toggle('has-modal', !!state.modal);
    if (!state.modal) {
      root.innerHTML = '';
      return;
    }
    var type = state.modal.type;
    if (type === 'preview') root.innerHTML = renderPreviewModal();
    else if (type === 'cleaning') root.innerHTML = renderCleaningModal();
    else if (type === 'risk') root.innerHTML = renderRiskModal();
    else if (type === 'addRule') root.innerHTML = renderAddRuleModal();
    else if (type === 'reset') root.innerHTML = renderResetModal();
    else if (type === 'settings') root.innerHTML = renderSettingsModal();
    else root.innerHTML = '';
  }

  /* ---------- 抽屉：保护规则 / 清理记录 ---------- */
  function renderDrawer() {
    var root = document.getElementById('drawer-root');
    if (!root) return;
    var open = !!state.drawer;
    document.body.classList.toggle('has-drawer', open);
    if (!open) { root.innerHTML = ''; return; }
    var inner = '';
    if (state.drawer === 'protect') inner = renderProtectDrawer();
    else if (state.drawer === 'history') inner = renderHistoryDrawer();
    root.innerHTML = '<div class="drawer-backdrop" data-action="drawer-backdrop">' + inner + '</div>';
  }

  function drawerRuleRow(r) {
    var hits = ruleHitItems(r);
    var hitMB = sum(hits, 'sizeMB');
    if (r.builtin) {
      var desc = r.id === 'builtin-system'
        ? r.desc + '。本次跳过全部系统目录扫描'
        : r.desc + '。本次命中 ' + hits.length + ' 项' + (hits.length ? ' · ' + fmtSize(hitMB) : '');
      return '<div class="rule-row builtin">' +
        '<span class="rule-ic builtin">' + icon(r.icon) + '</span>' +
        '<div class="rule-main"><div class="rule-title"><span class="rule-value">' + r.title + '</span><span class="mini-tag protect">内置保护</span></div><div class="rule-desc">' + esc(desc) + '</div></div>' +
        '<span class="lock-state">' + icon('lock') + ' 始终生效</span>' +
      '</div>';
    }
    var typeLabel = { folder: '文件夹', keyword: '关键词', ext: '扩展名' }[r.type] || '规则';
    var typeIcon = { folder: 'folder', keyword: 'tag', ext: 'file' }[r.type] || 'file';
    return '<div class="rule-row' + (r.enabled ? '' : ' is-off') + '">' +
      '<span class="rule-ic ' + r.type + '">' + icon(typeIcon) + '</span>' +
      '<div class="rule-main">' +
        '<div class="rule-title"><span class="rule-value mono">' + esc(r.value) + '</span><span class="rule-type">' + typeLabel + '</span>' + (r.enabled ? '' : '<span class="mini-tag off">已停用 · 下次扫描生效</span>') + '</div>' +
        '<div class="rule-desc">' + (r.note ? esc(r.note) + ' · ' : '') + '本次命中 ' + hits.length + ' 项' + (hits.length ? ' · ' + fmtSize(hitMB) : '') + ' · ' + esc(r.createdAt) + ' 添加</div>' +
      '</div>' +
      '<label class="switch" title="' + (r.enabled ? '停用规则' : '启用规则') + '"><input type="checkbox" data-change="toggle-rule" data-id="' + r.id + '"' + (r.enabled ? ' checked' : '') + ' aria-label="启用或停用规则 ' + esc(r.value) + '"><span class="switch-track"><span class="switch-knob"></span></span></label>' +
      '<button class="icon-btn rule-del" type="button" data-action="delete-rule" data-id="' + r.id + '" title="删除规则" aria-label="删除规则 ' + esc(r.value) + '">' + icon('trash') + '</button>' +
    '</div>';
  }

  function renderProtectDrawer() {
    var prot = protectedItems();
    var protMB = sum(prot, 'sizeMB');
    var rulesOn = enabledRuleCount();
    var builtin = state.rules.filter(function (r) { return r.builtin; });
    var custom = state.rules.filter(function (r) { return !r.builtin; });
    return '<aside class="drawer drawer-protect" role="dialog" aria-modal="true" aria-labelledby="drawerTitle">' +
      '<div class="drawer-head">' +
        '<div><div class="drawer-eyebrow">保护规则 · 优先级最高</div><h2 id="drawerTitle">保护规则</h2><p>命中白名单或内置保护的内容会被锁定，不进入清理清单，也不会出现在可清理的文件样本里。</p></div>' +
        '<button class="ic-btn drawer-close" type="button" data-action="close-drawer" aria-label="关闭保护规则">' + icon('close') + '</button>' +
      '</div>' +
      '<div class="drawer-body" id="drawerScroll">' +
        '<div class="drawer-stats">' +
          '<div><span>生效规则</span><b>' + rulesOn + '<small>条</small></b></div>' +
          '<div><span>已锁定数据</span><b>' + prot.length + ' 项<small>' + fmtSize(protMB) + '</small></b></div>' +
          '<div><span>永不触碰</span><b>14<small>个系统区域</small></b></div>' +
        '</div>' +
        '<div class="drawer-toolbar"><div class="rule-group-title">自定义规则 <span class="cnt">' + custom.length + '</span></div><button class="btn btn-primary btn-sm" type="button" data-action="add-rule">' + icon('plus') + ' 添加规则</button></div>' +
        (custom.length ? custom.map(drawerRuleRow).join('') : '<div class="cat-empty">还没有自定义规则，点击右上角添加。</div>') +
        '<div class="rule-group-title">内置保护 <span class="cnt">' + builtin.length + '</span><span class="lock-note">' + icon('lock') + ' 始终生效，不可停用</span></div>' +
        builtin.map(drawerRuleRow).join('') +
        '<div class="drawer-tip">' + icon('info') + ' 规则变更将在下次扫描时生效。自定义规则删除后 6 秒内可撤销；内置保护永久开启。</div>' +
        '<div class="drawer-note"><b>14 个系统关键区域永不触碰</b><span>Windows、System32、SysWOW64、WinSxS、Program Files、Boot、Recovery、EFI、驱动存储、注册表、系统还原点、WindowsApps、Windows Defender、凭据管理器。</span></div>' +
      '</div>' +
      '<div class="drawer-foot"><span>修改规则后，需要重新扫描才会更新清理清单与文件判定。</span><button class="btn btn-primary" type="button" data-action="rescan">' + icon('refresh') + ' 重新扫描并应用</button></div>' +
    '</aside>';
  }

  function renderHistoryDrawer() {
    var reports = state.reports;
    var totalFreed = sum(reports, 'freedMB');
    var totalParts = sizeParts(totalFreed, 1);
    var totalSkipped = 0;
    reports.forEach(function (r) { totalSkipped += r.skippedFiles || 0; });
    var rows = reports.map(function (r) {
      var d = r.createdAt;
      var isAi = r.title.indexOf('AI') !== -1 || (r.categories.length === 1 && r.categories[0].cat === 'ai');
      var isNew = r.id === state.lastCleanReportId;
      return '<div class="dhist-row">' +
        '<div class="dhist-date"><b>' + pad2(d.getDate()) + '</b><span>' + (d.getMonth() + 1) + '月 ' + d.getFullYear() + '</span></div>' +
        '<div class="dhist-main">' +
          '<div class="dhist-title">' + r.title + (isNew ? '<span class="mini-tag new">本次清理</span>' : '') + (isAi ? '<span class="mini-tag ai">AI</span>' : '') + '</div>' +
          '<div class="dhist-sub">' + fmtTime(d) + ' · ' + r.groups + ' 组 · 用时 ' + r.durationSec + ' 秒' + (r.skippedFiles ? ' · 跳过 ' + r.skippedFiles + ' 个占用文件' : '') + '</div>' +
        '</div>' +
        '<div class="dhist-val"><b>' + fmtSize(r.freedMB) + '</b><span>已释放</span></div>' +
        '<button class="btn btn-ghost btn-sm" type="button" data-action="open-report" data-id="' + r.id + '">查看报告 ' + icon('arrow-right') + '</button>' +
      '</div>';
    }).join('');
    return '<aside class="drawer drawer-history" role="dialog" aria-modal="true" aria-labelledby="drawerTitle">' +
      '<div class="drawer-head">' +
        '<div><div class="drawer-eyebrow">本机记录 · 不会上传</div><h2 id="drawerTitle">清理记录</h2><p>每次清理都会生成一份可追溯的结果报告，记录释放空间、跳过文件与受保护数据。</p></div>' +
        '<button class="ic-btn drawer-close" type="button" data-action="close-drawer" aria-label="关闭清理记录">' + icon('close') + '</button>' +
      '</div>' +
      '<div class="drawer-body" id="drawerScroll">' +
        '<div class="drawer-stats">' +
          '<div><span>累计释放</span><b>' + totalParts.num + '<small>' + totalParts.unit + '</small></b></div>' +
          '<div><span>清理次数</span><b>' + reports.length + '<small>次</small></b></div>' +
          '<div><span>跳过占用文件</span><b>' + totalSkipped + '<small>个</small></b></div>' +
        '</div>' +
        '<div class="dhist-list">' + (rows || '<div class="cat-empty">本机还没有清理记录。完成一次清理演练后，报告会显示在这里。</div>') + '</div>' +
        '<div class="drawer-tip">' + icon('info') + ' 报告只保存在这台电脑上。点击「查看报告」会打开完整结果，关闭后回到当前工作台。</div>' +
      '</div>' +
    '</aside>';
  }

  function renderSettingsModal() {
    var days = [30, 60, 90, 180];
    var seg = days.map(function (d) {
      return '<label><input type="radio" name="expiry" value="' + d + '" data-change="set-expiry"' + (state.settings.expiryDays === d ? ' checked' : '') + '><span>' + d + ' 天</span></label>';
    }).join('');
    var liveBlock = '';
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
        '<div class="mset-row" style="border-top:0;padding-bottom:8px"><div class="mset-main"><b>隔离沙箱真实删除自检</b><span>只操作程序自建目录 %LOCALAPPDATA%\ShijingCleaner\selftest_sandbox，验证真实文件写入、删除和进程占用跳过；绝不触碰你的文件。</span></div><button class="btn btn-ghost btn-sm" type="button" data-action="run-selftest"' + (state.selftestRunning ? ' disabled' : '') + '>' + icon('tool') + ' 运行真实自检</button></div>' +
        stHtml +
      '</div>';
    }
    return '<div class="modal-backdrop" data-action="modal-backdrop">' +
      '<div class="modal modal-md' + (LIVE ? ' modal-live-settings' : '') + '" role="dialog" aria-modal="true" aria-labelledby="settingsTitle">' +
        '<div class="modal-head">' +
          '<div><h2 id="settingsTitle">设置</h2><p>偏好只影响之后的扫描；涉及删除的安全选项不提供关闭入口。</p></div>' +
          '<button class="modal-close ic-btn" type="button" data-action="close-modal" aria-label="关闭设置">' + icon('close') + '</button>' +
        '</div>' +
        '<div class="modal-body">' +
          '<div class="mset-row"><div class="mset-main"><b>过期下载判定</b><span>下载目录中超过该天数未被打开的文件会归入“过期下载”，默认 90 天。</span></div><div class="seg" role="group" aria-label="过期下载判定天数">' + seg + '</div></div>' +
          '<div class="mset-row"><div class="mset-main"><b>减少界面动效</b><span>关闭过渡与旋转动画，适合对动态效果敏感的场景。</span></div><label class="switch"><input type="checkbox" data-change="setting-motion"' + (state.settings.reduceMotion ? ' checked' : '') + ' aria-label="减少界面动效"><span class="switch-track"><span class="switch-knob"></span></span></label></div>' +
          '<div class="mset-safety">' + icon('shield') + '<span>' + (LIVE ? '本机实时模式：扫描真实读取本机目录；主清理流程为安全演练（不删除真实文件）。白名单、AI 关键数据与系统关键目录在扫描阶段强制锁定。' : '清理前始终预览并确认、中高风险默认不勾选、白名单与 14 个系统关键目录永不触碰、占用文件绝不强删——这些安全原则不提供关闭入口。') + '</span></div>' +
          liveBlock +
          '<div class="mset-reset"><div><b>重置演示数据</b><span>恢复首次打开时的扫描结果、清理记录与保护规则。本次会话中新生成的报告和改动会丢失。</span></div><button class="btn btn-ghost btn-sm" type="button" data-action="reset-demo">' + icon('refresh') + ' 重置演示</button></div>' +
        '</div>' +
        '<div class="modal-foot settings-foot"><span>拾净 1.0 · 所有扫描与数据均只在本机处理</span><div class="settings-foot-btns">' + (LIVE ? '<button class="btn btn-ghost btn-sm" type="button" data-action="quit-app">' + icon('close') + ' 退出拾净</button>' : '') + '<button class="btn btn-primary" type="button" data-action="close-modal">完成</button></div></div>' +
      '</div>' +
    '</div>';
  }

  function renderPreviewModal() {
    var scope = state.previewScope;
    var eligible = scopeEligible(scope);
    var selected = eligible.filter(function (i) { return i.selected; });
    var planMB = sum(selected, 'sizeMB');
    var files = sum(selected, 'files');
    var parts = sizeParts(planMB, 2);
    var r = riskTotals(selected);
    var riskOrder = ['low', 'medium', 'high'];
    var groupMeta = {
      low: { title: '低风险 · 推荐清理', desc: '可自动重建，不影响个人数据', dot: '#3E9E80' },
      medium: { title: '中风险 · 请逐项确认', desc: '可能仍有保留价值，默认不勾选', dot: '#D08C27' },
      high: { title: '高风险 · 默认不选，需额外确认', desc: '清理后无法恢复，可能需要重新下载', dot: '#C85543' }
    };

    var groupsHtml = '';
    riskOrder.forEach(function (rk) {
      var gItems = eligible.filter(function (i) { return i.risk === rk; });
      if (!gItems.length) return;
      var selN = gItems.filter(function (i) { return i.selected; }).length;
      var alertHtml = '';
      if (rk === 'medium' && r.medium > 0) {
        alertHtml = '<div class="pv-alert warn">' + icon('alert') + '<span>已勾选 ' + fmtSize(r.medium) + ' 中风险内容：请确认回收站、更新缓存或长期未用的文件确实可以清理。</span></div>';
      } else if (rk === 'high' && r.high > 0) {
        alertHtml = '<div class="pv-alert danger">' + icon('alert') + '<span>已勾选 ' + fmtSize(r.high) + ' 高风险内容：包括本地模型权重、旧版本缓存或下载目录文件，清理后无法恢复，需要重新下载。</span></div>';
      }
      var rows = gItems.map(function (it) {
        return '<label class="pv-row' + (it.selected ? ' is-selected' : '') + '">' +
          '<span class="cb"><input type="checkbox" data-change="modal-item" data-id="' + it.id + '"' + (it.selected ? ' checked' : '') + ' aria-label="选择 ' + esc(it.name) + '"><span class="cb-box">' + icon('check') + '<span class="cb-dash"></span></span></span>' +
          '<div class="pv-row-main">' +
            '<div class="pv-row-title"><span class="pv-row-name">' + esc(it.name) + '</span><span class="pv-row-cat">' + catById(it.cat).name + '</span></div>' +
            '<div class="pv-row-why"><span class="mono">' + esc(it.path) + '</span> · ' + esc(reasonOf(it)) + '</div>' +
          '</div>' +
          '<div class="pv-row-size">' + fmtSize(it.sizeMB) + (it.lockedMB ? '<small>' + fmtSize(it.lockedMB) + ' 将被跳过</small>' : '') + '</div>' +
        '</label>';
      }).join('');
      groupsHtml += '<div class="pv-group" data-risk="' + rk + '">' +
        '<div class="pv-group-head"><span class="pv-gdot" style="background:' + groupMeta[rk].dot + '"></span><span class="pv-gtitle">' + groupMeta[rk].title + '</span><span class="pv-gdesc">' + groupMeta[rk].desc + '</span><span class="pv-gcount">已选 <b>' + selN + '</b> / ' + gItems.length + '</span></div>' +
        alertHtml +
        '<div class="pv-list">' + rows + '</div>' +
      '</div>';
    });

    if (!groupsHtml) {
      groupsHtml = '<div class="pv-empty">' + icon('leaf') + '<b>当前没有可清理的项目</b><span>关闭预览后重新选择要清理的内容。</span></div>';
    }

    var needHigh = r.high > 0;
    var canConfirm = planMB > 0 && state.modalAck && (!needHigh || state.modalHighAck);
    var summary = '<div class="pv-summary" aria-live="polite">' +
      '<div class="pv-sum-main"><span class="num">' + parts.num + '</span><span class="unit">' + parts.unit + '</span></div>' +
      '<div class="pv-sum-meta"><div class="lbl">预计释放 · 已选 ' + selected.length + ' 组 · ' + fmtNum(files) + ' 个文件</div><div class="val">' + (scope === 'ai' ? '范围：仅 AI 工具缓存' : '范围：全部已选项目') + '</div></div>' +
      '<div class="pv-risk-chips">' +
        '<span class="pv-chip"><i style="background:#3E9E80"></i>低 <b>' + fmtSize(r.low) + '</b></span>' +
        '<span class="pv-chip"><i style="background:#D08C27"></i>中 <b>' + fmtSize(r.medium) + '</b></span>' +
        '<span class="pv-chip"><i style="background:#C85543"></i>高 <b>' + fmtSize(r.high) + '</b></span>' +
      '</div>' +
    '</div>';

    var ackHtml = '<label class="pv-ack"><span class="cb"><input type="checkbox" data-change="modal-ack"' + (state.modalAck ? ' checked' : '') + ' aria-label="确认已核对清单"><span class="cb-box">' + icon('check') + '</span></span><span>我已核对以上清单，知晓选中内容清理后无法恢复。</span></label>' +
      (needHigh ? '<label class="pv-ack danger"><span class="cb"><input type="checkbox" data-change="modal-high-ack"' + (state.modalHighAck ? ' checked' : '') + ' aria-label="确认清理高风险项"><span class="cb-box">' + icon('check') + '</span></span><span>我确认清理高风险项（' + fmtSize(r.high) + '）：其中的模型权重、旧版本缓存或下载文件可能仍有保留价值，且无法恢复。</span></label>' : '');

    var confirmLabel = planMB > 0 ? ((needHigh ? '确认清理（含高风险）' : '确认清理') + ' · ' + fmtSize(planMB)) : '请先勾选项目';

    return '<div class="modal-backdrop" data-action="modal-backdrop">' +
      '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="previewTitle">' +
        '<div class="modal-head">' +
          '<div><h2 id="previewTitle">清理前预览' + (scope === 'ai' ? ' · AI 工具缓存' : '') + '</h2><p>请逐项核对。取消勾选即可把项目移出本次清理，未勾选的内容不会被触碰；修改勾选后需要重新确认。</p></div>' +
          '<button class="modal-close ic-btn" type="button" data-action="close-modal" aria-label="关闭预览">' + icon('close') + '</button>' +
        '</div>' +
        '<div class="modal-body" id="pvList">' +
          summary +
          '<div class="pv-note">' + icon('info') + ' 回收站内容清空后无法恢复；模型权重与下载文件删除后需要重新获取；其余缓存会在再次使用时自动重建。</div>' +
          (LIVE ? '<div class="pv-live-note">' + icon('shield') + ' 安全演练模式：本程序绝不删除磁盘上的真实文件。确认后将按真实文件归属与占用状态测算释放空间并生成报告，用于完整验证清理流程。</div>' : '') +
          groupsHtml +
        '</div>' +
        '<div class="modal-foot">' +
          '<div class="pv-foot-top">' + ackHtml + '</div>' +
          '<div class="pv-foot-actions">' +
            '<div class="pv-foot-note">下一步才会开始清理；被占用的文件会自动跳过并写入报告。</div>' +
            '<div class="pv-action-btns">' +
              '<button class="btn btn-ghost" type="button" data-action="close-modal">再想想</button>' +
              '<button class="btn btn-lg ' + (needHigh ? 'btn-danger' : 'btn-primary') + '" type="button" data-action="confirm-clean"' + (canConfirm ? '' : ' disabled') + '>' + confirmLabel + '</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function renderCleaningModal() {
    var c = state.cleaning;
    if (!c) return '';
    var first = c.items[0];
    var isAi = c.scope === 'ai';
    var steps = c.steps.map(function (s, i) {
      return '<div class="clean-step' + (i === 0 ? ' active' : '') + '" data-step="' + i + '"><span class="dot"></span><span class="cs-name">' + s.name + ' · ' + fmtSize(s.mb) + '</span></div>';
    }).join('');
    return '<div class="modal-backdrop">' +
      '<div class="modal modal-clean" role="dialog" aria-modal="true" aria-labelledby="cleanTitle">' +
        '<div class="modal-head"><div><h2 id="cleanTitle">正在清理</h2><p>' + (isAi ? '仅处理 AI 工具缓存，其他已选项目保持不变。' : '正在按预览清单逐项清理，被占用的文件会自动跳过。') + '</p></div></div>' +
        '<div class="clean-body">' +
          '<div class="clean-visual">' +
            '<svg viewBox="0 0 160 160" aria-hidden="true"><defs><linearGradient id="cleanGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + (isAi ? '#8771EA' : '#6BC5A8') + '"/><stop offset="1" stop-color="' + (isAi ? '#5A45C4' : '#0F6B54') + '"/></linearGradient></defs><circle class="clean-ring-bg" cx="80" cy="80" r="70"/><circle class="clean-ring-fg" id="cleanRing" cx="80" cy="80" r="70"/></svg>' +
            '<div class="clean-core"><span class="clean-pct" id="cleanPct">0%</span><span class="clean-unit">清理中</span></div>' +
          '</div>' +
          '<div class="clean-title">正在释放空间…</div>' +
          '<div class="clean-sub">已释放 <b id="cleanFreed">0 MB</b> / ' + fmtSize(c.plannedMB) + ' · 共 ' + c.items.length + ' 组</div>' +
          '<div class="clean-now"><div class="n1" id="cleanNowName">' + catById(first.cat).name + ' · ' + esc(first.name) + '</div><div class="n2"><span id="cleanNowIdx">第 1 / ' + c.items.length + ' 组</span><span><b id="cleanNowSize">' + fmtSize(first.sizeMB) + '</b></span></div></div>' +
          '<div class="clean-steps">' + steps + '</div>' +
          '<div class="clean-safe">' + icon('shield') + ' 不会强制结束进程；被占用的文件将自动跳过并写入报告</div>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function renderRiskModal() {
    return '<div class="modal-backdrop" data-action="modal-backdrop">' +
      '<div class="modal modal-md" role="dialog" aria-modal="true" aria-labelledby="riskTitle">' +
        '<div class="modal-head">' +
          '<div><h2 id="riskTitle">风险等级与安全说明</h2><p>拾净用三个风险等级决定默认勾选与确认强度。等级越高，需要你确认得越明确。</p></div>' +
          '<button class="modal-close ic-btn" type="button" data-action="close-modal" aria-label="关闭安全说明">' + icon('close') + '</button>' +
        '</div>' +
        '<div class="modal-body">' +
          '<div class="risk-list">' +
            '<div class="risk-item low"><span class="ri-mark">' + icon('check') + '</span><div class="ri-main"><b>低风险 · 推荐清理 <span class="risk-badge low">默认勾选</span></b><p>可自动重建的临时文件、缓存与日志，不包含个人文档、对话记录、密钥或登录状态。</p></div></div>' +
            '<div class="risk-item medium"><span class="ri-mark">' + icon('alert') + '</span><div class="ri-main"><b>中风险 · 逐项确认 <span class="risk-badge medium">默认不选</span></b><p>可能仍有价值的内容，例如回收站、Windows 更新缓存、未完成的模型下载或长期未用的文件。</p></div></div>' +
            '<div class="risk-item high"><span class="ri-mark">' + icon('alert') + '</span><div class="ri-main"><b>高风险 · 额外确认 <span class="risk-badge high">默认不选</span></b><p>位于下载目录、属于旧版本模型权重，或涉及 AI 生成内容；清理后无法恢复，可能需要重新下载数 GB 数据。</p></div></div>' +
          '</div>' +
          '<div class="safety-rules"><h3>四道安全防线</h3><ul>' +
            '<li>' + icon('check') + '<span>白名单、AI 关键数据、浏览器隐私与 14 个系统关键目录在扫描阶段就被锁定，不进入清理清单。</span></li>' +
            '<li>' + icon('check') + '<span>默认只勾选低风险项；中风险需手动勾选，高风险还需要在预览中额外确认。</span></li>' +
            '<li>' + icon('check') + '<span>清理前必须经过预览并勾选确认；未确认前不会删除任何文件。</span></li>' +
            '<li>' + icon('check') + '<span>被占用的文件自动跳过，不强制结束进程；每次清理都会生成可导出的结果报告。</span></li>' +
          '</ul></div>' +
          '<div class="risk-foot"><button class="btn btn-ghost" type="button" data-action="close-modal">我知道了</button></div>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function renderAddRuleModal() {
    var type = state.newRuleType;
    var m = RULE_TYPE_META[type] || RULE_TYPE_META.folder;
    var opts = [
      { value: 'folder', icon: 'folder', name: '文件夹', desc: '按目录保护' },
      { value: 'keyword', icon: 'tag', name: '关键词', desc: '按文件名匹配' },
      { value: 'ext', icon: 'file', name: '扩展名', desc: '按类型保护' }
    ].map(function (o) {
      return '<label class="type-opt"><input type="radio" name="ruleType" value="' + o.value + '" data-change="add-rule-type"' + (type === o.value ? ' checked' : '') + '><span class="to-box">' + icon(o.icon) + '<span><b>' + o.name + '</b><small>' + o.desc + '</small></span></span></label>';
    }).join('');

    return '<div class="modal-backdrop" data-action="modal-backdrop">' +
      '<div class="modal modal-md" role="dialog" aria-modal="true" aria-labelledby="addRuleTitle">' +
        '<div class="modal-head">' +
          '<div><h2 id="addRuleTitle">添加保护规则</h2><p>命中规则的文件会在扫描阶段被锁定，优先级高于任何清理类别。</p></div>' +
          '<button class="modal-close ic-btn" type="button" data-action="close-modal" aria-label="关闭添加规则">' + icon('close') + '</button>' +
        '</div>' +
        '<div class="modal-body">' +
          '<form id="ruleForm" novalidate autocomplete="off">' +
            '<div class="form-field"><span class="form-label">规则类型</span><div class="type-grid">' + opts + '</div></div>' +
            '<div class="form-field">' +
              '<label class="form-label" for="ruleValue" id="ruleValueLabel">' + m.label + '</label>' +
              '<input class="text-input" id="ruleValue" type="text" placeholder="' + esc(m.ph) + '" spellcheck="false" aria-describedby="ruleHint ruleError">' +
              '<div class="form-hint" id="ruleHint">' + m.hint + '</div>' +
              '<div class="form-error" id="ruleError" hidden>' + icon('alert') + '<span></span></div>' +
            '</div>' +
            '<div class="form-field">' +
              '<label class="form-label" for="ruleNote">备注 <span style="font-weight:400;color:var(--faint)">（可选）</span></label>' +
              '<input class="text-input" id="ruleNote" type="text" maxlength="40" placeholder="例如：论文与实验数据" spellcheck="false">' +
            '</div>' +
            '<div class="modal-form-foot">' +
              '<button class="btn btn-ghost" type="button" data-action="close-modal">取消</button>' +
              '<button class="btn btn-violet" type="submit">' + icon('check') + ' 保存规则</button>' +
            '</div>' +
          '</form>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function renderResetModal() {
    return '<div class="modal-backdrop" data-action="modal-backdrop">' +
      '<div class="modal modal-sm" role="dialog" aria-modal="true" aria-labelledby="resetTitle">' +
        '<div class="modal-head">' +
          '<div><h2 id="resetTitle">重置演示数据？</h2></div>' +
          '<button class="modal-close ic-btn" type="button" data-action="close-modal" aria-label="关闭">' + icon('close') + '</button>' +
        '</div>' +
        '<div class="confirm-body">' +
          '<p class="confirm-text">页面将恢复到首次打开时的扫描结果、清理记录与保护规则。<b>本次会话中新生成的报告和改动会丢失。</b></p>' +
          '<div class="confirm-actions">' +
            '<button class="btn btn-ghost" type="button" data-action="close-modal">取消</button>' +
            '<button class="btn btn-danger-soft" type="button" data-action="confirm-reset">' + icon('refresh') + ' 重置演示</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  /* ---------- Toast ---------- */
  function showToast(text, opts) {
    opts = opts || {};
    var root = document.getElementById('toast-root');
    if (!root) return;
    if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
    root.innerHTML = '<div class="toast" role="status"><span class="t-ic">' + icon(opts.icon || 'check') + '</span><span class="t-text">' + text + '</span>' +
      (opts.action ? '<button type="button" data-action="' + opts.action + '">' + esc(opts.label || '撤销') + '</button>' : '') + '</div>';
    toastTimer = setTimeout(function () {
      root.innerHTML = '';
      toastTimer = null;
    }, opts.duration || 3200);
  }
  function hideToast() {
    if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
    var root = document.getElementById('toast-root');
    if (root) root.innerHTML = '';
  }

  /* ---------- 交互动作 ---------- */
  function openDrawer(kind) {
    if (kind !== 'protect' && kind !== 'history') return;
    if (state.scanning) return;
    state.drawer = kind;
    state.modal = null;
    state.modalAck = false;
    state.modalHighAck = false;
    state._drawerScrollReset = true;
    render();
  }

  function closeDrawer() {
    if (!state.drawer) return;
    state.drawer = null;
    state._drawerScrollReset = true;
    render();
  }

  function setTab(tab) {
    if (state.scanning) return;
    if (tab !== 'list' && tab !== 'files' && tab !== 'rules') tab = 'list';
    state.view = 'clean';
    state.currentReport = null;
    state.tab = tab;
    state.modal = null;
    state.drawer = null;
    state.modalAck = false;
    state.modalHighAck = false;
    if (tab === 'files') {
      state.fileRule = null;
      state.filesPage = 1;
      state._fileScrollReset = true;
    }
    render(true);
    if (LIVE && tab === 'files') fetchLiveFiles();
  }

  /* 兼容旧入口：所有功能收拢到同一页 */
  function navigate(view) {
    if (view === 'protect') return openDrawer('protect');
    if (view === 'history') return openDrawer('history');
    if (view === 'settings') { state.modal = { type: 'settings' }; render(); return; }
    if (view === 'files' || view === 'rules') return setTab(view);
    return setTab('list');
  }

  function openFilesForRule(ruleId) {
    if (!RULE_MAP[ruleId]) return;
    if (state.scanning) {
      if (state.scanTimer) { clearInterval(state.scanTimer); state.scanTimer = null; }
      state.scanning = false;
    }
    state.currentReport = null;
    state.view = 'clean';
    state.tab = 'files';
    state.drawer = null;
    state.fileRule = ruleId;
    state.fileFilter = 'all';
    state.fileCat = 'all';
    state.fileQuery = '';
    state.filesPage = 1;
    state._fileScrollReset = true;
    state.modal = null;
    render(true);
    if (LIVE) fetchLiveFiles();
  }

  function toggleExpand(id) {
    if (state.expanded.has(id)) state.expanded.delete(id);
    else state.expanded.add(id);
    render();
  }

  function jumpToCat(id) {
    state.view = 'clean';
    state.tab = 'list';
    state.currentReport = null;
    state.catFilter = 'all';
    state.expanded.add(id);
    state.scanning = false;
    render();
    setTimeout(function () {
      var el = document.getElementById('cat-' + id);
      if (el) el.scrollIntoView({ behavior: state.settings.reduceMotion ? 'auto' : 'smooth', block: 'start' });
    }, 40);
  }

  function toggleExpandAll() {
    var data = visibleCategories();
    var target = data.visible.filter(function (c) { return c.eligible.length > 0; });
    var allOpen = target.length > 0 && target.every(function (c) { return state.expanded.has(c.cat.id); });
    target.forEach(function (c) {
      if (allOpen) state.expanded.delete(c.cat.id);
      else state.expanded.add(c.cat.id);
    });
    render();
  }

  function openPreview(scope) {
    scope = scope === 'ai' ? 'ai' : 'all';
    if (!scopeSelected(scope).length) return;
    state.previewScope = scope;
    state.previewReturnTab = state.tab || 'list';
    state.modal = { type: 'preview' };
    state.modalAck = false;
    state.modalHighAck = false;
    render();
  }

  function closeModal() {
    if (!state.modal || state.modal.type === 'cleaning') return;
    state.modal = null;
    state.modalAck = false;
    state.modalHighAck = false;
    state.newRuleType = 'folder';
    render();
  }

  function startCleaning() {
    if (state.scanning) return;
    var scope = state.previewScope;
    var selected = scopeSelected(scope);
    if (!selected.length) return;
    if (!state.modalAck) return;
    var hasHigh = selected.some(function (i) { return i.risk === 'high'; });
    if (hasHigh && !state.modalHighAck) return;

    var items = selected.slice();
    var livePromise = null;
    if (LIVE) {
      livePromise = apiPost('/api/clean', { ids: items.map(function (i) { return i.id; }) });
    }
    var steps = [];
    CATEGORIES.forEach(function (cat) {
      var its = items.filter(function (i) { return i.cat === cat.id; });
      if (its.length) steps.push({ catId: cat.id, name: cat.name, mb: sum(its, 'sizeMB') });
    });
    var plannedMB = sum(items, 'sizeMB');
    var duration = LIVE ? 2400 : Math.max(2400, Math.min(4200, 2100 + items.length * 120));
    state.cleaning = {
      scope: scope, items: items, steps: steps, plannedMB: plannedMB,
      startedAt: performance.now(), duration: duration, returnToTab: state.previewReturnTab || state.tab || 'list', timer: null,
      livePromise: livePromise
    };
    state.modal = { type: 'cleaning' };
    state.modalAck = false;
    state.modalHighAck = false;
    render();
    state.cleaning.timer = setInterval(tickCleaning, 50);
  }

  function updateCleaningDOM(p) {
    var c = state.cleaning;
    if (!c) return;
    var ring = document.getElementById('cleanRing');
    if (ring) ring.style.strokeDashoffset = String(439.82 * (1 - p));
    var pct = document.getElementById('cleanPct');
    if (pct) pct.textContent = Math.round(p * 100) + '%';
    var freed = document.getElementById('cleanFreed');
    if (freed) freed.textContent = fmtSize(c.plannedMB * p);

    var target = c.plannedMB * p;
    var acc = 0, idx = c.items.length - 1, stepIdx = 0;
    for (var i = 0; i < c.items.length; i++) {
      if (p >= 1 || acc + c.items[i].sizeMB > target) { idx = i; break; }
      acc += c.items[i].sizeMB;
    }
    var cur = c.items[idx] || c.items[c.items.length - 1];
    var nameEl = document.getElementById('cleanNowName');
    if (nameEl) nameEl.textContent = catById(cur.cat).name + ' · ' + cur.name;
    var idxEl = document.getElementById('cleanNowIdx');
    if (idxEl) idxEl.textContent = '第 ' + (idx + 1) + ' / ' + c.items.length + ' 组';
    var sizeEl = document.getElementById('cleanNowSize');
    if (sizeEl) sizeEl.textContent = fmtSize(cur.sizeMB);

    var stepAcc = 0;
    stepIdx = 0;
    for (var s = 0; s < c.steps.length; s++) {
      if (p * c.plannedMB >= stepAcc + c.steps[s].mb) stepIdx = Math.min(c.steps.length - 1, s + 1);
      stepAcc += c.steps[s].mb;
    }
    if (p >= 1) stepIdx = c.steps.length - 1;
    var stepEls = document.querySelectorAll('.clean-step');
    for (var j = 0; j < stepEls.length; j++) {
      var k = Number(stepEls[j].dataset.step);
      stepEls[j].classList.toggle('done', k < stepIdx || p >= 1);
      stepEls[j].classList.toggle('active', k === stepIdx && p < 1);
    }
  }

  function tickCleaning() {
    var c = state.cleaning;
    if (!c) return;
    var p = Math.min(1, (performance.now() - c.startedAt) / c.duration);
    updateCleaningDOM(p);
    if (p >= 1) {
      if (c.timer) { clearInterval(c.timer); c.timer = null; }
      finishCleaning();
    }
  }

  function finishCleaning() {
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
    }
    var endedAt = new Date();
    var elapsed = Math.max(1500, performance.now() - c.startedAt);
    var rows = [];
    var removeIds = {};
    var skipReason = '';

    c.items.forEach(function (it) {
      var skipMB = it.lockedMB || 0;
      var skipFiles = it.lockedFiles || 0;
      var freedMB = Math.max(0, it.sizeMB - skipMB);
      rows.push({
        name: it.name, cat: it.cat, risk: it.risk, plannedMB: it.sizeMB, freedMB: freedMB,
        skippedMB: skipMB, skippedFiles: skipFiles, files: it.files,
        status: skipMB > 0 ? (freedMB > 0 ? 'partial' : 'skipped') : 'cleaned'
      });
      if (skipMB > 0) {
        if (it.lockedReason) skipReason = it.lockedReason;
        it.sizeMB = skipMB;
        it.files = skipFiles;
        it.locked = true;
        it.lockedMB = 0;
        it.selected = false;
      } else {
        removeIds[it.id] = true;
      }
    });

    state.items = state.items.filter(function (it) { return !removeIds[it.id]; });

    var cats = aggregateCategories(rows);
    var freedMB = sum(rows, 'freedMB');
    var skippedMB = sum(rows, 'skippedMB');
    var skippedFiles = sum(rows, 'skippedFiles');
    var cleanedFiles = 0;
    rows.forEach(function (r) { cleanedFiles += Math.max(0, r.files - r.skippedFiles); });
    var prot = protectedItems();
    var allAi = rows.every(function (r) { return r.cat === 'ai'; });

    var report = {
      id: 'r-' + Date.now(),
      no: makeReportNo(endedAt),
      createdAt: endedAt,
      title: allAi ? 'AI 工具缓存清理' : '常规清理',
      plannedMB: c.plannedMB,
      freedMB: freedMB,
      skippedMB: skippedMB,
      skippedFiles: skippedFiles,
      cleanedFiles: cleanedFiles,
      groups: rows.length,
      durationSec: Math.max(2, Math.round(elapsed / 1000)),
      categories: cats,
      rows: rows,
      protectedCount: prot.length,
      protectedMB: sum(prot, 'sizeMB'),
      protectedList: prot.map(function (p) { return { name: p.name, sizeMB: p.sizeMB }; }),
      skipReason: skipReason
    };

    state.diskRemainingGB = Math.min(256, Math.round((state.diskRemainingGB + freedMB / 1024) * 100) / 100);
    state.reports.unshift(report);
    state.currentReport = report;
    state.reportReturnTab = c.returnToTab || 'list';
    state.lastCleanReportId = report.id;
    state.view = 'report';
    state.drawer = null;
    state.cleaning = null;
    state.modal = null;
    state.modalAck = false;
    state.modalHighAck = false;
    state.previewScope = 'all';
    state.catFilter = 'all';
    render(true);
  }

  function leaveReport() {
    var to = state.reportReturnTab || 'list';
    if (to !== 'files' && to !== 'rules') to = 'list';
    state.currentReport = null;
    state.view = 'clean';
    state.tab = to;
    state.drawer = null;
    state.modal = null;
    state.previewScope = 'all';
    render(true);
  }

  function openReport(id) {
    var rep = null;
    for (var i = 0; i < state.reports.length; i++) if (state.reports[i].id === id) rep = state.reports[i];
    if (!rep) return;
    if (state.scanning) {
      if (state.scanTimer) { clearInterval(state.scanTimer); state.scanTimer = null; }
      state.scanning = false;
    }
    if (state.view === 'clean') state.reportReturnTab = state.tab || 'list';
    state.currentReport = rep;
    state.view = 'report';
    state.drawer = null;
    state.modal = null;
    state.previewScope = 'all';
    render(true);
  }

  function exportReport() {
    var r = state.currentReport;
    if (!r) return;
    var nl = '\r\n';
    var lines = [];
    lines.push('拾净 · 清理结果报告');
    lines.push('========================================');
    lines.push('报告编号：' + r.no);
    lines.push('清理类型：' + r.title);
    lines.push('清理时间：' + fmtFull(r.createdAt));
    lines.push('清理用时：' + r.durationSec + ' 秒');
    lines.push('');
    lines.push('【释放概览】');
    lines.push('预计释放：' + fmtSize(r.plannedMB));
    lines.push('实际释放：' + fmtSize(r.freedMB));
    lines.push('清理项目：' + r.groups + ' 组 / ' + fmtNum(r.cleanedFiles) + ' 个文件');
    lines.push('跳过文件：' + r.skippedFiles + ' 个' + (r.skippedMB ? ' / ' + fmtSize(r.skippedMB) : ''));
    lines.push('受保护数据：' + r.protectedCount + ' 项 / ' + fmtSize(r.protectedMB));
    lines.push('');
    lines.push('【分类明细】');
    r.categories.forEach(function (c) {
      lines.push('- ' + catById(c.cat).name + '：' + fmtSize(c.freedMB) + '（' + c.groups + ' 组，' + fmtNum(c.files) + ' 个文件）');
    });
    lines.push('');
    lines.push('【逐项结果】');
    r.rows.forEach(function (row) {
      var tag = row.status === 'partial' ? '部分清理' : (row.status === 'skipped' ? '已跳过' : '已清理');
      var extra = row.skippedMB > 0 ? '，跳过 ' + row.skippedFiles + ' 个文件 / ' + fmtSize(row.skippedMB) : '';
      lines.push('[' + tag + '] ' + catById(row.cat).name + ' / ' + row.name + '：' + fmtSize(row.freedMB) + extra);
    });
    lines.push('');
    lines.push('【安全守护】');
    lines.push('- 白名单与内置保护：' + r.protectedCount + ' 项 / ' + fmtSize(r.protectedMB) + '，未触碰');
    if (r.protectedList && r.protectedList.length) {
      r.protectedList.forEach(function (p) { lines.push('  · ' + p.name + '（' + fmtSize(p.sizeMB) + '）'); });
    }
    lines.push('- 占用或正在写入的文件：' + r.skippedFiles + ' 个' + (r.skippedMB ? ' / ' + fmtSize(r.skippedMB) : '') + '，已安全跳过' + (r.skipReason ? '（' + r.skipReason + '）' : ''));
    lines.push('- 系统关键目录：0 次触碰');
    lines.push('- 清理失败：0 项');
    lines.push('');
    if (r.simulated) {
      lines.push('【模式说明】本次为安全演练：未删除磁盘上的任何真实文件，所有数字均为基于真实扫描的精确测算。');
    }
    lines.push('本报告由拾净在本机生成，不会上传任何路径或文件名。');

    var blob = new Blob(['\ufeff' + lines.join(nl)], { type: 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = '拾净清理报告_' + r.no + '.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1200);
    showToast('报告已导出为文本文件', { icon: 'download' });
  }

  /* ---------- 保护规则 ---------- */
  function openAddRule() {
    state.modal = { type: 'addRule' };
    state.newRuleType = 'folder';
    render();
    setTimeout(function () {
      var v = document.getElementById('ruleValue');
      if (v) v.focus();
    }, 40);
  }

  function updateRuleFormHints() {
    var m = RULE_TYPE_META[state.newRuleType] || RULE_TYPE_META.folder;
    var label = document.getElementById('ruleValueLabel');
    var input = document.getElementById('ruleValue');
    var hint = document.getElementById('ruleHint');
    var err = document.getElementById('ruleError');
    if (label) label.textContent = m.label;
    if (input) {
      input.placeholder = m.ph;
      input.classList.remove('invalid');
      input.value = '';
    }
    if (hint) hint.textContent = m.hint;
    if (err) err.hidden = true;
  }

  function showRuleError(msg) {
    var err = document.getElementById('ruleError');
    var input = document.getElementById('ruleValue');
    if (err) {
      err.hidden = false;
      var span = err.querySelector('span');
      if (span) span.textContent = msg;
    }
    if (input) {
      input.classList.add('invalid');
      input.focus();
    }
  }

  function normalizeRule(type, raw) {
    var v = String(raw == null ? '' : raw).trim();
    if (!v) return { error: type === 'folder' ? '请输入文件夹路径。' : (type === 'keyword' ? '请输入关键词。' : '请输入扩展名，例如 .psd。') };
    if (type === 'folder') {
      if (!/^[A-Za-z]:\\/.test(v) && !/^\\/.test(v)) return { error: '请输入完整路径，例如 D:\\Work\\客户资料。' };
      if (/[*?"<>|]/.test(v)) return { error: '文件夹路径不能包含 * ? " < > | 等通配符。' };
      v = v.replace(/[\\/]+$/, '');
      if (v.length < 4) return { error: '路径太短，请检查后重试。' };
      return { value: v };
    }
    if (type === 'keyword') {
      var core = v.replace(/^\*+|\*+$/g, '').trim();
      if (core.length < 2) return { error: '关键词至少需要 2 个字符。' };
      if (/[\\/:*?"<>|]/.test(core)) return { error: '关键词不能包含路径符号或通配符。' };
      return { value: '*' + core + '*' };
    }
    if (type === 'ext') {
      var parts = v.split(/[,，\s]+/).filter(Boolean);
      if (!parts.length) return { error: '请输入至少一个扩展名，例如 .psd。' };
      var out = [];
      for (var i = 0; i < parts.length; i++) {
        var clean = parts[i].replace(/^\*?\.?/, '').toLowerCase();
        if (!/^[a-z0-9][a-z0-9+_-]{0,9}$/.test(clean)) return { error: '“' + parts[i] + '” 不是有效的扩展名，请使用 .psd 这样的格式。' };
        out.push('*.' + clean);
      }
      var uniq = [];
      out.forEach(function (x) { if (uniq.indexOf(x) === -1) uniq.push(x); });
      return { value: uniq.join(', ') };
    }
    return { error: '未知的规则类型。' };
  }

  function saveRule() {
    var valueEl = document.getElementById('ruleValue');
    var noteEl = document.getElementById('ruleNote');
    if (!valueEl) return;
    var type = state.newRuleType;
    var res = normalizeRule(type, valueEl.value);
    if (res.error) { showRuleError(res.error); return; }
    var dup = state.rules.some(function (r) {
      return !r.builtin && r.type === type && r.value.toLowerCase() === res.value.toLowerCase();
    });
    if (dup) { showRuleError('这条保护规则已经存在，无需重复添加。'); return; }
    var note = noteEl ? noteEl.value.trim().slice(0, 40) : '';
    var rule = {
      id: 'rule-' + Date.now().toString(36),
      builtin: false, type: type, value: res.value, note: note, enabled: true,
      createdAt: fmtDateNumeric(new Date())
    };
    var insertIdx = state.rules.filter(function (r) { return r.builtin; }).length;
    state.rules.splice(insertIdx, 0, rule);
    if (LIVE) {
      apiPost('/api/protect/add', { rule: rule }).then(function (res) {
        if (res && res.ok === false) showToast(res.error || '规则未被接受', { icon: 'alert' });
      });
    }
    state.modal = null;
    state.newRuleType = 'folder';
    render();
    showToast('已添加保护规则「' + esc(rule.value) + '」，将在下次扫描时生效', { icon: 'shield', duration: 3600 });
  }

  function toggleRule(id, enabled) {
    var rule = null;
    for (var i = 0; i < state.rules.length; i++) if (state.rules[i].id === id) rule = state.rules[i];
    if (!rule || rule.builtin) return;
    rule.enabled = !!enabled;
    if (LIVE) apiPost('/api/protect/toggle', { id: id, enabled: !!enabled });
    render();
    showToast((rule.enabled ? '已启用' : '已停用') + '「' + esc(rule.value) + '」，将在下次扫描时生效', { icon: 'shield', duration: 3400 });
  }

  function deleteRule(id) {
    var idx = -1;
    for (var i = 0; i < state.rules.length; i++) if (state.rules[i].id === id && !state.rules[i].builtin) idx = i;
    if (idx < 0) return;
    var rule = state.rules[idx];
    state.rules.splice(idx, 1);
    if (LIVE) apiPost('/api/protect/delete', { id: id });
    state.lastDeletedRule = { rule: rule, idx: idx };
    render();
    showToast('已移除保护规则「' + esc(rule.value) + '」，下次扫描生效', { label: '撤销', action: 'undo-delete-rule', duration: 6000, icon: 'trash' });
  }

  function undoDeleteRule() {
    if (!state.lastDeletedRule) return;
    var d = state.lastDeletedRule;
    state.lastDeletedRule = null;
    var at = Math.min(d.idx, state.rules.length);
    state.rules.splice(at, 0, d.rule);
    if (LIVE) apiPost('/api/protect/add', { rule: d.rule });
    hideToast();
    render();
    showToast('已恢复保护规则「' + esc(d.rule.value) + '」', { icon: 'shield', duration: 2400 });
  }

  /* ---------- 事件委托 ---------- */
  function refocusAfter(action, id) {
    var sel = id ? '[data-change="' + action + '"][data-id="' + id + '"]' : '[data-change="' + action + '"]';
    var el = document.querySelector(sel);
    if (!el && action === 'set-expiry') el = document.querySelector('[data-change="set-expiry"]:checked');
    if (el) el.focus({ preventScroll: true });
  }

  function onClick(e) {
    var el = e.target.closest('[data-action]');
    if (!el) return;
    var action = el.dataset.action;
    if (action === 'modal-backdrop') {
      if (e.target === el) closeModal();
      return;
    }
    if (action === 'drawer-backdrop') {
      if (e.target === el) closeDrawer();
      return;
    }
    switch (action) {
      case 'nav': navigate(el.dataset.view); break;
      case 'set-tab': setTab(el.dataset.tab); break;
      case 'open-protect': openDrawer('protect'); break;
      case 'open-history': openDrawer('history'); break;
      case 'close-drawer': closeDrawer(); break;
      case 'open-settings': state.modal = { type: 'settings' }; state.modalAck = false; state.modalHighAck = false; render(); break;
      case 'rescan': startScan(); break;
      case 'cancel-scan': cancelScan(); break;
      case 'toggle-expand': toggleExpand(el.dataset.id); break;
      case 'jump-cat': jumpToCat(el.dataset.cat); break;
      case 'filter-cat': state.catFilter = el.dataset.filter; render(); break;
      case 'expand-all': toggleExpandAll(); break;
      case 'file-filter': state.fileFilter = el.dataset.filter; state.filesPage = 1; state._fileScrollReset = true; render(); if (LIVE) fetchLiveFiles(); break;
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
        break;
      case 'rule-files': openFilesForRule(el.dataset.rule); break;
      case 'rule-cat': state.ruleCat = el.dataset.cat; render(); break;
      case 'rule-status': state.ruleStatus = el.dataset.status; render(); break;
      case 'rules-reset': state.ruleCat = 'all'; state.ruleStatus = 'all'; state.ruleQuery = ''; render(); break;
      case 'open-preview': openPreview(el.dataset.scope); break;
      case 'open-risk': state.modal = { type: 'risk' }; state.modalAck = false; state.modalHighAck = false; render(); break;
      case 'close-modal': closeModal(); break;
      case 'confirm-clean': startCleaning(); break;
      case 'add-rule': openAddRule(); break;
      case 'delete-rule': deleteRule(el.dataset.id); break;
      case 'undo-delete-rule': undoDeleteRule(); break;
      case 'open-report': openReport(el.dataset.id); break;
      case 'report-back':
      case 'report-done': leaveReport(); break;
      case 'export-report': exportReport(); break;
      case 'reset-demo': state.modal = { type: 'reset' }; state.modalAck = false; render(); break;
      case 'confirm-reset':
        if (LIVE) { apiPost('/api/reset', {}).finally(function () { location.reload(); }); }
        else location.reload();
        break;
      default: break;
    }
  }

  function onChange(e) {
    var el = e.target.closest('[data-change]');
    if (!el) return;
    var action = el.dataset.change;
    var id = el.dataset.id;
    var wasKb = false;
    try { wasKb = el.matches(':focus-visible'); } catch (err) { wasKb = false; }

    switch (action) {
      case 'toggle-item': {
        var it = findItem(id);
        if (!it || !isSelectable(it)) return;
        it.selected = !!el.checked;
        render();
        if (wasKb) refocusAfter(action, id);
        break;
      }
      case 'toggle-cat': {
        var items = scopeEligible('all').filter(function (i) { return i.cat === id; });
        items.forEach(function (i) { i.selected = !!el.checked; });
        render();
        if (wasKb) refocusAfter(action, id);
        break;
      }
      case 'modal-item': {
        var mit = findItem(id);
        if (!mit || !isSelectable(mit)) return;
        mit.selected = !!el.checked;
        state.modalAck = false;
        state.modalHighAck = false;
        render();
        if (wasKb) refocusAfter(action, id);
        break;
      }
      case 'modal-ack': {
        state.modalAck = !!el.checked;
        render();
        if (wasKb) refocusAfter(action);
        break;
      }
      case 'modal-high-ack': {
        state.modalHighAck = !!el.checked;
        render();
        if (wasKb) refocusAfter(action);
        break;
      }
      case 'file-toggle': {
        var fit = findItem(id);
        if (!fit || !isSelectable(fit)) return;
        fit.selected = !!el.checked;
        if (LIVE && state.filesCache && state.filesCache.rows) {
          state.filesCache.rows.forEach(function (r) { if (r.itemId === id) r.selected = fit.selected; });
        }
        var fileId = el.dataset.file;
        render();
        if (wasKb && fileId) {
          var fel = document.querySelector('[data-change="file-toggle"][data-file="' + fileId + '"]');
          if (fel) fel.focus({ preventScroll: true });
        }
        showToast((fit.selected ? '已纳入' : '已移出') + '「' + esc(fit.name) + '」整组 · ' + fmtSize(fit.sizeMB) + (fit.risk === 'high' ? '（高风险，预览时需额外确认）' : ''), { icon: fit.selected ? 'check' : 'info', duration: 2600 });
        break;
      }
      case 'file-cat': state.fileCat = el.value; state.filesPage = 1; state._fileScrollReset = true; render(); if (LIVE) fetchLiveFiles(); break;
      case 'files-page-size': state.filesPageSize = Number(el.value) || 50; state.filesPage = 1; state._fileScrollReset = true; render(); if (LIVE) fetchLiveFiles(); break;
      case 'toggle-rule': {
        toggleRule(id, el.checked);
        if (wasKb) refocusAfter(action, id);
        break;
      }
      case 'set-expiry': {
        var d = Number(el.value);
        if ([30, 60, 90, 180].indexOf(d) === -1) return;
        state.settings.expiryDays = d;
        render();
        if (wasKb) refocusAfter(action);
        showToast('已保存：过期下载按超过 ' + d + ' 天未打开判定', { icon: 'check', duration: 3000 });
        break;
      }
      case 'setting-motion': {
        state.settings.reduceMotion = !!el.checked;
        applyMotionPref();
        render();
        if (wasKb) refocusAfter(action);
        showToast(state.settings.reduceMotion ? '已开启减少动效' : '已关闭减少动效', { icon: 'check', duration: 2400 });
        break;
      }
      case 'add-rule-type': {
        state.newRuleType = el.value;
        updateRuleFormHints();
        break;
      }
      default: break;
    }
  }

  function onSubmit(e) {
    if (e.target && e.target.id === 'ruleForm') {
      e.preventDefault();
      saveRule();
    }
  }

  function onKeyDown(e) {
    if (e.key === 'Enter' && state.modal && state.modal.type === 'addRule' && e.target && (e.target.id === 'ruleValue' || e.target.id === 'ruleNote')) {
      e.preventDefault();
      saveRule();
      return;
    }
    if (e.key !== 'Escape') return;
    if (state.modal) {
      if (state.modal.type === 'cleaning') return;
      e.preventDefault();
      closeModal();
    } else if (state.drawer) {
      e.preventDefault();
      closeDrawer();
    } else if (state.scanning) {
      e.preventDefault();
      cancelScan();
    }
  }

  function handleSearchInput(target) {
    if (!target) return;
    if (target.id === 'fileSearch') {
      state.fileQuery = target.value;
      state.filesPage = 1;
      state._fileScrollReset = true;
      render();
      if (LIVE) {
        if (state._fileSearchTimer) clearTimeout(state._fileSearchTimer);
        state._fileSearchTimer = setTimeout(function () { state._fileSearchTimer = null; fetchLiveFiles(); }, 240);
      }
      var fEl = document.getElementById('fileSearch');
      if (fEl) {
        fEl.focus({ preventScroll: true });
        try { fEl.setSelectionRange(fEl.value.length, fEl.value.length); } catch (err) {}
      }
    } else if (target.id === 'ruleSearch') {
      state.ruleQuery = target.value;
      render();
      var rEl = document.getElementById('ruleSearch');
      if (rEl) {
        rEl.focus({ preventScroll: true });
        try { rEl.setSelectionRange(rEl.value.length, rEl.value.length); } catch (err) {}
      }
    }
  }

  function onInput(e) {
    if (!e.target) return;
    if (e.target.id === 'ruleValue') {
      e.target.classList.remove('invalid');
      var err = document.getElementById('ruleError');
      if (err) err.hidden = true;
      return;
    }
    if (e.target.id === 'fileSearch' || e.target.id === 'ruleSearch') {
      if (state.composingId === e.target.id) return;
      handleSearchInput(e.target);
    }
  }

  /* ---------- 启动 ---------- */
  function init() {
    applyMotionPref();
    document.addEventListener('click', onClick);
    document.addEventListener('change', onChange);
    document.addEventListener('submit', onSubmit);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('input', onInput);
    document.addEventListener('compositionstart', function (e) {
      if (e.target && (e.target.id === 'fileSearch' || e.target.id === 'ruleSearch')) state.composingId = e.target.id;
    });
    document.addEventListener('compositionend', function (e) {
      if (e.target && state.composingId === e.target.id) {
        state.composingId = null;
        handleSearchInput(e.target);
      }
    });
    render(true);
    if (LIVE) {
      apiPost('/api/heartbeat', {}).catch(function () {});
      setInterval(function () {
        if (!state.shuttingDown) apiPost('/api/heartbeat', {}).catch(function () {});
      }, 4000);
      startScan();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

})();
