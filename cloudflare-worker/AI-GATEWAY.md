# AI Gateway 统一入口集成说明

本文档记录 `picgo-upload.js` 新增的 AI 统一路由能力，以及前端「星芒菜单 → AI 写作助手」中对应的入口。所有能力都基于 Cloudflare 免费套餐可用的组件：Workers、Workers AI（每日 10,000 Neurons 免费额度）与 AI Gateway。

## 一、整体结构

```
浏览器编辑器
  ├─ /ai/route       文本任务（补全、标题、摘要、重构、翻译、纪要…）
  ├─ /ai/image       生图（封面、头像、表情包）
  └─ /ai/transcribe  语音转文字（录音 / 上传音频）
        │
        ▼
云端 Worker（cloudflare-worker/picgo-upload.js）
  ├─ 统一从 AI Gateway 出站，日志、限流、缓存都在网关侧统一看
  ├─ 按任务把请求分给 Gemini 或 Workers AI
  └─ 主通道失败（超时、HTTP 错误、空结果、未配置 Key）自动切换备用模型
```

## 二、路由策略

| 任务（前端动作） | 首选 | 兜底 | 说明 |
| --- | --- | --- | --- |
| 自动补全 `autocomplete`、生成标题 `title`、润色 `polish`、续写 `continue` | Workers AI · Llama 3.1 8B | 无 | 短、快、多，延迟最低 |
| 日常对话 `chat`（默认） | Workers AI · Llama 3.1 8B | Gemini | |
| 日常对话 `chat`（`prefer=gemini`，Gemini AI 聊天面板） | Gemini | Llama 3.1 70B | 面板请求带 `prefer: 'gemini'`，Gemini 不可用时由 Workers AI 兜底并在界面提示 |
| 提炼摘要 `summarize` | 短文本走 8B；达到 1200 字走 Gemini | 8B ↔ Gemini 互备 | 按文本长度自动升级 |
| 整段重构 `rewrite`、全文摘要 `fullSummary`、会议纪要 `minutes` | Gemini | Llama 3.1 70B | 长、难、少，质量优先 |
| 多语种精翻 `translate`（中文 / 英文 / 日文 / 韩文，中文默认简体） | Gemini | Llama 3.1 8B | 保留 Markdown 结构；DeepL 可用时前端优先走 DeepL |
| 复杂推理 `reasoning` | Workers AI · Llama 3.1 70B | 无 | |
| 长文档分析 `longdoc` | Workers AI · Mistral 7B v0.2 | Gemini | |
| 生图（封面 / 头像 / 表情包） | Workers AI · FLUX.2 klein 4B | 无 | |
| 语音转文字 | Workers AI · Whisper large-v3-turbo | 基础版 Whisper | 偶发 3030 时自动回退 |

请求体里的 `prefer` 字段可强制走 `workers-ai` 或 `gemini`，用于排障。

### 模型 ID 说明

用户最初点名的 `@cf/meta/llama-3.1-8b-instruct`、`@cf/meta/llama-3.1-70b-instruct` 已于 2026-05-30 在 Workers AI 下线，官方给出的现役替代是带 `-fast` / `-fp8-fast` 后缀的变体；Mistral 7B v0.2 现役形态为 `@cf/mistral/mistral-7b-instruct-v0.2-lora`（不挂 LoRA 即基础模型）。因此代码默认值使用下面这组 ID，并全部可以在「AI 设置」里手动覆盖：

| 槽位 | 默认模型 ID |
| --- | --- |
| `fast` | `@cf/meta/llama-3.1-8b-instruct-fast` |
| `reasoning` | `@cf/meta/llama-3.3-70b-instruct-fp8-fast` |
| `longdoc` | `@cf/mistral/mistral-7b-instruct-v0.2-lora` |
| `image` | `@cf/black-forest-labs/flux-2-klein-4b` |
| `asr` | `@cf/openai/whisper-large-v3-turbo` |
| `asrFallback` | `@cf/openai/whisper` |

FLUX.2 系列（含 `flux-2-klein-4b`）只接受 `multipart/form-data` 输入，发 JSON 会返回 400 并提示 `required properties at '/' are 'multipart'`。Worker 对模型名含 `flux-2` 的请求自动改用表单提交（字段 `prompt`、`width`、`height`、`seed`），其余模型仍走 JSON；若其他模型同样报 multipart 错误，也会自动换表单重试一次。表单请求落到 `/ai/run/{model}`，配置了网关时先带头调用，失败再去掉网关直连。

## 三、Worker 端点

| 端点 | 方法 | 作用 |
| --- | --- | --- |
| `/ai/route` | POST | 文本统一入口。入参 `task`、`messages`、凭证与 `models`，返回 `text`、`provider`、`model`、`fallback`、`attempts` |
| `/ai/image` | POST | 生图。入参 `prompt`、`width`、`height`、`seed`，返回 `image`（data URL） |
| `/ai/transcribe` | POST | 语音转文字。入参 `audio`（data URL 或 base64）、`language`、`task`，返回 `text`、`segments`、`vtt` |
| `/ai`、`/gemini` | POST | 旧接口保留，兼容已发布的前端版本 |

