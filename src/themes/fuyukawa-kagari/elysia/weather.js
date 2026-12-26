export function mountWeather({ $, $$, info, get, set }) {
  const wxNames = {
    0: "晴",
    1: "大致晴朗",
    2: "少云",
    3: "阴",
    45: "雾",
    48: "霜雾",
    51: "毛毛雨",
    53: "毛毛雨",
    55: "毛毛雨",
    56: "冻毛毛雨",
    57: "冻毛毛雨",
    61: "小雨",
    63: "中雨",
    65: "大雨",
    66: "冻雨",
    67: "冻雨",
    71: "小雪",
    73: "中雪",
    75: "大雪",
    77: "米雪",
    80: "阵雨",
    81: "阵雨",
    82: "强阵雨",
    85: "阵雪",
    86: "强阵雪",
    95: "雷雨",
    96: "雷雨夹冰雹",
    99: "雷雨夹冰雹",
  };
  const WX_KEY = "PDHBZ-Q6QAT-W7NXN-VIUTJ-PPEUV-C5F3P";
  const wxEsc = (s) =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  let wxSeq = 0;
  function wxJsonp(url, timeout = 4500) {
    return new Promise((resolve, reject) => {
      const name =
        "wxIp_" + Date.now() + "_" + Math.random().toString(16).slice(2);
      const s = document.createElement("script");
      const timer = setTimeout(() => finish(new Error("timeout")), timeout);
      function finish(err, data) {
        clearTimeout(timer);
        delete window[name];
        s.remove();
        err ? reject(err) : resolve(data);
      }
      window[name] = (data) => finish(null, data);
      s.onerror = () => finish(new Error("network"));
      s.src = url + "&callback=" + name;
      document.head.appendChild(s);
    });
  }
  async function wxIpLocation() {
    try {
      const data = await wxJsonp(
        "https://apis.map.qq.com/ws/location/v1/ip?key=" +
          WX_KEY +
          "&output=jsonp",
      );
      const result = data?.result,
        loc = result?.location,
        ad = result?.ad_info || {};
      if (Number(data?.status) !== 0 || !loc) throw new Error("ip");
      const parts = [ad.province, ad.city, ad.district].filter(
        (v, i, a) => v && a.indexOf(v) === i,
      );
      return {
        city: ad.city || ad.province || ad.nation || "当前位置",
        place: parts.join(" ") || ad.nation || "当前位置",
        latitude: Number(loc.lat),
        longitude: Number(loc.lng),
      };
    } catch {}
    const res = await fetch("https://ipwho.is/?lang=zh-CN", {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error("ip");
    const data = await res.json();
    if (!data?.success) throw new Error("ip");
    const city = data.city || data.region || data.country || "当前位置";
    return {
      city,
      place:
        [data.region, data.city]
          .filter((v, i, a) => v && a.indexOf(v) === i)
          .join(" ") || city,
      latitude: Number(data.latitude),
      longitude: Number(data.longitude),
    };
  }
  async function wxForecast(lat, lon) {
    const u = new URL("https://api.open-meteo.com/v1/forecast");
    u.searchParams.set("latitude", lat);
    u.searchParams.set("longitude", lon);
    u.searchParams.set(
      "current",
      "temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m",
    );
    u.searchParams.set("daily", "temperature_2m_max,temperature_2m_min");
    u.searchParams.set("timezone", "auto");
    u.searchParams.set("forecast_days", "1");
    const res = await fetch(u, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error("weather");
    return res.json();
  }
  function wxUpdateButtons(label) {
    $$(".weather").forEach((b) => (b.textContent = label));
  }
  function wxStatus(html) {
    const box = $("[data-wx]");
    if (box) box.innerHTML = html;
  }
  function wxRender(loc, data, source) {
    const cur = data?.current || {},
      day = data?.daily || {};
    const temp = Number(cur.temperature_2m);
    if (!Number.isFinite(temp)) throw new Error("weather");
    const text = wxNames[cur.weather_code] || "天气",
      t = Math.round(temp),
      feels = Number(cur.apparent_temperature),
      humid = Number(cur.relative_humidity_2m),
      wind = Number(cur.wind_speed_10m),
      hi = Math.round(Number((day.temperature_2m_max || [])[0])),
      lo = Math.round(Number((day.temperature_2m_min || [])[0]));
    const meta = [
      Number.isFinite(feels) ? "体感 " + Math.round(feels) + "°" : "",
      Number.isFinite(humid) ? "湿度 " + Math.round(humid) + "%" : "",
      Number.isFinite(wind) ? "风速 " + Math.round(wind) + " km/h" : "",
    ]
      .filter(Boolean)
      .join(" · ");
    const range =
      Number.isFinite(hi) && Number.isFinite(lo)
        ? "今日 " + lo + "° ~ " + hi + "°"
        : "";
    wxStatus(
      '<div class="wx-now"><strong>' +
        t +
        "°</strong><span>" +
        wxEsc(text) +
        "</span></div>" +
        '<p class="wx-place">' +
        wxEsc(loc.place) +
        "<small> · " +
        wxEsc(source) +
        "</small></p>" +
        (meta ? '<p class="wx-meta">' + wxEsc(meta) + "</p>" : "") +
        (range ? '<p class="wx-meta">' + wxEsc(range) + "</p>" : ""),
    );
    const label = loc.city + " · " + t + "°C " + text;
    wxUpdateButtons(label);
    document.body.dataset.sky = /雪/.test(text)
      ? "snow"
      : /雨|雷/.test(text)
        ? "rain"
        : /晴/.test(text)
          ? "sun"
          : "cloud";
    if (source)
      set(
        "wx-cache",
        JSON.stringify({
          label,
          at: Date.now(),
          sky: document.body.dataset.sky,
        }),
      );
  }
  async function myLocation() {
    try {
      const loc = JSON.parse(get("city", "null"));
      if (
        loc?.city &&
        Number.isFinite(loc.latitude) &&
        Number.isFinite(loc.longitude)
      )
        return loc;
    } catch {}
    return wxIpLocation();
  }
  async function weather() {
    const seq = ++wxSeq;
    info(
      "天气手记",
      '<div class="wx" data-wx><p class="wx-status">正在根据当前网络定位…</p></div>' +
        '<div class="wx-tools"><input id="wxCity" type="search" placeholder="搜索其他城市，如 成都" aria-label="城市名" autocomplete="off" onkeydown="if(event.key===\'Enter\'){event.preventDefault();searchWeather()}" /><button class="pill" type="button" onclick="searchWeather()">查询</button></div>' +
        '<p class="wx-note">查询后记住城市。天气来自 Open-Meteo。<button id="wx-reset">恢复自动定位</button></p>',
    );
    $("#wx-reset").onclick = () => {
      set("city", "");
      set("wx-cache", "");
      void weather();
    };
    try {
      const loc = await myLocation();
      const data = await wxForecast(loc.latitude, loc.longitude);
      if (seq !== wxSeq) return;
      wxRender(loc, data, get("city", "") ? "所选城市" : "IP 自动定位");
    } catch {
      if (seq !== wxSeq) return;
      wxStatus(
        '<p class="wx-status">没能定位到当前网络，可以在下面手动搜索城市，或稍后重试。</p>',
      );
    }
  }
  async function searchWeather() {
    const input = $("#wxCity");
    const q = (input?.value || "").trim();
    if (!q) {
      input?.focus();
      return;
    }
    const seq = ++wxSeq;
    wxStatus('<p class="wx-status">正在查找「' + wxEsc(q) + "」…</p>");
    try {
      const res = await fetch(
        "https://geocoding-api.open-meteo.com/v1/search?name=" +
          encodeURIComponent(q) +
          "&count=1&language=zh&format=json",
        { signal: AbortSignal.timeout(6000) },
      );
      if (!res.ok) throw new Error("geo");
      const hit = (await res.json())?.results?.[0];
      if (!hit) throw new Error("notfound");
      const data = await wxForecast(hit.latitude, hit.longitude);
      if (seq !== wxSeq) return;
      const place =
        [hit.admin1, hit.name, hit.country]
          .filter((v, i, a) => v && a.indexOf(v) === i)
          .join(" ") || hit.name;
      set(
        "city",
        JSON.stringify({
          city: hit.name,
          place,
          latitude: hit.latitude,
          longitude: hit.longitude,
        }),
      );
      wxRender({ city: hit.name, place }, data, "手动查询");
    } catch (e) {
      if (seq !== wxSeq) return;
      wxStatus(
        '<p class="wx-status">' +
          (e?.message === "notfound"
            ? "没有找到这个城市，换个写法试试。"
            : "暂时查不到天气，稍后再试。") +
          "</p>",
      );
    }
  }
  window.searchWeather = searchWeather;
  return weather;
}
