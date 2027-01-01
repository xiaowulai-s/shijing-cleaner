# -*- coding: utf-8 -*-
"""生成前后端共享的规则库 rulepack.json（82 条清理规则 + AI 工具元数据）。"""
import json, os

rules = []

def R(id, cat, name, owner, target, logic, basis, risk='low', conf='高',
      paths=None, exts=None, nameGlob=None, excludeSub=None, excludeNames=None,
      minAgeDays=0, maxDepth=12, priority=100, tool=None, special=None, ownerType=None):
    if ownerType is None:
        if cat == 'ai': ownerType = 'AI 工具'
        elif cat in ('syscache', 'recycle') or owner.startswith('Windows'): ownerType = '系统'
        elif cat == 'downloads': ownerType = '用户'
        elif cat == 'temp': ownerType = '多应用' if 'Windows' not in owner and 'Office' not in owner else ('系统' if 'Windows' in owner else '应用')
        else: ownerType = '应用'
    r = {
        'id': id, 'cat': cat, 'name': name, 'owner': owner, 'ownerType': ownerType,
        'target': target, 'logic': logic, 'basis': basis, 'confidence': conf, 'risk': risk,
        'priority': priority, 'maxDepth': maxDepth, 'minAgeDays': minAgeDays
    }
    if tool: r['tool'] = tool
    if paths: r['paths'] = paths
    if exts: r['exts'] = exts
    if nameGlob: r['nameGlob'] = nameGlob
    if excludeSub: r['excludeSub'] = excludeSub
    if excludeNames: r['excludeNames'] = excludeNames
    if special: r['special'] = special
    rules.append(r)

# ================= AI 工具（42 条） =================
R('AI-001', 'ai', 'WorkBuddy 界面与资源缓存', 'WorkBuddy', '%APPDATA%\\WorkBuddy\\Cache · CachedData · Code Cache',
  '仅清理 Chromium 界面缓存与代码编译缓存；对话记录、User 存储、Local Storage 与登录状态受保护。', 'Electron 目录签名 + 进程路径', 'low', tool='workbuddy',
  paths=['{APPDATA}/WorkBuddy/Cache', '{APPDATA}/WorkBuddy/CachedData', '{APPDATA}/WorkBuddy/Code Cache', '{APPDATA}/WorkBuddy/GPUCache', '{APPDATA}/WorkBuddy/DawnGraphiteCache', '{APPDATA}/WorkBuddy/DawnWebGPUCache'], priority=210)

R('AI-002', 'ai', 'WorkBuddy 多会话分区缓存', 'WorkBuddy', '%APPDATA%\\WorkBuddy\\Partitions\\*\\Cache',
  '仅匹配各分区下的 Cache / Code Cache / GPUCache；分区内的 Local Storage、IndexedDB 与 Cookie 不触碰。', 'Partitions 目录结构', 'low', tool='workbuddy',
  paths=['{APPDATA}/WorkBuddy/Partitions/*/Cache', '{APPDATA}/WorkBuddy/Partitions/*/Code Cache', '{APPDATA}/WorkBuddy/Partitions/*/GPUCache'], priority=209)

R('AI-003', 'ai', 'WorkBuddy 崩溃报告与运行日志', 'WorkBuddy', '%APPDATA%\\WorkBuddy\\CrashReport · logs',
  '崩溃转储与运行日志不影响会话记录与配置；正在写入的日志会因句柄占用自动跳过。', '日志目录签名 + 文件头', 'low', tool='workbuddy',
  paths=['{APPDATA}/WorkBuddy/CrashReport', '{APPDATA}/WorkBuddy/logs', '{LOCALAPPDATA}/WorkBuddy/logs'], priority=208)

R('AI-004', 'ai', 'WorkBuddy 桌面更新器下载残留', 'WorkBuddy Updater', '%LOCALAPPDATA%\\@genieworkbuddy-desktop-updater',
  '安装完成后遗留的旧版更新安装包，超过 3 天未变动且排除 pending 待安装目录；再次升级会自动重新下载。', 'Electron Updater 目录签名 + 时间戳', 'low', tool='workbuddy',
  paths=['{LOCALAPPDATA}/@genieworkbuddy-desktop-updater'], excludeSub=['\\pending\\'], minAgeDays=3, maxDepth=4, priority=207)

R('AI-005', 'ai', 'opencode 桌面端缓存', 'opencode', '%APPDATA%\\ai.opencode.desktop\\Cache · compile-cache',
  '界面缓存、着色器与编译缓存（compile-cache）重启后自动重建；会话数据库与本地存储不在范围内。', '目录签名 + 应用标识', 'low', tool='opencode',
  paths=['{APPDATA}/ai.opencode.desktop/Cache', '{APPDATA}/ai.opencode.desktop/Code Cache', '{APPDATA}/ai.opencode.desktop/GPUCache', '{APPDATA}/ai.opencode.desktop/DawnGraphiteCache', '{APPDATA}/ai.opencode.desktop/DawnWebGPUCache', '{APPDATA}/ai.opencode.desktop/GrShaderCache', '{APPDATA}/ai.opencode.desktop/ShaderCache', '{APPDATA}/ai.opencode.desktop/compile-cache'], priority=206)

R('AI-006', 'ai', 'opencode 运行日志与崩溃转储', 'opencode', '%USERPROFILE%\\.local\\share\\opencode\\log · Crashpad',
  'opencode 运行日志与桌面端崩溃转储；opencode.db 会话数据库、tool-output 与 repos 均受保护。', '官方日志目录约定', 'low', tool='opencode',
  paths=['{USERPROFILE}/.local/share/opencode/log', '{APPDATA}/ai.opencode.desktop/Crashpad'], priority=205)

R('AI-007', 'ai', 'opencode 可重建运行时组件缓存', 'opencode', '%USERPROFILE%\\.cache\\opencode\\bin',
  'opencode 自动下载的运行时二进制缓存；超过 14 天未使用才纳入，删除后下次需要时会重新下载。', '缓存目录签名 + 时间戳', 'medium', tool='opencode',
  paths=['{USERPROFILE}/.cache/opencode/bin'], minAgeDays=14, maxDepth=4, priority=204)