出站方式：

- Gemini：`https://gateway.ai.cloudflare.com/v1/{account}/{gateway}/google-ai-studio/v1/models/{model}:generateContent`
- Workers AI：`https://api.cloudflare.com/client/v4/accounts/{account}/ai/run/{model}` 或 `/ai/run` 信封，带 `cf-aig-gateway-id` 头经 AI Gateway 转发；网关调用失败时去掉该头直连兜底

## 四、Worker 环境变量（可选）

前端在「AI 设置」填写的凭证会随请求转发；以下变量用于不希望浏览器保存 Key 的部署方式，留空时读取前端传入值：

| 变量 | 说明 |
| --- | --- |
| `CF_ACCOUNT_ID` | Cloudflare Account ID |
| `CF_API_TOKEN` | API Token，至少勾选 Workers AI: Read（经网关调用还需要 AI Gateway Run） |
| `CF_AIG_GATEWAY_ID` | AI Gateway 名称 |
| `CF_AIG_TOKEN` | 网关开启认证时的 Token |
| `GEMINI_API_KEY` | Google AI Studio Key，可选；不填则全部任务由 Workers AI 承担 |
| `GEMINI_MODEL` | Gemini 模型，默认 `gemini-3.5-flash-lite` |
| `DEEPL_API_KEY` | DeepL API Key（可选）；前端未填写 Key 时由它兜底，使未登录或未做任何配置的浏览器也能直接使用 DeepL 翻译。`:fx` 结尾按 Free 接口调用，否则按 Pro |

`/health` 会额外返回 `aiGateway` 字段与 `deeplEnvKey`，可用于确认新版本 Worker 是否已部署、是否配置了 DeepL 环境变量 Key。

## 五、前端入口

星芒菜单（AI 写作助手）现已收拢为两组，翻译单独放在工具条翻译按钮：

1. **AI 写作助手**：润色文字、整段重构、续写内容、提炼摘要（未选中时自动按全文处理）、生成标题
2. **多模态**：AI 生图（封面 / 头像 / 表情包）、智能会议（语音转写 / 会议纪要）

- 翻译入口只剩工具条翻译按钮一处，菜单内只列目标语言（中文（简体）/ 英文 / 日文 / 韩文），未指定语种时默认译为简体中文；引擎固定为 DeepL 优先，未填 Key 时由 Worker 环境变量 `DEEPL_API_KEY` 兜底，仍不可用则回退 AI 精翻。有选区译选区、无选区译全文。星芒菜单不再重复列翻译项。
- DeepL 与 AI 的翻译相关设置统一放在「账号与云端设置」（`AccountDialog.vue` 的 DeepL 分区与 AI 写作助手分区），翻译菜单内不再提供设置入口；未登录时同样可用，保存后随账号登录加密同步。
- AI 文字任务的结果仍进入右侧「AI 建议编辑」面板，点「接受并写入」才改动正文；标题采用写入首个 H1 的方式。
- 生图在弹窗内完成后可再次生成或插入正文，插入沿用 PicGo 图床 / Base64 内嵌两条通道。
- 智能会议弹窗支持浏览器直接录音与上传音频，顶部提供两种模式：语音转写（录音后只出转写文本，可修正后插入正文）、会议纪要（录音结束自动转写并生成纪要，无需再点按钮，转写文本可修正后重新生成）。
- Gemini AI 聊天面板（`GeminiChatDrawer.vue`）已改走 `/ai/route` 的 `chat` 任务并带 `prefer: 'gemini'`，Gemini 失败由 Workers AI 兜底；点面板里的「先配置连接信息」或齿轮会打开「账号与云端设置」并自动展开、滚动到「Gemini AI 聊天」分区。`/gemini` 端点仅保留给旧版前端兼容。

设置入口：`文字工具 → AI 写作助手设置`（`CfAiDialog.vue`，已升级为 Gateway 统一设置）。凭证仍复用原有两份配置（`cfAi` 与 `geminiChat`），`aiRouter` 只保存总开关和模型映射，避免多处重复填写；云同步（`accountSync.js`）已同步该字段。

## 六、免费套餐注意事项

- Workers AI 免费额度为每日 10,000 Neurons（UTC 0 点重置），文本、生图、语音共用这一份额度。生图与 Whisper 消耗较高，大量使用时会先触发每日额度上限（错误码 3036）。
- AI Gateway 免费套餐可查看日志与指标；`cf-aig-gateway-id` 是 Workers AI 经网关调用的必需请求头。
- FLUX.2 klein 4B 偶发 3030（输出被风控标记）和 4006（服务忙），属于平台侧抖动，重试或换个提示词即可。
- Whisper large-v3-turbo 偶发 3030（音频解码失败），Worker 已自动回退到基础版 Whisper。单段音频建议不超过 5 分钟、体积不超过 10MB；更长录音请在客户端自行分段后分别转写。
- Mistral 7B v0.2 上下文约 15k tokens，明显短于 Gemini；超长文档分析仍会优先回退到 Gemini。
- 浏览器录音依赖 `MediaRecorder`，Chrome / Edge 支持最好。
