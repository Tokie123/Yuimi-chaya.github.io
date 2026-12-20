// A moving directory may shift an index. Never render another chapter in its place.
export async function fetchChapter(id, index, href, refresh, request = fetch) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 28000);
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      let data, res;
      try {
        res = await request("/library/api/read/" + id + "/" + index, {
          signal: controller.signal,
        });
        data = await res.json();
      } catch (e) {
        if (attempt || controller.signal.aborted) throw e;
        continue;
      }
      if (!res.ok) {
        if (["restricted", "refused"].includes(data.reason))
          throw Error(data.reason);
        if (!attempt && res.status >= 500) continue;
      }
      if (
        (res.status === 404 || (res.ok && data.href !== href)) &&
        refresh &&
        !attempt
      ) {
        index = (await refresh()).findIndex((row) => row[1] === href);
        if (index >= 0) continue;
      }
      if (
        !res.ok ||
        data.href !== href ||
        !Array.isArray(data.blocks) ||
        !data.blocks.length ||
        !data.blocks.every(
          (b) =>
            typeof b === "string" ||
            (typeof b?.image === "string" && /^https:\/\//.test(b.image)),
        )
      )
        throw Error("invalid");
      return {
        blocks: data.blocks,
        partial: !!data.partial,
        missing: data.missing > 0,
        next:
          data.partial &&
          data.next &&
          new URL(data.next).origin === new URL(href).origin
            ? data.next
            : null,
        reason: data.reason,
      };
    }
  } finally {
    clearTimeout(timer);
  }
}
