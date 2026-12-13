export const PAN_URL = "https://pan.lyrain.cn";

const PAN_ROOT = "/夸克网盘";

type BucketSeed = {
  name: string;
  label: string;
  note: string;
  icon: string;
};

const SEEDS: BucketSeed[] = [
  { name: "来自：分享", label: "分享归档", note: "从分享链接里收下的游戏、番剧与工具包。", icon: "tabler:link" },
  { name: "来自：BT磁力链下载", label: "磁力归档", note: "按作品整理的磁力链资源目录。", icon: "tabler:magnet" },
  { name: "夸克快传", label: "快传文件", note: "音频与短素材的临时中转站。", icon: "tabler:send" },
  { name: "夸克上传文件", label: "上传暂存", note: "手动上传的小体积文件与说明。", icon: "tabler:upload" },
  { name: "夸克云解压", label: "云解压产物", note: "在云端解开后的成品目录。", icon: "tabler:file-zip" },
  { name: "我的备份", label: "个人备份", note: "需要长期留存的存档与镜像。", icon: "tabler:archive" },
  { name: "来自：云收藏", label: "云收藏", note: "从收藏夹同步过来的资源。", icon: "tabler:bookmark" },
  { name: "文档工具", label: "文档工具", note: "文档模板与常用工具集合。", icon: "tabler:tools-kitchen-2" }
];

export type ResourceBucket = BucketSeed & {
  count: number | null;
  url: string;
};

function bucketUrl(name: string) {
  return `${PAN_URL}/${encodeURIComponent("夸克网盘")}/${encodeURIComponent(name)}`;
}

async function listTotal(path: string): Promise<number | null> {
  try {
    const res = await fetch(`${PAN_URL}/api/fs/list`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path, password: "", page: 1, per_page: 1, refresh: false }),
      signal: AbortSignal.timeout(6000)
    });
    if (!res.ok) return null;
    const json = await res.json();
    const total = json?.data?.total;
    return typeof total === "number" ? total : null;
  } catch {
    return null;
  }
}

export async function fetchResourceBuckets(): Promise<ResourceBucket[]> {
  const results = await Promise.allSettled(
    SEEDS.map((seed) => listTotal(`${PAN_ROOT}/${seed.name}`))
  );

  return SEEDS.map((seed, index) => {
    const settled = results[index];
    const count = settled.status === "fulfilled" ? settled.value : null;
    return { ...seed, count, url: bucketUrl(seed.name) };
  });
}

export async function fetchPanReachable() {
  try {
    const res = await fetch(`${PAN_URL}/api/public/settings`, {
      signal: AbortSignal.timeout(5000)
    });
    return res.ok;
  } catch {
    return false;
  }
}
