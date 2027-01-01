/** @format */

/**
 * 表情与符号面板数据，分类与展示方式参考 Typora。
 * 符号部分补足数学、箭头、单位、序号和制表符，便于技术文档编写。
 */

const RECENT_KEY = 'vditor-emoji-recent'

const icon = paths =>
  `<svg class="yuque-emoji-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`

// 去掉变体选择符，避免点击后插入不可见字符
const items = text => Array.from(text.replace(/\uFE0F/g, ''))

export const EMOJI_TABS = [
  {
    id: 'recent',
    label: '最近使用',
    icon: icon('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>')
  },
  {
    id: 'smile',
    label: '笑脸与表情',
    icon: icon(
      '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.2a4.2 4.2 0 0 0 7 0"/><path d="M9 9.5h.01M15 9.5h.01"/>'
    )
  },
  {
    id: 'people',
    label: '人物与手势',
    icon: icon('<circle cx="12" cy="7.5" r="3"/><path d="M5.5 20a6.5 6.5 0 0 1 13 0"/>')
  },
  {
    id: 'nature',
    label: '动物与自然',
    icon: icon(
      '<circle cx="8" cy="9" r="1.5"/><circle cx="16" cy="9" r="1.5"/><circle cx="6" cy="14" r="1.5"/><circle cx="18" cy="14" r="1.5"/><path d="M9 16.5c1.8 1.5 4.2 1.5 6 0"/>'
    )
  },
  {
    id: 'food',
    label: '食物与饮品',
    icon: icon(
      '<path d="M5 4v6a3 3 0 0 0 6 0V4M8 4v16"/><path d="M16 4c-1.5 2-2 4-2 7h4c0-3-.5-5-2-7ZM16 11v9"/>'
    )
  },
  {
    id: 'travel',
    label: '交通与地点',
    icon: icon(
      '<path d="M5 16V9l2-4h10l2 4v7"/><path d="M5 12h14M8 16v2M16 16v2"/><circle cx="8" cy="14" r="1"/><circle cx="16" cy="14" r="1"/>'
    )
  },
  {
    id: 'activity',
    label: '活动与运动',
    icon: icon(
      '<circle cx="12" cy="12" r="9"/><path d="M12 3c2.5 3 2.5 15 0 18M3 12c3-2.5 15-2.5 18 0"/>'
    )
  },
  {
    id: 'objects',
    label: '物品与工具',
    icon: icon('<path d="M9 4h6l1 4v11H8V8l1-4Z"/><path d="M9 8h6M11 12h2"/>')
  },
  {
    id: 'symbols',
    label: '特殊符号',
    icon: icon('<path d="M5 7h14M5 17h14M10 4 8 20M16 4l-2 16"/>')
  }
]

