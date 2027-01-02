# Nibora 云笺 · Markdown 编辑器使用文档

[Nibora](/) 是一款浏览器端的 Markdown 编辑器，支持所见即所得、即时渲染（类似 Typora）和分屏预览模式。它使用 TypeScript 实现，支持原生 JavaScript、Vue、React 和 Angular。您可以使用Nibora Markdown：

> * 整理知识，学习笔记~~~~
> * 发布日记，杂文，所见所想
> * 撰写发布技术文稿（代码支持）
> * 撰写发布学术论文（LaTeX 公式支持）

## 一、强调内容

用于标记需要重点关注的内容。单独一行输入 `!> 内容`，不带代码围栏。渲染后为浅灰底、红色左条和红色圆形叹号，块内可以混用加粗、行内代码和高亮语法。

```md
单独一行输入，不带代码围栏
!> 一段重要的内容，可以和其他 **Markdown** 语法混用。
```

!> 一段重要的内容，可以和其他 **Markdown** 语法混用。

## 二、普通提示

用于一般性说明，不显示图标和标题，也没有首行缩进，仅保留青绿色左条和浅灰底。单独一行输入 `?> 内容`。

```md
单独一行输入，不带代码围栏
?> _TODO_ 完善示例，可混用 **加粗** 等语法。
```

?> _TODO_ 完善示例，可混用 **加粗** 等语法。

普通提示还有两种等价写法，需要自定义左条颜色时使用第二种。

| 输入语法 | 说明 |
| --- | --- |
| `[!plain] 内容` | 默认青绿色左条，无图标无标题 |
| 类型后接竖线与色值 | 自定义左条颜色，底色自动取同色浅色 |

自定义颜色写法为 `[!plain|#2e8b74] 内容`，其中 `#2e8b74` 可替换为任意十六进制色值。

