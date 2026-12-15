export type Lang = 'en' | 'zh';

export interface CategoryMeta {
  id: string;
  index: string;
  name: Record<Lang, string>;
  desc: Record<Lang, string>;
}

export interface ToolMeta {
  slug: string;
  category: string;
  title: Record<Lang, string>;
  desc: Record<Lang, string>;
  keywords: string[];
  accepts?: string[];
  featured?: boolean;
}

export const CATEGORIES: CategoryMeta[] = [
  {
    id: 'images',
    index: '01',
    name: { en: 'Images', zh: '图像' },
    desc: {
      en: 'Edit, convert, resize, crop, and optimize images locally.',
      zh: '在本地编辑、转换、缩放、裁剪与压缩图像。',
    },
  },
  {
    id: 'pdf',
    index: '02',
    name: { en: 'PDF', zh: 'PDF 文档' },
    desc: {
      en: 'Merge, split, rotate, watermark, and reorder PDF pages without uploading.',
      zh: '无需上传即可合并、拆分、旋转和重排 PDF 页面。',
    },
  },
  {
    id: 'data',
    index: '03',
    name: { en: 'Data', zh: '数据' },
    desc: {
      en: 'Convert, clean, deduplicate, and inspect CSV, JSON, and YAML datasets.',
      zh: '转换、清理、去重与查看结构化 CSV、JSON 和 YAML 数据。',
    },
  },
  {
    id: 'developer',
    index: '04',
    name: { en: 'Developer', zh: '开发' },
    desc: {
      en: 'Formatters, encoders, regex, JWT, diffing, and time converters for daily coding.',
      zh: '面向日常开发的格式化、编解码、正则、JWT、对比与时间工具。',
    },
  },
  {
    id: 'text',
    index: '05',
    name: { en: 'Text', zh: '文本' },
    desc: {
      en: 'Write, clean, count, sort, and transform plain text and Markdown.',
      zh: '撰写、清理、统计、排序与转换纯文本和 Markdown。',
    },
  },
  {
    id: 'design',
    index: '06',
    name: { en: 'Design', zh: '设计' },
    desc: {
      en: 'Colors, CSS gradients, shadows, contrast checks, and SVG previews.',
      zh: '色彩转换、CSS 渐变、阴影生成、对比度检查与 SVG 预览。',
    },
  },
  {
    id: 'career',
    index: '07',
    name: { en: 'Career', zh: '职场' },
    desc: {
      en: 'Printable résumé layouts, cover letters, and job keyword checks.',
      zh: '可打印简历排版、求职信与职位关键词匹配。',
    },
  },
  {
    id: 'files',
    index: '08',
    name: { en: 'Files', zh: '文件' },
    desc: {
      en: 'Inspect headers, bundle ZIP archives, and unpack files right in the tab.',
      zh: '检查文件头特征、打包与解压 ZIP 归档文件。',
    },
  },
  {
    id: 'utilities',
    index: '09',
    name: { en: 'Utilities', zh: '实用工具' },
    desc: {
      en: 'Unit converters, aspect ratios, compound interest, and QR generators.',
      zh: '单位换算、宽高比计算、复利测算与二维码生成。',
    },
  },
  {
    id: 'business',
    index: '10',
    name: { en: 'Business', zh: '商务' },
    desc: {
      en: 'Pricing calculators and printable business quotes, invoices, and receipts.',
      zh: '折扣毛利计算器与可打印商务报价单、发票和收据。',
    },
  },
  {
    id: 'social',
    index: '11',
    name: { en: 'Social', zh: '社交' },
    desc: {
      en: 'Character limits, hashtags, caption formatting, and share links.',
      zh: '各平台字数限制检查、标签整理、文案排版与分享链接生成。',
    },
  },
  {
    id: 'security',
    index: '12',
    name: { en: 'Security', zh: '安全' },
    desc: {
      en: 'Local passwords, passphrases, random keys, and cryptographic checksums.',
      zh: '本地强密码、助记词、随机密钥与 SHA-256 文件校验。',
    },
  },
  {
    id: 'media',
    index: '13',
    name: { en: 'Media', zh: '音视频' },
    desc: {
      en: 'Inspect media metadata, grab video frames, render waveforms, and trim audio.',
      zh: '读取音视频元数据、截取视频帧、生成波形图与裁剪音频。',
    },
  },
];

