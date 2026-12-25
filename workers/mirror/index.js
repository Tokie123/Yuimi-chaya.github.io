// Static files are handled by Workers Assets. Only the same-origin reader
// endpoint is shared with the main site, without forwarding cookies or headers.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method !== "GET" || url.search || !url.pathname.startsWith("/library/api/read/")) {
      return new Response("Not found", {status: 404});
    }
    return env.READER.fetch("https://lyrain.cn" + url.pathname);
  },
};
