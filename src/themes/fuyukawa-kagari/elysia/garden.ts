// Each site is a direct destination. The optional last field is a Simple Icons slug.
type Site = [string, string, string, string?];
export const garden: [string, string, Site[]][] = [
  [
    "次元美图",
    "palette",
    [
      ["pixiv", "原创插画与同人作品", "https://www.pixiv.net/", "pixiv"],
      ["Wallhaven", "按分辨率挑选桌面壁纸", "https://wallhaven.cc/"],
      [
        "ArtStation",
        "角色设计与场景原画",
        "https://www.artstation.com/",
        "artstation",
      ],
      [
        "DeviantArt",
        "数字绘画与艺术社区",
        "https://www.deviantart.com/",
        "deviantart",
      ],
      ["Unsplash", "摄影与背景素材", "https://unsplash.com/", "unsplash"],
      ["Pexels", "照片与短视频素材", "https://www.pexels.com/", "pexels"],
    ],
  ],
  [
    "番剧放映",
    "device-tv",
    [
      [
        "哔哩哔哩",
        "番剧索引与新番时间表",
        "https://www.bilibili.com/anime/",
        "bilibili",
      ],
      ["Bangumi", "追番记录与作品评分", "https://bgm.tv/"],
      ["AniList", "动画档案与季度新番", "https://anilist.co/", "anilist"],
      [
        "MyAnimeList",
        "动画榜单与海外讨论",
        "https://myanimelist.net/",
        "myanimelist",
      ],
      ["腾讯视频", "国漫与动画剧集", "https://v.qq.com/channel/cartoon"],
      ["爱奇艺", "动漫频道与剧场版", "https://www.iqiyi.com/dongman/"],
    ],
  ],
  [
    "漫画书架",
    "books",
    [
      [
        "哔哩哔哩漫画",
        "日漫、国漫与连载更新",
        "https://manga.bilibili.com/",
        "bilibili",
      ],
      ["腾讯动漫", "国漫连载与作品排行", "https://ac.qq.com/"],
      ["快看漫画", "彩色条漫与原创故事", "https://www.kuaikanmanhua.com/"],
      ["少年ジャンプ＋", "集英社日文漫画连载", "https://shonenjumpplus.com/"],
      [
        "MANGA Plus",
        "多语言漫画与同步更新",
        "https://mangaplus.shueisha.co.jp/",
      ],
      ["BOOK☆WALKER", "漫画和轻小说电子书", "https://bookwalker.jp/"],
    ],
  ],
  [
    "轻小说",
    "book",
    [
      ["起点中文网", "轻小说与长篇连载", "https://www.qidian.com/"],
      ["刺猬猫", "二次元小说与同人创作", "https://www.ciweimao.com/"],
      ["SF 轻小说", "原创轻小说阅读", "https://book.sfacg.com/"],
      ["Kakuyomu", "角川日文网络小说", "https://kakuyomu.jp/"],
      ["小説家になろう", "日文原创小说投稿站", "https://syosetu.com/"],
      ["青空文库", "日本文学电子藏书", "https://www.aozora.gr.jp/"],
    ],
  ],
  [
    "音乐声馆",
    "headphones",
    [
      ["网易云音乐", "歌单与动画原声", "https://music.163.com/"],
      ["QQ 音乐", "流行音乐与专辑", "https://y.qq.com/"],
      [
        "Apple Music",
        "原声专辑与艺人主页",
        "https://music.apple.com/",
        "applemusic",
      ],
      ["Spotify", "探索歌单与播客", "https://open.spotify.com/", "spotify"],
      ["VocaDB", "虚拟歌手与曲目档案", "https://vocadb.net/"],
      ["Radio Garden", "在地球仪上听电台", "https://radio.garden/"],
    ],
  ],
  [
    "游戏街机",
    "device-gamepad-2",
    [
      ["课后游戏室", "本站精选网页小游戏", "/games/"],
      ["崩坏 3", "游戏公告与版本活动", "https://bh3.mihoyo.com/"],
      ["Steam", "游戏商店与愿望单", "https://store.steampowered.com/", "steam"],
      [
        "itch.io",
        "独立游戏与浏览器试玩",
        "https://itch.io/games/html5",
        "itchdotio",
      ],
      ["TapTap", "手游发现与玩家评价", "https://www.taptap.cn/"],
      ["小黑盒", "游戏资讯与社区", "https://www.xiaoheihe.cn/"],
    ],
  ],
  [
    "次元社区",
    "messages",
    [
      ["米游社", "崩坏 3 玩家社区", "https://www.miyoushe.com/bh3/"],
      ["HoYoLAB", "全球玩家创作和资讯", "https://www.hoyolab.com/"],
      ["AcFun", "弹幕视频与创作", "https://www.acfun.cn/"],
      ["萌娘百科", "ACG 人物、梗与词条", "https://zh.moegirl.org.cn/"],
      [
        "Niconico",
        "日语视频与音乐投稿",
        "https://www.nicovideo.jp/",
        "niconico",
      ],
      ["LOFTER", "绘画与文字创作社区", "https://www.lofter.com/"],
    ],
  ],
  [
    "搜图工具",
    "photo-search",
    [
      ["SauceNAO", "查找插画作者及出处", "https://saucenao.com/"],
      ["trace.moe", "用截图识别动画集数", "https://trace.moe/"],
      ["TinEye", "查找相同或相似图片", "https://tineye.com/"],
      [
        "Google Lens",
        "识图、翻译与搜索",
        "https://lens.google.com/",
        "googlelens",
      ],
      [
        "Photopea",
        "在线编辑 PSD 与图片",
        "https://www.photopea.com/",
        "photopea",
      ],
      ["Squoosh", "图片压缩与格式转换", "https://squoosh.app/"],
    ],
  ],
  [
    "开发工坊",
    "code",
    [
      ["GitHub", "代码托管与开源项目", "https://github.com/", "github"],
      [
        "MDN",
        "中文 Web 开发文档",
        "https://developer.mozilla.org/zh-CN/",
        "mdnwebdocs",
      ],
      ["Astro", "博客框架中文文档", "https://docs.astro.build/zh-cn/", "astro"],
      [
        "Cloudflare",
        "域名与边缘服务控制台",
        "https://dash.cloudflare.com/",
        "cloudflare",
      ],
      ["ChatGPT", "对话、写作和编程", "https://chatgpt.com/"],
      ["DeepL", "多语言文本翻译", "https://www.deepl.com/translator", "deepl"],
    ],
  ],
  [
    "网盘空间",
    "cloud",
    [
      ["Lyrain 网盘", "我的资源与文件", "https://pan.lyrain.cn/"],
      ["夸克网盘", "云端文件管理", "https://pan.quark.cn/"],
      ["百度网盘", "文件备份与分享", "https://pan.baidu.com/", "baidu"],
      ["阿里云盘", "个人云盘与相册", "https://www.alipan.com/"],
      ["OneDrive", "微软云端文件", "https://onedrive.live.com/"],
      [
        "Google Drive",
        "云端硬盘与协作",
        "https://drive.google.com/",
        "googledrive",
      ],
    ],
  ],
];