R('AI-008', 'ai', 'opencode 桌面更新器下载残留', 'opencode Updater', '%LOCALAPPDATA%\\@opencodedesktop-updater',
  '已安装版本遗留的更新安装包，排除 pending 目录且仅处理超过 3 天的文件。', 'Updater 目录签名 + 时间戳', 'low', tool='opencode',
  paths=['{LOCALAPPDATA}/@opencodedesktop-updater'], excludeSub=['\\pending\\'], minAgeDays=3, maxDepth=4, priority=203)

R('AI-009', 'ai', 'ZCode 界面缓存与性能遥测', 'ZCode', '%APPDATA%\\ZCode\\rum-electron-store · Cache',
  '界面缓存与 RUM 性能监控数据可清理；session 目录、登录态与用户配置受保护。', '目录签名 + 文件用途', 'low', tool='zcode',
  paths=['{APPDATA}/ZCode/rum-electron-store', '{APPDATA}/ZCode/Cache', '{APPDATA}/ZCode/Code Cache', '{APPDATA}/ZCode/GPUCache', '{APPDATA}/ZCode/CachedData'], excludeSub=['session'], priority=202)

R('AI-010', 'ai', 'ZCode 桌面更新器下载残留', 'ZCode Updater', '%LOCALAPPDATA%\\@zcodedesktop-updater',
  'ZCode 旧更新安装包缓存，超过 3 天且排除 pending 目录。', 'Updater 目录签名 + 时间戳', 'low', tool='zcode',
  paths=['{LOCALAPPDATA}/@zcodedesktop-updater'], excludeSub=['\\pending\\'], minAgeDays=3, maxDepth=4, priority=201)

R('AI-011', 'ai', 'Trae 界面与扩展包缓存', 'Trae', '%APPDATA%\\Trae\\Cache · CachedExtensionVSIXs',
  '仅清理界面缓存、GPU 缓存与扩展安装包缓存；workspaceStorage、History、ModularData 与 AI 会话数据受保护。', '目录签名（白名单式精确子目录）', 'low', tool='trae',
  paths=['{APPDATA}/Trae/Cache', '{APPDATA}/Trae/Code Cache', '{APPDATA}/Trae/GPUCache', '{APPDATA}/Trae/CachedData', '{APPDATA}/Trae/CachedExtensionVSIXs', '{APPDATA}/Trae/Partitions/*/Cache'], priority=200)

R('AI-012', 'ai', 'Trae 运行日志', 'Trae', '%APPDATA%\\Trae\\logs',
  '编辑器与 AI 插件运行日志；不影响项目文件、对话历史与设置。', '日志目录签名', 'low', tool='trae',
  paths=['{APPDATA}/Trae/logs'], priority=199)

R('AI-013', 'ai', 'Trae CN 界面与扩展包缓存', 'Trae CN', '%APPDATA%\\Trae CN\\Cache · CachedExtensionVSIXs',
  'Trae 国内版界面与扩展包缓存；workspaceStorage 与 History 等用户数据不进入匹配范围。', '目录签名 + 进程路径', 'low', tool='trae',
  paths=['{APPDATA}/Trae CN/Cache', '{APPDATA}/Trae CN/Code Cache', '{APPDATA}/Trae CN/GPUCache', '{APPDATA}/Trae CN/CachedData', '{APPDATA}/Trae CN/CachedExtensionVSIXs', '{APPDATA}/Trae CN/Partitions/*/Cache'], priority=198)

R('AI-014', 'ai', 'TRAE SOLO 日志与界面缓存', 'TRAE SOLO CN', '%APPDATA%\\TRAE SOLO CN\\logs · Cache',
  'TRAE SOLO 的运行日志与界面缓存；Workspaces、IndexedDB 与 Local Storage 受保护。', '目录签名', 'low', tool='trae',
  paths=['{APPDATA}/TRAE SOLO CN/logs', '{APPDATA}/TRAE SOLO CN/Cache', '{APPDATA}/TRAE SOLO CN/Code Cache', '{APPDATA}/TRAE SOLO CN/GPUCache'], priority=197)

R('AI-015', 'ai', 'VS Code 与 Copilot 编译缓存', 'VS Code / Copilot', '%APPDATA%\\Code\\CachedData',
  '扩展宿主与 TypeScript 编译缓存 CachedData，重启编辑器自动重建；workspaceStorage 与 Copilot 对话受保护。', '目录签名 + 扩展缓存结构', 'low', tool='vscode',
  paths=['{APPDATA}/Code/CachedData', '{APPDATA}/Code - Insiders/CachedData'], priority=196)

R('AI-016', 'ai', 'VS Code 界面与 GPU 缓存', 'VS Code / Copilot', '%APPDATA%\\Code\\Cache · Code Cache',
  '界面网络缓存、JS 编译缓存与 GPU 缓存；不清除扩展源码、设置、本地历史（History）与工作区数据。', 'Chromium 缓存目录签名', 'low', tool='vscode',
  paths=['{APPDATA}/Code/Cache', '{APPDATA}/Code/Code Cache', '{APPDATA}/Code/GPUCache', '{APPDATA}/Code/Crashpad', '{APPDATA}/Code - Insiders/Cache', '{APPDATA}/Code - Insiders/Code Cache', '{APPDATA}/Code - Insiders/GPUCache'], priority=195)

R('AI-017', 'ai', 'VS Code 扩展 VSIX 安装包缓存', 'VS Code', '%APPDATA%\\Code\\CachedExtensionVSIXs',
  '扩展市场下载的 VSIX 安装包副本；已安装的扩展不受影响，回退版本时会重新下载。', 'VS Code 缓存命名', 'low', conf='中', tool='vscode',
  paths=['{APPDATA}/Code/CachedExtensionVSIXs', '{APPDATA}/Code - Insiders/CachedExtensionVSIXs'], priority=194)

R('AI-018', 'ai', 'Cursor 扩展与索引缓存', 'Cursor', '%APPDATA%\\Cursor\\CachedData',
  '代码索引编译缓存与扩展宿主缓存；对话历史与工作区存储不在匹配目录内。', '目录签名 + 进程路径', 'low', tool='cursor',
  paths=['{APPDATA}/Cursor/CachedData', '{APPDATA}/Cursor/CachedExtensionVSIXs'], priority=193)