[!plain|#2e8b74] 这是自定义青绿色左条的渲染效果。

## 三、彩色提示栏

提示栏分五类，均支持标准引用写法和简化写法两种输入方式。标准写法用 `> [!TYPE]` 起行，简化写法直接写 `[!TYPE] 内容`，两种渲染效果一致。

| 类型 | 输入标识 | 显示标题 | 左条颜色 |
| --- | --- | --- | --- |
| 关键结论 | `[!IMPORTANT]` | Important | 紫色 `#7c4dcf` |
| 说明信息 | `[!NOTE]` | Note | 蓝色 `#2563c4` |
| 风险提醒 | `[!WARNING]` | Warning | 黄色 `#dd984d` |
| 谨慎事项 | `[!ATTENTION]` | Attention | 红色 `#cf3f45` |
| 实用建议 | `[!TIP]` | Tip | 绿色 `#4fa743` |

简化写法把标识和正文放在同一行，适合快速记录。

```md
[!important] 关键结论，对应紫色。
[!note] 说明性信息，对应蓝色。
[!warning] 风险提醒，对应黄色。
[!attention] 需谨慎处理的事项，对应红色。
[!tip] 实用建议，对应绿色。
```

[!important] 关键结论，对应紫色。
[!note] 说明性信息，对应蓝色。
[!warning] 风险提醒，对应黄色。
[!attention] 需谨慎处理的事项，对应红色。
[!tip] 实用建议，对应绿色。

以下别名与规范写法等价，便于兼容既有笔记。`[!INFO]` 显示为 Note，`[!SUCCESS]` 显示为 Tip 灯泡，`[!DANGER]` 显示为 Attention，`[!NOICON]` 与 `[!CLEAN]` 显示为无图标提示。

## 四、行内样式

行内样式按 Typora danya 主题渲染，支持高亮、彩色标签、下划线样式和按键标记。

| 语法 | 渲染效果 | 说明 |
| --- | --- | --- |
| `==文字==` | 黄色高亮底色 | 重点词句 |
| `文字` | 白字彩色底标签 | 颜色可选 red、yellow、green、blue、gray |
| `文字` | 红色下划线 | 样式可选 solid、dashed、dotted、wavy、delete、shadow、hollow、blink |
| `Ctrl` | 白底黑框按键 | 快捷键说明 |

```md
<!-- 这是个注释 -->

如有问题请查询[百度](https://www.baidu.com)，相关数据在<https://www.baidu.com>下载。

<font>默认标签</font>、<font title="red">红色标签</font>、<font title="yellow">黄色标签</font>、<font title="green">绿色标签</font>、<font title="blue">蓝色标签</font>、<font title="gray">灰色标签</font>、<font style="background-color:#28af94">自定义颜色标签</font>

<span alt="solid">下划线</span>、<span alt="dotted">着重号</span>、<span alt="wavy">波浪线</span>、<span alt="delete">删除线</span>、<span alt="shadow">阴影效果</span>、<span alt="hollow">空心字</span>、<span alt="blink">字体闪烁</span>

==高亮==、<kbd>Enter</kbd>
```

<!-- 这是个注释 -->

如有问题请查询[百度](https://www.baidu.com)，相关数据在[https://www.baidu.com](https://www.baidu.com)下载。

<font>默认标签</font>、<font title="red">红色标签</font>、<font title="yellow">黄色标签</font>、<font title="green">绿色标签</font>、<font title="blue">蓝色标签</font>、<font title="gray">灰色标签</font>、<font style="background-color:#28af94">自定义颜色标签</font>

<span alt="solid">下划线</span>、<span alt="dotted">着重号</span>、<span alt="wavy">波浪线</span>、<span alt="delete">删除线</span>、<span alt="shadow">阴影效果</span>、<span alt="hollow">空心字</span>、<span alt="blink">字体闪烁</span>

==高亮==、<kbd>Enter</kbd>

行内公式用单个美元符号包裹，块级公式用两个美元符号包裹，由 KaTeX 渲染。

行内公式 $E=mc^2$ 与块级公式对照如下。

$$
E=mc^2
$$

折叠内容使用 HTML 的 `details` 与 `summary` 标签制作折叠区，标签内部与正文之间保留空行时，列表等 Markdown 语法可以正常渲染。

```md
<details>
    <summary>折叠标签</summary>
    <p>青青子衿，悠悠我心</p>
    <p>老骥伏枥，志在千里</p>
</details>
```

<details>
    <summary>折叠标签</summary>
    <p>青青子衿，悠悠我心</p>
    <p>老骥伏枥，志在千里</p>
</details>

## 五、任务列表

任务列表使用 `- [ ]` 表示未完成，`- [x]` 表示已完成，支持多级嵌套。预览区的复选框可以直接点击勾选或取消，勾选结果会同步回左侧源码。

- [x] 🎉 通常 `Markdown` 解析器自带的基本功能；
- [x] 🍀 支持**流程图**、**甘特图**、**时序图**、**任务列表**；
- [x] 🏁 支持粘贴 HTML 自动转换为 Markdown；
- [x] 💃🏻 支持插入原生 Emoji、设置常用表情列表；
- [x] 🚑 支持编辑内容保存**本地存储**，防止意外丢失；
- [x] 📝 支持**实时预览**，主窗口大小拖拽，字符计数；
- [x] 🛠 支持常用快捷键(**Tab**)，及代码块添加复制
- [x] ✨ 支持**导出**携带样式的 PDF、PNG、JPEG 等；
- [x] ✨ 升级 Vditor，新增对 `echarts` 图表的支持；
- [x] 👏 支持检查并格式化 Markdown 语法，使其专业；
- [x] 🦑 支持五线谱、及[部分站点、视频、音频解析](https://github.com/b3log/vditor/issues/117?utm_source=hacpai.com#issuecomment-526986052)；
- [x] 🌟 增加对**所见即所得**编辑模式的支持(`⌘-⇧-M`)；

## 六、代码块与图表

普通代码块采用 Typora danya 的深色主题配色，并支持语法高亮。代码块内的 `!>`、`?>`、`[!NOTE]` 等提示语法保持原样显示，不会被转换。

### 1.高亮一段代码[^code]

```js
// 给页面里所有的 DOM 元素添加一个 1px 的描边（outline）;
[].forEach.call($$("*"),function(a){
  a.style.outline="1px solid #"+(~~(Math.random()*(1<<24))).toString(16);
})
```

### 2.高效绘制[流程图](https://github.com/mermaid-js/mermaid#flowchart)

```mermaid
graph TD;
  A-->B;
  A-->C;
  B-->D;
  C-->D;
```

### 3.高效绘制[序列图](https://github.com/mermaid-js/mermaid#sequence-diagram)

```mermaid
sequenceDiagram
  participant Alice
  participant Bob
  Alice->John: Hello John, how are you?
  loop Healthcheck
      John->John: Fight against hypochondria
  end
  Note right of John: Rational thoughts <br/>prevail...
  John-->Alice: Great!
  John->Bob: How about you?
  Bob-->John: Jolly good!
```

### 4.高效绘制[甘特图](https://github.com/mermaid-js/mermaid#gantt-diagram)

> **甘特图**内在思想简单。基本是一条线条图，横轴表示时间，纵轴表示活动（项目），线条表示在整个期间上计划和实际的活动完成情况。它直观地表明任务计划在什么时候进行，及实际进展与计划要求的对比。

```mermaid
gantt
  title 项目开发流程
  section 项目确定
    需求分析       :a1, 2019-06-22, 3d
    可行性报告     :after a1, 5d
    概念验证       : 5d
  section 项目实施
    概要设计      :2019-07-05  , 5d
    详细设计      :2019-07-08, 10d
    编码          :2019-07-15, 10d
    测试          :2019-07-22, 5d
  section 发布验收
    发布: 2d
    验收: 3d
```

### 5.支持图表

```echarts
{
  "backgroundColor": "#354052",
  "title": {
    "text": "「云生博客」访问来源",
    "subtext": "2020 年 6 月份",
    "x": "center",
    "textStyle": {
      "color": "#f2f2f2"
    }
  },
  "tooltip": {
    "trigger": "item",
    "formatter": "{a} <br/>{b} : {c} ({d}%)"
  },
  "legend": {
    "orient": "vertical",
    "left": "left",
    "data": [
      "搜索引擎",
      "直接访问",
      "推荐",
      "其他",
      "社交平台"
    ],
    "textStyle": {
      "color": "#f2f2f2"
    }
  },
  "series": [
    {
      "name": "访问来源",
      "type": "pie",
      "radius": "55%",
      "center": [
        "50%",
        "60%"
      ],
      "data": [
        {
          "value": 10440,
          "name": "搜索引擎",
          "itemStyle": {
            "color": "#ef4136"
          }
        },
        {
          "value": 4770,
          "name": "直接访问"
        },
        {
          "value": 2430,
          "name": "推荐"
        },
        {
          "value": 342,
          "name": "其他"
        },
        {
          "value": 18,
          "name": "社交平台"
        }
      ],
      "itemStyle": {
        "emphasis": {
          "shadowBlur": 10,
          "shadowOffsetX": 0,
          "shadowColor": "rgba(0, 0, 0, 0.5)"
        }
      }
    }
  ]
}
```

> **备注**：上述 echarts 图表📈，其数据，须使用严格的 **JSON** 格式；您可使用 JSON.stringify(data)，将对象传换从而得标准数据，即可正常使用。

### 6.绘制 Vega / Vega-Lite 图表

除 ECharts 外，还支持用 `vega`、`vega5`、`vegalite`、`vega-lite` 或 `vl` 代码块书写 [Vega](https://vega.github.io/vega/) 与 [Vega-Lite](https://vega.github.io/vega-lite/) 图表，内容同样要求为严格的 JSON 格式。Vega-Lite 写声明式配置，Vega 写完整图形语法，两种写法都会按 2 倍分辨率渲染为 PNG。

```vegalite
{
"$schema": "https://vega.github.io/schema/vega/v6.json",
"description": "A basic stacked bar chart example.",
"width": 500,
"height": 200,
"padding": 5,

"data": [
{
"name": "table",
"values": [
{"x": 0, "y": 28, "c": 0}, {"x": 0, "y": 55, "c": 1},
{"x": 1, "y": 43, "c": 0}, {"x": 1, "y": 91, "c": 1},
{"x": 2, "y": 81, "c": 0}, {"x": 2, "y": 53, "c": 1},
{"x": 3, "y": 19, "c": 0}, {"x": 3, "y": 87, "c": 1},
{"x": 4, "y": 52, "c": 0}, {"x": 4, "y": 48, "c": 1},
{"x": 5, "y": 24, "c": 0}, {"x": 5, "y": 49, "c": 1},
{"x": 6, "y": 87, "c": 0}, {"x": 6, "y": 66, "c": 1},
{"x": 7, "y": 17, "c": 0}, {"x": 7, "y": 27, "c": 1},
{"x": 8, "y": 68, "c": 0}, {"x": 8, "y": 16, "c": 1},
{"x": 9, "y": 49, "c": 0}, {"x": 9, "y": 15, "c": 1}
],
"transform": [
{
"type": "stack",
"groupby": ["x"],
"sort": {"field": "c"},
"field": "y"
}
]
}
],

"scales": [
{
"name": "x",
"type": "band",
"range": "width",
"domain": {"data": "table", "field": "x"}
},
{
"name": "y",
"type": "linear",
"range": "height",
"nice": true, "zero": true,
"domain": {"data": "table", "field": "y1"}
},
{
"name": "color",
"type": "ordinal",
"range": "category",
"domain": {"data": "table", "field": "c"}
}
],

"axes": [
{"orient": "bottom", "scale": "x", "zindex": 1},
{"orient": "left", "scale": "y", "zindex": 1}
],

"marks": [
{
"type": "rect",
"from": {"data": "table"},
"encode": {
"enter": {
"x": {"scale": "x", "field": "x"},
"width": {"scale": "x", "band": 1, "offset": -1},
"y": {"scale": "y", "field": "y0"},
"y2": {"scale": "y", "field": "y1"},
"fill": {"scale": "color", "field": "c"}
},
"update": {
"fillOpacity": {"value": 1}
},
"hover": {
"fillOpacity": {"value": 0.5}
}
}
}
]
}
```

> **说明**：未填写 `width` 与 `height` 时，编辑器会自动补全默认尺寸，宽度随预览容器在 320px 到 720px 之间自适应，高度默认 260px。分屏预览、即时渲染和所见即所得三种模式下都能看到图表，编辑模式下以代码块下方的内联预览呈现，不写回 Markdown 源码。导出 PDF 与 Word 时以高清 PNG 呈现，Word 中还会在图下追加由 `data.values` 生成的可编辑数据表。

### 7.绘制信息图

信息图使用 `infographic`（或 `antv-infographic`）代码块，书写 [AntV Infographic](https://github.com/antvis/Infographic) 的声明式语法。首行是 `infographic` 加模板名称，随后是 `data` 数据段，数据字段随模板而定，例如 `list-row-simple-horizontal-arrow` 模板使用 `lists`，每项包含 `label` 与 `desc`。

```infographic
infographic list-row-simple-horizontal-arrow
data
  lists
    - label 需求分析
      desc 明确目标与范围
    - label 方案设计
      desc 确定结构与视觉
    - label 开发实现
      desc 编码与自测
    - label 上线发布
      desc 交付与复盘
```

内置模板包括 `list-row-simple-horizontal-arrow`、`list-row-circular-progress`、`list-row-horizontal-icon-line`、`sequence-ascending-steps`、`sequence-circular-simple`、`compare-hierarchy-row-letter-card-compact-card` 等，可在 [AntV Infographic 官网](https://infographic.antv.vision/) 浏览全部模板与语法。信息图会渲染为 SVG 并固化为 2 倍分辨率 PNG，三种编辑模式下均可预览，导出 PDF 与 Word 时以图片形式保留。

### 8.绘制表格

| 作品名称        | 在线地址   |  上线日期  |
| :--------  | :-----  | :----:  |
| 云生博客 | [https://www.qikaile.tk](https://www.qikaile.tk) |2020-03-14|
| 网站监控 | [https://tjys.now.sh](https://tjys.now.sh) |2020-05-16|
| 云生网盘 | [https://tjys.cf](https://tjys.cf) |2021-05-16|

## 七、常用操作

| 功能 | 操作方式 |
| --- | --- |
| 启动服务 | 在 Node 12.18.3 环境下执行 `yarn serve`，访问 `http://localhost:8081/` |
| 编辑模式切换 | `Ctrl+Alt+7` 所见即所得，`Ctrl+Alt+8` 即时渲染，`Ctrl+Alt+9` 分屏预览，`Ctrl+Shift+M` 在当前模式与所见即所得间切换 |
| 内容保存 | 编辑内容自动写入浏览器 `localStorage`，刷新页面后自动恢复 |
| 保存文档 | 点击顶栏软盘图标，立即把当前文档落盘：未登录云端时下载当前 `.md` 文件到本地；已配置并启用 WebDAV 时立即同步到云端，无需等待自动保存延迟，结果会在页面提示 |
| 清空文档 | 点击顶栏垃圾桶图标，直接清空当前文档正文并同步本地与云端，文档列表与标题保留 |
| 导出与预览 | 右上角下载图标提供导出 PNG、导出 JPEG、导出 PDF 和导出 HTML；PPT 预览为顶栏独立图标；预览默认桌面版宽度，不显示设备切换栏 |
| 导入 Markdown | 右上角上传图标选择本地 `.md`、`.markdown` 或 `.txt` 文件导入 |
| 使用文档 | 右上角绿色文字入口，进入本站使用说明页 |
| PPT 分页 | PPT 预览中用 `---` 定义水平幻灯片，用 `--` 定义垂直幻灯片；此外每个一级、二级标题也会自动另起一页（文档只有更低级标题时按最高级标题切分），代码块里的 `---` 不会触发分页；暂不支持图表渲染 |
| 全屏 | 页面默认铺满窗口；点击右上角全屏图标，编辑区进入浏览器全屏 |
| 暗黑模式 | 点击顶栏太阳或月亮图标切换亮色与暗黑主题，偏好保存在浏览器本地 |
| 空白提示 | 编辑器为空时在编辑区显示背景提示「✍ 开始你的写作之旅吧！」，输入内容后自动隐藏 |
| 状态栏 | 底部显示保存状态、字数、光标行列，右侧可切换「同步滚动」 |
| 多文档管理 | 左侧栏「文件」标签把本地文档与坚果云目录合并为一棵树，默认折叠、点击箭头展开；可新建文档、切换、双击重命名、删除，支持新建子文件夹，拖拽文档到文件夹即可移动（云端文档会同步迁移到新目录）；「大纲」标签按标题生成大纲并支持点击跳转 |
| WebDAV 自动保存 | 在顶栏用户图标的「账号与云端设置 → WebDAV 自动保存」中填写服务器地址（坚果云为 `https://dav.jianguoyun.com/dav/`）、用户名和应用密码；远程文件夹默认为 `markdown-online-editor/`，坚果云会自动保存到「我的坚果云」下的 `markdown-online-editor` 文件夹（留空则保存到「我的坚果云」根目录），其他 WebDAV 服务按服务器根目录的相对路径保存。每篇文档按「文档标题.md」上传，若在侧栏选中了子文件夹则保存到该目录，状态显示在底部状态栏。目录树默认展示前 4 层、最多 60 个文件夹，避免触发坚果云频率限制 |
| 显示行号 | 点击顶栏三横线图标，在源码编辑区左侧显示或隐藏行号，开关状态保存在浏览器本地 |
| 图床上传 | 在「账号与云端设置 → 图床与 TinyPNG 压缩」中启用并填写云端 PicGo 兼容上传接口，插入、拖拽或粘贴图片时按 PicGo JSON 协议上传并插入返回的图片地址；可开启 TinyPNG 自动压缩；未启用或上传失败时回退为 base64 内嵌图片 |
| AI 写作助手 | 在「账号与云端设置 → AI 写作助手」中配置模型与 Cloudflare 凭证；工具栏星芒下拉提供润色、改写、续写、摘要、翻译成英文，先生成建议并展示在右侧「AI 建议编辑」面板，可补充批注重新生成，点「接受并写入」才改动正文 |
| DeepL 翻译 | 需先登录账号；在「账号与云端设置 → DeepL 翻译」中配置 DeepL API Key（可留空使用 Worker 环境变量）；星芒 AI 菜单的翻译支持中、英、日、韩四语种，有选区译选区，无选区译全文 |
| Gemini AI 聊天 | 顶栏聊天气泡图标打开侧边聊天抽屉；连接配置在「账号与云端设置 → Gemini AI 聊天」中填写，统一通过 Worker 代理（复用顶部云端 Worker 地址的 `/gemini` 端点）请求 Gemini，回复可一键插入文档末尾，抽屉内可清除聊天消息 |
| 账号与云端设置 | 顶栏用户图标是这五项服务的统一入口，可一次管理 WebDAV、图床、TinyPNG、AI 写作、DeepL、Gemini 全部账号与密钥；使用 GitHub 或邮箱验证码登录后支持加密上传与一键恢复 |

### 1.WebDAV 跨域与代理部署

坚果云等 WebDAV 服务通常不允许浏览器直接跨域请求，设置里默认开启「通过本地代理转发」，让请求先发往同源的 `/webdav-proxy` 再由服务端转发，配置保存在当前浏览器本地。

1. 开发环境执行 `yarn serve`，`vue.config.js` 已内置 `/webdav-proxy` 代理，直接访问 `http://localhost:8081/` 即可同步。
2. 生产或静态部署执行 `npm run build && npm run webdav:serve`，该命令会同时提供 `dist/` 静态站点与 `/webdav-proxy` 代理，默认访问 `http://localhost:8082/`。可通过 `PORT` 环境变量修改端口。
3. 部署到 Cloudflare Pages 时，仓库内的 `functions/webdav-proxy/[[path]].js` 会自动提供同源代理，无需另起服务器；`public/_routes.json` 已限定仅 `/webdav-proxy` 调用 Functions，静态资源仍按免费额度不限次分发。如需限制转发域名，可在 Pages 项目设置中添加环境变量 `WEBDAV_ALLOW_HOSTS=dav.jianguoyun.com`。
4. 若采用 Cloudflare Workers + Static Assets 部署（地址是 `*.workers.dev` 或挂在该 Worker 上的自定义域名），Pages Functions 不会执行。推荐使用 `cloudflare-worker/picgo-upload.js` 作为统一 Worker：它同时提供图床、AI、DeepL、账号接口、`/webdav-proxy` 代理与 `ASSETS` 静态资源回退，可把站点和接口合并为一个 Worker，多个自定义域名共用同一脚本；合并时须把原接口 Worker 的 Secrets 与 KV/Email 绑定迁移过来，并绑定静态资源 `ASSETS`。若只想单独承载站点，也可使用精简版 `cloudflare-worker/nibora-site-worker.js`。
5. 若部署到 Vercel 或其他纯静态平台（无 Pages Functions），需另外提供 `/webdav-proxy` 服务端转发，或改为浏览器直连。
6. 若部署到自己的 Nginx 或 Node 服务，需要把 `/webdav-proxy` 转发到目标 WebDAV 源，并透传 `X-WebDAV-Target` 请求头、移除 `Origin` 请求头；同时允许 `OPTIONS`、`PROPFIND`、`MKCOL`、`PUT`、`DELETE` 方法。
7. 自建代理服务可设置 `WEBDAV_ALLOW_HOSTS` 环境变量限制允许转发的域名，多个域名用逗号分隔，例如 `WEBDAV_ALLOW_HOSTS=dav.jianguoyun.com`。
8. 若不使用代理，可在设置中关闭该开关改为浏览器直连，此时目标服务必须返回允许跨域的响应头，否则会提示「无法连接服务器，可能是网络不可用或服务未允许跨域访问」。

### 2.网页版图床与 TinyPNG 自动压缩

图片上传采用 PicGo JSON 协议（POST `{"list": ["data:image/png;base64,..."]}`，返回 `{"success": true, "result": ["https://..."]}`），不再依赖本地 PicGo 客户端。参考 GitHub 项目 [bbylw/githubimg](https://github.com/bbylw/githubimg) 与 [CelPlume/Picumet](https://github.com/CelPlume/Picumet) 的云端图床方案，本项目在 `cloudflare-worker/picgo-upload.js` 提供了一份可直接部署的 Cloudflare Worker：

1. 创建 GitHub 仓库存放图片，生成带仓库 Contents 读写权限的 Personal Access Token（`ghp_...`）。
2. 在 Cloudflare Workers 新建 Worker，粘贴 `cloudflare-worker/picgo-upload.js` 并部署即可，无需在 Worker 后台配置任何 Secrets。
3. 在「账号与云端设置」顶部填写唯一的「云端 Worker 地址」（`https://<你的 Worker 域名>`），再展开「图床与 TinyPNG 压缩」启用图床上传，直接填写 GitHub Token 与图床仓库（`owner/repo`），点击「测试连接」；上传接口留空即自动继承云端 Worker 地址 + `/upload`。公开仓库会自动返回 `https://raw.githubusercontent.com/owner/repo/main/images/...` 图片地址；也可填写「图片访问前缀」自定义返回地址。
4. 仓库内的图片目录通过「图片目录」字段设置，默认 `images/`，例如填 `blog/images` 会上传到 `owner/repo/blog/images/<随机文件名>.png`；留空则直接存到仓库根目录。旁边的「分支」默认 `main`。若手动填写了「图片访问前缀」，请让前缀中的目录与图片目录保持一致；留空且使用公开仓库时，Worker 会自动按当前目录与分支生成 `https://raw.githubusercontent.com/<owner>/<repo>/<分支>/<图片目录>/<文件名>` 地址。
5. 如果偏好把凭证留在服务端，也可以在 Worker → Settings → Variables and Secrets 中以 Secret 形式配置 `GITHUB_TOKEN`、`GITHUB_REPO`、`GITHUB_BRANCH`（默认 `main`）、`GITHUB_PATH`（默认 `images/`）、`PUBLIC_BASE_URL`，此时编辑器里对应字段留空即可（弹窗填写优先级高于环境变量）。任何支持 PicGo JSON 协议且允许跨域的云端接口同样可用。

TinyPNG 官方接口不允许浏览器直接跨域，因此 Worker 同时提供 `/tinypng/shrink` 与 `/tinypng/output` 代理。到 [tinypng.com/developers](https://tinypng.com/developers) 申请免费 API Key（每月 500 次压缩额度），在图床设置中勾选「上传前用 TinyPNG 自动压缩」并填写 Key。PNG、JPEG、WebP 会先经同一 Worker 调用 TinyPNG 压缩，再上传到图床；GIF、SVG 等 TinyPNG 不支持的格式原样上传。压缩失败时仍会上传原图，API Key 只保存在当前浏览器本地，仅随请求透传给 Worker。

### 3.AI 写作助手与 DeepL 翻译

同一个 Worker 还实现了 `/ai` 与 `/deepl/translate`，参考 GitHub 项目 [Jazee6/cloudflare-ai-web](https://github.com/Jazee6/cloudflare-ai-web) 与 [DeepL/deepl-python](https://github.com/DeepL/deepl-python)：

1. Cloudflare Workers AI：在「账号与云端设置 → AI 写作助手」中确认模型名（默认 `@cf/meta/llama-3.1-8b-instruct`），并直接填写 Cloudflare Account ID 与 API Token 后「测试连接」；Worker 地址留空即自动继承「账号与云端设置」顶部的云端 Worker 地址。
   - Account ID：登录 Cloudflare Dashboard → 左侧「Workers & Pages」或账户主页右侧即可复制。
   - API Token：右上角头像 → My Profile → API Tokens → Create Token，使用 Custom token 并添加 `Account → Workers AI → Read` 权限（或选用含 Workers AI 读取权限的模板），Token 只显示一次，请妥善保存。
   - 这两项留空时，Worker 会回退读取环境变量 `CF_ACCOUNT_ID` 与 `CF_API_TOKEN`（可在 Worker → Settings → Variables and Secrets 中以 Secret 形式添加，或用 `wrangler secret put CF_ACCOUNT_ID` / `wrangler secret put CF_API_TOKEN` 上传）。弹窗填写的凭证优先级高于环境变量，会保存在浏览器本地并随账号登录加密同步到 KV。
2. DeepL 翻译：需登录后使用，未登录时前端拦截提示登录，Worker 侧 `/deepl/translate` 与 `/ai/route` 的翻译任务也校验会话并返回 401。DeepL 官方接口不返回允许浏览器跨域的响应头，因此统一经 Worker `/deepl/translate` 转发。在 [developers.deepl.com](https://developers.deepl.com/api-key) 申请 Free 或 Pro API Key，填入「账号与云端设置 → DeepL 翻译」；Worker 地址留空即自动继承顶部云端 Worker 地址；目标语言支持简体中文、英语、日语、韩语、法语、德语、西班牙语、俄语。API Key 仅保存在当前浏览器本地，随请求透传给 Worker。
3. 工具栏操作：星芒下拉可润色、改写、续写、提炼摘要与翻译成英文。选中文字后发起即作为批注原文，未选中时基于全文生成。结果不会直接替换正文，而是进入右侧「AI 建议编辑」面板，可补充批注点「按批注重写」，确认后点「接受并写入」或「拒绝」；翻译下拉可选择「翻译选中文字」或「翻译全文」及目标语言。
4. 两种方式都可用且可并存：直接在设置弹窗中填写凭证（推荐，无需配置 Worker 环境变量），或在 Worker → Settings → Variables and Secrets 中以 Secret 形式添加 `CF_ACCOUNT_ID`、`CF_API_TOKEN`、`GITHUB_TOKEN`、`GITHUB_REPO`；弹窗填写优先级高于环境变量，留空才回退环境变量。

### 4.账号登录与云端配置同步

顶栏用户图标打开统一的「登录云端账号」页面，GitHub OAuth 与邮箱验证码两种方式在同一页切换；登录后可进入「账号与云端设置」面板，集中管理 WebDAV、图床、TinyPNG、AI 与 DeepL 的全部账号及密钥，并通过 Cloudflare KV 实现跨设备同步。两种登录方式共用同一套会话签名与加密配置存储。

**通用准备**：在 Cloudflare Workers 绑定 KV 命名空间，变量名必须为 `SETTINGS_KV`；再配置 Secret `COOKIE_SECRET`（用于签名会话与派生 AES-GCM 加密密钥，建议至少 32 位随机字符串，变更后云端旧配置将无法解密）。可选配置 `SETTINGS_ENCRYPTION_KEY` 单独指定加密密钥，`ALLOWED_ORIGINS` 限制允许的前端来源（逗号分隔，例如 `http://localhost:8081,https://editor.example.com`）。

**GitHub 登录**：

1. 在 GitHub → Settings → Developer settings → OAuth Apps 新建 OAuth App：Homepage URL 填 `https://<你的 Worker 域名>`，**Authorization callback URL 必须填 `https://<你的 Worker 域名>/auth/github/callback`**（前端页面地址通过 `redirect` 参数传入，例如 `http://localhost:8081/`）。
2. 在 Worker 配置 Secrets `GITHUB_CLIENT_ID`、`GITHUB_CLIENT_SECRET`，并重新部署 `cloudflare-worker/picgo-upload.js`。
3. 在账号面板点击「使用 GitHub 登录」完成授权，即可使用与该 GitHub 账号绑定的云端备份。

**邮箱验证码登录**（不想创建 GitHub OAuth App 时可用）：

1. 在 Worker 配置发信服务，按优先级自动选择，配置后重新部署 `cloudflare-worker/picgo-upload.js`：
   - **Cloudflare Email Sending（推荐，与 Email Routing 同属 Cloudflare Email Service）**：前提是该发件域名由 Cloudflare 作为权威名称服务器（完整接入，而非仅 CNAME/Partial 模式），这样 Cloudflare 才能自动写入 `cf-bounce.<域名>` 的 MX、SPF、DKIM 记录。在 Cloudflare 控制台给 Worker 添加 Email Sending 绑定，变量名必须为 `EMAIL`，发件人在绑定中授权，并配置环境变量 `EMAIL_FROM`（例如 `no-reply@你的域名.com`）。若使用 `wrangler.toml`，对应配置为 `[[send_email]]` 与 `name = "EMAIL"`。Email Routing 负责把发往该域名的邮件转发到你的真实邮箱，Email Sending 负责主动发出验证码。Workers Free 计划可免费发送到账户内已验证的目标邮箱（在 Email Routing → Destination Addresses 中验证）；需要发给任意邮箱时升级到 Workers Paid（每月含 3000 封，超出 $0.35/千封）。
   - **Resend**：配置 `RESEND_API_KEY` 与 `EMAIL_FROM`（已验证的发件地址；测试阶段可用 `onboarding@resend.dev`，但只能发给账户自己的邮箱）。
   - **MailChannels**：配置 `MAILCHANNELS_FROM`，发件人域名需添加包含 `_spf.mailchannels.net` 的 SPF 记录。
   - 若 Cloudflare Email Sending 发送失败且同时配置了 Resend 或 MailChannels，Worker 会自动降级到下一个发信服务，因此切换时无需删除 `EMAIL` 绑定。
2. 强烈建议配置 `EMAIL_ALLOWLIST` 限制可登录邮箱，逗号分隔，支持精确邮箱或域名，例如 `me@example.com,@example.com`；留空则任意邮箱都可获取验证码（各自的数据仍然隔离）。配合 Cloudflare Email Sending 免费额度时，把允许登录的邮箱设为已验证的目标地址即可零成本使用。
3. 在账号面板输入邮箱并点「发送验证码」，6 位验证码 10 分钟内有效，同邮箱 60 秒内不可重发，单 IP 每小时最多请求 10 次，单码最多校验 5 次。输入验证码后点「邮箱登录」即可。
4. 登录生成的会话标识为 `email:<邮箱>`，与 GitHub 登录的 `/auth/me`、`/settings`、`/auth/logout` 完全兼容。两种登录方式的云端备份按各自账号隔离，不会互相覆盖。

**云端备份**：登录后点击「上传本机设置到云端」，设置会经 AES-GCM 加密后写入当前账号专属的 KV 键，换设备登录同一账号后点击「从云端恢复」即可一键还原全部配置。WebDAV 的服务器地址、用户名与应用密码同样包含在云端加密备份中。登录状态下，在账号面板点击「保存全部设置」或修改 WebDAV、图床、AI、DeepL 任一单项设置后，都会自动加密同步到 Cloudflare KV；也可以手动点击「上传本机设置到云端」。「删除云端设置」仅删除 KV 中的云端备份，「退出登录」仅清除本机登录凭据，两者都不会删除当前浏览器的本地设置。

### 5.个人知识库（AI 语义搜索）

顶栏「个人知识库」用于对自己写过的文章做语义搜索和问答。文章原文仍保存在坚果云 WebDAV，点「存入当前文章」时由 Worker 把这一篇同步上传到 Cloudflare AI Search 内置存储并建立索引，文档清单保存在 `SETTINGS_KV`，按登录账号隔离。坚果云改稿后可在列表点「更新索引」覆盖旧副本，点「删除副本」只清理知识库中的索引和文件，不会删除坚果云原文。检索结果与问答都只返回当前账号存入的文档，问答由现有 AI Gateway 路由生成并标注引用来源。

**Worker 准备**：在 Cloudflare 创建一个空的 AI Search 实例，名称填 `nibora-docs`，无需挂载 R2 或 D1。`wrangler.toml` 中把 `compatibility_date` 设为 `2026-12-31` 或更新的日期，并加入以下绑定，然后重新部署 `cloudflare-worker/picgo-upload.js`：

```toml
[[ai_search]]
binding = "DOCS_SEARCH"
instance_name = "nibora-docs"
```

知识库依赖已登录会话、`SETTINGS_KV` 与 `COOKIE_SECRET`。`/health` 返回 `aiSearch: true` 表示绑定生效。若站点托管在 Vercel，`vercel.json` 已把 `/docs/*` 转发到默认 Worker 地址。

免费套餐包含每月 500 万摄入 token、10 GB 存储、1000 次语义查询与 1000 次全文查询，个人使用足够；单篇文档上限 10 MiB，超出会提示错误。知识库不会自动扫描坚果云，需要手动点「存入当前文章」或「更新索引」。

## 八、使用说明

1. 提示语法写在单独一行即可，前后不要加三个反引号组成的代码围栏。仍带围栏的单行 `!>` 与 `?>` 可以做兼容转换，但不建议这样输入。
2. 图片缩放、标题 `:id=` 等文档站扩展语法在本编辑器中不生效。调整图片尺寸建议使用 `<img src="..." width="120">` 标签。
3. 所有提示语法只作用于预览渲染区，左侧 Markdown 源码保持原样，便于复制到 Typora 或其他 Markdown 平台。
4. 文稿默认保存在当前浏览器，可通过左侧「文件」管理多篇文档，或在顶部云朵按钮配置 WebDAV 自动同步到云端。清除浏览器数据或更换电脑前，建议先同步或另存为 `.md` 文件备份。
