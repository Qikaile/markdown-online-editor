/** @format */

/* PDF / Word 纸张预览的样式，同时注入编辑器和打印 iframe，保证预览与导出结果一致 */

export const DOC_PAGE_CSS = `
.doc-preview-pages {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24px;
  padding: 4px 0 40px;
}
.doc-page {
  position: relative;
  display: flex;
  flex-direction: column;
  flex: none;
  width: 794px;
  height: 1123px;
  min-height: 1123px;
  box-sizing: border-box;
  padding: 64px 72px 60px;
  background: #ffffff;
  color: #33383d;
  overflow: hidden;
  border-radius: 2px;
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.12);
  /* 纸张始终使用亮色变量，避免暗色主题把预览染黑 */
  --color-bg: #ffffff;
  --color-text: #33383d;
  --color-text-secondary: #86909c;
  --color-heading: #1f2428;
  --color-border: #e4e8ec;
  --color-hover-bg: #eef1f3;
  --color-accent: #2e8b74;
  --color-accent-strong: #24705e;
  --color-accent-soft: rgba(46, 139, 116, 0.1);
  --color-selection: rgba(46, 139, 116, 0.22);
  --link-color: #2563c4;
  --link-hover: #1e40af;
  --link-underline: rgba(37, 99, 196, 0.35);
  --strong-color: #1f2428;
  --mark-bg: #fbf3c6;
  --kbd-bg: #f2f4f6;
  --kbd-border: #d5dade;
  --list-marker-color: #2e8b74;
  --hr-color: #e7e9e8;
  --inline-code-bg: #f0f3f2;
  --inline-code-color: #24705e;
  --inline-code-radius: 0.25rem;
  --quote-bg: rgba(46, 139, 116, 0.065);
  --quote-border: #2e8b74;
  --quote-bar-width: 0.25rem;
  --quote-text: #4a5560;
  --h1-line-color: rgba(46, 139, 116, 0.38);
  --h2-bar-color: #2e8b74;
  --h3-color: #24705e;
  --table-rule: #c9d1d9;
  --table-border: #e4e8ec;
  --table-head-bg: #f5f7f6;
  --table-head-text: #1f2428;
  --table-hover: rgba(46, 139, 116, 0.06);
  --table-stripe: #fafbfb;
}
.doc-page .vditor-preview {
  display: block;
  flex: 1 1 auto;
  min-height: 0;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  overflow: hidden;
}
.doc-page .vditor-preview > .vditor-reset {
  max-width: none !important;
  margin: 0 !important;
  padding: 0 !important;
  min-height: 0 !important;
}
.doc-page__number {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 22px;
  text-align: center;
  font-family: "Times New Roman", "SimSun", serif;
  font-size: 12px;
  line-height: 1;
  color: #8a939c;
  letter-spacing: 0.04em;
  pointer-events: none;
  user-select: none;
}

/* ---------- Word 预览：接近 Word 默认排版的纸张样式 ---------- */
.doc-preview--word .doc-page {
  padding: 96px 96px 80px;
}
.doc-preview--word .doc-page__number {
  display: none;
}
.doc-preview--word .doc-page .vditor-reset {
  font-family: "Times New Roman", "SimSun", "宋体", "NSimSun", "Noto Serif SC", serif !important;
  font-size: 15px !important;
  line-height: 1.75 !important;
  color: #000000 !important;
  text-align: left !important;
}
.doc-preview--word .doc-page .vditor-reset h1,
.doc-preview--word .doc-page .vditor-reset h2,
.doc-preview--word .doc-page .vditor-reset h3,
.doc-preview--word .doc-page .vditor-reset h4,
.doc-preview--word .doc-page .vditor-reset h5,
.doc-preview--word .doc-page .vditor-reset h6 {
  font-family: "SimHei", "黑体", "Microsoft YaHei", "微软雅黑", sans-serif !important;
  color: #000000 !important;
  border: 0 !important;
  padding: 0 !important;
  text-align: left !important;
  letter-spacing: 0 !important;
  line-height: 1.4 !important;
  margin: 1.1em 0 0.55em !important;
}
.doc-preview--word .doc-page .vditor-reset h1:first-child,
.doc-preview--word .doc-page .vditor-reset h2:first-child,
.doc-preview--word .doc-page .vditor-reset h3:first-child {
  margin-top: 0 !important;
}
.doc-preview--word .doc-page .vditor-reset h1 { font-size: 22px !important; }
.doc-preview--word .doc-page .vditor-reset h2 { font-size: 18px !important; }
.doc-preview--word .doc-page .vditor-reset h3 { font-size: 16px !important; }
.doc-preview--word .doc-page .vditor-reset h4 { font-size: 15px !important; }
.doc-preview--word .doc-page .vditor-reset h5 { font-size: 14px !important; }
.doc-preview--word .doc-page .vditor-reset h6 { font-size: 13px !important; }
.doc-preview--word .doc-page .vditor-reset h1::before,
.doc-preview--word .doc-page .vditor-reset h1::after,
.doc-preview--word .doc-page .vditor-reset h2::before,
.doc-preview--word .doc-page .vditor-reset h2::after,
.doc-preview--word .doc-page .vditor-reset h3::before,
.doc-preview--word .doc-page .vditor-reset h3::after {
  content: none !important;
  display: none !important;
}
.doc-preview--word .doc-page .vditor-reset p {
  margin: 0.55em 0 !important;
  text-align: left !important;
}
.doc-preview--word .doc-page .vditor-reset table {
  border-collapse: collapse !important;
  width: auto;
  max-width: 100%;
  margin: 0.8em 0 !important;
}
.doc-preview--word .doc-page .vditor-reset table th,
.doc-preview--word .doc-page .vditor-reset table td {
  border: 1px solid #000000 !important;
  background: transparent !important;
  color: #000000 !important;
  padding: 6px 10px !important;
}
.doc-preview--word .doc-page .vditor-reset table th {
  font-weight: 700;
  background: #f2f2f2 !important;
}
.doc-preview--word .doc-page .vditor-reset blockquote,
.doc-preview--word .doc-page .vditor-reset .md-alert {
  background: #f5f5f5 !important;
  border-left: 3px solid #808080 !important;
  color: #333333 !important;
  box-shadow: none !important;
}
.doc-preview--word .doc-page .vditor-reset pre {
  background: #f6f8fa !important;
  border: 1px solid #d0d7de !important;
  border-radius: 3px !important;
  box-shadow: none !important;
}
.doc-preview--word .doc-page .vditor-reset hr {
  border: 0 !important;
  border-top: 1px solid #999999 !important;
  background: none !important;
  height: 0 !important;
  margin: 1.2em 0 !important;
}

@page {
  size: A4;
  margin: 0;
}
@media print {
  html, body {
    margin: 0 !important;
    padding: 0 !important;
    background: #ffffff !important;
  }
  .doc-preview-pages {
    display: block !important;
    padding: 0 !important;
    gap: 0 !important;
  }
  .doc-page {
    margin: 0 !important;
    border-radius: 0 !important;
    box-shadow: none !important;
    page-break-after: always;
    break-after: page;
  }
  .doc-page:last-child {
    page-break-after: auto;
    break-after: auto;
  }
}
`

let styleInjected = false

/** 确保纸张预览样式已注入页面（只注入一次） */
export function ensureDocPageStyle() {
  if (styleInjected && document.getElementById('doc-page-style')) return
  let style = document.getElementById('doc-page-style')
  if (!style) {
    style = document.createElement('style')
    style.id = 'doc-page-style'
    document.head.appendChild(style)
  }
  style.textContent = DOC_PAGE_CSS
  styleInjected = true
}