R('AI-019', 'ai', 'Cursor 编辑器缓存', 'Cursor', '%APPDATA%\\Cursor\\Cache · Code Cache',
  '界面资源与 GPU 缓存，可自动重建，不影响登录状态。', '目录签名', 'low', tool='cursor',
  paths=['{APPDATA}/Cursor/Cache', '{APPDATA}/Cursor/Code Cache', '{APPDATA}/Cursor/GPUCache'], priority=192)

R('AI-020', 'ai', 'Claude 桌面端缓存', 'Claude', '%LOCALAPPDATA%\\AnthropicClaude\\Cache',
  '桌面端界面与网页资源缓存；Local Storage、会话记录与登录凭据受保护。', '目录签名 + 应用标识', 'low', tool='claude',
  paths=['{LOCALAPPDATA}/AnthropicClaude/Cache', '{LOCALAPPDATA}/AnthropicClaude/Code Cache', '{LOCALAPPDATA}/AnthropicClaude/GPUCache', '{APPDATA}/Claude/Cache', '{APPDATA}/Claude/Code Cache'], priority=191)

R('AI-021', 'ai', 'ChatGPT 桌面端缓存', 'ChatGPT', '%APPDATA%\\ChatGPT\\Cache',
  '桌面端预加载与界面缓存；不触碰本地会话、Cookie 与账号凭据。', '目录签名 + 应用标识', 'low', tool='chatgpt',
  paths=['{APPDATA}/ChatGPT/Cache', '{APPDATA}/ChatGPT/Code Cache', '{APPDATA}/ChatGPT/GPUCache', '{LOCALAPPDATA}/ChatGPT/Cache'], priority=190)

R('AI-022', 'ai', 'Windsurf 缓存', 'Windsurf', '%APPDATA%\\Windsurf\\Cache · CachedData',
  '与 VS Code 系相同的缓存目录签名；未安装时该规则自然不命中。', '目录签名', 'low', conf='中', tool='windsurf',
  paths=['{APPDATA}/Windsurf/Cache', '{APPDATA}/Windsurf/CachedData', '{APPDATA}/Windsurf/Code Cache'], priority=189)

R('AI-023', 'ai', 'Claude Code CLI 下载缓存', 'Claude Code', '%LOCALAPPDATA%\\claude-cli-nodejs\\Cache',
  'CLI 自动更新下载的压缩包与解压缓存；会话记录（~/.claude/projects）与配置受保护。', '官方 CLI 缓存路径', 'low', tool='claude',
  paths=['{LOCALAPPDATA}/claude-cli-nodejs/Cache'], priority=188)

R('AI-024', 'ai', 'Claude Code 遥测与临时文件', 'Claude Code', '%USERPROFILE%\\.claude\\telemetry · tmp',
  '遥测统计日志与临时文件；projects 对话历史、sessions、backups 与 settings.json 受保护。', '官方目录用途约定', 'low', tool='claude',
  paths=['{USERPROFILE}/.claude/telemetry', '{USERPROFILE}/.claude/tmp'], priority=187)

R('AI-025', 'ai', 'OpenAI Codex 临时与日志目录', 'OpenAI Codex', '%USERPROFILE%\\.codex\\tmp · log',
  '仅匹配 codex 的 tmp 与 log 子目录；auth.json 密钥、config.toml 配置及 *.sqlite 状态数据库受保护。', '目录签名 + 精确子目录', 'low', tool='codex',
  paths=['{USERPROFILE}/.codex/tmp', '{USERPROFILE}/.codex/log'], priority=186)

R('AI-026', 'ai', 'Gemini CLI 与 Antigravity 缓存', 'Gemini / Antigravity', '%USERPROFILE%\\.gemini\\cache · %APPDATA%\\Antigravity\\Cache',
  'Gemini CLI 临时缓存与 Antigravity IDE 界面缓存；登录凭据与项目配置受保护。', '目录签名', 'low', tool='gemini',
  paths=['{USERPROFILE}/.gemini/cache', '{USERPROFILE}/.gemini/tmp', '{APPDATA}/Antigravity/Cache', '{APPDATA}/Antigravity/Code Cache', '{APPDATA}/Antigravity/GPUCache'], priority=185)

R('AI-027', 'ai', 'Antigravity 更新器下载残留', 'Antigravity Updater', '%LOCALAPPDATA%\\antigravity-updater',
  'AI IDE 自动更新器下载的旧安装包，超过 3 天且排除 pending 目录。', 'Updater 目录签名 + 时间戳', 'low', tool='gemini',
  paths=['{LOCALAPPDATA}/antigravity-updater'], excludeSub=['\\pending\\'], minAgeDays=3, maxDepth=4, priority=184)

R('AI-028', 'ai', 'Copilot 与 CodeBuddy 插件日志', 'Copilot / CodeBuddy', '%USERPROFILE%\\.copilot\\logs · .codebuddy\\logs',
  'AI 编程插件运行日志与诊断报告；session-state、installed-plugins 与配置文件受保护。', '日志目录签名', 'low', tool='codebuddy',
  paths=['{USERPROFILE}/.copilot/logs', '{USERPROFILE}/.codebuddy/logs', '{USERPROFILE}/.codebuddy/diagnostics', '{USERPROFILE}/.codebuddycn/logs', '{LOCALAPPDATA}/copilot/cache'], priority=183)

R('AI-029', 'ai', '腾讯元宝桌面端缓存', '腾讯元宝', '%LOCALAPPDATA%\\com.tencent.yuanbao\\EBWebView\\Default\\Cache',
  'WebView2 网页资源与脚本缓存；Cookie、Local Storage 与登录状态受保护。', 'WebView2 目录结构', 'low', tool='yuanbao',
  paths=['{LOCALAPPDATA}/com.tencent.yuanbao/EBWebView/Default/Cache', '{LOCALAPPDATA}/com.tencent.yuanbao/EBWebView/Default/Code Cache', '{LOCALAPPDATA}/com.tencent.yuanbao/EBWebView/GPUCache', '{LOCALAPPDATA}/com.tencent.yuanbao/EBWebView/Default/Service Worker/CacheStorage'], priority=182)

R('AI-030', 'ai', 'TabNine 监控与运行日志', 'TabNine', '%APPDATA%\\TabNine\\monitoring · logs',
  'TabNine 监控指标与运行日志；模型配置与已下载的服务端程序不匹配。', '目录签名', 'low', tool='tabnine',
  paths=['{APPDATA}/TabNine/monitoring', '{APPDATA}/TabNine/logs'], priority=181)

