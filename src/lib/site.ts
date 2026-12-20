export const site = {
  name: "Lyrain Lab",
  title: "Lyrain Lab | Anime x Code",
  description: "一个混合二次元审美与技术开发记录的个人博客。",
  author: "Lyrain",
  keywords: ["Lyrain", "Lyrain Lab", "Tokie123", "个人博客", "二次元", "技术开发", "Astro"],
  nav: [
    { href: "/", label: "首页", icon: "tabler:home-heart", hint: "front page" },
    { href: "/blog/", label: "博客", icon: "tabler:book-2", hint: "notes" },
    { href: "/games/", label: "游戏", icon: "tabler:device-gamepad-2", hint: "playroom" },
    { href: "/projects/", label: "作品", icon: "tabler:code", hint: "projects" },
    { href: "/resources/", label: "网盘", icon: "tabler:cloud", hint: "resources" },
    { href: "/about/", label: "关于", icon: "tabler:user-heart", hint: "profile" }
  ]
};

export const mainNavigation = [
  ...site.nav.slice(0, 2),
  { href: "/nav/", label: "导航" },
  { href: "/library/", label: "书影" },
  ...site.nav.slice(2),
];

export const categoryLabel: Record<string, string> = {
  tech: "技术开发",
  anime: "二次元",
  life: "日常记录"
};
