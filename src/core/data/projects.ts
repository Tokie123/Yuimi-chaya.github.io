export const projectTechLines = [
  { key: "blog", label: "Blog / Astro", note: "多主题、页面小机关与交互实验" },
  { key: "tooling", label: "Self-host / Tooling", note: "自部署服务与日常小工具" },
  { key: "frontend", label: "Web / Static", note: "没有框架的静态页面练习" }
] as const;

export const projectEntries = [
  {
    id: "lyrain-lab",
    title: "Lyrain Lab 多主题博客",
    type: "Astro / Blog",
    line: "blog",
    status: "持续维护",
    year: "2026",
    repo: "Yuimi-chaya.github.io",
    href: "https://github.com/Tokie123/Yuimi-chaya.github.io",
    demo: "https://lyrain.cn/",
    language: "Astro",
    stars: 0,
    summary: "以冬川篝为灵感的手帐站，技术笔记、日常与交互小机关收在同一处，线上跑在 lyrain.cn。",
    role: "主题改造、页面实现、内容写作与部署。",
    details: ["Astro 静态路由", "多主题切换", "响应式与性能调优"],
    note: "基于 Fuyukawa Kagari 主题二次开发：换掉域名与身份信息，把首屏图片压到原来的五分之一，移动端再用 AVIF 降一档。"
  },
  {
    id: "lyrain-blog-legacy",
    title: "Lyrain Blog 旧站",
    type: "Astro / Multi-theme",
    line: "blog",
    status: "归档",
    year: "2025-2026",
    repo: "lyrain-blog",
    href: "https://github.com/Tokie123/lyrain-blog",
    language: "Astro",
    stars: 0,
    summary: "上一版的多主题实验站，Kisara 与 Fuyukawa Kagari 两套主题并存，用来试角色、声音与场景怎么拼在一起。",
    role: "主题结构整理与页面实验。",
    details: ["Kisara 主题", "Fuyukawa Kagari", "交互叙事"],
    note: "现在的 lyrain.cn 就是从这里收敛出来的：主题只留一套，内容先写顺，再谈效果。"
  },
  {
    id: "maimai-proxy",
    title: "舞萌 DX 查分代理",
    type: "Proxy / Tooling",
    line: "tooling",
    status: "自用",
    year: "2023",
    repo: "maimaidx-prober-proxy-updater",
    href: "https://github.com/Tokie123/maimaidx-prober-proxy-updater",
    language: "Python",
    stars: 0,
    summary: "仅用 HTTP 代理更新舞萌查分器数据：把微信 OAuth 的 redirect 截下来，换一次 token 就完成同步。",
    role: "部署、代理规则配置与日常使用。",
    details: ["HTTP 代理", "OAuth redirect", "手机端查分"],
    note: "Fork 自上游方案，在自己的 Windows 和手机上把流程跑通；属于配置一次、之后一直省事的工具。"
  },
  {
    id: "nextchat",
    title: "NextChat 自部署",
    type: "Self-host",
    line: "tooling",
    status: "运行中",
    year: "2024",
    repo: "ChatGPT-Next-Web",
    href: "https://github.com/Tokie123/ChatGPT-Next-Web",
    language: "TypeScript",
    stars: 0,
    summary: "把跨平台对话前端部署成自己的入口：装成 PWA，桌面和手机共用同一套模型与密钥。",
    role: "部署、通道配置与移动端使用。",
    details: ["PWA 安装", "自定义模型通道", "多端使用"],
    note: "Fork 自 NextChat。价值很简单：对话记录和密钥都在自己手上，不用把习惯寄存在别人的服务里。"
  },
  {
    id: "html-lab",
    title: "静态页面练习场",
    type: "HTML / Static",
    line: "frontend",
    status: "存档",
    year: "2024",
    repo: "html",
    href: "https://github.com/Tokie123/html",
    language: "HTML / CSS",
    stars: 0,
    summary: "早期把页面、图片和视频素材直接摊在一个静态目录里，验证最朴素的 HTML 能做到什么程度。",
    role: "页面结构与素材整理。",
    details: ["纯 HTML", "静态资源", "Vercel 部署"],
    note: "没有框架、没有构建，翻起来反而最接近一张纸；后来站里不少版面感是从这里试出来的。"
  }
] as const;

export const projectStats = [
  { label: "public repos", value: "06" },
  { label: "main themes", value: "01" },
  { label: "focus", value: "notes × tools" }
] as const;