R('AI-031', 'ai', '豆包桌面端缓存', '豆包', '%APPDATA%\\Doubao\\Cache',
  '桌面端界面与资源缓存；账号凭据与会话记录受保护；未安装则不命中。', '应用缓存目录签名', 'low', conf='中', tool='doubao',
  paths=['{APPDATA}/Doubao/Cache', '{APPDATA}/Doubao/Code Cache', '{LOCALAPPDATA}/Doubao/User Data/Default/Cache'], priority=180)

R('AI-032', 'ai', 'Kimi / 通义灵码 / Qoder 缓存', 'Kimi / 通义 / Qoder', '%APPDATA%\\Kimi\\Cache · .lingma\\cache',
  '国产 AI 客户端与 IDE 插件缓存目录；未安装时对应路径不命中，命中项仅含缓存。', '应用缓存目录签名', 'low', conf='中', tool='kimi',
  paths=['{APPDATA}/Kimi/Cache', '{APPDATA}/kimi-desktop/Cache', '{APPDATA}/Qoder/Cache', '{APPDATA}/Qoder/CachedData', '{USERPROFILE}/.lingma/cache', '{USERPROFILE}/.qoder/cache'], priority=179)

R('AI-033', 'ai', 'ComfyUI 临时预览与中间图', 'ComfyUI', 'ComfyUI\\temp\\**',
  '只匹配 temp 目录中的预览与中间图；output 作品、input 素材与工作流 JSON 受保护。', '工作流目录标记', 'low', tool='comfyui',
  paths=['{USERPROFILE}/ComfyUI/temp', 'D:/ComfyUI/temp', 'D:/AI/ComfyUI/temp', 'D:/Tools/ComfyUI/temp'], priority=178)

R('AI-034', 'ai', 'LM Studio 运行日志与转储', 'LM Studio', '%USERPROFILE%\\.lmstudio\\logs',
  '运行日志与崩溃转储；模型库（models）、聊天记录与配置不在清理范围内。', '目录签名', 'low', tool='lmstudio',
  paths=['{USERPROFILE}/.lmstudio/logs', '{USERPROFILE}/.cache/lm-studio/logs'], priority=177)

R('AI-035', 'ai', 'Hugging Face 未完成下载分片', 'Hugging Face', '%USERPROFILE%\\.cache\\huggingface\\hub\\**\\*.incomplete',
  '中断下载残留的 .incomplete 分片与锁文件；正在被下载器占用的分片会检测句柄并跳过。', 'HF Hub 缓存结构 + 分片后缀', 'medium', tool='hf',
  paths=['{USERPROFILE}/.cache/huggingface/hub'], nameGlob='*.incomplete', maxDepth=5, priority=176)

R('AI-036', 'ai', 'ModelScope 未完成下载分片', 'ModelScope 魔搭', '%USERPROFILE%\\.cache\\modelscope\\**\\*.incomplete',
  '未完成模型或数据集下载分片；完整快照与 blobs 中的有效模型权重不匹配。', 'ModelScope 缓存结构', 'medium', tool='modelscope',
  paths=['{USERPROFILE}/.cache/modelscope'], nameGlob='*.incomplete', maxDepth=6, priority=175)

R('AI-037', 'ai', 'Hugging Face 未被引用旧修订', 'Hugging Face', '%USERPROFILE%\\.cache\\huggingface\\hub\\models--*\\snapshots\\<旧修订>',
  '解析 refs 引用，仅匹配未被默认分支引用且超过 30 天未修改的旧快照目录；当前使用中的快照受保护。', 'refs 引用关系解析 + 时间戳', 'high', tool='hf', special='hf_oldrev',
  paths=['{USERPROFILE}/.cache/huggingface/hub'], priority=174)

R('AI-038', 'ai', 'Ollama 长期未使用模型层', 'Ollama', '%USERPROFILE%\\.ollama\\models\\blobs',
  '超过 90 天未读写的模型权重层；再次使用需重新 pull 数 GB 文件，因此高风险默认不勾选。', 'blobs 目录 + 最后活动时间', 'high', tool='ollama',
  paths=['{USERPROFILE}/.ollama/models/blobs'], minAgeDays=90, maxDepth=3, priority=173)

R('AI-039', 'ai', 'pip 包缓存（AI 依赖 wheel）', 'pip (Python)', '%LOCALAPPDATA%\\pip\\cache',
  '安装 torch、transformers 等库时下载的 wheel 缓存；清理后下次安装需重新下载，不影响已装环境。', 'pip 官方缓存目录', 'low', tool='pip', ownerType='AI 工具',
  paths=['{LOCALAPPDATA}/pip/cache'], priority=172)

R('AI-040', 'ai', 'uv 包管理器缓存', 'uv', '%LOCALAPPDATA%\\uv\\cache',
  'uv 下载与解包的 Python 包缓存（AI 开发常用），删除后由 uv 按需重建，不影响现有虚拟环境。', 'uv 官方缓存目录', 'low', tool='uv', ownerType='AI 工具',
  paths=['{LOCALAPPDATA}/uv/cache'], priority=171)

R('AI-041', 'ai', 'npm 包缓存（AI CLI 依赖）', 'npm', '%LOCALAPPDATA%\\npm-cache\\_cacache',
  'Claude Code、Codex 等 npm 分发的 AI CLI 及其依赖安装包缓存；清理不影响已全局安装的 CLI。', 'npm 缓存目录签名', 'low', tool='npm', ownerType='AI 工具',
  paths=['{LOCALAPPDATA}/npm-cache/_cacache', '{USERPROFILE}/.npm/_cacache'], priority=170)

R('AI-042', 'ai', 'npx 临时执行包缓存', 'npx (npm exec)', '%LOCALAPPDATA%\\npm-cache\\_npx',
  'npx 临时下载执行的包副本；再次执行同一命令会重新拉取最新版本，因此标中风险默认不勾选。', 'npx 缓存目录签名', 'medium', tool='npm', ownerType='AI 工具',
  paths=['{LOCALAPPDATA}/npm-cache/_npx'], minAgeDays=7, maxDepth=6, priority=169)

# ================= 临时文件（8 条） =================
R('TMP-001', 'temp', '用户临时文件（超过 24 小时）', '多应用共用', '%TEMP%\\**',
  '只匹配超过 24 小时未修改/访问的临时文件，并跳过被进程占用及命中白名单的文件。', '路径归一化 + 句柄锁检测', 'low',
  paths=['{TEMP}'], minAgeDays=1, priority=140)

