# 面试狗 - AI面试助手

基于 Tauri 2 + Vue 3 + Rust 的桌面端 AI 面试助手。

## 功能

- 📄 **简历解析** - 支持 PDF/DOCX/TXT 格式
- 🎙️ **音频捕获** - WASAPI loopback 捕获系统声音 + 麦克风
- 🗣️ **语音识别** - OpenAI Whisper API 实时转写
- 🤖 **AI回答** - GPT-4o 流式生成面试回答
- 🪟 **悬浮窗** - 透明置顶窗口实时显示

## 前置要求

- [Node.js](https://nodejs.org/) >= 18
- [Rust](https://www.rust-lang.org/tools/install) stable
- Windows 10/11 (系统音频捕获依赖 WASAPI)
- [Visual Studio C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/)
- OpenAI API Key

## 开发

```bash
# 安装依赖
npm install

# 开发模式 (Vite + Tauri)
npm run tauri dev

# 生产构建
npm run tauri build
```

## 使用流程

1. 启动应用 → 在主窗口配置 OpenAI API Key
2. 上传你的简历（PDF/DOCX/TXT）
3. 选择音频源（系统声音/麦克风/两者）
4. 点击「开始面试」→ 悬浮窗弹出
5. AI 自动监听面试官提问 → 生成回答显示在悬浮窗
6. 也可手动输入问题获取 AI 建议

## 架构

```
src/                  # Vue 3 前端
├── views/            # 主窗口 + 悬浮窗
├── components/       # UI组件
├── services/         # OpenAI API封装
├── stores/           # Pinia 状态管理
└── styles/           # 全局样式

src-tauri/            # Rust 后端
├── src/audio/        # 音频捕获 + VAD + 编码
└── src/resume/       # 简历解析 (PDF/DOCX)
```
