// The browser can display these public chapter pages directly. Keep the
// frame limited to canonical chapter links, including the selected book ID.
export function canFrameChapter(book, href) {
  const match = /^https:\/\/www\.linovel\.net\/book\/(\d+)\.html$/.exec(book);
  if (match)
    return (
      /^https:\/\/www\.linovel\.net\/book\/(\d+)\/\d+\.html$/.exec(
        href,
      )?.[1] === match[1]
    );
  const narou = /^https:\/\/ncode\.syosetu\.com\/(n\d{4}[a-z]+)\/$/.exec(book);
  return (
    !!narou &&
    /^https:\/\/ncode\.syosetu\.com\/(n\d{4}[a-z]+)\/[1-9]\d*\/$/.exec(
      href,
    )?.[1] === narou[1]
  );
}

// A moving directory may shift an index. Never render another chapter in its place.
export async function fetchChapter(
  id,
  index,
  href,
  refresh,
  request = fetch,
  previous = null,
) {
  const page = previous?.next?.match(/_(\d{1,3})\.html$/)?.[1];
  if (
    previous &&
    (!page ||
      +page < 2 ||
      previous.next !== href.replace(/\.html$/, "_" + page + ".html"))
  )
    throw Error("invalid");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 28000);
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      let data, res;
      try {
        const suffix = page ? "/page/" + page : "";
        res = await request("/library/api/read/" + id + "/" + index + suffix, {
          signal: controller.signal,
        });
        data = await res.json();
      } catch (e) {
        if (controller.signal.aborted) throw Error("timeout");
        if (attempt) throw e;
        continue;
      }
      if (!res.ok) {
        if (["restricted", "refused", "timeout"].includes(data.reason))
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
        (page && data.startPage !== +page) ||
        !Array.isArray(data.blocks) ||
        !data.blocks.length ||
        !data.blocks.every(
          (b) =>
            typeof b === "string" ||
            (typeof b?.image === "string" &&
              /^https:\/\//.test(b.image) &&
              (!b.fallback || /^https:\/\//.test(b.fallback))),
        )
      )
        throw Error("invalid");
      return {
        blocks: previous ? previous.blocks.concat(data.blocks) : data.blocks,
        partial: !!data.partial,
        missing: !!previous?.missing || data.missing > 0,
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
