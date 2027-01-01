/** @format */

/* 默认内容同步自项目根目录 使用文档.md */
export default `# Nibora 云笺 · Markdown 编辑器使用文档

[vditor](https://vditor.vercel.app) 是一款浏览器端的 Markdown 编辑器，支持所见即所得、即时渲染（类似 Typora）和分屏预览模式。它使用 TypeScript 实现，支持原生 JavaScript、Vue、React 和 Angular。您可以使用Vditor Markdown：

> * 整理知识，学习笔记~~~~
> * 发布日记，杂文，所见所想
> * 撰写发布技术文稿（代码支持）
> * 撰写发布学术论文（LaTeX 公式支持）

## 一、基础排版

标题使用井号分级，一级标题居中并带青绿细线（本文档标题即为示例），二级至六级标题左对齐。

\`\`\`md
# 一级标题
## 二级标题
### 三级标题
#### 四级标题
\`\`\`

图片使用标准 Markdown 语法。需要指定尺寸时，建议用 HTML 的 \`img\` 标签设置 \`width\` 属性。

\`\`\`md
![Vditor 标志](https://b3logfile.com/tag/Vditor-PE4wB9G.png?imageView2/2/w/96/h/96/q/100)
<img src="https://b3logfile.com/tag/Vditor-PE4wB9G.png" alt="logo" width="100">
\`\`\`

![Vditor 标志](https://b3logfile.com/tag/Vditor-PE4wB9G.png?imageView2/2/w/96/h/96/q/100)

<img src="https://b3logfile.com/tag/Vditor-PE4wB9G.png" alt="logo" width="100">

表格按 danya 三线表样式渲染，顶线和底线较粗，栏目线较细。

\`\`\`md
| 作品名称 | 在线地址 | 上线日期 |
| :--- | :--- | :---: |
| 云生博客 | [https://www.qikaile.tk](https://www.qikaile.tk) | 2020-03-14 |
| 网站监控 | [https://tjys.now.sh](https://tjys.now.sh) | 2020-05-16 |
\`\`\`

| 作品名称 | 在线地址 | 上线日期 |
| :--- | :--- | :---: |
| 云生博客 | [https://www.qikaile.tk](https://www.qikaile.tk) | 2020-03-14 |
| 网站监控 | [https://tjys.now.sh](https://tjys.now.sh) | 2020-05-16 |

单独一行输入三个及以上短横线可插入浅灰细线分割线。

\`\`\`md
---
\`\`\`

---

## 二、强调内容

用于标记需要重点关注的内容。单独一行输入 \`!> 内容\`，不带代码围栏。渲染后为浅灰底、红色左条和红色圆形叹号，块内可以混用加粗、行内代码和高亮语法。

\`\`\`md
单独一行输入，不带代码围栏
!> 一段重要的内容，可以和其他 **Markdown** 语法混用。
\`\`\`

!> 一段重要的内容，可以和其他 **Markdown** 语法混用。

## 三、普通提示

用于一般性说明，不显示图标和标题，也没有首行缩进，仅保留青绿色左条和浅灰底。单独一行输入 \`?> 内容\`。

\`\`\`md
单独一行输入，不带代码围栏
?> _TODO_ 完善示例，可混用 **加粗** 等语法。
\`\`\`

?> _TODO_ 完善示例，可混用 **加粗** 等语法。

普通提示还有两种等价写法，需要自定义左条颜色时使用第二种。

| 输入语法 | 说明 |
| --- | --- |
| \`[!plain] 内容\` | 默认青绿色左条，无图标无标题 |
| 类型后接竖线与色值 | 自定义左条颜色，底色自动取同色浅色 |

自定义颜色写法为 \`[!plain|#2e8b74] 内容\`，其中 \`#2e8b74\` 可替换为任意十六进制色值。

[!plain|#2e8b74] 这是自定义青绿色左条的渲染效果。

## 四、彩色提示栏

提示栏分五类，均支持标准引用写法和简化写法两种输入方式。标准写法用 \`> [!TYPE]\` 起行，简化写法直接写 \`[!TYPE] 内容\`，两种渲染效果一致。

| 类型 | 输入标识 | 显示标题 | 左条颜色 |
| --- | --- | --- | --- |
| 关键结论 | \`[!IMPORTANT]\` | Important | 紫色 \`#7c4dcf\` |
| 说明信息 | \`[!NOTE]\` | Note | 蓝色 \`#2563c4\` |
| 风险提醒 | \`[!WARNING]\` | Warning | 黄色 \`#dd984d\` |
| 谨慎事项 | \`[!ATTENTION]\` | Attention | 红色 \`#cf3f45\` |
| 实用建议 | \`[!TIP]\` | Tip | 绿色 \`#4fa743\` |

简化写法把标识和正文放在同一行，适合快速记录。

\`\`\`md
[!important] 关键结论，对应紫色。
[!note] 说明性信息，对应蓝色。
[!warning] 风险提醒，对应黄色。
[!attention] 需谨慎处理的事项，对应红色。
[!tip] 实用建议，对应绿色。
\`\`\`

[!important] 关键结论，对应紫色。
[!note] 说明性信息，对应蓝色。
[!warning] 风险提醒，对应黄色。
[!attention] 需谨慎处理的事项，对应红色。
[!tip] 实用建议，对应绿色。

以下别名与规范写法等价，便于兼容既有笔记。\`[!INFO]\` 显示为 Note，\`[!SUCCESS]\` 显示为 Tip 灯泡，\`[!DANGER]\` 显示为 Attention，\`[!NOICON]\` 与 \`[!CLEAN]\` 显示为无图标提示。

## 五、行内样式

行内样式按 Typora danya 主题渲染，支持高亮、彩色标签、下划线样式和按键标记。

| 语法 | 渲染效果 | 说明 |
| --- | --- | --- |
| \`==文字==\` | 黄色高亮底色 | 重点词句 |
| \`文字\` | 白字彩色底标签 | 颜色可选 red、yellow、green、blue、gray |
| \`文字\` | 红色下划线 | 样式可选 solid、dashed、dotted、wavy、delete、shadow、hollow、blink |
| \`Ctrl\` | 白底黑框按键 | 快捷键说明 |

\`\`\`md
<!-- 这是个注释 -->

如有问题请查询[百度](https://www.baidu.com)，相关数据在<https://www.baidu.com>下载。

<font>默认标签</font>、<font title="red">红色标签</font>、<font title="yellow">黄色标签</font>、<font title="green">绿色标签</font>、<font title="blue">蓝色标签</font>、<font title="gray">灰色标签</font>、<font style="background-color:#127a68">自定义颜色标签</font>

<span alt="solid">下划线</span>、<span alt="dotted">着重号</span>、<span alt="wavy">波浪线</span>、<span alt="delete">删除线</span>、<span alt="shadow">阴影效果</span>、<span alt="hollow">空心字</span>、<span alt="blink">字体闪烁</span>

==高亮==、<kbd>Enter</kbd>
\`\`\`

<!-- 这是个注释 -->

如有问题请查询[百度](https://www.baidu.com)，相关数据在[https://www.baidu.com](https://www.baidu.com)下载。

<font>默认标签</font>、<font title="red">红色标签</font>、<font title="yellow">黄色标签</font>、<font title="green">绿色标签</font>、<font title="blue">蓝色标签</font>、<font title="gray">灰色标签</font>、<font style="background-color:#127a68">自定义颜色标签</font>

<span alt="solid">下划线</span>、<span alt="dotted">着重号</span>、<span alt="wavy">波浪线</span>、<span alt="delete">删除线</span>、<span alt="shadow">阴影效果</span>、<span alt="hollow">空心字</span>、<span alt="blink">字体闪烁</span>

==高亮==、<kbd>Enter</kbd>

行内公式用单个美元符号包裹，块级公式用两个美元符号包裹，由 KaTeX 渲染。

行内公式 $E=mc^2$ 与块级公式对照如下。

$$
E=mc^2
$$

折叠内容使用 HTML 的 \`details\` 与 \`summary\` 标签制作折叠区，标签内部与正文之间保留空行时，列表等 Markdown 语法可以正常渲染。

\`\`\`md
<details>
    <summary>折叠标签</summary>
    <p>青青子衿，悠悠我心</p>
    <p>老骥伏枥，志在千里</p>
</details>
\`\`\`

<details>
    <summary>折叠标签</summary>
    <p>青青子衿，悠悠我心</p>
    <p>老骥伏枥，志在千里</p>
</details>

## 六、任务列表

任务列表使用 \`- [ ]\` 表示未完成，\`- [x]\` 表示已完成，支持多级嵌套。预览区的复选框可以直接点击勾选或取消，勾选结果会同步回左侧源码。

- [x] 🎉 通常 \`Markdown\` 解析器自带的基本功能；
- [x] 🍀 支持**流程图**、**甘特图**、**时序图**、**任务列表**；
- [x] 🏁 支持粘贴 HTML 自动转换为 Markdown；
- [x] 💃🏻 支持插入原生 Emoji、设置常用表情列表；
- [x] 🚑 支持编辑内容保存**本地存储**，防止意外丢失；
- [x] 📝 支持**实时预览**，主窗口大小拖拽，字符计数；
- [x] 🛠 支持常用快捷键(**Tab**)，及代码块添加复制
- [x] ✨ 支持**导出**携带样式的 PDF、PNG、JPEG 等；
- [x] ✨ 升级 Vditor，新增对 \`echarts\` 图表的支持；
- [x] 👏 支持检查并格式化 Markdown 语法，使其专业；
- [x] 🦑 支持五线谱、及[部分站点、视频、音频解析](https://github.com/b3log/vditor/issues/117?utm_source=hacpai.com#issuecomment-526986052)；
- [x] 🌟 增加对**所见即所得**编辑模式的支持(\`⌘-⇧-M\`)；

## 七、代码块与图表

普通代码块采用 Typora danya 的深色主题配色，并支持语法高亮。代码块内的 \`!>\`、\`?>\`、\`[!NOTE]\` 等提示语法保持原样显示，不会被转换。

### 1.高亮一段代码[^code]

\`\`\`js
// 给页面里所有的 DOM 元素添加一个 1px 的描边（outline）;
[].forEach.call($$("*"),function(a){
  a.style.outline="1px solid #"+(~~(Math.random()*(1<<24))).toString(16);
})
\`\`\`

### 2.高效绘制[流程图](https://github.com/knsv/mermaid#flowchart)

\`\`\`mermaid
graph TD;
  A-->B;
  A-->C;
  B-->D;
  C-->D;
\`\`\`

### 3.高效绘制[序列图](https://github.com/knsv/mermaid#sequence-diagram)

\`\`\`mermaid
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
\`\`\`

### 4.高效绘制[甘特图](https://github.com/knsv/mermaid#gantt-diagram)

> **甘特图**内在思想简单。基本是一条线条图，横轴表示时间，纵轴表示活动（项目），线条表示在整个期间上计划和实际的活动完成情况。它直观地表明任务计划在什么时候进行，及实际进展与计划要求的对比。

\`\`\`mermaid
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
\`\`\`

### 5.支持图表

\`\`\`echarts
{
  "backgroundColor": "#fafbfc",
  "title": {
    "text": "「云生博客」访问来源",
    "subtext": "2020 年 6 月份",
    "x": "center",
    "textStyle": {
      "color": "#354052"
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
\`\`\`

> **备注**：上述 echarts 图表📈，其数据，须使用严格的 **JSON** 格式；您可使用 JSON.stringify(data)，将对象传换从而得标准数据，即可正常使用。

## 八、常用操作

| 功能 | 操作方式 |
| --- | --- |
| 启动服务 | 在 Node 12.18.3 环境下执行 \`yarn serve\`，访问 \`http://localhost:8081/\` |
| 编辑模式切换 | \`Ctrl+Alt+7\` 所见即所得，\`Ctrl+Alt+8\` 即时渲染，\`Ctrl+Alt+9\` 分屏预览，\`Ctrl+Shift+M\` 在当前模式与所见即所得间切换 |
| 内容保存 | 编辑内容自动写入浏览器 \`localStorage\`，刷新页面后自动恢复 |
| 导出与预览 | 右上角设置菜单提供导出 PNG、导出 JPEG、导出 PDF 和 PPT 预览 |
| PPT 分页 | PPT 预览中用 \`---\` 定义水平幻灯片，用 \`--\` 定义垂直幻灯片，暂不支持图表渲染 |
| 全屏 | 点击右上角全屏图标，编辑区铺满窗口 |

## 九、使用说明

1. 提示语法写在单独一行即可，前后不要加三个反引号组成的代码围栏。仍带围栏的单行 \`!>\` 与 \`?>\` 可以做兼容转换，但不建议这样输入。
2. 图片缩放、标题 \`:id=\` 等文档站扩展语法在本编辑器中不生效。调整图片尺寸建议使用 \`<img src="..." width="120">\` 标签。
3. 所有提示语法只作用于预览渲染区，左侧 Markdown 源码保持原样，便于复制到 Typora 或其他 Markdown 平台。
4. 文稿仅保存在当前浏览器。清除浏览器数据或更换电脑前，请将源码另存为 \`.md\` 文件备份。
   
`