export const TOOLS: ToolMeta[] = [
  // 01 Images
  {
    slug: 'image-compress',
    category: 'images',
    featured: true,
    accepts: ['image/*'],
    keywords: ['compress', 'jpg', 'png', 'webp', 'reduce', 'kb', 'zip', 'optimize'],
    title: { en: 'Image Compressor', zh: '图片压缩' },
    desc: {
      en: 'Compress JPG, PNG, and WebP locally with quality control, Target KB solver, Before/After compare, and batch ZIP.',
      zh: '本地压缩 JPG、PNG、WebP 图片，支持目标 KB 大小、前后对比与批量打包下载。',
    },
  },
  {
    slug: 'image-resize',
    category: 'images',
    featured: true,
    accepts: ['image/*'],
    keywords: ['resize', 'dimensions', 'width', 'height', 'scale', 'pixels'],
    title: { en: 'Image Resizer', zh: '图片缩放' },
    desc: {
      en: 'Resize images locally by pixels, percentage, or social presets with aspect ratio lock and batch ZIP.',
      zh: '按像素、百分比或社交尺寸预设本地缩放图片，支持锁定比例与批量导出。',
    },
  },
  {
    slug: 'image-convert',
    category: 'images',
    featured: true,
    accepts: ['image/*'],
    keywords: ['convert', 'png', 'jpeg', 'webp', 'format'],
    title: { en: 'Image Converter', zh: '图片格式转换' },
    desc: {
      en: 'Convert between PNG, JPEG, and WebP directly in your browser with batch download.',
      zh: '直接在浏览器中互转 PNG、JPEG 与 WebP 格式。',
    },
  },
  {
    slug: 'image-rotate',
    category: 'images',
    featured: true,
    accepts: ['image/*'],
    keywords: ['rotate', 'flip', 'mirror', '90', '180', '270'],
    title: { en: 'Image Rotator', zh: '图片旋转与翻转' },
    desc: {
      en: 'Rotate images by 90°, 180°, 270°, or custom angle and flip horizontally or vertically.',
      zh: '按 90°、180°、270° 或任意角度旋转图片，并支持水平或垂直镜像翻转。',
    },
  },
  {
    slug: 'image-crop',
    category: 'images',
    featured: true,
    accepts: ['image/*'],
    keywords: ['crop', 'trim', 'aspect', 'circle', 'avatar'],
    title: { en: 'Image Cropper', zh: '图片裁剪' },
    desc: {
      en: 'Interactive canvas cropper with drag handles, aspect presets, circle mask, and lossless export.',
      zh: '支持拖拽框选、常见比例预设、圆形裁切与无损导出的浏览器裁剪工具。',
    },
  },
  {
    slug: 'photo-editor',
    category: 'images',
    featured: true,
    accepts: ['image/*'],
    keywords: ['filter', 'brightness', 'contrast', 'saturation', 'grayscale', 'sepia', 'blur'],
    title: { en: 'Photo Editor', zh: '照片调色编辑' },
    desc: {
      en: 'Adjust brightness, contrast, saturation, blur, and classic filters locally with instant export.',
      zh: '本地调节亮度、对比度、饱和度、模糊与滤镜，实时预览并导出。',
    },
  },
  {
    slug: 'image-color-picker',
    category: 'images',
    accepts: ['image/*'],
    keywords: ['eyedropper', 'sample', 'hex', 'palette', 'dominant'],
    title: { en: 'Image Color Picker', zh: '图片取色器' },
    desc: {
      en: 'Click anywhere on a local image to sample HEX, RGB, and HSL values and extract dominant colors.',
      zh: '点击本地图片任意像素读取 HEX、RGB、HSL 色值并提取主色板。',
    },
  },
  {
    slug: 'image-redact',
    category: 'images',
    featured: true,
    accepts: ['image/*'],
    keywords: ['redact', 'censor', 'pixelate', 'privacy', 'mask', '打码', '遮挡', '隐私'],
    title: { en: 'Image Redact', zh: '图片隐私遮挡' },
    desc: {
      en: 'Mark sensitive areas to cover or pixelate locally before sharing an image.',
      zh: '标记图片中的敏感区域，在本地遮挡或像素化后再分享。',
    },
  },
  {
    slug: 'image-contact-sheet',
    category: 'images',
    accepts: ['image/*'],
    keywords: ['contact sheet', 'thumbnail grid', 'proof sheet', 'grid', '缩略图', '联系表'],
    title: { en: 'Contact Sheet Maker', zh: '图片联系表' },
    desc: {
      en: 'Arrange a batch of images into a labeled thumbnail grid and export one PNG.',
      zh: '将多张图片排成带文件名的缩略图网格，并导出为 PNG。',
    },
  },
  {
    slug: 'image-watermark',
    category: 'images',
    accepts: ['image/*'],
    keywords: ['watermark', 'stamp', 'copyright', 'batch', '水印', '版权'],
    title: { en: 'Image Watermark', zh: '图片水印' },
    desc: {
      en: 'Stamp adjustable text watermarks on one or more images locally.',
      zh: '在本地为一张或多张图片添加可调节的文字水印。',
    },
  },
  {
    slug: 'image-split',
    category: 'images',
    accepts: ['image/*'],
    keywords: ['split', 'tiles', 'grid', 'instagram', '切图', '分割'],
    title: { en: 'Image Splitter', zh: '图片网格切分' },
    desc: {
      en: 'Cut an image into evenly sized rows and columns and download the tiles as a ZIP.',
      zh: '将图片均匀切分为多行多列，并打包下载所有图片块。',
    },
  },
  {
    slug: 'image-combine',
    category: 'images',
    accepts: ['image/*'],
    keywords: ['combine', 'join', 'side by side', 'collage', '拼接', '合并'],
    title: { en: 'Image Combiner', zh: '图片拼接' },
    desc: {
      en: 'Join images side-by-side or stacked with adjustable spacing and background.',
      zh: '将多张图片横向或纵向拼接，并自定义间距与背景色。',
    },
  },
  {
    slug: 'image-compare',
    category: 'images',
    accepts: ['image/*'],
    keywords: ['compare', 'difference', 'before after', '对比', '差异'],
    title: { en: 'Image Compare', zh: '图片对比' },
    desc: {
      en: 'Compare two images with a reveal slider or a local difference view.',
      zh: '通过滑动揭示或差异视图在本地对比两张图片。',
    },
  },
  {
    slug: 'favicon-generator',
    category: 'images',
    accepts: ['image/*'],
    keywords: ['favicon', 'app icon', 'icon', 'website', '网站图标', '应用图标'],
    title: { en: 'Favicon & App Icon Generator', zh: '网站与应用图标生成器' },
    desc: {
      en: 'Create a ZIP of common square PNG icon sizes from one image.',
      zh: '从一张图片生成常用尺寸的方形 PNG 图标并打包下载。',
    },
  },
  {
    slug: 'image-metadata',
    category: 'images',
    accepts: ['image/*'],
    keywords: ['metadata', 'exif', 'gps', 'camera', 'remove metadata', '元数据', '拍摄信息', '位置'],
    title: { en: 'Image Metadata & Cleaner', zh: '图片元数据查看与清除' },
    desc: {
      en: 'Inspect dimensions and available JPEG EXIF details, then export a metadata-free PNG.',
      zh: '查看图片尺寸与可读取的 JPEG EXIF 信息，并导出不含元数据的 PNG。',
    },
  },

  // 02 PDF
  {
    slug: 'pdf-merge',
    category: 'pdf',
    featured: true,
    accepts: ['application/pdf'],
    keywords: ['merge', 'combine', 'join', 'pdf'],
    title: { en: 'Merge PDF', zh: '合并 PDF' },
    desc: {
      en: 'Combine multiple PDF files locally with drag reorder, page counts, and instant download.',
      zh: '在本地将多个 PDF 文件按顺序合并为一个文档。',
    },
  },
  {
    slug: 'pdf-split',
    category: 'pdf',
    featured: true,
    accepts: ['application/pdf'],
    keywords: ['split', 'extract', 'pages', 'range', 'pdf'],
    title: { en: 'Split PDF', zh: '拆分 PDF' },
    desc: {
      en: 'Extract a specific page range into a clean standalone PDF or split all pages into a ZIP.',
      zh: '按指定页码范围提取独立 PDF，或将所有页面拆分为 ZIP 压缩包。',
    },
  },
  {
    slug: 'pdf-rotate',
    category: 'pdf',
    featured: true,
    accepts: ['application/pdf'],
    keywords: ['rotate', '90', '180', '270', 'pdf'],
    title: { en: 'Rotate PDF', zh: '旋转 PDF' },
    desc: {
      en: 'Rotate all or selected PDF pages by 90°, 180°, or 270° and download immediately.',
      zh: '将全部或指定 PDF 页面旋转 90°、180° 或 270° 并立即下载。',
    },
  },
  {
    slug: 'images-to-pdf',
    category: 'pdf',
    featured: true,
    accepts: ['image/*'],
    keywords: ['jpg', 'png', 'pdf', 'convert', 'document'],
    title: { en: 'Images to PDF', zh: '图片转 PDF' },
    desc: {
      en: 'Combine multiple JPG, PNG, or WebP images into a multi-page A4 or Letter PDF document.',
      zh: '将多张图片合成为支持 A4 或 Letter 版式的 PDF 文档。',
    },
  },
  {
    slug: 'pdf-delete-pages',
    category: 'pdf',
    featured: true,
    accepts: ['application/pdf'],
    keywords: ['delete', 'remove', 'pages', 'pdf'],
    title: { en: 'Delete PDF Pages', zh: '删除 PDF 页面' },
    desc: {
      en: 'Remove selected page numbers or ranges and save a clean PDF without uploads.',
      zh: '移除不需要的 PDF 页码或范围并保存干净文档。',
    },
  },
  {
    slug: 'pdf-reverse',
    category: 'pdf',
    featured: true,
    accepts: ['application/pdf'],
    keywords: ['reverse', 'order', 'flip', 'pdf'],
    title: { en: 'Reverse PDF Pages', zh: '反转 PDF 页序' },
    desc: {
      en: 'Reverse the page order of a PDF document locally in one click.',
      zh: '一键将 PDF 文档的页面顺序完全反转。',
    },
  },
  {
    slug: 'pdf-watermark',
    category: 'pdf',
    accepts: ['application/pdf'],
    keywords: ['watermark', 'stamp', 'text', 'confidential', 'pdf'],
    title: { en: 'Watermark PDF', zh: 'PDF 添加水印' },
    desc: {
      en: 'Stamp custom diagonal text watermarks across every page of a PDF locally.',
      zh: '在本地为 PDF 每页添加自定义斜向文字水印。',
    },
  },
  {
    slug: 'pdf-organizer',
    category: 'pdf',
    accepts: ['application/pdf'],
    keywords: ['organize', 'reorder', 'pages', 'thumbnail', 'drag', 'pdf'],
    title: { en: 'PDF Reorder & Organizer', zh: 'PDF 页面排序与整理' },
    desc: {
      en: 'Reorder PDF pages visually with thumbnails, drag and drop, or keyboard-friendly controls.',
      zh: '通过页面缩略图、拖放或键盘友好的控件直观调整 PDF 页面顺序。',
    },
  },
  {
    slug: 'pdf-annotate',
    category: 'pdf',
    accepts: ['application/pdf'],
    keywords: ['annotate', 'highlight', 'notes', 'draw', 'signature', 'pdf'],
    title: { en: 'PDF Annotate', zh: 'PDF 批注' },
    desc: {
      en: 'Add highlights, notes, freehand drawings, and handwritten signatures to PDF pages.',
      zh: '为 PDF 页面添加高亮、便签、手绘和手写签名。',
    },
  },
  {
    slug: 'pdf-page-numbers',
    category: 'pdf',
    accepts: ['application/pdf'],
    keywords: ['page numbers', 'numbering', 'pagination', 'pdf'],
    title: { en: 'PDF Page Numbers', zh: 'PDF 页码' },
    desc: {
      en: 'Add page numbers with a starting number, format, size, and position.',
      zh: '自定义起始页码、格式、字号和位置，为 PDF 添加页码。',
    },
  },
  {
    slug: 'pdf-compare',
    category: 'pdf',
    accepts: ['application/pdf'],
    keywords: ['compare', 'difference', 'diff', 'revision', 'pdf'],
    title: { en: 'PDF Compare', zh: 'PDF 对比' },
    desc: {
      en: 'Compare matching PDF pages side by side or highlight visual differences locally.',
      zh: '在本地并排比较 PDF 页面或高亮显示视觉差异。',
    },
  },
  {
    slug: 'pdf-to-text',
    category: 'pdf',
    accepts: ['application/pdf'],
    keywords: ['extract', 'text', 'copy', 'pdf to text', 'pdf'],
    title: { en: 'PDF to Text', zh: 'PDF 转文本' },
    desc: {
      en: 'Extract selectable text from every PDF page and copy or save it as a text file.',
      zh: '提取 PDF 所有页面中的可选择文本，并复制或保存为文本文件。',
    },
  },
  {
    slug: 'pdf-inspector',
    category: 'pdf',
    accepts: ['application/pdf'],
    keywords: ['inspect', 'metadata', 'properties', 'page size', 'pdf'],
    title: { en: 'PDF Inspector', zh: 'PDF 检查器' },
    desc: {
      en: 'Inspect PDF metadata, version, file size, page dimensions, orientation, and rotation.',
      zh: '查看 PDF 元数据、版本、文件大小、页面尺寸、方向和旋转角度。',
    },
  },
  {
    slug: 'pdf-attachments',
    category: 'pdf',
    accepts: ['application/pdf'],
    keywords: ['attachments', 'embedded files', 'extract files', 'pdf'],
    title: { en: 'PDF Attachments', zh: 'PDF 附件' },
    desc: {
      en: 'List and save files embedded in a PDF, individually or together as a ZIP.',
      zh: '列出并保存 PDF 中嵌入的文件，可单独下载或打包为 ZIP。',
    },
  },
  {
    slug: 'pdf-structure',
    category: 'pdf',
    accepts: ['application/pdf'],
    keywords: ['structure', 'tags', 'tagged pdf', 'accessibility', 'pdf'],
    title: { en: 'PDF Structure Inspector', zh: 'PDF 结构检查器' },
    desc: {
      en: 'Inspect the existing tagged structure tree and semantic roles by page.',
      zh: '按页面检查 PDF 中现有的标记结构树和语义角色。',
    },
  },

  // 03 Data
  {
    slug: 'csv-json',
    category: 'data',
    featured: true,
    accepts: ['.csv', '.tsv', 'text/csv'],
    keywords: ['csv', 'json', 'convert', 'parse', 'table'],
    title: { en: 'CSV to JSON', zh: 'CSV 转 JSON' },
    desc: {
      en: 'Parse delimited CSV tables into clean typed JSON arrays with custom delimiter support.',
      zh: '将 CSV 表格解析为结构化 JSON 数组，支持自定义分隔符与类型推断。',
    },
  },
  {
    slug: 'json-csv',
    category: 'data',
    featured: true,
    accepts: ['.json', 'application/json'],
    keywords: ['json', 'csv', 'export', 'flatten', 'spreadsheet'],
    title: { en: 'JSON to CSV', zh: 'JSON 转 CSV' },
    desc: {
      en: 'Flatten JSON object arrays into spreadsheet-ready CSV with instant table preview.',
      zh: '将 JSON 数组展平为可直接导入电子表格的 CSV 文件。',
    },
  },
  {
    slug: 'csv-preview',
    category: 'data',
    featured: true,
    accepts: ['.csv', '.tsv', 'text/csv'],
    keywords: ['csv', 'table', 'viewer', 'sort', 'filter'],
    title: { en: 'CSV Studio & Viewer', zh: 'CSV 表格查看器' },
    desc: {
      en: 'Inspect, search, and sort delimited CSV data in a clean interactive table view.',
      zh: '在可搜索、可排序的交互式表格中查看 CSV 数据。',
    },
  },
  {
    slug: 'csv-cleaner',
    category: 'data',
    featured: true,
    accepts: ['.csv', 'text/csv'],
    keywords: ['clean', 'trim', 'whitespace', 'empty', 'csv'],
    title: { en: 'CSV Cleaner', zh: 'CSV 清理工具' },
    desc: {
      en: 'Trim cell whitespace, normalize spacing, and drop empty CSV rows locally.',
      zh: '清理单元格首尾空格、规范空白符并移除空行。',
    },
  },
  {
    slug: 'csv-duplicates',
    category: 'data',
    featured: true,
    accepts: ['.csv', 'text/csv'],
    keywords: ['dedupe', 'duplicate', 'unique', 'rows', 'csv'],
    title: { en: 'CSV Duplicate Remover', zh: 'CSV 去重工具' },
    desc: {
      en: 'Remove duplicate CSV rows by full row or key column while keeping headers intact.',
      zh: '按整行或指定列去除重复记录并保留表头。',
    },
  },
  {
    slug: 'yaml-json',
    category: 'data',
    featured: true,
    accepts: ['.json', '.yaml', '.yml'],
    keywords: ['yaml', 'json', 'convert', 'config'],
    title: { en: 'JSON to YAML', zh: 'JSON 转 YAML' },
    desc: {
      en: 'Convert structured JSON payloads into clean, readable YAML configuration output.',
      zh: '将结构化 JSON 数据转换为清晰易读的 YAML 配置格式。',
    },
  },

  // 04 Developer
  {
    slug: 'json-formatter',
    category: 'developer',
    featured: true,
    accepts: ['.json', 'application/json'],
    keywords: ['json', 'format', 'validate', 'pretty', 'tree', 'repair', 'minify'],
    title: { en: 'JSON Formatter', zh: 'JSON 格式化与校验' },
    desc: {
      en: 'Live JSON formatter and validator with Code/Tree views, JSONPath copy, error line/col, and Auto-repair.',
      zh: '实时 JSON 格式化与校验，提供代码/树形视图、路径复制、行号报错与一键修复。',
    },
  },
  {
    slug: 'url-codec',
    category: 'developer',
    featured: true,
    keywords: ['url', 'encode', 'decode', 'query', 'percent'],
    title: { en: 'URL Encoder / Decoder', zh: 'URL 编解码' },
    desc: {
      en: 'Encode or decode percent-escaped URLs and inspect parsed query string parameters.',
      zh: '编码或解码 URL 字符串并拆解查看查询参数表。',
    },
  },
  {
    slug: 'timestamp',
    category: 'developer',
    featured: true,
    keywords: ['unix', 'epoch', 'timestamp', 'date', 'iso', 'utc'],
    title: { en: 'Timestamp Converter', zh: '时间戳转换' },
    desc: {
      en: 'Convert Unix epoch seconds or milliseconds to ISO, UTC, and local readable dates.',
      zh: '在 Unix 秒/毫秒时间戳与本地时间、UTC、ISO 格式之间双向转换。',
    },
  },
  {
    slug: 'base64',
    category: 'developer',
    featured: true,
    keywords: ['base64', 'encode', 'decode', 'utf8', 'datauri'],
    title: { en: 'Base64 Encoder / Decoder', zh: 'Base64 编解码' },
    desc: {
      en: 'Encode or decode UTF-8 text and local files as standard or URL-safe Base64.',
      zh: '对 UTF-8 文本或本地文件进行标准或 URL 安全 Base64 编解码。',
    },
  },
  {
    slug: 'uuid-generator',
    category: 'developer',
    featured: true,
    keywords: ['uuid', 'guid', 'v4', 'v7', 'id', 'random'],
    title: { en: 'UUID Generator', zh: 'UUID 生成器' },
    desc: {
      en: 'Generate cryptographic UUID v4 and time-ordered UUID v7 identifiers in bulk.',
      zh: '批量生成随机 UUID v4 与时间有序 UUID v7 标识符。',
    },
  },
  {
    slug: 'jwt-decoder',
    category: 'developer',
    featured: true,
    keywords: ['jwt', 'token', 'claims', 'header', 'payload', 'auth'],
    title: { en: 'JWT Decoder', zh: 'JWT 解析器' },
    desc: {
      en: 'Inspect JWT header, payload claims, and expiration timestamps locally.',
      zh: '在本地解析 JWT 头部、载荷声明与过期时间。',
    },
  },
  {
    slug: 'regex-tester',
    category: 'developer',
    keywords: ['regex', 'regexp', 'pattern', 'match', 'groups'],
    title: { en: 'Regex Tester', zh: '正则表达式测试' },
    desc: {
      en: 'Test regular expressions with flags, live match highlights, and capture group inspection.',
      zh: '实时高亮匹配结果并查看正则捕获分组。',
    },
  },
  {
    slug: 'text-diff',
    category: 'developer',
    keywords: ['diff', 'compare', 'merge', 'lines', 'code'],
    title: { en: 'Text & Code Diff', zh: '文本代码对比' },
    desc: {
      en: 'Compare two blocks of text or code line-by-line to spot additions and removals.',
      zh: '逐行对比两段文本或代码，清晰高亮新增与删除内容。',
    },
  },

  // 05 Text
  {
    slug: 'word-count',
    category: 'text',
    featured: true,
    accepts: ['.txt', '.md', 'text/plain'],
    keywords: ['word', 'count', 'characters', 'reading time', 'density'],
    title: { en: 'Word Counter', zh: '字数统计' },
    desc: {
      en: 'Count characters, words, sentences, paragraphs, reading time, and top keywords live.',
      zh: '实时统计字符数、词数、句子、段落、阅读时长及高频关键词。',
    },
  },
  {
    slug: 'sort-lines',
    category: 'text',
    featured: true,
    accepts: ['.txt'],
    keywords: ['sort', 'lines', 'alphabetical', 'numeric', 'reverse'],
    title: { en: 'Sort Lines', zh: '文本行排序' },
    desc: {
      en: 'Sort text lines alphabetically, numerically, by length, or in reverse order.',
      zh: '按字母、数值、行长度或倒序排列多行文本。',
    },
  },
  {
    slug: 'unique-lines',
    category: 'text',
    featured: true,
    accepts: ['.txt'],
    keywords: ['duplicate', 'unique', 'dedupe', 'lines'],
    title: { en: 'Remove Duplicate Lines', zh: '文本去重' },
    desc: {
      en: 'Deduplicate repeated lines while preserving original order and case options.',
      zh: '去除重复行并保留原始顺序，支持忽略大小写选项。',
    },
  },
  {
    slug: 'case-converter',
    category: 'text',
    featured: true,
    keywords: ['case', 'upper', 'lower', 'camel', 'snake', 'kebab', 'title'],
    title: { en: 'Case Converter', zh: '大小写转换' },
    desc: {
      en: 'Convert text across UPPER, lower, Title, Sentence, camelCase, snake_case, and kebab-case.',
      zh: '支持全大写、全小写、标题格式、驼峰、蛇形与短横线命名互转。',
    },
  },
  {
    slug: 'text-cleaner',
    category: 'text',
    featured: true,
    keywords: ['clean', 'strip', 'html', 'whitespace', 'urls'],
    title: { en: 'Text Cleaner', zh: '文本清理' },
    desc: {
      en: 'Trim spaces, collapse blank lines, strip HTML tags, and normalize smart quotes.',
      zh: '清理多余空格、合并空行、剥离 HTML 标签并统一引号。',
    },
  },
  {
    slug: 'markdown-preview',
    category: 'text',
    featured: true,
    accepts: ['.md', '.markdown'],
    keywords: ['markdown', 'html', 'preview', 'md', 'export'],
    title: { en: 'Markdown Preview', zh: 'Markdown 实时预览' },
    desc: {
      en: 'Write Markdown with live sanitized HTML preview, word stats, and instant HTML export.',
      zh: '实时编写并预览 Markdown，支持安全 HTML 复制与导出。',
    },
  },

  // 06 Design
  {
    slug: 'color',
    category: 'design',
    featured: true,
    keywords: ['color', 'hex', 'rgb', 'hsl', 'cmyk', 'picker'],
    title: { en: 'Color Converter', zh: '颜色格式转换' },
    desc: {
      en: 'Translate colors across HEX, RGB, HSL, and CMYK with live swatch and CSS snippets.',
      zh: '在 HEX、RGB、HSL 与 CMYK 间精确互转并生成 CSS 变量。',
    },
  },
  {
    slug: 'gradient',
    category: 'design',
    featured: true,
    keywords: ['css', 'gradient', 'linear', 'radial', 'stops'],
    title: { en: 'Gradient Generator', zh: 'CSS 渐变生成器' },
    desc: {
      en: 'Build linear, radial, or conic CSS gradients with multi-stop controls and one-click CSS copy.',
      zh: '可视化定制线性、径向或锥形 CSS 渐变并一键复制代码。',
    },
  },
  {
    slug: 'shadow',
    category: 'design',
    featured: true,
    keywords: ['box-shadow', 'css', 'blur', 'elevation', 'shadow'],
    title: { en: 'Shadow Generator', zh: 'CSS 阴影生成器' },
    desc: {
      en: 'Tune box-shadow offset, blur, spread, color, and opacity visually with live preview.',
      zh: '实时调节偏移、模糊、扩散与透明度，生成平滑 CSS box-shadow。',
    },
  },
  {
    slug: 'contrast-checker',
    category: 'design',
    featured: true,
    keywords: ['wcag', 'contrast', 'accessibility', 'aa', 'aaa'],
    title: { en: 'Contrast Checker', zh: 'WCAG 对比度检查' },
    desc: {
      en: 'Verify WCAG 2.1 AA and AAA contrast ratios for foreground and background color pairs.',
      zh: '验证前景色与背景色的 WCAG 2.1 AA/AAA 无障碍对比度标准。',
    },
  },
  {
    slug: 'svg-tools',
    category: 'design',
    featured: true,
    accepts: ['.svg', 'image/svg+xml'],
    keywords: ['svg', 'viewer', 'optimize', 'vector', 'png'],
    title: { en: 'SVG Viewer & Exporter', zh: 'SVG 预览与导出' },
    desc: {
      en: 'Preview pasted or dropped SVG markup on checkerboard/dark backdrops and export as PNG.',
      zh: '预览并压缩 SVG 矢量代码，支持一键导出高清 PNG。',
    },
  },
  {
    slug: 'palette-generator',
    category: 'design',
    featured: true,
    keywords: ['palette', 'harmony', 'shades', 'tints', 'tailwind', 'scale'],
    title: { en: 'Palette Generator', zh: '调色板生成器' },
    desc: {
      en: 'Generate color harmonies and full 50–950 tint/shade scales from any base HEX color.',
      zh: '从任意基色生成互补、邻近、三元配色及 50–950 完整色阶。',
    },
  },

  // 07 Career
  {
    slug: 'resume',
    category: 'career',
    featured: true,
    keywords: ['resume', 'cv', 'print', 'pdf', 'career'],
    title: { en: 'Résumé Layout', zh: '简历排版器' },
    desc: {
      en: 'Format structured contact, summary, experience, and skills into a clean printable résumé.',
      zh: '填写个人经历并生成可直接打印或导出 PDF 的极简简历版面。',
    },
  },
  {
    slug: 'cover-letter',
    category: 'career',
    featured: true,
    keywords: ['cover letter', 'job', 'application', 'print'],
    title: { en: 'Cover Letter Layout', zh: '求职信排版' },
    desc: {
      en: 'Assemble a crisp, print-ready cover letter layout with live typography preview.',
      zh: '快速撰写结构清晰、适合直接打印或存为 PDF 的求职信。',
    },
  },
  {
    slug: 'keyword-match',
    category: 'career',
    featured: true,
    keywords: ['ats', 'keywords', 'job description', 'resume', 'match'],
    title: { en: 'Job Keyword Matcher', zh: '职位关键词匹配' },
    desc: {
      en: 'Compare your résumé text against a job description to spot covered and missing skills.',
      zh: '将简历文本与岗位描述对比，快速找出已覆盖与缺失的核心关键词。',
    },
  },

  // 08 Files
  {
    slug: 'file-info',
    category: 'files',
    featured: true,
    keywords: ['inspect', 'magic bytes', 'hex', 'mime', 'metadata', 'size'],
    title: { en: 'File Inspector', zh: '文件深度检查' },
    desc: {
      en: 'Inspect MIME type, exact byte size, timestamps, magic-byte signature, and SHA-256 hash.',
      zh: '读取文件 MIME 类型、精确字节数、修改时间、文件头签名与 SHA-256。',
    },
  },
  {
    slug: 'zip-create',
    category: 'files',
    featured: true,
    keywords: ['zip', 'archive', 'compress', 'bundle'],
    title: { en: 'Create ZIP', zh: '创建 ZIP 压缩包' },
    desc: {
      en: 'Bundle multiple local files into a single compressed ZIP archive inside your browser.',
      zh: '在本地将多个文件打包为单个 ZIP 归档文件。',
    },
  },
  {
    slug: 'zip-extract',
    category: 'files',
    featured: true,
    accepts: ['.zip', 'application/zip'],
    keywords: ['unzip', 'extract', 'zip', 'archive', 'browse'],
    title: { en: 'Extract ZIP', zh: '解压 ZIP 文件' },
    desc: {
      en: 'Browse ZIP archive entries, inspect file sizes, and download individual files locally.',
      zh: '浏览 ZIP 压缩包目录结构、查看体积并逐个提取下载。',
    },
  },
  {
    slug: 'file-size-analyzer',
    category: 'files',
    featured: true,
    keywords: ['size', 'analyzer', 'rename', 'batch', 'breakdown'],
    title: { en: 'File Size & Batch Renamer', zh: '文件体积分析与重命名' },
    desc: {
      en: 'Visualize size distribution across selected files and batch-rename into a clean ZIP.',
      zh: '可视化对比多文件体积占比，并支持批量重命名后打包下载。',
    },
  },

  // 09 Utilities
  {
    slug: 'units',
    category: 'utilities',
    featured: true,
    keywords: ['unit', 'convert', 'length', 'weight', 'temperature', 'data', 'area', 'speed'],
    title: { en: 'Unit Converter', zh: '全能单位换算' },
    desc: {
      en: 'Convert length, weight, temperature, data storage, area, speed, and time units instantly.',
      zh: '即时换算长度、重量、温度、存储容量、面积、速度与时间单位。',
    },
  },
  {
    slug: 'aspect-ratio',
    category: 'utilities',
    featured: true,
    keywords: ['aspect', 'ratio', '16:9', 'resolution', 'scale'],
    title: { en: 'Aspect Ratio Calculator', zh: '宽高比计算器' },
    desc: {
      en: 'Calculate simplified aspect ratios and scale width or height proportionally.',
      zh: '自动化简屏幕或图片宽高比，并按比例推算目标分辨率。',
    },
  },
  {
    slug: 'qr',
    category: 'utilities',
    featured: true,
    keywords: ['qr', 'barcode', 'svg', 'png', 'link'],
    title: { en: 'QR Code Generator', zh: '二维码生成器' },
    desc: {
      en: 'Generate crisp custom-colored SVG and PNG QR codes for links, Wi-Fi, or plain text.',
      zh: '为网址或文本生成可自定义配色与纠错等级的矢量 SVG 和高清 PNG 二维码。',
    },
  },
  {
    slug: 'compound-interest',
    category: 'utilities',
    featured: true,
    keywords: ['compound', 'interest', 'finance', 'investment', 'growth'],
    title: { en: 'Compound Interest', zh: '复利计算器' },
    desc: {
      en: 'Calculate year-by-year investment growth with recurring monthly contributions and chart.',
      zh: '测算含定期定投的复利增长曲线与逐年明细表。',
    },
  },
  {
    slug: 'date-duration',
    category: 'utilities',
    keywords: ['date', 'days', 'duration', 'difference', 'business days'],
    title: { en: 'Date Duration Calculator', zh: '日期间隔计算' },
    desc: {
      en: 'Compute exact days, weeks, and weekdays between two dates or add days to a date.',
      zh: '计算两个日期之间的天数、周数与工作日数量。',
    },
  },

  // 10 Business
  {
    slug: 'discount',
    category: 'business',
    featured: true,
    keywords: ['discount', 'sale', 'price', 'tax', 'savings'],
    title: { en: 'Discount Calculator', zh: '折扣价格计算器' },
    desc: {
      en: 'Compute discounted price, tax, and total savings from percentage discounts.',
      zh: '快速计算折后价、税额与实际节省金额。',
    },
  },
  {
    slug: 'margin',
    category: 'business',
    featured: true,
    keywords: ['margin', 'markup', 'profit', 'cost', 'revenue'],
    title: { en: 'Margin Calculator', zh: '毛利率计算器' },
    desc: {
      en: 'Calculate gross profit margin, markup percentage, and net profit from cost and price.',
      zh: '根据成本与售价计算毛利润、毛利率与加价率。',
    },
  },
  {
    slug: 'quote',
    category: 'business',
    featured: true,
    keywords: ['quote', 'estimate', 'proposal', 'print', 'pdf'],
    title: { en: 'Quote Generator', zh: '报价单生成器' },
    desc: {
      en: 'Draft itemized business quotes with tax and discount ready to print or save as PDF.',
      zh: '制作含明细行、税率与折扣的可打印商务报价单。',
    },
  },
  {
    slug: 'invoice-generator',
    category: 'business',
    featured: true,
    keywords: ['invoice', 'billing', 'payment', 'print', 'pdf'],
    title: { en: 'Invoice Generator', zh: '发票账单生成器' },
    desc: {
      en: 'Create clean itemized client invoices with due dates, currency, and print/PDF export.',
      zh: '生成包含账单编号、到期日与明细的规范收款发票并导出 PDF。',
    },
  },
  {
    slug: 'receipt-generator',
    category: 'business',
    featured: true,
    keywords: ['receipt', 'payment', 'bill', 'print'],
    title: { en: 'Receipt Generator', zh: '收据生成器' },
    desc: {
      en: 'Generate itemized payment receipts locally ready to print or save.',
      zh: '在本地生成简洁明了的付款收据并支持打印保存。',
    },
  },

  // 11 Social
  {
    slug: 'social-count',
    category: 'social',
    featured: true,
    keywords: ['twitter', 'x', 'linkedin', 'instagram', 'threads', 'limit', 'characters'],
    title: { en: 'Social Text Counter', zh: '社交平台字数检查' },
    desc: {
      en: 'Check character counts against X, LinkedIn, Instagram, Threads, Bluesky, and SMS limits.',
      zh: '对照 X、LinkedIn、Instagram、Threads 等平台实时校验文案字数上限。',
    },
  },
  {
    slug: 'hashtags',
    category: 'social',
    featured: true,
    keywords: ['hashtag', 'tags', 'deduplicate', 'social'],
    title: { en: 'Hashtag Organizer', zh: '话题标签整理' },
    desc: {
      en: 'Clean, deduplicate, prefix #, and format hashtag lists for social posts.',
      zh: '清理、去重并自动规范化社交媒体 #话题标签。',
    },
  },
  {
    slug: 'share-link',
    category: 'social',
    featured: true,
    keywords: ['share', 'url', 'utm', 'x', 'linkedin', 'reddit'],
    title: { en: 'Share Link Generator', zh: '分享链接生成器' },
    desc: {
      en: 'Build pre-filled share URLs for X, LinkedIn, Reddit, WhatsApp, and email with UTM tags.',
      zh: '生成适配 X、LinkedIn、Reddit 与邮件的一键分享链接及 UTM 参数。',
    },
  },
  {
    slug: 'caption-formatter',
    category: 'social',
    featured: true,
    keywords: ['caption', 'line breaks', 'instagram', 'linkedin', 'spacing'],
    title: { en: 'Caption Formatter', zh: '社交文案换行排版' },
    desc: {
      en: 'Format social captions with clean paragraph spacing and check "See more" fold cutoffs.',
      zh: '优化社交平台文案分段空行并预览折叠线位置。',
    },
  },

  // 12 Security
  {
    slug: 'password',
    category: 'security',
    featured: true,
    keywords: ['password', 'random', 'crypto', 'entropy'],
    title: { en: 'Password Generator', zh: '强密码生成器' },
    desc: {
      en: 'Create high-entropy random passwords locally using Web Crypto randomness.',
      zh: '使用浏览器 Web Crypto 真随机接口在本地生成高强度密码。',
    },
  },
  {
    slug: 'passphrase',
    category: 'security',
    featured: true,
    keywords: ['passphrase', 'diceware', 'words', 'memorable'],
    title: { en: 'Passphrase Generator', zh: '助记词密码生成' },
    desc: {
      en: 'Generate memorable multi-word passphrases with custom separators and entropy readout.',
      zh: '生成易记的多单词组合助记密码并显示熵值强度。',
    },
  },
  {
    slug: 'sha256',
    category: 'security',
    featured: true,
    keywords: ['sha256', 'sha512', 'hash', 'checksum', 'verify', 'integrity'],
    title: { en: 'File SHA-256 & Hasher', zh: 'SHA-256 哈希校验' },
    desc: {
      en: 'Compute SHA-256, SHA-384, and SHA-512 checksums locally for files or text and verify digests.',
      zh: '本地计算文件或文本的 SHA-256/384/512 摘要并支持校验比对。',
    },
  },
  {
    slug: 'random-hex',
    category: 'security',
    featured: true,
    keywords: ['hex', 'secret', 'key', 'token', 'crypto'],
    title: { en: 'Random Hex Generator', zh: '随机 Hex 密钥' },
    desc: {
      en: 'Generate cryptographically secure random hex strings and keys locally.',
      zh: '生成加密安全的随机十六进制密钥与令牌。',
    },
  },
  {
    slug: 'random-base64',
    category: 'security',
    featured: true,
    keywords: ['base64', 'base64url', 'api key', 'secret'],
    title: { en: 'Random Base64 Key', zh: '随机 Base64 密钥' },
    desc: {
      en: 'Create high-entropy Base64 or base64url API secrets and JWT keys locally.',
      zh: '在本地生成高熵 Base64 或 URL 安全 API 密钥。',
    },
  },
  {
    slug: 'pin-generator',
    category: 'security',
    featured: true,
    keywords: ['pin', 'digits', 'numeric', 'code'],
    title: { en: 'PIN Generator', zh: 'PIN 码生成器' },
    desc: {
      en: 'Generate unbiased random numeric PIN codes of custom length locally.',
      zh: '生成自定义位数的无偏随机数字 PIN 码。',
    },
  },

  // 13 Media
  {
    slug: 'media-info',
    category: 'media',
    featured: true,
    accepts: ['audio/*', 'video/*'],
    keywords: ['media', 'video', 'audio', 'duration', 'resolution', 'inspector'],
    title: { en: 'Media Inspector', zh: '音视频元数据检查' },
    desc: {
      en: 'Read duration, dimensions, aspect ratio, bitrate estimate, and preview local audio/video.',
      zh: '读取本地音视频时长、分辨率、码率估算并直接预览播放。',
    },
  },
  {
    slug: 'video-frame',
    category: 'media',
    featured: true,
    accepts: ['video/*'],
    keywords: ['video', 'frame', 'screenshot', 'capture', 'thumbnail', 'png'],
    title: { en: 'Video Screenshot', zh: '视频高清截图' },
    desc: {
      en: 'Seek any local video precisely and capture full-resolution PNG or JPG still frames.',
      zh: '精确定位视频时间点并截取原始分辨率高清静帧图片。',
    },
  },
  {
    slug: 'audio-trim',
    category: 'media',
    featured: true,
    accepts: ['audio/*'],
    keywords: ['audio', 'trim', 'cut', 'wav', 'waveform', 'clip'],
    title: { en: 'Audio Trimmer', zh: '音频裁剪器' },
    desc: {
      en: 'Visualize waveform, set start/end times, preview clip, and export lossless WAV locally.',
      zh: '可视化音频波形、选定起止区间并无损导出 WAV 文件。',
    },
  },
  {
    slug: 'audio-waveform',
    category: 'media',
    featured: true,
    accepts: ['audio/*'],
    keywords: ['waveform', 'audio', 'png', 'visualize'],
    title: { en: 'Audio Waveform Renderer', zh: '音频波形图生成' },
    desc: {
      en: 'Render customizable high-resolution PNG waveform artwork from any local audio file.',
      zh: '为任意本地音频文件渲染可定制配色的高清波形图 PNG。',
    },
  },
];

export const QUICK_ACTION_SLUGS = [
  'image-compress',
  'image-convert',
  'pdf-merge',
  'pdf-split',
  'csv-json',
  'json-formatter',
  'password',
  'units',
  'zip-create',
  'word-count',
  'qr',
  'audio-trim',
];

export function getToolsByCategory(categoryId: string): ToolMeta[] {
  return TOOLS.filter((t) => t.category === categoryId);
}

export function getToolBySlug(slug: string): ToolMeta | undefined {
  return TOOLS.find((t) => t.slug === slug);
}

export function getCategoryById(categoryId: string): CategoryMeta | undefined {
  return CATEGORIES.find((c) => c.id === categoryId);
}
