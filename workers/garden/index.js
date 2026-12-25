import { DurableObject } from "cloudflare:workers";
import { garden } from "../../src/themes/fuyukawa-kagari/elysia/garden.ts";
import { checkSite } from "./probe.js";

const urls = [...new Set(garden.flatMap(([, , sites]) => sites.map(s=>s[2]))
  .filter(href => /^https?:\/\//.test(href)))];
const day = 86400000;

// A single clock for the public list. Bounded batches stay under the Workers
// request limit even if every server requires a second check.
export class DirectoryChecks extends DurableObject {
  async fetch() {
    const db = this.ctx.storage;
    const last = await db.get("last");
    if (!(await db.getAlarm()) && !this.running)
      await db.setAlarm(Math.max(Date.now()+500, (last?.at||0)+day));
    return Response.json(last||{at:0,sites:{}},{
      headers:{
        "Cache-Control":last?"public,max-age=1800":"no-store",
        "Access-Control-Allow-Origin":"https://mirror.lyrain.cn",
        "X-Content-Type-Options":"nosniff"
      }
    });
  }
  async alarm() {
    const db = this.ctx.storage;
    this.running = true;
    try {
      const sites = await db.get("pending") || {};
      const next = urls.filter(u=>!Object.hasOwn(sites,u)).slice(0,22);
      let i=0;
      const run = async () => {
        while(i<next.length){
          const url = next[i++];
          sites[url]=await checkSite(url);
        }
      };
      await Promise.all(Array.from({length:5},run));
      if (urls.some(u=>!Object.hasOwn(sites,u))) {
        await db.put("pending",sites);
        await db.setAlarm(Date.now()+1500);
      } else {
        const answers=urls.filter(u=>sites[u]>0).length;
        if (answers>=urls.length/3) {
          await db.put("last",{at:Date.now(),sites});
        }
        await db.delete("pending");
        await db.setAlarm(Date.now()+(answers>=urls.length/3?day:6*3600000));
      }
    } finally {this.running=false;}
  }
}

export default {
  fetch(request,env){
    const url = new URL(request.url);
    if (!["GET","HEAD"].includes(request.method)||url.pathname!=="/garden-status.json"||url.search)
      return new Response("Not found",{status:404});
    const id=env.CHECKS.idFromName("public-garden");
    return env.CHECKS.get(id).fetch("https://lyrain.cn/garden-status.json");
  }
};