export const EMOJI_GROUPS = {
  smile: {
    label: '笑脸与表情',
    keywords: '笑脸 表情 微笑 开心 难过 生气 哭 笑',
    items: items(
      '😀😃😄😁😆😅😂🤣🙂🙃😉😊😇🥰😍🤩😘😗😚😙😋😛😜🤪😝🤑🤗🤭🤫🤔🤐🤨😐😑😶😏😒🙄😬🤥😌😔😪🤤😴😷🤒🤕🤢🤮🤧🥵🥶🥴😵🤯🤠🥳😎🤓🧐😕😟🙁😮😯😲😳🥺😦😧😨😰😥😢😭😱😖😣😞😓😩😫🥱😤😡😠🤬😈👿💀☠💩🤡👹👺👻👽👾🤖💋💯💢💥💫'
    )
  },
  people: {
    label: '人物与手势',
    keywords: '人物 手势 点赞 鼓掌 握手 手  OK',
    items: items(
      '👋🤚✋🖖👌🤌🤏✌🤞🤟🤘🤙👈👉👆👇☝👍👎✊👊🤛🤜👏🙌👐🤲🤝🙏✍💅🤳💪🦾🦵🦶👂👃👄👀🧠👤👥👶🧒👦👧🧑👨👩🧓👴👵🙍🙎🙅🙆💁🙋🧏🙇🤦🤷💇💆🦰🧔👱👳👲👷💂🕵🕺💃'
    )
  },
  nature: {
    label: '动物与自然',
    keywords: '动物 自然 植物 花 草 树 天气',
    items: items(
      '🐶🐱🐭🐹🐰🦊🐻🐼🐨🐯🦁🐮🐷🐸🐵🙈🙉🙊🐔🐧🐦🦆🦅🦉🦇🐺🐗🐴🦄🐝🐛🦋🐌🐞🐜🕷🦂🐢🐍🦎🦖🦕🐙🦑🦐🦞🦀🐡🐠🐟🐬🐳🐋🦈🐊🐅🐆🦓🦍🐘🦏🦒🐪🐫🦘🦌🐐🐑🐎🐖🐏🐓🦃🕊🌸🌼🌻🌹🥀🌺💐🌱🌲🌳🌴🌵🍀🍁🍂🍃🌾🌷🌞🌝🌛🌜🌚🌈☀☁☂☃⛄❄🔥💧🌊'
    )
  },
  food: {
    label: '食物与饮品',
    keywords: '食物 水果 蔬菜 饮品 咖啡 茶 酒',
    items: items(
      '🍎🍐🍊🍋🍌🍉🍇🍓🫐🍈🍒🍑🥭🍍🥥🥝🍅🍆🥑🥦🥬🥒🌽🥕🧄🧅🥔🍠🥐🥯🍞🥖🥨🧀🥚🍳🧈🥞🧇🥓🥩🍗🍖🌭🍔🍟🍕🥪🥙🌮🌯🥗🥘🍝🍜🍲🍛🍣🍱🥟🍤🍙🍚🍘🍥🥠🥮🍢🍡🍧🍨🍦🥧🧁🍰🎂🍮🍭🍬🍫🍿🍩🍪☕🍵🧃🥤🍺🍻🥂🍷🥃🍸🍹'
    )
  },
  travel: {
    label: '交通与地点',
    keywords: '交通 汽车 飞机 建筑 地点 地图 风景',
    items: items(
      '🚗🚕🚙🚌🚎🏎🚓🚑🚒🚐🚚🚛🚜🛴🚲🛵🏍🛺🚂🚆🚇🚈🚉✈🛫🛬🚁🛶⛵🚤🛥🛳⛴🚢⚓⛽🚧🚦🚥🗺🗿🗽🗼🏰🏯🏟️🎡🎢🎠⛲⛱🏖🏝🏜🌋⛰🏔🗻🏕🏠🏡🏘🏚🏢🏬🏭🏥🏦🏨🏫🏛⛪🕌🕍⛩🕋'
    )
  },
  activity: {
    label: '活动与运动',
    keywords: '活动 运动 球 比赛 奖牌 音乐',
    items: items(
      '⚽🏀🏈⚾🥎🎾🏐🏉🎱🏓🏸🥅⛳🏹🎣🥊🥋⛸🎿⛷🏂🏋🤼🤸⛹🤺🤾🏌🏇🧘🏄🚣🏊🎯🎳🎮🎲🧩🎸🎺🎻🥁🎤🎧🎼🎵🎶🏆🥇🥈🥉🏅🎖🎗🎉🎊🎈🎁🎂'
    )
  },
  objects: {
    label: '物品与工具',
    keywords: '物品 电脑 手机 工具 文档 办公 时间 锁',
    items: items(
      '⌚📱💻⌨🖥🖨🖱💾💿📀📷📸📹🎥📽🎞📞☎📟📠📺📻🧭⏱⏲⏰🕰⌛⏳🔋🔌💡🔦🕯🧯🛢💸💵💴💶💷💰💳🧾💎⚖🔧🔨⚒🛠⛏🔩⚙🧰🧲🪜🧪🧫🧬🔬🔭📡💉💊🩺🚪🛏🛋🪑🚽🚿🛁🧴🧷🧹🧺🧻🪣✂📌📍📎🖇📏📐✒🖋🖊🖌🖍📝✏🔍🔎🔒🔓🔑📦📫📪📬📭📮📯📜📃📄📑📊📈📉🗒🗓📆📅🗂📁📂🗃🗄🗑🔖🔗⛓🧵🪡🧶🪢🏷'
    )
  }
}

export const SYMBOL_GROUPS = [
  {
    label: '数学运算',
    items: items('±∓×÷≠≈≡≤≥≪≫∞∑∏√∛∫∬∂∇∈∉∋⊂⊃⊆⊇∪∩∅∀∃∄∴∵∧∨¬⊕⊗⊙∝∠⊥∥°′″℃℉½⅓⅔¼¾¹²³ⁿ⁺⁻₀₁₂₃ₙ₊₋')
  },
  {
    label: '箭头与关系',
    items: items('←→↑↓↔↕↖↗↘↙⇄⇅⇆⇇⇈⇉⇊⇋⇌⇒⇐⇑⇓⇔⇕➜➝⟶⟵⟷⟹⟸⟺↦↤⟲⟳➤▸▹◂◃▲▼◀▶')
  },
  {
    label: '标点与标记',
    items: items('·•‣⁃‧‥…‰‱§¶†‡※★☆✦✧✓✔✗✘✚❌⭕✅❎♠♣♥♦♤♧♡♢☀☁☂☃☄☎☏☑☒☐♀♂⚪⚫⚬')
  },
  {
    label: '货币与单位',
    items: items('¥$€£¢₩₽₹₫₺₴₦₱₲₳₵₸₼₾₿㎡㎥㎏㎎㎜㎝㎞㏄㏅㏆㏈㏉㏊㏋㏌㏍㏎㏏㏐㏑㏒㏓㏔㏕㏖㏗')
  },
  {
    label: '序号与罗马数字',
    items: items(
      'ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩⅪⅫⅬⅭⅮⅯⅰⅱⅲⅳⅴⅵⅶⅷⅸⅹⅺⅻ㈠㈡㈢㈣㈤㈥㈦㈧㈨㈩①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳⑴⑵⑶⑷⑸⑹⑺⑻⑼⑽⒈⒉⒊⒋⒌⒍⒎⒏⒐⒑'
    )
  },
  {
    label: '制表与几何',
    items: items('─│┌┐└┘├┤┬┴┼═║╔╗╚╝╠╣╦╩╬▁▂▃▄▅▆▇█▉▊▋▌▍▎▏░▒▓■□▢▣▤▥▦▧▨▩◢◣◤◥◯◬◭◮◆◇◈◉◎●○◐◑◒◓◔◕◖◗')
  }
]