R('TMP-002', 'temp', '崩溃转储与缩略图缓存', 'Windows / 资源管理器', '%LOCALAPPDATA%\\CrashDumps · thumbcache_*.db',
  '应用崩溃转储（.dmp）与可重建的缩略图/图标数据库；不匹配用户文档。', '目录签名 + 文件名通配', 'low',
  paths=['{LOCALAPPDATA}/CrashDumps', {'dir': '{LOCALAPPDATA}/Microsoft/Windows/Explorer', 'nameGlob': 'thumbcache_*.db,iconcache_*.db', 'maxDepth': 1}], priority=155)

R('TMP-003', 'temp', 'Windows 错误报告归档（WER）', 'Windows 错误报告', 'C://ProgramData//Microsoft//Windows//WER//ReportArchive',
  '超过 7 天的已归档错误报告；ReportQueue 正在上报的项单独按中风险处理。', 'WER 归档结构 + 时间戳', 'low',
  paths=['C:/ProgramData/Microsoft/Windows/WER/ReportArchive'], minAgeDays=7, priority=150)

R('TMP-004', 'temp', '系统临时目录', 'Windows 系统服务', 'C://Windows//Temp//**',
  '系统服务写入的临时文件；超过 24 小时且未被更新进程占用才纳入，可能需要管理员权限。', '系统临时目录签名', 'medium',
  paths=['C:/Windows/Temp'], minAgeDays=1, priority=145)

R('TMP-005', 'temp', 'Office 旧自动恢复副本', 'Microsoft Office', '%APPDATA%\\Microsoft\\Word\\*.asd',
  '超过 14 天的 Word/Excel 自动恢复文件（.asd/.wbk）；若仍有未保存文档请谨慎勾选。', 'Office 自动恢复命名 + 时间戳', 'medium', conf='中',
  paths=['{APPDATA}/Microsoft/Word', '{APPDATA}/Microsoft/Excel', '{APPDATA}/Microsoft/PowerPoint'], nameGlob='*.asd,*.wbk', minAgeDays=14, maxDepth=3, priority=152)

R('TMP-006', 'temp', 'WER 待上报错误队列', 'Windows 错误报告', 'C://ProgramData//Microsoft//Windows//WER//ReportQueue',
  '超过 3 天仍未完成上报的错误报告队列；正在写入的报告会被锁定跳过。', 'WER ReportQueue 结构', 'medium',
  paths=['C:/ProgramData/Microsoft/Windows/WER/ReportQueue'], minAgeDays=3, priority=144)

R('TMP-007', 'temp', '系统网络临时缓存（INetCache）', 'Windows 网络组件', '%LOCALAPPDATA%\\Microsoft\\Windows\\INetCache',
  '系统组件与旧式网络控件使用的临时 Internet 文件缓存，可由系统重建。', '系统缓存目录签名', 'low',
  paths=['{LOCALAPPDATA}/Microsoft/Windows/INetCache'], minAgeDays=2, priority=148)

R('TMP-008', 'temp', '非 AI 应用崩溃转储（Crashpad）', '多应用共用', '%APPDATA%\\*\\Crashpad\\reports',
  '匹配其他桌面应用的 Crashpad 崩溃转储报告；AI 应用的同名目录已由高优先级 AI 规则单独归属。', 'Crashpad 目录结构 + 扩展名', 'low',
  paths=[{'dir': '{APPDATA}/*/Crashpad/reports', 'nameGlob': '*.dmp'}, {'dir': '{LOCALAPPDATA}/*/Crashpad/reports', 'nameGlob': '*.dmp'}], minAgeDays=7, priority=143)

# ================= 系统缓存（8 条） =================
R('SYS-001', 'syscache', 'DirectX 与字体着色器缓存', 'Windows / 显卡驱动', '%LOCALAPPDATA%\\D3DSCache',
  'Direct3D 管线与字体渲染缓存，首次运行游戏或应用时会自动重建。', '目录签名', 'low',
  paths=['{LOCALAPPDATA}/D3DSCache', '{LOCALAPPDATA}/FontCache'], priority=135)

R('SYS-002', 'syscache', 'Windows 传递优化缓存', 'Windows 更新', 'DeliveryOptimization\\Cache',
  'P2P 更新分发的缓存文件，可安全清理，不影响已安装补丁与更新历史。', '系统缓存目录签名', 'low',
  paths=['C:/Windows/ServiceProfiles/NetworkService/AppData/Local/Microsoft/Windows/DeliveryOptimization/Cache', '{LOCALAPPDATA}/DeliveryOptimization/Cache'], priority=132)

R('SYS-003', 'syscache', 'Windows 更新下载缓存', 'Windows 更新', 'C://Windows//SoftwareDistribution//Download',
  '已下载更新安装包缓存；正在下载或安装中的文件会被锁定跳过，可能需要管理员权限。', '更新目录签名 + 时间戳', 'medium',
  paths=['C:/Windows/SoftwareDistribution/Download'], minAgeDays=2, priority=131)

R('SYS-004', 'syscache', 'NVIDIA 着色器缓存', 'NVIDIA 驱动', '%LOCALAPPDATA%\\NVIDIA\\DXCache · GLCache',
  'NVIDIA 显卡 DirectX/OpenGL 着色器缓存，游戏或渲染器首次启动时重新编译。', '显卡厂商缓存目录签名', 'low',
  paths=['{LOCALAPPDATA}/NVIDIA/DXCache', '{LOCALAPPDATA}/NVIDIA/GLCache', '{LOCALAPPDATA}/NVIDIA Corporation/NV_Cache'], priority=134)

R('SYS-005', 'syscache', 'AMD 着色器缓存', 'AMD 驱动', '%LOCALAPPDATA%\\AMD\\DxCache',
  'AMD 显卡着色器缓存，可自动重建；未检测到则显示未命中。', '显卡厂商目录签名', 'low', conf='中',
  paths=['{LOCALAPPDATA}/AMD/DxCache', '{LOCALAPPDATA}/AMD/GLCache'], priority=130)

