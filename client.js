/**
 * Aurora Glass — browser half.
 *
 * Provides a settings page ("Aurora Glass") and paints a soft, adjustable
 * wallpaper behind the application with frosted-glass panels on the surfaces
 * that carry the conversation. Everything is drawn from CSS gradients and
 * theme tokens, so there are no external assets and no network calls beyond
 * the same-origin state endpoint owned by the Host half.
 *
 * The glass is applied by overriding the host's alias tokens through the
 * theme service (the sanctioned override layer) and by a scoped stylesheet
 * with carefully chosen selectors. The wallpaper is a fixed, non-interactive
 * layer registered in shell.overlay, so it never eats a click.
 */

window.__ModuleLoader__.load({
  id: 'dsh-better-glass',
  factory(require) {
    var module = { exports: {} }
    var exports = module.exports
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' })

    let React = null
    try {
      React = require('react')
    } catch (error) {
      React = null
    }
    if (React === null || typeof React.createElement !== 'function') {
      try {
        console.warn('[aurora-glass] react unavailable — plugin disabled for this session')
      } catch (error) { /* no console */ }
      exports.apply = () => {}
      exports.inject = []
      return module.exports
    }

    const h = React.createElement
    const useState = React.useState
    const useEffect = React.useEffect
    const useRef = React.useRef
    const useCallback = React.useCallback

    const NS = 'aurora-glass'
    const BASE = '/plugins/aurora-glass'
    const V = '-v3'
    const STATE_PATH = `${BASE}/state${V}`
    const STYLE_ID = 'aurora-glass-style'
    const WALL_ID = 'aurora-glass-wall'

    /* ------------------------------------------------------------------ */
    /* Locale                                                             */
    /* ------------------------------------------------------------------ */

    const ZH = {
      'nav': '极光玻璃',
      'settings.title': '极光玻璃',
      'settings.desc': '为 DSH 换上柔和的渐变壁纸，并给对话区、输入框与设置面板加上可调透明度的毛玻璃效果。所有设置都保存在本机。',
      'section.appearance': '外观',
      'section.glass': '毛玻璃',
      'section.advanced': '高级',
      'ctl.enabled': '启用极光玻璃',
      'ctl.enabledHint': '关闭后完全恢复 DSH 原生外观。',
      'ctl.wallpaper': '壁纸',
      'ctl.wallpaperHint': '选择一款内置的柔光渐变或在线图片；二次元是随机图，点「换一张」即可刷新。',
      'ctl.opacity': '壁纸清晰度',
      'ctl.blur': '模糊强度',
      'ctl.glassOpacity': '玻璃不透明度',
      'ctl.saturation': '饱和度',
      'ctl.tint': '色调',
      'ctl.radius': '圆角',
      'ctl.glow': '光晕',
      'ctl.brightness': '壁纸亮度',
      'ctl.overlayOpacity': '浮层不透明度',
      'ctl.overlayOpacityHint': '代码预览、菜单等浮层用更高的不透明度，保证文字清晰可读。',
      'ctl.customUrl': '自定义图片地址',
      'ctl.customUrlHint': '填任意图片链接即可（支持会自动跳转到图片的接口）；留空则回到所选壁纸。',
      'ctl.upload': '上传本地图片',
      'ctl.uploading': '上传中…',
      'ctl.uploaded': '图片已上传',
      'ctl.uploadHint': '从本机选择一张图片作为壁纸，文件只保存在你的电脑上。',
      'tint.auto': '跟随主题',
      'tint.light': '浅色',
      'tint.dark': '深色',
      'preset.aurora': '极光',
      'preset.dusk': '暮色',
      'preset.ocean': '深海',
      'preset.forest': '森林',
      'preset.nebula': '星云',
      'preset.sakura': '樱花',
      'preset.loli': '二次元',
      'preset.bing': 'Bing 每日',
      'preset.pixiv': 'Pixiv',
      'ctl.refresh': '换一张',
      'ctl.refreshing': '加载中…',
      'preset.custom': '自定义',
      'ctl.reset': '恢复默认',
      'ctl.save': '保存设置',
      'ctl.saved': '已保存',
      'ctl.saving': '保存中…',
      'ctl.error': '保存失败，请重试',
      'about.hint': '毛玻璃只作用于面板背景，不影响文字清晰度或输入操作。壁纸始终位于最底层，不会拦截点击。',
      'custom.notice': '自定义图片由你的浏览器直接加载；请使用可信来源的地址。',
    }

    const EN = {
      'nav': 'Aurora Glass',
      'settings.title': 'Aurora Glass',
      'settings.desc': 'Dress DSH in a soft gradient wallpaper and add adjustable frosted-glass panels to the conversation, composer and settings. All preferences stay on this machine.',
      'section.appearance': 'Appearance',
      'section.glass': 'Frosted glass',
      'section.advanced': 'Advanced',
      'ctl.enabled': 'Enable Aurora Glass',
      'ctl.enabledHint': 'Turn off to restore the original DSH look completely.',
      'ctl.wallpaper': 'Wallpaper',
      'ctl.wallpaperHint': 'Pick a built-in gradient or web image; Anime is random — hit "Refresh" for a new one.',
      'ctl.opacity': 'Wallpaper clarity',
      'ctl.blur': 'Blur strength',
      'ctl.glassOpacity': 'Glass opacity',
      'ctl.saturation': 'Saturation',
      'ctl.tint': 'Tint',
      'ctl.radius': 'Corner radius',
      'ctl.glow': 'Glow',
      'ctl.brightness': 'Wallpaper brightness',
      'ctl.overlayOpacity': 'Overlay opacity',
      'ctl.overlayOpacityHint': 'Keep code previews and menus more opaque so their text stays crisp and readable.',
      'ctl.customUrl': 'Web image URL',
      'ctl.customUrlHint': 'Paste any image link (including URLs that redirect to an image); leave empty to use the chosen wallpaper.',
      'ctl.upload': 'Upload local image',
      'ctl.uploading': 'Uploading…',
      'ctl.uploaded': 'Image uploaded',
      'ctl.uploadHint': 'Choose an image from your computer as the wallpaper. The file stays on this machine.',
      'tint.auto': 'Follow theme',
      'tint.light': 'Light',
      'tint.dark': 'Dark',
      'preset.aurora': 'Aurora',
      'preset.dusk': 'Dusk',
      'preset.ocean': 'Ocean',
      'preset.forest': 'Forest',
      'preset.nebula': 'Nebula',
      'preset.sakura': 'Sakura',
      'preset.loli': 'Anime',
      'preset.bing': 'Bing Daily',
      'preset.pixiv': 'Pixiv',
      'ctl.refresh': 'Refresh',
      'ctl.refreshing': 'Loading…',
      'preset.custom': 'Custom',
      'ctl.reset': 'Restore defaults',
      'ctl.save': 'Save changes',
      'ctl.saved': 'Saved',
      'ctl.saving': 'Saving…',
      'ctl.error': 'Could not save — please try again',
      'about.hint': 'The frost only affects panel backgrounds, never text clarity or typing. The wallpaper sits behind everything and never intercepts a click.',
      'custom.notice': 'Custom images are loaded directly by your browser; use a URL from a source you trust.',
    }

    const DEFAULT_CONFIG = {
      enabled: true,
      preset: 'aurora',
      customUrl: '',
      wallpaperOpacity: 0.72,
      blur: 18,
      glassOpacity: 0.5,
      saturation: 150,
      tint: 'auto',
      radius: 18,
      glow: 0.35,
      brightness: 1,
      overlayOpacity: 0.88,
      webKey: 0,
      pixivUrl: '',
    }

    const PRESETS = ['aurora', 'dusk', 'ocean', 'forest', 'nebula', 'sakura']

    /** Built-in web image links. Values are plain http(s) URLs that serve an image. */
    const WEB_IMAGES = {
      loli: 'https://www.loliapi.com/acg/',
      bing: 'https://uapis.cn/api/v1/image/bing-daily?format=redirect&resolution=1080',
    }

    /** Self-contained gradient artwork — a subtle, layered look per preset. */
    const GRADIENTS = {
      aurora: [
        'radial-gradient(1200px 700px at 12% 8%, rgba(86, 204, 242, 0.55), transparent 60%)',
        'radial-gradient(900px 620px at 88% 18%, rgba(139, 92, 246, 0.45), transparent 62%)',
        'radial-gradient(1000px 700px at 62% 92%, rgba(52, 211, 153, 0.40), transparent 60%)',
        'linear-gradient(135deg, #0b1020 0%, #131a33 45%, #0d1b2a 100%)',
      ].join(','),
      dusk: [
        'radial-gradient(1100px 680px at 18% 12%, rgba(251, 146, 60, 0.48), transparent 60%)',
        'radial-gradient(900px 620px at 82% 22%, rgba(244, 63, 94, 0.38), transparent 62%)',
        'radial-gradient(900px 700px at 52% 96%, rgba(99, 102, 241, 0.42), transparent 60%)',
        'linear-gradient(135deg, #1a0f1e 0%, #2a1230 48%, #120f24 100%)',
      ].join(','),
      ocean: [
        'radial-gradient(1200px 720px at 14% 10%, rgba(56, 189, 248, 0.52), transparent 60%)',
        'radial-gradient(900px 640px at 86% 26%, rgba(37, 99, 235, 0.42), transparent 62%)',
        'radial-gradient(1000px 700px at 60% 96%, rgba(20, 184, 166, 0.38), transparent 60%)',
        'linear-gradient(135deg, #05121f 0%, #0a1f33 48%, #071a2b 100%)',
      ].join(','),
      forest: [
        'radial-gradient(1100px 700px at 16% 10%, rgba(163, 230, 53, 0.38), transparent 62%)',
        'radial-gradient(900px 640px at 84% 24%, rgba(34, 197, 94, 0.36), transparent 62%)',
        'radial-gradient(1000px 700px at 56% 96%, rgba(13, 148, 136, 0.34), transparent 60%)',
        'linear-gradient(135deg, #07160f 0%, #0d2419 48%, #091a14 100%)',
      ].join(','),
      nebula: [
        'radial-gradient(1100px 680px at 20% 14%, rgba(192, 132, 252, 0.48), transparent 60%)',
        'radial-gradient(900px 640px at 80% 20%, rgba(59, 130, 246, 0.42), transparent 62%)',
        'radial-gradient(900px 700px at 52% 94%, rgba(236, 72, 153, 0.34), transparent 60%)',
        'linear-gradient(135deg, #120b22 0%, #1b1138 48%, #0d0a1e 100%)',
      ].join(','),
      sakura: [
        'radial-gradient(1100px 680px at 18% 12%, rgba(244, 114, 182, 0.42), transparent 60%)',
        'radial-gradient(900px 640px at 84% 22%, rgba(251, 191, 36, 0.30), transparent 62%)',
        'radial-gradient(1000px 700px at 56% 94%, rgba(167, 139, 250, 0.36), transparent 60%)',
        'linear-gradient(135deg, #1f1018 0%, #2a1524 48%, #180f1c 100%)',
      ].join(','),
    }

    /** Add a cache-buster query so random endpoints fetch a fresh image. */
    function withCacheBuster(url, key) {
      if (!key) return url
      const separator = url.includes('?') ? '&' : '?'
      return `${url}${separator}_=${encodeURIComponent(String(key))}`
    }

    /** Resolve a Pixiv image URL via the Host's same-origin proxy (avoids CORS). */
    async function fetchPixivUrl() {
      const response = await fetch(endpoint('/pixiv'), { cache: 'no-store' })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const data = await response.json()
      if (!data || typeof data.url !== 'string') throw new Error('no image')
      return data.url
    }

    // Module-level cache of the resolved Pixiv image URL, shared by boot and
    // settings. Settings also persists it into config.pixivUrl for reloads.
    let cachedPixivUrl = ''

    /** Resolve a fresh Pixiv URL, cache it, persist it, and re-apply the look. */
    function resolvePixivUrl(ctx) {
      return fetchPixivUrl().then((url) => {
        cachedPixivUrl = url
        if (appliedConfig && appliedConfig.preset === 'pixiv') {
          const next = { ...appliedConfig, pixivUrl: url }
          applyLook(ctx || { theme: themeRef }, next)
          // Persist so the same image survives a reload (no flicker to gradient).
          try { void saveState(next).catch(() => {}) } catch (error) { /* ignore */ }
        }
        return url
      })
    }

    function gradientFor(config) {
      // A custom web image link wins over everything else.
      if (config.preset === 'custom' && config.customUrl) return `url("${config.customUrl.replace(/"/gu, '%22')}")`
      // Pixiv (lolicon API v2) uses the resolved image URL (cache or persisted).
      if (config.preset === 'pixiv') {
        const url = config.pixivUrl || cachedPixivUrl
        if (url) return `url("${url.replace(/"/gu, '%22')}")`
      }
      // Built-in web image presets (random anime / Bing daily).
      if (WEB_IMAGES[config.preset]) {
        const url = withCacheBuster(WEB_IMAGES[config.preset], config.webKey)
        return `url("${url.replace(/"/gu, '%22')}")`
      }
      return GRADIENTS[config.preset] ?? GRADIENTS.aurora
    }

    /** Frosted fill at an explicit opacity (per-region transparency). */
    function glassFillWith(config, scheme, opacity) {
      if (config.tint === 'dark' || (config.tint === 'auto' && scheme === 'dark')) {
        return `rgba(20, 24, 34, ${opacity})`
      }
      return `rgba(255, 255, 255, ${opacity})`
    }

    /** Light tint pairs for the main frosted surfaces, chosen per theme. */
    function glassFill(config, scheme) {
      return glassFillWith(config, scheme, config.glassOpacity)
    }

    /**
     * Brightness as a background layer stacked over the wallpaper: a white
     * wash for >1 (lighten) or a black wash for <1 (darken). Keeping it in the
     * background stack avoids a CSS filter, which would dim the UI children too.
     */
    function brightnessOverlay(brightness) {
      const b = Number(brightness)
      if (!Number.isFinite(b)) return null
      if (b >= 1) {
        const alpha = Math.min((b - 1) * 0.75, 0.85)
        return alpha > 0.001 ? `linear-gradient(rgba(255,255,255,${alpha.toFixed(3)}),rgba(255,255,255,${alpha.toFixed(3)}))` : null
      }
      const alpha = Math.min((1 - b) * 0.9, 0.9)
      return `linear-gradient(rgba(0,0,0,${alpha.toFixed(3)}),rgba(0,0,0,${alpha.toFixed(3)}))`
    }

    function endpoint(path) {
      if (path === '/state') return STATE_PATH
      if (path === '/upload') return `${BASE}/upload${V}`
      if (path === '/pixiv') return `${BASE}/pixiv${V}`
      return `${BASE}${path}`
    }

    let translate = (key) => ZH[key] ?? EN[key] ?? key
    let format = (template, values) => {
      let result = String(template)
      if (values && typeof values === 'object') {
        for (const [key, value] of Object.entries(values)) {
          result = result.split(`{${key}}`).join(String(value))
        }
      }
      return result
    }

    /* ------------------------------------------------------------------ */
    /* Look application                                                   */
    /* ------------------------------------------------------------------ */

    let appliedConfig = null
    let appliedTheme = null
    let themeRef = null

    function styleText(config, dark) {
      const blur = Math.round(config.blur)
      const sat = Math.round(config.saturation)
      const radius = Math.round(config.radius)
      const glow = config.glow
      const opacity = config.wallpaperOpacity
      const image = gradientFor(config)
      const base = dark ? '#0b0f18' : '#eef1f6'
      const bright = brightnessOverlay(config.brightness)
      // The wallpaper lives on its own layer (body::before) so CSS blur()
      // softens the IMAGE ITSELF — independent of any UI element. Brightness
      // is a wash stacked on top of it. scale() hides the blurred edges.
      const wallpaperLayers = (bright ? `${bright},` : '') + image
      // "Wallpaper opacity" is really wallpaper clarity: 100% shows the image
      // crisp and complete; lower values blur the IMAGE ITSELF. It never
      // hides the wallpaper. The separate "blur strength" slider controls
      // ONLY the frosted-glass panels (backdrop-filter).
      const imageBlur = Math.round((1 - opacity) * 28)
      const frost = `-webkit-backdrop-filter:blur(${blur}px) saturate(${sat}%);backdrop-filter:blur(${blur}px) saturate(${sat}%);`
      const edge = `inset 0 0 0 0.5px rgba(255,255,255,${(dark ? 0.06 : 0.5)})`
      return [
        `#${WALL_ID}{display:none !important;}`,
        // The body itself is transparent: the wallpaper's opacity is controlled
        // solely by the ::before layer below. A tinted body fill here would
        // stay opaque at opacity 0 and prevent full transparency.
        `body.ag-active{background-color:transparent !important;}`,
        `body.ag-active::before{`,
        `content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;`,
        `background-color:${base};`,
        `background-image:${wallpaperLayers};`,
        `background-size:cover;background-position:center;background-repeat:no-repeat;`,
        `opacity:1;`,
        `filter:blur(${imageBlur}px) saturate(${sat}%);`,
        `transform:scale(1.08);`,
        `transition:filter .3s ease,background-image .4s ease;`,
        `}`,
        `body.ag-active #root{background-color:transparent !important;}`,
        /* Frost every structural panel: frame, both columns, the conversation
           root, the scroll view, composer card, sidebar and settings dialog. */
        /* Frost is applied ONLY to discrete cards (composer, dialogs, menus,
           previews), never to whole columns or the conversation root: blurring
           an entire column samples the wallpaper behind it and creates a
           visible boundary against the sidebar. */
        `body.ag-active [data-composer-card],`,
        `body.ag-active [data-shortcut-modal="settings"] {`,
        frost,
        `}`,
        /* Hairline + soft glow ONLY on the composer card itself (the wide
           [class*="composer"] selector used to hit the seat/stack/hero too,
           producing stacked double borders). Its translucent fill comes from
           the --dsw-specific-input-major token already overridden above. */
        `body.ag-active [data-composer-card]{`,
        `border-radius:${radius}px;`,
        `box-shadow:0 8px 32px rgba(0,0,0,${(0.10 * glow + 0.05).toFixed(2)}), ${edge};`,
        `}`,
        `body.ag-active [data-shortcut-modal="settings"] {`,
        `border-radius:${radius}px;`,
        `box-shadow:0 8px 32px rgba(0,0,0,${(0.10 * glow + 0.05).toFixed(2)}), ${edge};`,
        `}`,
        /* The composer seat paints an opaque-to-transparent gradient mask
           from bg-base. Neutralize it so it does not read as a solid panel
           down both sides of the conversation. */
        `body.ag-active [class*="composerSeat"]{`,
        `background:none !important;`,
        `}`,
        /* Menus and popovers use the sanctioned host filter variable. */
        `body.ag-active{--dsw-menu-backdrop-filter:blur(${blur}px) saturate(${sat}%);}`,
        `body.ag-active [data-menu-material]{`,
        frost,
        `}`,
        /* Hover code/diff preview: a frosted card at its own (higher)
           overlayOpacity. The translucent tint + backdrop blur keeps the glass
           look while its text stays readable; the tint is applied to both the
           wrapper and its inner card so the wallpaper does not double through. */
        `body.ag-active [data-changes-hover-preview],`,
        `body.ag-active [data-changes-hover-preview] > [class*="root"] {`,
        `background-color:${glassFillWith(config, dark ? 'dark' : 'light', config.overlayOpacity)} !important;`,
        frost,
        `box-shadow:0 12px 40px rgba(0,0,0,.30) !important;`,
        `}`,
        /* Menus / popovers / settings dialog keep a translucent frosted look,
           but at their own (higher) overlay opacity. */
        `body.ag-active [data-code-preview],`,
        `body.ag-active [data-pdf-preview],`,
        `body.ag-active [data-menu-material],`,
        `body.ag-active [data-shortcut-modal="settings"] {`,
        `background-color:${glassFillWith(config, dark ? 'dark' : 'light', config.overlayOpacity)} !important;`,
        `}`,
        `@media (prefers-reduced-transparency: reduce){`,
        `body.ag-active [data-composer-card],body.ag-active [data-menu-material],`,
        `body.ag-active [data-shortcut-modal="settings"],body.ag-active [data-changes-hover-preview]`,
        `{backdrop-filter:none !important;-webkit-backdrop-filter:none !important;}}`,
      ].join('')
    }

    function ensureStyle(config, dark) {
      let el
      try {
        el = document.getElementById(STYLE_ID)
      } catch (error) {
        return null
      }
      if (el === null || el === undefined) {
        el = document.createElement('style')
        el.id = STYLE_ID
        ;(document.head || document.body).appendChild(el)
      }
      el.textContent = styleText(config, dark)
      return el
    }

    function dropOverrides() {
      if (applyLook._off && typeof applyLook._off === 'function') {
        try { applyLook._off() } catch (error) { /* ignore */ }
        applyLook._off = null
      }
    }

    function applyLook(ctx, config) {
      if (typeof document === 'undefined') return
      const theme = (ctx && ctx.theme) || themeRef
      const dark = theme && typeof theme.getTheme === 'function'
        ? theme.getTheme().active.colorScheme === 'dark'
        : (document.body && document.body.hasAttribute('data-ds-dark-theme'))
      appliedConfig = config
      appliedTheme = dark

      // Turning the plugin off must fully restore the native look: remove the
      // override layer and the injected sheet, not just the body class.
      if (!config.enabled) {
        dropOverrides()
        try {
          const el = document.getElementById(STYLE_ID)
          if (el !== null && el !== undefined) el.remove()
        } catch (error) { /* ignore */ }
        try { document.body.classList.remove('ag-active') } catch (error) { /* ignore */ }
        const wall = document.getElementById(WALL_ID)
        if (wall !== null && wall !== undefined) wall.classList.add('ag-off')
        return
      }

      ensureStyle(config, dark)
      try {
        document.body.classList.add('ag-active')
      } catch (error) { /* no body */ }
      const wall = document.getElementById(WALL_ID)
      if (wall !== null && wall !== undefined) wall.classList.remove('ag-off')

      // Glass token overrides. DSH paints almost every surface from a small
      // set of alias tokens. Making ALL of them translucent together is what
      // removes the opaque black patches (conversation root, input card,
      // menus, sidebar) and lets one wallpaper read through consistently.
      if (theme && typeof theme.overrideTokens === 'function') {
        const scheme = dark ? 'dark' : 'light'
        const fill = glassFill(config, scheme)
        const overlayFill = glassFillWith(config, scheme, config.overlayOpacity)
        const edge = dark ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.5)'
        const tokens = {}
        // Every opaque surface token that paints a panel/card/button ground
        // is made translucent together, so the wallpaper reads through
        // everywhere instead of leaving solid patches.
        for (const name of [
          '--dsw-alias-bg-base', '--dsw-alias-bg-layer-1', '--dsw-alias-bg-layer-2',
          '--dsw-alias-bg-layer-3', '--dsw-alias-bg-module-platform',
          '--dsw-specific-sidebar-fill', '--dsw-specific-sidebar-tint',
          '--dsw-specific-input-major', '--dsw-specific-input-minor',
          '--dsw-alias-settings-card-fill',
          '--dsw-alias-card-fill', '--dsw-alias-card-fill-hover',
          '--dsw-specific-bubble', '--dsw-specific-menu', '--dsw-specific-tip',
        ]) {
          tokens[name] = { light: fill, dark: fill }
        }
        // Overlays (menus, popovers, code/PDF previews) stay more opaque so
        // their text and code remain crisp and readable.
        for (const name of ['--dsw-alias-bg-overlay', '--dsw-alias-bg-document-preview']) {
          tokens[name] = { light: overlayFill, dark: overlayFill }
        }
        tokens['--dsw-alias-border-l1'] = { light: edge, dark: edge }
        tokens['--dsw-alias-border-l2'] = { light: edge, dark: edge }
        dropOverrides()
        applyLook._off = theme.overrideTokens('aurora-glass', tokens)
      }
    }

    function releaseLook(ctx) {
      dropOverrides()
      try {
        const el = document.getElementById(STYLE_ID)
        if (el !== null && el !== undefined) el.remove()
      } catch (error) { /* ignore */ }
      try {
        document.body.classList.remove('ag-active')
      } catch (error) { /* ignore */ }
    }

    /* ------------------------------------------------------------------ */
    /* State transport                                                    */
    /* ------------------------------------------------------------------ */

    async function loadState() {
      const response = await fetch(endpoint('/state'), { cache: 'no-store' })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const data = await response.json()
      return { ...DEFAULT_CONFIG, ...(data?.config ?? {}) }
    }

    async function saveState(config) {
      const response = await fetch(endpoint('/state'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config }),
      })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return response.json()
    }

    /** Upload a local image through the Host, returning a same-origin URL. */
    async function uploadImage(file) {
      const response = await fetch(endpoint('/upload'), {
        method: 'POST',
        headers: { 'Content-Type': file.type || 'application/octet-stream', 'X-File-Name': encodeURIComponent(file.name || 'image.png') },
        body: file,
      })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const data = await response.json()
      if (!data || typeof data.url !== 'string') throw new Error('no url')
      return data.url
    }

    /* ------------------------------------------------------------------ */
    /* Wallpaper layer                                                    */
    /* ------------------------------------------------------------------ */

    function Wall(props) {
      const cfg = (props && props.config) || DEFAULT_CONFIG
      useEffect(() => {
        try {
          const wall = document.getElementById(WALL_ID)
          if (wall !== null && wall !== undefined) wall.classList.toggle('ag-off', !cfg.enabled)
        } catch (error) { /* ignore */ }
      }, [cfg.enabled])
      return h('div', {
        id: WALL_ID,
        className: cfg.enabled ? '' : 'ag-off',
        'aria-hidden': true,
        style: { pointerEvents: 'none' },
      })
    }

    /* ------------------------------------------------------------------ */
    /* Controls                                                           */
    /* ------------------------------------------------------------------ */

    function Row(props) {
      const label = props.label
      const hint = props.hint
      const value = props.value
      const unit = props.unit || ''
      return h('div', { className: 'ag-row' },
        h('div', { className: 'ag-row-head' },
          h('span', { className: 'ag-row-label' }, label),
          value === undefined ? null : h('span', { className: 'ag-row-value' }, `${value}${unit}`),
        ),
        hint ? h('div', { className: 'ag-row-hint' }, hint) : null,
        props.children,
      )
    }

    function Slider(props) {
      const onChange = props.onChange
      return h('input', {
        type: 'range',
        className: 'ag-slider',
        min: props.min,
        max: props.max,
        step: props.step,
        value: props.value,
        'aria-label': props.label,
        onChange: (event) => {
          const number = Number(event.target.value)
          if (Number.isFinite(number)) onChange(number)
        },
      })
    }

    function Switch(props) {
      return h('button', {
        type: 'button',
        role: 'switch',
        'aria-checked': props.checked ? 'true' : 'false',
        className: `ag-switch${props.checked ? ' ag-switch-on' : ''}`,
        onClick: () => props.onChange(!props.checked),
      }, h('span', { className: 'ag-switch-knob' }))
    }

    function SectionTitle(props) {
      return h('div', { className: 'ag-section-title' }, props.children)
    }

    function Gallery(props) {
      const config = props.config
      const set = props.set
      const options = [...PRESETS, 'loli', 'bing', 'pixiv', 'custom']
      return h('div', { className: 'ag-gallery' },
        ...options.map((key) => {
          const selected = config.preset === key
          const isCustom = key === 'custom'
          const isWeb = !!WEB_IMAGES[key]
          const isPixiv = key === 'pixiv'
          // Web presets show a small live image; gradients show a CSS swatch.
          const swatch = isCustom
            ? 'linear-gradient(135deg,#334155,#0f172a)'
            : (isWeb || isPixiv) ? GRADIENTS.aurora : GRADIENTS[key]
          const artUrl = isPixiv
            ? config.pixivUrl
            : isWeb ? WEB_IMAGES[key] : null
          const artStyle = artUrl
            ? { backgroundImage: `url("${artUrl.replace(/"/gu, '%22')}")`, backgroundSize: 'cover', backgroundPosition: 'center' }
            : { backgroundImage: swatch }
          return h('button', {
            key,
            type: 'button',
            className: `ag-swatch${selected ? ' ag-swatch-active' : ''}`,
            'aria-label': translate(`preset.${key}`),
            'aria-pressed': selected ? 'true' : 'false',
            onClick: () => set('preset', key),
          },
            h('span', { className: 'ag-swatch-art', style: artStyle }),
            h('span', { className: 'ag-swatch-name' }, translate(`preset.${key}`)),
          )
        }),
      )
    }

    function SettingsSection(props) {
      const [config, setConfig] = useState(DEFAULT_CONFIG)
      const [status, setStatus] = useState('idle')
      const [refreshing, setRefreshing] = useState(false)
      const loaded = useRef(false)

      const load = useCallback(async () => {
        try {
          const next = await loadState()
          setConfig(next)
          loaded.current = true
        } catch (error) {
          try {
            console.warn('[aurora-glass] could not load settings:', error && error.message)
          } catch (error) { /* no console */ }
        }
      }, [])

      useEffect(() => {
        void load()
      }, [load])

      const set = useCallback((key, value) => {
        setConfig((current) => ({ ...current, [key]: value }))
        setStatus('idle')
      }, [])

      // Live preview: reapply on every local change (draft is also the committed value).
      useEffect(() => {
        if (!loaded.current) return
        applyLook({ theme: themeRef }, config)
        return () => {}
      }, [config])

      // Pixiv (lolicon API v2) returns JSON, so resolve the image URL first.
      // Re-fetch whenever Pixiv is selected or the refresh key changes.
      useEffect(() => {
        if (!loaded.current || config.preset !== 'pixiv') return
        let cancelled = false
        // Show the cached image immediately, then fetch a fresh one.
        if (cachedPixivUrl && !config.pixivUrl) {
          setConfig((current) => ({ ...current, pixivUrl: cachedPixivUrl }))
          return
        }
        resolvePixivUrl().then((url) => {
          if (!cancelled) setConfig((current) => ({ ...current, pixivUrl: url }))
        }).catch(() => { /* keep the previous wallpaper on failure */ })
        return () => { cancelled = true }
      }, [config.preset, config.webKey])

      const onSave = useCallback(async () => {
        setStatus('saving')
        try {
          const saved = await saveState(config)
          const next = { ...DEFAULT_CONFIG, ...(saved?.config ?? {}) }
          setConfig(next)
          applyLook({ theme: themeRef }, next)
          setStatus('saved')
        } catch (error) {
          setStatus('error')
        }
      }, [config])

      const onReset = useCallback(() => {
        setConfig({ ...DEFAULT_CONFIG })
        setStatus('idle')
      }, [])

      // Fetch a fresh random image from the current web preset by bumping the
      // cache-buster key. Bing daily is static per day, but a new query also
      // forces a re-fetch, which is harmless.
      const onRefresh = useCallback(async () => {
        const isPixiv = config.preset === 'pixiv'
        if (!WEB_IMAGES[config.preset] && !isPixiv) return
        setRefreshing(true)
        try {
          if (isPixiv) {
            // Bumping webKey triggers the Pixiv effect to fetch a fresh URL.
            setConfig((current) => ({ ...current, webKey: (Number(current.webKey) || 0) + 1 }))
          } else {
            const next = { ...config, webKey: (Number(config.webKey) || 0) + 1 }
            setConfig(next)
            applyLook({ theme: themeRef }, next)
          }
        } finally {
          setRefreshing(false)
        }
      }, [config])

      const [uploading, setUploading] = useState(false)
      const onUpload = useCallback(async (event) => {
        const input = event && event.target
        const file = input && input.files && input.files[0]
        if (!file) return
        setUploading(true)
        try {
          const url = await uploadImage(file)
          setConfig((current) => ({ ...current, customUrl: url, preset: 'custom' }))
          setStatus('uploaded')
          applyLook({ theme: themeRef }, { ...config, customUrl: url, preset: 'custom' })
        } catch (error) {
          setStatus('error')
        } finally {
          setUploading(false)
          if (input) input.value = ''
        }
      }, [config])

      const permission = props && props.owner && props.owner.inject && props.owner.inject.permission
      // Props from the settings shell are intentionally ignored for data; the
      // page owns its own state store through the Host HTTP surface.

      return h('div', { className: 'ag-page' },
        h('div', { className: 'ag-hero' },
          h('div', { className: 'ag-hero-title' }, translate('settings.title')),
          h('div', { className: 'ag-hero-desc' }, translate('settings.desc')),
        ),

        h(SectionTitle, null, translate('section.appearance')),
        h('div', { className: 'ag-card' },
          h(Row, {
            label: translate('ctl.enabled'),
            hint: translate('ctl.enabledHint'),
          }, h(Switch, { checked: config.enabled, onChange: (value) => set('enabled', value) })),
          h(Row, {
            label: translate('ctl.wallpaper'),
            hint: translate('ctl.wallpaperHint'),
          }, h('div', null,
            h(Gallery, { config, set }),
            (WEB_IMAGES[config.preset] || config.preset === 'pixiv')
              ? h('button', {
                  type: 'button',
                  className: 'ag-btn ag-btn-ghost ag-refresh',
                  onClick: onRefresh,
                  disabled: refreshing,
                }, refreshing ? translate('ctl.refreshing') : translate('ctl.refresh'))
              : null,
          )),
          h(Row, {
            label: translate('ctl.opacity'),
            value: Math.round(config.wallpaperOpacity * 100),
            unit: '%',
          }, h(Slider, {
            label: translate('ctl.opacity'),
            min: 0, max: 100, step: 1,
            value: Math.round(config.wallpaperOpacity * 100),
            onChange: (v) => set('wallpaperOpacity', v / 100),
          })),
          h(Row, {
            label: translate('ctl.brightness'),
            value: Math.round(config.brightness * 100),
            unit: '%',
          }, h(Slider, {
            label: translate('ctl.brightness'),
            min: 40, max: 180, step: 1,
            value: Math.round(config.brightness * 100),
            onChange: (v) => set('brightness', v / 100),
          })),
        ),

        h(SectionTitle, null, translate('section.glass')),
        h('div', { className: 'ag-card' },
          h(Row, {
            label: translate('ctl.blur'),
            value: Math.round(config.blur),
            unit: 'px',
          }, h(Slider, {
            label: translate('ctl.blur'),
            min: 0, max: 40, step: 1,
            value: Math.round(config.blur),
            onChange: (v) => set('blur', v),
          })),
          h(Row, {
            label: translate('ctl.glassOpacity'),
            value: Math.round(config.glassOpacity * 100),
            unit: '%',
          }, h(Slider, {
            label: translate('ctl.glassOpacity'),
            min: 5, max: 100, step: 1,
            value: Math.round(config.glassOpacity * 100),
            onChange: (v) => set('glassOpacity', v / 100),
          })),
          h(Row, {
            label: translate('ctl.overlayOpacity'),
            hint: translate('ctl.overlayOpacityHint'),
            value: Math.round(config.overlayOpacity * 100),
            unit: '%',
          }, h(Slider, {
            label: translate('ctl.overlayOpacity'),
            min: 5, max: 100, step: 1,
            value: Math.round(config.overlayOpacity * 100),
            onChange: (v) => set('overlayOpacity', v / 100),
          })),
          h(Row, {
            label: translate('ctl.saturation'),
            value: Math.round(config.saturation),
            unit: '%',
          }, h(Slider, {
            label: translate('ctl.saturation'),
            min: 100, max: 220, step: 5,
            value: Math.round(config.saturation),
            onChange: (v) => set('saturation', v),
          })),
          h(Row, {
            label: translate('ctl.glow'),
            value: Math.round(config.glow * 100),
            unit: '%',
          }, h(Slider, {
            label: translate('ctl.glow'),
            min: 0, max: 100, step: 1,
            value: Math.round(config.glow * 100),
            onChange: (v) => set('glow', v / 100),
          })),
        ),

        h(SectionTitle, null, translate('section.advanced')),
        h('div', { className: 'ag-card' },
          h(Row, {
            label: translate('ctl.tint'),
          }, h('div', { className: 'ag-segments' },
            ...['auto', 'light', 'dark'].map((key) => h('button', {
              key,
              type: 'button',
              className: `ag-segment${config.tint === key ? ' ag-segment-active' : ''}`,
              onClick: () => set('tint', key),
            }, translate(`tint.${key}`))),
          )),
          h(Row, {
            label: translate('ctl.radius'),
            value: Math.round(config.radius),
            unit: 'px',
          }, h(Slider, {
            label: translate('ctl.radius'),
            min: 0, max: 32, step: 1,
            value: Math.round(config.radius),
            onChange: (v) => set('radius', v),
          })),
          h(Row, {
            label: translate('ctl.customUrl'),
            hint: translate('ctl.customUrlHint'),
          },
            h('input', {
              type: 'text',
              className: 'ag-input',
              value: config.customUrl,
              placeholder: 'https://… 或任何图片接口',
              onChange: (event) => setConfig((current) => ({ ...current, preset: 'custom', customUrl: event.target.value })),
            }),
            h('label', { className: 'ag-btn ag-btn-ghost ag-upload' },
              uploading ? translate('ctl.uploading') : translate('ctl.upload'),
              h('input', {
                type: 'file', accept: 'image/*', style: { display: 'none' },
                onChange: onUpload,
              }),
            ),
            h('div', { className: 'ag-row-hint ag-note' }, translate('ctl.uploadHint')),
          ),
        ),

        h('div', { className: 'ag-about' }, translate('about.hint')),

        h('div', { className: 'ag-actions' },
          h('button', { type: 'button', className: 'ag-btn ag-btn-ghost', onClick: onReset }, translate('ctl.reset')),
          h('button', { type: 'button', className: 'ag-btn ag-btn-primary', onClick: onSave },
            status === 'saving' ? translate('ctl.saving') : translate('ctl.save')),
          status === 'saved' ? h('span', { className: 'ag-status ag-status-ok' }, translate('ctl.saved')) : null,
          status === 'uploaded' ? h('span', { className: 'ag-status ag-status-ok' }, translate('ctl.uploaded')) : null,
          status === 'error' ? h('span', { className: 'ag-status ag-status-error' }, translate('ctl.error')) : null,
        ),
      )
    }

    /* ------------------------------------------------------------------ */
    /* Styles                                                             */
    /* ------------------------------------------------------------------ */

    function stylesheet() {
      return [
        '.ag-page{display:flex;flex-direction:column;gap:16px;max-width:760px;padding:4px 2px 24px;color:var(--dsw-alias-label-primary,#e9edf5)}',
        '.ag-hero{padding:18px 20px;border-radius:18px;border:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.12));',
        'background:linear-gradient(135deg,rgba(86,204,242,.16),rgba(139,92,246,.12)),var(--dsw-alias-bg-layer-2,rgba(20,24,34,.7));',
        '-webkit-backdrop-filter:blur(16px) saturate(140%);backdrop-filter:blur(16px) saturate(140%)}',
        '.ag-hero-title{font-size:20px;font-weight:650;letter-spacing:.3px;margin-bottom:6px}',
        '.ag-hero-desc{font-size:13px;line-height:1.6;color:var(--dsw-alias-label-secondary,#aab2c5)}',
        '.ag-section-title{font-size:12px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;',
        'color:var(--dsw-alias-label-secondary,#8b95ab);margin:6px 2px 2px}',
        '.ag-card{display:flex;flex-direction:column;gap:14px;padding:16px 18px;border-radius:16px;',
        'border:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.1));',
        'background:var(--dsw-alias-bg-layer-1,rgba(18,22,32,.65));',
        '-webkit-backdrop-filter:blur(18px) saturate(140%);backdrop-filter:blur(18px) saturate(140%)}',
        '.ag-row{display:flex;flex-direction:column;gap:8px}',
        '.ag-row-head{display:flex;justify-content:space-between;align-items:center;gap:12px}',
        '.ag-row-label{font-size:14px;font-weight:520}',
        '.ag-row-value{font-size:12px;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-secondary,#9aa3b8)}',
        '.ag-row-hint{font-size:12px;line-height:1.5;color:var(--dsw-alias-label-secondary,#8b95ab)}',
        '.ag-note{margin-top:2px;opacity:.85}',
        '.ag-slider{width:100%;accent-color:var(--dsw-alias-brand-primary,#6aa6ff);cursor:pointer}',
        '.ag-switch{position:relative;width:44px;height:26px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.2));',
        'background:var(--dsw-alias-bg-layer-2,#2a2f3d);cursor:pointer;padding:0;transition:background .2s ease}',
        '.ag-switch-on{background:var(--dsw-alias-brand-primary,#6aa6ff);border-color:transparent}',
        '.ag-switch-knob{position:absolute;top:2px;left:2px;width:20px;height:20px;border-radius:50%;background:#fff;',
        'box-shadow:0 1px 4px rgba(0,0,0,.3);transition:transform .2s ease}',
        '.ag-switch-on .ag-switch-knob{transform:translateX(18px)}',
        '.ag-gallery{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:10px}',
        '.ag-swatch{display:flex;flex-direction:column;gap:6px;padding:6px;border-radius:12px;cursor:pointer;',
        'border:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.12));background:transparent;color:inherit;text-align:center}',
        '.ag-swatch-active{border-color:var(--dsw-alias-brand-primary,#6aa6ff);box-shadow:0 0 0 2px rgba(106,166,255,.25)}',
        '.ag-swatch-art{display:block;width:100%;height:46px;border-radius:8px;background-size:cover;background-position:center}',
        '.ag-swatch-name{font-size:11px;color:var(--dsw-alias-label-secondary,#9aa3b8)}',
        '.ag-segments{display:flex;gap:6px;flex-wrap:wrap}',
        '.ag-segment{padding:6px 12px;border-radius:999px;cursor:pointer;font-size:12px;color:inherit;',
        'border:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.12));background:transparent}',
        '.ag-segment-active{border-color:var(--dsw-alias-brand-primary,#6aa6ff);background:rgba(106,166,255,.12)}',
        '.ag-input{width:100%;box-sizing:border-box;padding:9px 12px;border-radius:10px;font-size:13px;color:inherit;',
        'border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.18));background:var(--dsw-alias-bg-layer-2,rgba(10,12,18,.5))}',
        '.ag-upload{display:inline-flex;align-items:center;justify-content:center;align-self:flex-start;cursor:pointer}',
'.ag-refresh{margin-top:10px;align-self:flex-start;font-size:12px;padding:6px 14px}',
        '.ag-about{font-size:12px;line-height:1.6;color:var(--dsw-alias-label-secondary,#8b95ab);padding:2px 4px}',
        '.ag-actions{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:2px}',
        '.ag-btn{padding:9px 16px;border-radius:10px;font-size:13px;cursor:pointer;border:1px solid transparent}',
        '.ag-btn-ghost{color:inherit;background:transparent;border-color:var(--dsw-alias-border-l2,rgba(255,255,255,.2))}',
        '.ag-btn-primary{color:#fff;background:linear-gradient(135deg,#4f7cff,#7c5cff);border-color:transparent;font-weight:560}',
        '.ag-status{font-size:12px}',
        '.ag-status-ok{color:#4ade80}',
        '.ag-status-error{color:#f87171}',
        '@media (prefers-reduced-motion: reduce){.ag-switch-knob{transition:none}}',
      ].join('')
    }

    function ensurePageStyle() {
      let el
      try {
        el = document.getElementById('aurora-glass-page-style')
      } catch (error) {
        return null
      }
      if (el === null || el === undefined) {
        el = document.createElement('style')
        el.id = 'aurora-glass-page-style'
        el.textContent = stylesheet()
        ;(document.head || document.body).appendChild(el)
      }
      return el
    }

    /** Small nav glyph for the Settings section (currentColor, no external asset). */
    function NavIcon(props) {
      const size = (props && props.owner && props.owner.size) || 16
      return h('svg', {
        width: size, height: size, viewBox: '0 0 16 16', 'aria-hidden': true,
        style: { display: 'block', color: 'currentColor' },
      },
        h('defs', null,
          h('linearGradient', { id: 'ag-nav-g', x1: '0', y1: '0', x2: '1', y2: '1' },
            h('stop', { offset: '0', stopColor: '#22d3ee' }),
            h('stop', { offset: '1', stopColor: '#a78bfa' }),
          ),
        ),
        h('rect', { x: 1, y: 1, width: 14, height: 14, rx: 4, fill: 'url(#ag-nav-g)', opacity: 0.9 }),
        h('path', { d: 'M3 10.5l2.6-3 2.2 2.2 2-2.6 3 3.4', fill: 'none', stroke: '#fff', strokeWidth: 1.3, strokeLinecap: 'round', strokeLinejoin: 'round' }),
      )
    }

    /* ------------------------------------------------------------------ */
    /* Plugin body                                                        */
    /* ------------------------------------------------------------------ */

    const inject = ['slots', 'locale', 'theme']

    function apply(ctx) {
      // Heartbeat: lets the Host confirm this client half actually executed.
      try { void fetch(endpoint('/ping-v2'), { method: 'POST', cache: 'no-store' }).catch(() => {}) } catch (error) { /* ignore */ }

      let t = (key) => ZH[key] ?? EN[key] ?? key
      try {
        ctx.effect(() => {
          const dispose = ctx.locale && typeof ctx.locale.register === 'function'
            ? ctx.locale.register(NS, { zh: ZH, en: EN })
            : null
          return typeof dispose === 'function' ? dispose : () => {}
        }, 'aurora-glass: dictionaries')
        if (ctx.locale && typeof ctx.locale.bind === 'function') {
          const bound = ctx.locale.bind(NS)
          if (typeof bound === 'function') t = bound
        }
      } catch (error) { /* locale is cosmetic */ }
      translate = (key, values) => {
        let template = t(key)
        if (typeof template !== 'string' || template.length === 0 || template === key) {
          template = ZH[key] ?? EN[key] ?? key
        }
        return format(template, values)
      }

      // Keep a reference to the theme service for the settings page's live preview.
      themeRef = (ctx.theme && typeof ctx.theme.getTheme === 'function') ? ctx.theme : null
      if (themeRef === null && ctx.get) {
        try {
          const candidate = ctx.get('theme')
          if (candidate && typeof candidate.getTheme === 'function') themeRef = candidate
        } catch (error) { /* optional service */ }
      }

      try {
        ctx.effect(() => {
          const el = ensurePageStyle()
          return () => {
            try {
              if (el !== null && el !== undefined) el.remove()
            } catch (error) { /* ignore */ }
          }
        }, 'aurora-glass: page stylesheet')
      } catch (error) { /* cosmetic */ }

      // Load saved state and apply the look on boot.
      try {
        ctx.effect(() => {
          let cancelled = false
          loadState().then((config) => {
            if (cancelled) return
            // Seed the Pixiv cache from persisted state so the wallpaper shows
            // immediately, then resolve a fresh URL if Pixiv is selected.
            if (config.pixivUrl) cachedPixivUrl = config.pixivUrl
            applyLook(ctx, config)
            if (config.preset === 'pixiv') {
              resolvePixivUrl(ctx).catch(() => { /* keep persisted/fallback */ })
            }
          }).catch(() => { /* shipped look remains */ })
          return () => {
            cancelled = true
            releaseLook(ctx)
          }
        }, 'aurora-glass: boot appearance')
      } catch (error) { /* cosmetic */ }

      try {
        ctx.slots.inject('shell.overlay', () => ctx.slots.register(
          { name: 'shell.overlay', id: NS, order: 5, label: 'Aurora Glass wallpaper' },
          Wall,
        ))
      } catch (error) { /* overlay is cosmetic */ }

      try {
        ctx.slots.inject('settings.section', () => ctx.slots.register(
          {
            name: 'settings.section',
            id: NS,
            order: 13,
            label: typeof t === 'function' ? String(t('nav')) : 'Aurora Glass',
            locale: NS,
          },
          SettingsSection,
        ))
      } catch (error) {
        try {
          console.error('[aurora-glass] settings section registration failed:', error && error.message)
        } catch (error) { /* no console */ }
      }

      try {
        ctx.slots.inject('settings.section.icon', () => ctx.slots.register(
          { name: 'settings.section.icon', id: NS, order: 13 },
          NavIcon,
        ))
      } catch (error) { /* icon is cosmetic */ }
    }

    exports.apply = apply
    exports.inject = inject
    return module.exports
  },
})
