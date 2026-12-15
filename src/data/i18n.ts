import type { Lang } from "./catalog";

export function tr(lang: Lang, en: string, zh: string): string {
  return lang === "zh" ? zh : en;
}

export const UI_COPY = {
  en: {
    brand: "Jellyboo",
    brandTag: "Local Browser Workspace",
    searchPlaceholder: "Search tools...",
    home: "Home",
    recent: "Recent",
    favorites: "Favorites",
    toolsHeading: "Categories",
    privacy: "Privacy",
    switchTheme: "Switch theme",
    dashboard: "Dashboard",
    openFile: "Open file",
    studentProjectNotice:
      "This is a student project and is not affiliated with or associated with jellykit.org in any way.",
    dismissStudentProjectNotice: "Dismiss student project notice",
    heroKicker: "Jellyboo Workspace · Runs in your browser",
    heroTitleLead: "Everything you need,",
    heroTitleAccent: "right in your browser.",
    heroSubtitle:
      "Photo optimization, PDF assembly, data conversion, developer formatters, design tokens, and media tools in one fast local workspace — every file stays on your device with zero sign-up.",
    findTool: "Find a tool",
    readOverview: "Read overview",
    dropKicker: "Universal drop",
    dropZero: "Zero upload",
    dropTitle: "Drop anything",
    dropDesc:
      "Drop a file or paste from clipboard — we detect the format and route you to the right tool.",
    dropTypes: "Image · PDF · CSV · JSON · ZIP · Text · Audio · Video",
    chooseFile: "Choose file",
    dropHint: "Drop a file or press Ctrl+V",
    detectedFile: "Detected file",
    clearFile: "Clear",
    openWith: "Open in",
    statTools: "Tools",
    statCategories: "Categories",
    statUploads: "Uploads",
    popular: "Popular",
    quickActions: "Quick actions",
    localHistory: "Local history",
    recentTools: "Recent tools",
    recentEmpty:
      "Tools you open show up here so you can pick up where you left off. Stored only in this browser.",
    pinned: "Pinned",
    favoritesTitle: "Favorites",
    favoritesEmpty:
      "Click the star on any tool header to pin it here. Favorites stay in this browser.",
    clearRecent: "Clear history",
    browse: "Browse",
    browseByCategory: "Browse by category",
    categoriesCount: "13 categories",
    openTool: "Open tool",
    showAllPrefix: "Show all",
    showLess: "Show fewer",
    overviewKicker: "Overview",
    overviewTitle: "What is Jellyboo?",
    overviewP1:
      "Jellyboo is a privacy-first browser workspace built for everyday file, code, and media workflows. You get practical utilities spanning photo compression, PDF assembly, CSV and JSON conversion, developer formatting, text cleanup, CSS gradients, résumé layouts, ZIP archiving, unit math, business quotes, social checks, cryptographic passwords, and audio trimming.",
    overviewP2:
      "Unlike remote conversion portals that queue uploads on external servers, the workspace executes every operation directly inside your current browser tab. Raw bytes never cross the network — delivering instant responsiveness alongside strict privacy.",
    highlightsTitle: "Highlights",
    highlights: [
      {
        title: "Instant launch",
        desc: "No desktop downloads or sign-up walls — start straight from your tab.",
      },
      {
        title: "Local-first engine",
        desc: "Powered by native Web APIs so sensitive files never touch external storage.",
      },
      {
        title: "Keyboard & dropzone",
        desc: "Search across all categories with Ctrl/⌘+K or drop any file to route automatically.",
      },
      {
        title: "Bilingual support",
        desc: "Switch cleanly between English and Chinese without losing your workspace state.",
      },
    ],
    workflowKicker: "Workflow",
    workflowTitle: "How to use Jellyboo in 3 steps",
    steps: [
      {
        num: "01",
        title: "Choose a utility or drop a file",
        desc: "Pick a module from the sidebar or search modal, or drag any file onto the home dropzone to detect its format and jump straight in.",
      },
      {
        num: "02",
        title: "Tune parameters locally",
        desc: "Adjust compression quality, target dimensions, PDF page ranges, timestamps, or color stops. Computation runs locally in memory with zero transfer wait.",
      },
      {
        num: "03",
        title: "Copy, download, or print",
        desc: "Save finished exports directly to disk, copy formatted text, or print clean sheets. Closing the tab clears working memory cleanly.",
      },
    ],
    useCasesKicker: "Use cases",
    useCasesTitle: "Popular workflows on Jellyboo",
    useCases: [
      {
        title: "Office PDFs & photo prep",
        desc: "Before emailing attachments or submitting portals, shrink oversized photos, convert WebP/JPG assets, or merge and split multi-page PDF packets locally.",
        tools: ["image-compress", "pdf-merge"],
      },
      {
        title: "Developer formatting & data",
        desc: "Validate JSON syntax, convert CSV/JSON tables, decode URLs and JWTs, and inspect epoch timestamps without leaking proprietary payloads.",
        tools: ["json-formatter", "csv-json"],
      },
      {
        title: "Design tokens & publishing",
        desc: "Translate HEX/RGB/HSL palettes, dial in CSS gradients and layered box shadows, check WCAG contrast, and generate crisp QR codes.",
        tools: ["color", "qr"],
      },
      {
        title: "Security & quick media edits",
        desc: "Create high-entropy passwords and file SHA-256 digests via Web Crypto, or capture full-resolution video frames and trim audio to WAV.",
        tools: ["password", "audio-trim"],
      },
    ],
    faqKicker: "FAQ",
    faqTitle: "Frequently asked questions",
    faqs: [
      {
        q: "What is Jellyboo?",
        a: "Jellyboo is a free browser workspace that brings together everyday utilities for images, PDFs, CSV/JSON datasets, formatting, design, security, and media. Everything runs directly in your tab with no desktop install.",
      },
      {
        q: "Does Jellyboo upload my files to a server?",
        a: "No. Every document, photo, or archive stays inside your own browser memory and runs through standard Web APIs. Nothing leaves your device, keeping private contracts, invoices, and source code safe.",
      },
      {
        q: "Is Jellyboo free and account-free?",
        a: "Yes. Every utility is completely free with no sign-up, no watermarks, and no daily quotas. Open the workspace and start working right away.",
      },
      {
        q: "Which file formats work on Jellyboo?",
        a: "You can process JPG, PNG, WebP, and SVG images, PDF packets, CSV and JSON tables, ZIP archives, Markdown and plain text, plus audio and video clips. Drag any file into the dropzone to detect its format immediately.",
      },
      {
        q: "Can I keep working offline once the page loads?",
        a: "Yes. Because transformations execute directly inside your browser engine, tasks such as photo compression, PDF merging, and JSON validation continue working without network round-trips.",
      },
      {
        q: "Where are recent history and favorites stored?",
        a: "Your recent list and pinned favorites stay strictly inside your browser localStorage. Nothing is synced to remote servers, and you can clear history anytime.",
      },
      {
        q: "How does Jellyboo differ from cloud converters?",
        a: "Cloud converters require uploading large attachments, waiting in server queues, and trusting external retention rules. Local processing eliminates transfer delays while giving you full custody of every byte.",
      },
    ],
    privacyKicker: "Privacy",
    privacyTitle: "Your files stay on your device.",
    privacyCards: [
      {
        title: "No uploads",
        desc: "Files are read strictly by this tab and handled through native browser APIs.",
      },
      {
        title: "No account",
        desc: "Zero sign-up required. Recent history and favorites stay in localStorage only.",
      },
      {
        title: "No cloud AI",
        desc: "No third-party cloud processing endpoints — private assets never leave disk.",
      },
      {
        title: "Works offline",
        desc: "Once loaded, local modules keep operating cleanly without an active connection.",
      },
    ],
    footerTagline: "Nothing leaves your device.",
    useSample: "Use sample",
    reset: "Reset",
    related: "Related",
    favoriteAdd: "Add to favorites",
    favoriteRemove: "Remove from favorites",
    searchModalPlaceholder: "Search tools by name, format, or keyword...",
    noSearchResults:
      'No matching tools found. Try another keyword like "PDF", "JSON", or "QR".',
    allCategoriesFilter: "All",
  },
  zh: {
    brand: "Jellyboo",
    brandTag: "本地浏览器工具台",
    searchPlaceholder: "搜索工具...",
    home: "首页",
    recent: "最近使用",
    favorites: "我的收藏",
    toolsHeading: "工具分类",
    privacy: "隐私保障",
    switchTheme: "切换主题",
    dashboard: "工作台",
    openFile: "打开文件",
    studentProjectNotice:
      "这是一个学生项目，与 jellykit.org 没有任何关联或隶属关系。",
    dismissStudentProjectNotice: "关闭学生项目声明",
    heroKicker: "Jellyboo 工作台 · 浏览器本地运行",
    heroTitleLead: "常用效率工具，",
    heroTitleAccent: "全部就在浏览器里。",
    heroSubtitle:
      "将图片压缩、PDF 处理、数据转换、代码格式化、文本清理、设计配色与音视频剪辑汇聚于同一个快速工作台 —— 所有文件仅在本地设备处理，无需注册登录。",
    findTool: "查找工具",
    readOverview: "查看介绍",
    dropKicker: "通用拖放区",
    dropZero: "零上传",
    dropTitle: "拖入任意文件",
    dropDesc: "拖放文件或按 Ctrl+V 粘贴，即时识别格式并直达匹配工具。",
    dropTypes: "图片 · PDF · CSV · JSON · ZIP · 文本 · 音频 · 视频",
    chooseFile: "选择文件",
    dropHint: "拖放文件或按 Ctrl+V",
    detectedFile: "已识别文件",
    clearFile: "清除",
    openWith: "使用此工具打开",
    statTools: "可用工具",
    statCategories: "功能分类",
    statUploads: "上传次数",
    popular: "热门",
    quickActions: "快捷入口",
    localHistory: "本地记录",
    recentTools: "最近使用",
    recentEmpty:
      "打开过的工具会自动记录在这里，方便继续处理。仅保存在当前浏览器中。",
    pinned: "已置顶",
    favoritesTitle: "收藏夹",
    favoritesEmpty: "点击任意工具顶栏的星标即可收藏，记录仅保存在本地浏览器。",
    clearRecent: "清空记录",
    browse: "浏览",
    browseByCategory: "按分类浏览",
    categoriesCount: "13 个分类",
    openTool: "打开工具",
    showAllPrefix: "查看全部",
    showLess: "收起",
    overviewKicker: "概述",
    overviewTitle: "什么是 Jellyboo？",
    overviewP1:
      "Jellyboo 是一个坚持隐私优先的浏览器端效率工作台，内置图片压缩与转换、PDF 合并拆分、CSV/JSON 互转、开发编解码、文本统计、CSS 渐变阴影、简历排版、ZIP 打包解压、单位换算、商务报价发票、社交字数检测、加密密码以及音频裁剪等实用功能。",
    overviewP2:
      "与需要将文件上传到远端服务器的在线转换网站不同，Jellyboo 的全部操作都在当前浏览器标签页内直接完成。原始字节绝不离开您的设备，兼顾毫秒级响应与彻底的数据安全。",
    highlightsTitle: "核心亮点",
    highlights: [
      {
        title: "即开即用",
        desc: "无需下载安装桌面软件，无需注册账号，打开标签页即可开始处理。",
      },
      {
        title: "本地优先引擎",
        desc: "基于标准 Web API 构建，敏感合同、票据与源码绝不触碰外部存储。",
      },
      {
        title: "快捷键与拖放路由",
        desc: "使用 Ctrl/⌘+K 全局检索所有工具，或直接拖入文件自动匹配入口。",
      },
      {
        title: "双语无缝切换",
        desc: "随时在中英文界面间切换，不中断当前工作状态。",
      },
    ],
    workflowKicker: "使用流程",
    workflowTitle: "三步完成本地处理",
    steps: [
      {
        num: "01",
        title: "选择工具或拖入文件",
        desc: "从左侧栏或 Ctrl+K 搜索打开工具，或直接把文件拖入首页识别区。",
      },
      {
        num: "02",
        title: "本地调节参数",
        desc: "设置压缩质量、缩放尺寸、PDF 页码范围或色阶参数，全程零传输等待。",
      },
      {
        num: "03",
        title: "复制、下载或打印",
        desc: "直接保存成品到本地磁盘、复制文本或打印文档，关闭标签页即清理内存。",
      },
    ],
    useCasesKicker: "应用场景",
    useCasesTitle: "常见高频工作流",
    useCases: [
      {
        title: "办公 PDF 与图片整理",
        desc: "发送邮件或提交材料前，在本地压缩大图、转换格式或合并拆分多页 PDF。",
        tools: ["image-compress", "pdf-merge"],
      },
      {
        title: "开发调试与数据清洗",
        desc: "校验 JSON 语法、转换 CSV/JSON 表格、解析 JWT 与时间戳，避免敏感数据外泄。",
        tools: ["json-formatter", "csv-json"],
      },
      {
        title: "设计规范与内容发布",
        desc: "转换色值、调试 CSS 渐变与阴影、检验 WCAG 对比度并生成高清二维码。",
        tools: ["color", "qr"],
      },
      {
        title: "安全密钥与轻量化媒体",
        desc: "通过 Web Crypto 生成高熵密码与 SHA-256 校验码，或截取视频帧与裁剪 WAV 音频。",
        tools: ["password", "audio-trim"],
      },
    ],
    faqKicker: "常见问题",
    faqTitle: "常见问题解答",
    faqs: [
      {
        q: "什么是 Jellyboo？",
        a: "Jellyboo 是一个免费的浏览器端综合工具台，覆盖图片、PDF、数据、开发、文本、设计、安全与音视频处理，打开网页即可使用。",
      },
      {
        q: "我的文件会被上传到服务器吗？",
        a: "绝对不会。所有文件仅在您的浏览器内存与原生 Web API 中读取处理，不会产生任何文件上传流量。",
      },
      {
        q: "是否完全免费且免注册？",
        a: "是的。所有工具均免费开放，无水印、无每日次数限制，也不需要登录账号。",
      },
      {
        q: "支持哪些文件格式？",
        a: "支持 JPG/PNG/WebP/SVG 图片、PDF 文档、CSV/JSON 表格、ZIP 压缩包、Markdown/纯文本以及常见音视频文件。",
      },
      {
        q: "页面加载后断网还能继续使用吗？",
        a: "可以。核心转换逻辑均在浏览器本地执行，图片压缩、PDF 合并与 JSON 校验等在断网状态下依然可用。",
      },
      {
        q: "最近使用和收藏保存在哪里？",
        a: "仅保存在您当前浏览器的 localStorage 中，不会同步至任何远端服务器，可随时清空。",
      },
      {
        q: "与传统云端在线转换网站有何区别？",
        a: "云端工具需要上传大文件并排队处理，存在隐私与等待成本；本地处理即时响应且完全由您掌控数据。",
      },
    ],
    privacyKicker: "隐私承诺",
    privacyTitle: "所有文件始终留在您的设备上。",
    privacyCards: [
      {
        title: "绝不上传",
        desc: "文件仅在当前标签页内读取，通过浏览器原生接口本地处理。",
      },
      {
        title: "无需账号",
        desc: "免注册免登录，使用记录与收藏仅存放于本地 localStorage。",
      },
      {
        title: "无云端中转",
        desc: "不经过第三方云端处理节点，私密资料绝不离开本地磁盘。",
      },
      {
        title: "离线可用",
        desc: "页面就绪后，本地计算与转换模块无需网络即可流畅运行。",
      },
    ],
    footerTagline: "一切处理皆在本地，绝不离开您的设备。",
    useSample: "加载示例",
    reset: "重置",
    related: "相关工具",
    favoriteAdd: "加入收藏",
    favoriteRemove: "取消收藏",
    searchModalPlaceholder: "输入工具名称、文件格式或关键词搜索...",
    noSearchResults: '未找到匹配工具，试试搜索 "PDF"、"JSON" 或 "二维码"。',
    allCategoriesFilter: "全部",
  },
} as const;