R('SYS-006', 'syscache', 'Intel 显卡着色器缓存', 'Intel 显卡驱动', '%LOCALAPPDATA%\\Intel\\ShaderCache',
  'Intel 核显着色器缓存，可安全重建；未检测到则不产生清理项。', '显卡厂商目录签名', 'low', conf='中',
  paths=['{LOCALAPPDATA}/Intel/ShaderCache', '{LOCALAPPDATA}/Intel/ExtremeGraphics/ShaderCache'], priority=129)

R('SYS-007', 'syscache', '旧版 Windows 升级备份（Windows.old）', 'Windows 升级', 'C://Windows.old//**',
  '系统大版本升级前的完整备份；删除后将无法回滚到上一版本，需管理员权限，高风险默认不勾选。', '升级备份目录签名', 'high',
  paths=['C:/Windows.old'], maxDepth=14, priority=128)

R('SYS-008', 'syscache', 'C/C++ 与 CUDA 编译缓存（ccache）', 'ccache 编译器缓存', '%LOCALAPPDATA%\\ccache',
  'C++ / CUDA（如编译 llama.cpp、vLLM 内核）编译器缓存，删除后下次编译稍慢，不影响源码与产物。', 'ccache 目录签名', 'low', ownerType='系统',
  paths=['{LOCALAPPDATA}/ccache', '{USERPROFILE}/.ccache'], priority=133)

# ================= 浏览器缓存（10 条） =================
R('WEB-001', 'browser', 'Chrome 缓存与代码缓存', 'Google Chrome', 'Chrome\\User Data\\*\\Cache',
  '匹配所有 Profile（Default / Profile N）的 Cache 与 Code Cache；密码、书签、历史与 Cookie 受保护。', 'User Data 目录结构 + 进程路径', 'low',
  paths=['{LOCALAPPDATA}/Google/Chrome/User Data/*/Cache', '{LOCALAPPDATA}/Google/Chrome/User Data/*/Code Cache', '{LOCALAPPDATA}/Google/Chrome/User Data/*/GPUCache'], priority=165)

R('WEB-002', 'browser', 'Edge 网页与代码缓存', 'Microsoft Edge', 'Edge\\User Data\\*\\Cache',
  'Edge 各 Profile 的网页资源与脚本缓存；收藏夹、密码与登录状态不在匹配路径内。', 'User Data 目录结构', 'low',
  paths=['{LOCALAPPDATA}/Microsoft/Edge/User Data/*/Cache', '{LOCALAPPDATA}/Microsoft/Edge/User Data/*/Code Cache', '{LOCALAPPDATA}/Microsoft/Edge/User Data/*/GPUCache'], priority=164)

R('WEB-003', 'browser', '浏览器离线站点缓存（Service Worker）', 'Chrome / Edge', 'Service Worker\\CacheStorage',
  '仅清理 CacheStorage 离线网页资源；IndexedDB 中的应用数据与账号数据不触碰，清理后需联网重载。', 'Service Worker 目录结构', 'medium',
  paths=['{LOCALAPPDATA}/Google/Chrome/User Data/*/Service Worker/CacheStorage', '{LOCALAPPDATA}/Microsoft/Edge/User Data/*/Service Worker/CacheStorage'], priority=163)

R('WEB-004', 'browser', 'Firefox 网页缓存（cache2）', 'Mozilla Firefox', 'Profiles\\*\\cache2',
  '仅匹配 cache2 网络缓存目录；places.sqlite（书签历史）与 logins.json（密码）受保护。', 'Firefox Profile 结构', 'low',
  paths=['{LOCALAPPDATA}/Mozilla/Firefox/Profiles/*/cache2'], priority=162)

R('WEB-005', 'browser', 'Brave 浏览器缓存', 'Brave', 'Brave-Browser\\User Data\\*\\Cache',
  'Brave 网页与脚本缓存；未安装时不命中。', 'User Data 目录结构', 'low',
  paths=['{LOCALAPPDATA}/BraveSoftware/Brave-Browser/User Data/*/Cache', '{LOCALAPPDATA}/BraveSoftware/Brave-Browser/User Data/*/Code Cache'], priority=161)

R('WEB-006', 'browser', '360 浏览器缓存', '360 安全/极速浏览器', '360Chrome\\User Data\\Default\\Cache',
  '360 安全浏览器与极速浏览器的网页缓存目录；书签与密码文件不匹配。', '浏览器配置目录签名', 'low', conf='中',
  paths=['{LOCALAPPDATA}/360Chrome/Chrome/User Data/*/Cache', '{LOCALAPPDATA}/360ChromeX/Chrome/User Data/*/Cache', '{APPDATA}/360se6/User Data/Default/Cache'], priority=160)

R('WEB-007', 'browser', 'QQ 浏览器缓存', 'QQ 浏览器', 'QQBrowser\\User Data\\*\\Cache',
  'QQ 浏览器网页与代码缓存；未安装时不命中。', 'User Data 目录结构', 'low', conf='中',
  paths=['{LOCALAPPDATA}/Tencent/QQBrowser/User Data/*/Cache', '{APPDATA}/Tencent/QQBrowser/User Data/Default/Cache'], priority=159)

R('WEB-008', 'browser', '搜狗浏览器缓存', '搜狗浏览器', 'SogouExplorer\\Webkit\\Cache',
  '搜狗高速浏览器缓存目录；未安装时不命中。', '浏览器缓存目录签名', 'low', conf='低',
  paths=['{APPDATA}/SogouExplorer/Webkit/Cache', '{LOCALAPPDATA}/Sogou/SogouExplorer/User Data/Default/Cache'], priority=158)

R('WEB-009', 'browser', '夸克浏览器缓存', '夸克浏览器', 'Quark\\User Data\\*\\Cache',
  '夸克桌面浏览器网页缓存；登录状态与书签受保护。', 'User Data 目录结构', 'low', conf='中',
  paths=['{LOCALAPPDATA}/Quark/User Data/*/Cache', '{LOCALAPPDATA}/Quark/User Data/*/Code Cache'], priority=157)

R('WEB-010', 'browser', 'Opera 浏览器缓存', 'Opera', 'Opera Software\\*\\Cache',
  'Opera Stable 与 Opera GX 的缓存目录；未安装时不命中。', 'Opera 目录结构', 'low', conf='中',
  paths=['{LOCALAPPDATA}/Opera Software/Opera Stable/Cache', '{LOCALAPPDATA}/Opera Software/Opera GX Stable/Cache'], priority=156)