export function getRecentEmoji() {
  try {
    const parsed = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]')
    return Array.isArray(parsed) ? parsed.filter(item => typeof item === 'string').slice(0, 48) : []
  } catch (err) {
    return []
  }
}

export function rememberEmoji(char) {
  const list = [char, ...getRecentEmoji().filter(item => item !== char)].slice(0, 48)
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list))
  } catch (err) {
    /* 隐私模式下忽略存储失败 */
  }
}

const escapeAttr = text =>
  String(text)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')

const cell = char => {
  const isSymbol = !/^[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(char)
  return `<button type="button" class="yuque-emoji-cell${
    isSymbol ? ' yuque-emoji-cell--symbol' : ''
  }" data-yuque-value="emoji:${encodeURIComponent(char)}" title="插入 ${escapeAttr(
    char
  )}">${char}</button>`
}

const grid = items => `<div class="yuque-emoji-grid">${items.map(cell).join('')}</div>`

const section = (label, items) =>
  `<div class="yuque-emoji-section"><div class="yuque-emoji-section__title">${escapeAttr(
    label
  )}</div>${grid(items)}</div>`

export function buildEmojiPanelHtml() {
  const tabs = EMOJI_TABS.map(
    (tab, index) =>
      `<button type="button" class="yuque-emoji-tab${
        index === 1 ? ' is-active' : ''
      }" data-emoji-category="${tab.id}" title="${tab.label}" aria-label="${tab.label}">${
        tab.icon
      }</button>`
  ).join('')
  const searchIcon = icon('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 4.5 4.5"/>')
  return `<div class="yuque-emoji-panel">
      <div class="yuque-emoji-panel__tabs">${tabs}<button type="button" class="yuque-emoji-tab yuque-emoji-tab--search" data-emoji-search-toggle title="搜索表情与符号" aria-label="搜索表情与符号">${searchIcon}</button></div>
      <div class="yuque-emoji-panel__head"><span class="yuque-emoji-panel__title">笑脸与表情</span><input type="text" class="yuque-emoji-panel__search" placeholder="搜索表情或符号" hidden></div>
      <div class="yuque-emoji-panel__body" data-emoji-body>${renderByCategory('smile')}</div>
    </div>`
}

function renderByCategory(categoryId) {
  if (categoryId === 'recent') {
    const recent = getRecentEmoji()
    return recent.length
      ? grid(recent)
      : '<div class="yuque-emoji-empty">暂无最近使用，点击表情后自动记录</div>'
  }
  if (categoryId === 'symbols') {
    return SYMBOL_GROUPS.map(group => section(group.label, group.items)).join('')
  }
  const group = EMOJI_GROUPS[categoryId]
  return group ? grid(group.items) : ''
}

function renderByQuery(query) {
  const q = query.toLowerCase()
  const sections = []
  Object.keys(EMOJI_GROUPS).forEach(id => {
    const group = EMOJI_GROUPS[id]
    if (group.label.toLowerCase().includes(q) || group.keywords.toLowerCase().includes(q)) {
      sections.push(section(group.label, group.items))
      return
    }
    const matched = group.items.filter(char => char.includes(query))
    if (matched.length) sections.push(section(group.label, matched))
  })
  SYMBOL_GROUPS.forEach(group => {
    if (group.label.toLowerCase().includes(q)) {
      sections.push(section(group.label, group.items))
      return
    }
    const matched = group.items.filter(char => char.includes(query))
    if (matched.length) sections.push(section(group.label, matched))
  })
  return sections.length
    ? sections.join('')
    : '<div class="yuque-emoji-empty">未找到匹配的表情或符号</div>'
}

export function renderEmojiBody(panel, categoryId, query) {
  if (!panel) return
  const body = panel.querySelector('[data-emoji-body]')
  const title = panel.querySelector('.yuque-emoji-panel__title')
  const trimmed = (query || '').trim()
  const activeId = trimmed ? '' : categoryId || 'smile'
  panel.querySelectorAll('[data-emoji-category]').forEach(btn => {
    btn.classList.toggle('is-active', btn.getAttribute('data-emoji-category') === activeId)
  })
  if (title) {
    if (trimmed) {
      title.textContent = `搜索：${trimmed}`
    } else {
      const tab = EMOJI_TABS.find(item => item.id === activeId)
      title.textContent = tab ? tab.label : '表情与符号'
    }
  }
  if (body) body.innerHTML = trimmed ? renderByQuery(trimmed) : renderByCategory(activeId)
}
