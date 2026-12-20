# Aurora Glass · 极光玻璃

[English](#english) | [中文](#中文)

一个为 **DeepSeek Harness (DSH)** 打造的界面美化插件：柔和的渐变壁纸 + 可调节的毛玻璃（frosted glass）面板。所有设置都在本机，不联网、不上传。

<a id="中文"></a>
## 中文

### 功能

- **6 款内置渐变壁纸**：极光、暮色、深海、森林、星云、樱花；另内置「二次元」「Bing 每日」「Pixiv」三个在线图片壁纸，也支持填任意图片链接（含会自动跳转到图片的接口）与本地图片上传。Pixiv 走 lolicon API v2，默认 `r18=0`（只返回非 R18 作品）。在线壁纸都是随机的，设置页点「换一张」即可刷新（带 cache-buster，避免浏览器缓存）。
- **毛玻璃面板**：主框架、侧栏、对话区、输入框、菜单/弹层统一采用磨砂玻璃效果。
- **分区透明度**：
  - *玻璃不透明度*：主面板（对话区、输入框等）。
  - *浮层不透明度*：代码/diff 悬浮预览、菜单等浮层，保持更高不透明度以保证文字清晰。
- **亮度调节**：独立调节壁纸亮度，透明度低时也能保持清晰明亮。
- **其他可调项**：壁纸不透明度、模糊强度、饱和度、圆角、光晕、色调（跟随主题/浅/深）。
- **设置页面**：`设置 → 极光玻璃`，带专属导航图标，中英文双语。
- **实时预览**：调节滑杆即时生效，点击「保存设置」持久化。

### 安装

在 DSH 中通过「设置 → 插件 → 安装本地插件」选择本目录，或使用插件管理器安装本仓库：

```bash
dsh plugin --profile web add dsh-better-glass
```

安装后**刷新页面**即可看到效果。

### 存储

- 配置：`~/.dsh/aurora-glass/state.json`
- 上传的壁纸：`~/.dsh/aurora-glass/media/`

### 说明

- 壁纸绘制于应用框架之下，毛玻璃通过 DSH 官方 `theme.overrideTokens` 主题层 + `backdrop-filter` 实现；关闭插件开关可完整恢复原生外观。
- 遵循 `prefers-reduced-transparency`：系统开启「减少透明度」时自动关闭模糊。

<a id="english"></a>
## English

A DeepSeek Harness (DSH) plugin that dresses the UI in soft gradient wallpapers and adjustable frosted-glass panels. Everything stays on your machine.

### Features

- **6 built-in gradient wallpapers** (aurora, dusk, ocean, forest, nebula, sakura), plus built-in **Anime** (loliapi), **Bing Daily**, and **Pixiv** (lolicon API v2, `r18=0` by default — no R18 works) web wallpapers, arbitrary image URLs (including redirect-to-image endpoints), and local image upload. Web wallpapers are random — tap **Refresh** in settings to fetch a new image (cache-buster avoids browser caching).
- **Frosted panels** across the frame, sidebars, conversation, composer, menus and popovers.
- **Per-region transparency**: a *glass opacity* for main panels and a separate *overlay opacity* for code/diff hover previews and menus, keeping text crisp.
- **Brightness control** for the wallpaper, independent of transparency.
- Adjustable blur, saturation, corner radius, glow and tint.
- A dedicated **Settings → Aurora Glass** page with live preview and save, localized in English and Chinese.

### Install

Use **Settings → Plugins → Add local plugin** on this directory, or:

```bash
dsh plugin --profile web add dsh-better-glass
```

Refresh the page after installing.

### Storage

- Config: `~/.dsh/aurora-glass/state.json`
- Uploaded wallpapers: `~/.dsh/aurora-glass/media/`

## License

MIT