# ================= 应用日志（8 条） =================
R('LOG-001', 'logs', '应用运行与调试日志（Roaming）', '多应用共用', '%APPDATA%\\*\\logs\\*.log',
  '各桌面应用 Roaming 目录下 logs 文件夹中的 .log 文件；AI 工具日志已由高优先级 AI 规则单独归属。', 'logs 目录签名 + 扩展名', 'low',
  paths=['{APPDATA}/*/logs'], exts=['.log'], excludeSub=['\\microsoft\\windows\\'], priority=120)

R('LOG-002', 'logs', '应用运行与调试日志（Local）', '多应用共用', '%LOCALAPPDATA%\\*\\logs\\*.log',
  'Local 下应用 logs 目录的 .log 文件；系统 Windows 目录、浏览器与已被 AI 规则占用的日志不重复计算。', 'logs 目录签名 + 去重', 'low',
  paths=['{LOCALAPPDATA}/*/logs'], exts=['.log'], excludeSub=['\\microsoft\\windows\\', '\\packages\\'], priority=119)

R('LOG-003', 'logs', '开发工具构建日志', 'npm / pip / Gradle', 'npm-cache\\_logs · .gradle\\daemon',
  'npm 安装日志与 Gradle 构建守护进程日志；不触碰依赖包缓存（_cacache 由 AI 规则单独判定）与项目源码。', '包管理器日志目录', 'low',
  paths=[{'dir': '{LOCALAPPDATA}/npm-cache/_logs', 'nameGlob': '*.log'}, {'dir': '{USERPROFILE}/.npm/_logs', 'nameGlob': '*.log'}, {'dir': '{USERPROFILE}/.gradle/daemon', 'nameGlob': '*.log'}], priority=124)

R('LOG-004', 'logs', '软件安装与更新日志', 'Windows Installer / 安装器', 'Package Manager\\Logs · Installers\\logs',
  '软件包管理器与安装器的安装/卸载日志，便于排查安装失败后通常无需长期保留。', '安装日志目录签名', 'low',
  paths=[{'dir': 'C:/ProgramData/Package Manager/Logs', 'nameGlob': '*.log,*.txt'}, '{LOCALAPPDATA}/Installers/logs'], priority=123)

R('LOG-005', 'logs', 'Docker Desktop 运行日志', 'Docker Desktop', '%LOCALAPPDATA%\\Docker\\log\\*.log',
  '仅匹配 Docker log 目录中的 .log 文本日志；虚拟机磁盘（.vhdx）、镜像、容器与配置绝不触碰。', 'Docker 日志目录 + 扩展名', 'low',
  paths=[{'dir': '{LOCALAPPDATA}/Docker/log', 'nameGlob': '*.log'}], maxDepth=4, priority=126)

R('LOG-006', 'logs', 'Windows 组件与更新日志（CBS / DISM）', 'Windows 组件服务', 'C://Windows//Logs//CBS//*.log',
  '系统更新与组件服务日志，排查 Windows 更新问题时会用到；清理需要管理员权限。', '系统日志目录 + 扩展名', 'medium',
  paths=[{'dir': 'C:/Windows/Logs/CBS', 'nameGlob': '*.log'}, {'dir': 'C:/Windows/Logs/DISM', 'nameGlob': '*.log'}], maxDepth=2, priority=122)

R('LOG-007', 'logs', '显卡与硬件驱动安装日志', 'NVIDIA / 硬件驱动', 'NVIDIA Corporation\\Downloader\\*.log',
  '显卡驱动下载器与安装程序留下的文本日志；不匹配驱动安装包本体。', '驱动日志目录 + 扩展名', 'low',
  paths=[{'dir': 'C:/ProgramData/NVIDIA Corporation/Downloader', 'nameGlob': '*.log'}, {'dir': 'C:/ProgramData/NVIDIA/Logs', 'nameGlob': '*.log'}], maxDepth=3, priority=121)

R('LOG-008', 'logs', 'Squirrel 更新临时残留', 'Squirrel 更新框架', '%LOCALAPPDATA%\\SquirrelTemp',
  'Electron 应用 Squirrel 更新框架遗留的临时下载与解压文件，超过 7 天未使用。', 'SquirrelTemp 目录签名', 'low',
  paths=['{LOCALAPPDATA}/SquirrelTemp'], minAgeDays=7, priority=118)

# ================= 回收站（1 条） =================
R('REC-001', 'recycle', '回收站内容（按原始位置核对）', 'Windows 回收站', '各盘 \\$Recycle.Bin\\SID\\$I*',
  '逐个解析 $I 元数据还原原始文件名、原路径与删除时间；清空后不可恢复，默认不勾选。', '$I 元数据二进制解析', 'medium', special='recycle', maxDepth=2, priority=90)

# ================= 过期下载（5 条） =================
R('DLD-001', 'downloads', '旧安装包（超过设定天数未使用）', '用户下载目录', 'Downloads\\*.exe · *.msi',
  '按设置中的过期天数判定，仅匹配下载目录中的可执行/MSI 安装包；文档、图片、压缩包不匹配。', '扩展名 + 最后活动时间', 'high',
  paths=['{DOWNLOADS}'], exts=['.exe', '.msi'], maxDepth=2, priority=105)

R('DLD-002', 'downloads', '废弃的未完成下载分片', '浏览器下载残留', 'Downloads\\*.crdownload · *.part',
  '浏览器或下载工具异常中断留下的 .crdownload / .part 临时分片，超过 7 天且未被下载器占用。', '下载分片后缀 + 句柄检测', 'low',
  paths=['{DOWNLOADS}'], exts=['.crdownload', '.part', '.partial', '.download'], minAgeDays=7, maxDepth=3, priority=110)

R('DLD-003', 'downloads', '重复下载的安装包与压缩包副本', '用户下载目录', 'Downloads\\* (1).zip · * (1).exe',
  '文件名带「(数字)」副本标记的安装包或压缩包（不碰文档类），超过 30 天未使用；逐项确认后清理。', '副本命名规则 + 扩展名限制', 'medium', conf='中',
  paths=['{DOWNLOADS}'], nameGlob='* ([0-9]).*', exts=['.zip', '.exe', '.msi', '.rar', '.7z'], minAgeDays=30, maxDepth=2, priority=109)

