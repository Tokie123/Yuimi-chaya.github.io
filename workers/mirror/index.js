import {records} from "../../src/library/phonograph.js";

const paths = new Set(records.map(record => record.src));

// The mirror may send an entire Ogg file for a byte-range request. Browsers
// need the last Ogg page for duration and random access. Only process small
// recordings shipped with this site; never fetch a user-supplied origin.
async function recording(request, assets) {
  const range = /^bytes=(\d*)-(\d*)$/i.exec(request.headers.get("range") || "");
  if (!range || !(range[1] || range[2]) || request.headers.has("if-range")) {
    return assets.fetch(request);
  }
  const file = await assets.fetch(new Request(request.url));
  if (file.status !== 200) return file;
  // The Assets binding may omit Content-Length until the response leaves the Worker.
  const bytes = await file.arrayBuffer();
  const length = bytes.byteLength;
  const start = range[1] ? Number(range[1]) : Math.max(0, length - Number(range[2]));
  const end = range[1] && range[2] ? Math.min(Number(range[2]), length - 1) : length - 1;
  if (start > end) {
    return new Response(null, {status: 416, headers: {"Content-Range": "bytes */" + length}});
  }
  const headers = new Headers(file.headers);
  headers.set("Accept-Ranges", "bytes");
  headers.set("Content-Range", "bytes " + start + "-" + end + "/" + length);
  headers.set("Content-Length", String(end - start + 1));
  return new Response(bytes.slice(start, end + 1), {status: 206, headers});
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/phonograph/") && ["GET","HEAD"].includes(request.method)) {
      if (request.method === "GET" && paths.has(url.pathname)) {
        return recording(request, env.ASSETS);
      }
      return env.ASSETS.fetch(request);
    }
    // The library reader receives only the path, never cookies or headers.
    if (request.method !== "GET" || url.search || !url.pathname.startsWith("/library/api/read/")) {
      return new Response("Not found", {status: 404});
    }
    return env.READER.fetch("https://lyrain.cn" + url.pathname);
  },
};
