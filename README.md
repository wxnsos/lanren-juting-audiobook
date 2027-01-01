# 懒人聚听 · 多数据源聚合听书手机 App

模仿「懒人听书」交互与视觉风格的移动端 H5 / PWA 听书应用（可随时通过 Capacitor 封装为 iOS / Android 原生 App），内置 Node.js 多源并发聚合引擎。

## 核心特性

- **仿懒人听书经典界面**
  - 暖橙红品牌头部 + 频道横向导航 + 轮播 Banner + 5 宫格金刚区 + 猜你喜欢 3 列封面墙 + 热播榜
  - 标志性底部 5 槽导航栏，**中间悬浮旋转唱片播放器按钮**
  - 沉浸式全屏听书播放器：旋转黑胶封面、快进/快退 15 秒、0.75x–2.0x 倍速、定时关闭（播完本集 / 15 / 30 / 60 分钟）、章节目录正/倒序、锁屏 MediaSession 媒体控制、断点续播
- **多数据源自动聚合引擎（融合 GitHub 开源听书生态）**
  1. **苹果播客 / 中文有声书源**（Apple iTunes Search API + RSS 2.0 音频流解析）
  2. **喜马拉雅公开免费源**（参考 `qilishidai/ximalaya-API`，仅聚合公开免费专辑）
  3. **阿B听书源**（参考 `fengqiao57/abts`，自动提取 B 站分P纯音频流并通过 Range 代理播放）
  4. **Internet Archive 公共有声库**（公益数字图书馆直链 MP3）
  5. **LibriVox 全球公版有声书**（外语原版名著完整章节 MP3）
  6. **自定义 RSS / Legado 有声书源引擎**（兼容 `gedoor/legado` 标准 `bookSourceType: 1` JSON 规则，支持粘贴 JSON 或输入 GitHub Raw 链接一键导入）
- **一键换源 & 自动音频代理**
  - 详情页与播放器均支持跨数据源自动检索同名/相关专辑并一键切换
  - 后端内置支持 `HTTP Range (206)` 的 `/api/audio-proxy`，自动解决防盗链与拖拽进度问题

## 快速启动

```bash
# 1. 安装前后端依赖
npm run install:all

# 2. 同时启动多源聚合后端 (3001) 与移动端前端 (5173)
npm run dev
```

打开浏览器访问 `http://localhost:5173` 即可预览（在手机同一局域网下可直接用电脑局域网 IP 访问，或点击“添加到主屏幕”作为 PWA 使用）。

## 打包为原生 iOS / Android App（Capacitor）

```bash
cd web
npm run build
npm install @capacitor/core @capacitor/cli
npx cap init "懒人聚听" "com.lanren.juting" --web-dir dist
npx cap add ios
npx cap add android
npx cap sync
```