R('DLD-004', 'downloads', '过期课程视频与大媒体文件', '用户下载目录', 'Downloads\\*.mp4 · *.mkv',
  '下载目录中超过设定天数未使用的视频文件；可能仍有观看或学习用途，默认不勾选。', '媒体扩展名 + 时间阈值', 'medium',
  paths=['{DOWNLOADS}'], exts=['.mp4', '.mkv', '.avi', '.mov'], maxDepth=2, priority=104)

R('DLD-005', 'downloads', '过期磁盘镜像（ISO / IMG）', '用户下载目录', 'Downloads\\*.iso',
  '超过 180 天未使用的系统或软件镜像；重新获取成本较高，高风险默认不勾选。', '镜像扩展名 + 180 天阈值', 'high',
  paths=['{DOWNLOADS}'], exts=['.iso', '.img'], minAgeDays=180, maxDepth=2, priority=103)

# ================= AI 工具元数据 =================
ai_tools = [
  {'id': 'workbuddy', 'name': 'WorkBuddy', 'mark': 'WB', 'color': '#0F6B54', 'bg': '#E4F2EB', 'kind': '桌面智能体'},
  {'id': 'opencode', 'name': 'opencode', 'mark': 'OC', 'color': '#2E2E3A', 'bg': '#ECECF3', 'kind': 'AI 编程智能体'},
  {'id': 'zcode', 'name': 'ZCode', 'mark': 'ZC', 'color': '#4A5FD9', 'bg': '#ECEFFB', 'kind': 'AI 编程 IDE'},
  {'id': 'trae', 'name': 'Trae / SOLO', 'mark': 'Tr', 'color': '#3B82A6', 'bg': '#E8F2F8', 'kind': 'AI 编程 IDE'},
  {'id': 'vscode', 'name': 'VS Code + Copilot', 'mark': 'VS', 'color': '#2F6FB5', 'bg': '#E8F0FA', 'kind': 'AI 编程助手'},
  {'id': 'cursor', 'name': 'Cursor', 'mark': 'C', 'color': '#2E2E3A', 'bg:': None, 'bg': '#ECECF3', 'kind': 'AI 编程助手'},
  {'id': 'claude', 'name': 'Claude / Claude Code', 'mark': 'Cl', 'color': '#B4603C', 'bg': '#F7ECE5', 'kind': 'AI 助手与 CLI'},
  {'id': 'chatgpt', 'name': 'ChatGPT', 'mark': 'G', 'color': '#1E7F6B', 'bg': '#E6F2EE', 'kind': '桌面 AI 助手'},
  {'id': 'codex', 'name': 'OpenAI Codex', 'mark': 'Cx', 'color': '#1E7F6B', 'bg': '#E6F2EE', 'kind': 'AI 编程 CLI'},
  {'id': 'gemini', 'name': 'Gemini / Antigravity', 'mark': 'Gm', 'color': '#4666D6', 'bg': '#EAEFFC', 'kind': 'AI CLI 与 IDE'},
  {'id': 'codebuddy', 'name': 'CodeBuddy / Copilot', 'mark': 'CB', 'color': '#356AE6', 'bg': '#EBF1FD', 'kind': 'AI 编程插件'},
  {'id': 'windsurf', 'name': 'Windsurf', 'mark': 'W', 'color': '#0D9488', 'bg': '#E6F7F5', 'kind': 'AI 编程 IDE'},
  {'id': 'yuanbao', 'name': '腾讯元宝', 'mark': 'YB', 'color': '#2B7DE9', 'bg': '#E9F2FD', 'kind': '国产桌面 AI'},
  {'id': 'doubao', 'name': '豆包', 'mark': '豆', 'color': '#3B6EF6', 'bg': '#ECF1FE', 'kind': '国产桌面 AI'},
  {'id': 'kimi', 'name': 'Kimi / 通义 / Qoder', 'mark': 'K', 'color': '#5B4BC4', 'bg': '#F0EEFC', 'kind': '国产 AI 工具'},
  {'id': 'tabnine', 'name': 'TabNine', 'mark': 'TN', 'color': '#6A45B8', 'bg': '#F0EBFA', 'kind': 'AI 代码补全'},
  {'id': 'comfyui', 'name': 'ComfyUI', 'mark': 'Co', 'color': '#6C56D9', 'bg': '#EFECFB', 'kind': 'AI 图像工作流'},
  {'id': 'lmstudio', 'name': 'LM Studio', 'mark': 'LM', 'color': '#4670A8', 'bg': '#E9F0F8', 'kind': '本地模型工具'},
  {'id': 'hf', 'name': 'Hugging Face', 'mark': 'HF', 'color': '#B8861A', 'bg': '#FBF1D9', 'kind': '模型下载缓存'},
  {'id': 'modelscope', 'name': 'ModelScope 魔搭', 'mark': 'MS', 'color': '#BF642C', 'bg': '#FBEDE3', 'kind': '模型下载缓存'},
  {'id': 'ollama', 'name': 'Ollama', 'mark': 'O', 'color': '#4A4F57', 'bg': '#ECEEF0', 'kind': '本地大模型运行时'},
  {'id': 'pip', 'name': 'pip (Python 包缓存)', 'mark': 'Py', 'color': '#3E6E8E', 'bg': '#EAF2F7', 'kind': 'AI 开发依赖缓存'},
  {'id': 'uv', 'name': 'uv 包缓存', 'mark': 'uv', 'color': '#6E56CF', 'bg': '#F0EDFC', 'kind': 'AI 开发依赖缓存'},
  {'id': 'npm', 'name': 'npm / npx 缓存', 'mark': 'npm', 'color': '#C43B2B', 'bg': '#FBECEA', 'kind': 'AI CLI 依赖缓存'}
]
for t in ai_tools:
    t.pop('bg:', None)

cats_count = {}
for r in rules:
    cats_count[r['cat']] = cats_count.get(r['cat'], 0) + 1
ids = [r['id'] for r in rules]
assert len(ids) == len(set(ids)), 'duplicate ids'

out = {'rules': rules, 'aiTools': ai_tools}
here = os.path.dirname(os.path.abspath(__file__))
with open(os.path.join(here, 'rulepack.json'), 'w', encoding='utf-8') as f:
    json.dump(out, f, ensure_ascii=False, indent=2)
print('total rules:', len(rules), 'by cat:', cats_count)
