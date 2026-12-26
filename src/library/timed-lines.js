export function parseLrc(text) {
  const offset = Number(text.match(/\[offset:([+-]?\d+)\]/i)?.[1] || 0) / 1000;
  return text
    .split(/\r?\n/)
    .flatMap((line) => {
      const tags = /\[(\d{1,3}):([0-5]\d(?:\.\d{1,3})?)\]/g;
      const content = line.replace(tags, "").trim();
      return content
        ? [...line.matchAll(tags)].map(([, m, s]) => ({
            at: Number(m) * 60 + Number(s) - offset,
            text: content,
          }))
        : [];
    })
    .sort((a, b) => a.at - b.at);
}
