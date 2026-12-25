// Only the compiled directory can supply URLs. Never follow an external redirect.
export async function checkSite(href, request = fetch) {
  const signal = AbortSignal.timeout(5200);
  async function send(method) {
    const res = await request(href, {
      method, redirect: "manual", signal,
      headers: {"User-Agent": "Lyrain Directory (+https://lyrain.cn/nav/)"}
    });
    if (res.body) await res.body.cancel();
    return res.status;
  }
  try {
    const status = await send("HEAD");
    return [404,405,410,501].includes(status) ? await send("GET") : status;
  } catch {
    return signal.aborted ? 0 : -1;
  }
}
