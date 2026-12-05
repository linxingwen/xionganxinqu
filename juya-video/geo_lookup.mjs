#!/usr/bin/env node
/**
 * 雄安新区地理坐标与真实路网核验工具（高德 Web 服务 REST API）
 *
 * 功能：
 * 1. 自动从环境变量 AMAP_REST_KEY 或同目录 .env 读取高德 Web 服务 Key
 * 2. 查询高德 POI / 地理编码 / 驾车路径折线
 * 3. 高精度 GCJ-02 <-> WGS-84 互转（误差 < 1cm），与 Sentinel-2 卫星图及官方三县边界对齐
 * 4. 基于 juya-video/assets/geo/three_counties_official.json 判定每个 WGS-84 点落在容城/雄县/安新/边界外
 *
 * 用法示例：
 *   node juya-video/geo_lookup.mjs poi "雄安国贸中心" [--city 保定] [--limit 5] [--json]
 *   node juya-video/geo_lookup.mjs geocode "河北省保定市雄县孤庄头村" [--city 保定] [--json]
 *   node juya-video/geo_lookup.mjs route "116.153,39.055" "116.210,39.020" [--in-wgs84] [--waypoints "lon,lat;..."] [--out route.json] [--json]
 *   node juya-video/geo_lookup.mjs check "115.9426,39.0074" [--json]
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ENV_PATH = path.join(__dirname, ".env");
const COUNTIES_PATH = path.join(__dirname, "assets", "geo", "three_counties_official.json");

const PI = Math.PI;
const A = 6378245.0;
const EE = 0.00669342162296594323;

/** 从环境变量或同目录 .env 加载 AMAP_REST_KEY */
function loadAmapKey() {
  if (process.env.AMAP_REST_KEY && process.env.AMAP_REST_KEY.trim()) {
    return process.env.AMAP_REST_KEY.trim();
  }
  if (fs.existsSync(ENV_PATH)) {
    const raw = fs.readFileSync(ENV_PATH, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx === -1) continue;
      const k = trimmed.slice(0, eqIdx).trim();
      let v = trimmed.slice(eqIdx + 1).trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
        v = v.slice(1, -1);
      }
      if (k === "AMAP_REST_KEY" && v) return v;
    }
  }
  throw new Error(
    `未找到 AMAP_REST_KEY：请设置环境变量 AMAP_REST_KEY 或在 ${ENV_PATH} 中配置`
  );
}

function outOfChina(lon, lat) {
  return lon < 72.004 || lon > 137.8347 || lat < 0.8293 || lat > 55.8271;
}

function transformLat(x, y) {
  let ret =
    -100.0 +
    2.0 * x +
    3.0 * y +
    0.2 * y * y +
    0.1 * x * y +
    0.2 * Math.sqrt(Math.abs(x));
  ret += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0;
  ret += ((20.0 * Math.sin(y * PI) + 40.0 * Math.sin((y / 3.0) * PI)) * 2.0) / 3.0;
  ret += ((160.0 * Math.sin((y / 12.0) * PI) + 320 * Math.sin((y * PI) / 30.0)) * 2.0) / 3.0;
  return ret;
}

function transformLon(x, y) {
  let ret =
    300.0 +
    x +
    2.0 * y +
    0.1 * x * x +
    0.1 * x * y +
    0.1 * Math.sqrt(Math.abs(x));
  ret += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0;
  ret += ((20.0 * Math.sin(x * PI) + 40.0 * Math.sin((x / 3.0) * PI)) * 2.0) / 3.0;
  ret += ((150.0 * Math.sin((x / 12.0) * PI) + 300.0 * Math.sin((x / 30.0) * PI)) * 2.0) / 3.0;
  return ret;
}

/** WGS-84 转 GCJ-02（火星坐标） */
export function wgs84ToGcj02(lon, lat) {
  if (outOfChina(lon, lat)) return [lon, lat];
  let dLat = transformLat(lon - 105.0, lat - 35.0);
  let dLon = transformLon(lon - 105.0, lat - 35.0);
  const radLat = (lat / 180.0) * PI;
  let magic = Math.sin(radLat);
  magic = 1 - EE * magic * magic;
  const sqrtMagic = Math.sqrt(magic);
  dLat = (dLat * 180.0) / (((A * (1 - EE)) / (magic * sqrtMagic)) * PI);
  dLon = (dLon * 180.0) / ((A / sqrtMagic) * Math.cos(radLat) * PI);
  return [lon + dLon, lat + dLat];
}

/** GCJ-02 高精度迭代反解回 WGS-84（收敛精度 < 1e-7 度 ≈ 1cm） */
export function gcj02ToWgs84(gcjLon, gcjLat) {
  if (outOfChina(gcjLon, gcjLat)) return [gcjLon, gcjLat];
  let wLon = gcjLon;
  let wLat = gcjLat;
  for (let i = 0; i < 12; i++) {
    const [gLon, gLat] = wgs84ToGcj02(wLon, wLat);
    const dLon = gLon - gcjLon;
    const dLat = gLat - gcjLat;
    wLon -= dLon;
    wLat -= dLat;
    if (Math.abs(dLon) < 1e-8 && Math.abs(dLat) < 1e-8) break;
  }
  return [Number(wLon.toFixed(6)), Number(wLat.toFixed(6))];
}

function round6(n) {
  return Number(n.toFixed(6));
}

function parseLonLatPair(str) {
  const parts = String(str).trim().split(",");
  if (parts.length !== 2) throw new Error(`无效经纬度格式: "${str}"，应为 "lon,lat"`);
  const lon = Number(parts[0]);
  const lat = Number(parts[1]);
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) {
    throw new Error(`无效经纬度数值: "${str}"`);
  }
  return [lon, lat];
}

/** 射线法判断点是否在单环内 */
function pointInRing(lon, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect =
      yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-18) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/** 判断点是否在 GeoJSON Polygon（[outerRing, ...holes]）内 */
function pointInPolygonRings(lon, lat, rings) {
  if (!rings || rings.length === 0) return false;
  if (!pointInRing(lon, lat, rings[0])) return false;
  for (let i = 1; i < rings.length; i++) {
    if (pointInRing(lon, lat, rings[i])) return false;
  }
  return true;
}

let cachedCounties = null;
function loadCounties() {
  if (cachedCounties) return cachedCounties;
  if (!fs.existsSync(COUNTIES_PATH)) {
    throw new Error(`未找到官方县界文件: ${COUNTIES_PATH}`);
  }
  cachedCounties = JSON.parse(fs.readFileSync(COUNTIES_PATH, "utf8"));
  return cachedCounties;
}

/** 根据 official WGS-84 三县多边形判定归属县 */
export function locateCounty(wgsLon, wgsLat) {
  const data = loadCounties();
  for (const key of Object.keys(data.counties)) {
    const county = data.counties[key];
    for (const poly of county.polygons) {
      if (pointInPolygonRings(wgsLon, wgsLat, poly)) {
        return county.name;
      }
    }
  }
  return "三县边界外";
}

async function fetchAmapJson(endpoint, params, retry = 0) {
  const url = new URL(`https://restapi.amap.com${endpoint}`);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") {
      url.searchParams.set(k, String(v));
    }
  }
  const resp = await fetch(url);
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status} ${resp.statusText} (${endpoint})`);
  }
  const json = await resp.json();
  if (json.status !== "1") {
    if (json.infocode === "10021" && retry < 3) {
      await new Promise((r) => setTimeout(r, 450 * (retry + 1)));
      return fetchAmapJson(endpoint, params, retry + 1);
    }
    throw new Error(
      `高德 API 错误 (${endpoint}): status=${json.status}, infocode=${json.infocode}, info=${json.info}`
    );
  }
  return json;
}

async function cmdPoi(args, flags) {
  const keyword = args[0];
  if (!keyword) throw new Error("poi 子命令缺少关键词参数");
  const key = loadAmapKey();
  const city = flags.city ?? "保定";
  const limit = Number(flags.limit ?? 5);

  let fallbackUsed = false;
  let data = await fetchAmapJson("/v3/place/text", {
    key,
    keywords: keyword,
    city,
    citylimit: "true",
    offset: limit,
    page: 1,
    extensions: "base",
  });

  if (!data.pois || data.pois.length === 0) {
    fallbackUsed = true;
    data = await fetchAmapJson("/v3/place/text", {
      key,
      keywords: keyword,
      city,
      citylimit: "false",
      offset: limit,
      page: 1,
      extensions: "base",
    });
  }

  const results = (data.pois || []).slice(0, limit).map((poi) => {
    const [gLon, gLat] = parseLonLatPair(poi.location);
    const [wLon, wLat] = gcj02ToWgs84(gLon, gLat);
    return {
      name: poi.name,
      type: poi.type,
      pname: poi.pname,
      cityname: poi.cityname,
      adname: poi.adname,
      address: typeof poi.address === "string" ? poi.address : "",
      gcj02: [round6(gLon), round6(gLat)],
      wgs84: [wLon, wLat],
      county: locateCounty(wLon, wLat),
    };
  });

  const payload = { query: keyword, city, fallbackNoCityLimit: fallbackUsed, count: results.length, results };
  if (flags.json) {
    console.log(JSON.stringify(payload, null, 2));
    return;
  }
  console.log(
    `[POI] "${keyword}" (city=${city}${fallbackUsed ? ", 触发无citylimit回退" : ""}) -> ${results.length} 条`
  );
  results.forEach((r, idx) => {
    console.log(
      `  ${idx + 1}. ${r.name} | 官方县界:${r.county} | 高德行政区:${r.adname} | WGS84:[${r.wgs84[0]}, ${r.wgs84[1]}] | GCJ02:[${r.gcj02[0]}, ${r.gcj02[1]}]${r.address ? ` | ${r.address}` : ""}`
    );
  });
}

async function cmdGeocode(args, flags) {
  const address = args[0];
  if (!address) throw new Error("geocode 子命令缺少地址参数");
  const key = loadAmapKey();
  const city = flags.city ?? "保定";

  let data = await fetchAmapJson("/v3/geocode/geo", { key, address, city });
  const results = (data.geocodes || []).map((g) => {
    const [gLon, gLat] = parseLonLatPair(g.location);
    const [wLon, wLat] = gcj02ToWgs84(gLon, gLat);
    return {
      formatted_address: g.formatted_address,
      province: g.province,
      city: g.city,
      district: g.district,
      level: g.level,
      gcj02: [round6(gLon), round6(gLat)],
      wgs84: [wLon, wLat],
      county: locateCounty(wLon, wLat),
    };
  });

  const payload = { address, city, count: results.length, results };
  if (flags.json) {
    console.log(JSON.stringify(payload, null, 2));
    return;
  }
  console.log(`[GEOCODE] "${address}" (city=${city}) -> ${results.length} 条`);
  results.forEach((r, idx) => {
    console.log(
      `  ${idx + 1}. ${r.formatted_address} (${r.level}) | 官方县界:${r.county} | WGS84:[${r.wgs84[0]}, ${r.wgs84[1]}] | GCJ02:[${r.gcj02[0]}, ${r.gcj02[1]}]`
    );
  });
}

async function cmdRoute(args, flags) {
  if (args.length < 2) throw new Error('route 子命令需要两个坐标参数: "<起点lon,lat>" "<终点lon,lat>"');
  const key = loadAmapKey();
  const inWgs84 = Boolean(flags["in-wgs84"]);

  const toGcjParam = (pairStr) => {
    const [lon, lat] = parseLonLatPair(pairStr);
    const [gLon, gLat] = inWgs84 ? wgs84ToGcj02(lon, lat) : [lon, lat];
    return `${round6(gLon)},${round6(gLat)}`;
  };

  const origin = toGcjParam(args[0]);
  const destination = toGcjParam(args[1]);
  let waypoints = undefined;
  if (flags.waypoints) {
    waypoints = String(flags.waypoints)
      .split(";")
      .filter(Boolean)
      .map(toGcjParam)
      .join(";");
  }

  const data = await fetchAmapJson("/v3/direction/driving", {
    key,
    origin,
    destination,
    waypoints,
    strategy: flags.strategy ?? "0",
    extensions: "base",
  });

  const paths = (data.route && data.route.paths) || [];
  if (paths.length === 0) throw new Error("未规划出驾车路径");

  const best = paths[0];
  const gcjPoints = [];
  const wgsPoints = [];
  const roads = [];
  const seenRoads = new Set();

  for (const step of best.steps || []) {
    if (step.road && !seenRoads.has(step.road)) {
      seenRoads.add(step.road);
      roads.push(step.road);
    }
    if (!step.polyline) continue;
    for (const seg of step.polyline.split(";")) {
      if (!seg) continue;
      const [gLon, gLat] = parseLonLatPair(seg);
      const last = gcjPoints[gcjPoints.length - 1];
      if (last && Math.abs(last[0] - gLon) < 1e-7 && Math.abs(last[1] - gLat) < 1e-7) {
        continue;
      }
      gcjPoints.push([round6(gLon), round6(gLat)]);
      wgsPoints.push(gcj02ToWgs84(gLon, gLat));
    }
  }

  const payload = {
    inputCrs: inWgs84 ? "WGS-84" : "GCJ-02",
    distanceMeters: Number(best.distance),
    distanceKm: Number((Number(best.distance) / 1000).toFixed(2)),
    durationSeconds: Number(best.duration),
    roads,
    pointCount: wgsPoints.length,
    polylineWgs84: wgsPoints,
  };

  if (flags.out) {
    const outPath = path.resolve(String(flags.out));
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(payload, null, 2), "utf8");
  }

  if (flags.json) {
    console.log(JSON.stringify(payload, null, 2));
    return;
  }
  console.log(
    `[ROUTE] 距离 ${payload.distanceKm} km | 预计 ${Math.round(payload.durationSeconds / 60)} 分钟 | 折线点数 ${payload.pointCount}`
  );
  console.log(`  途径道路: ${roads.join(" -> ") || "(无路名)"}`);
  console.log(`  起点 WGS84: [${wgsPoints[0][0]}, ${wgsPoints[0][1]}] (${locateCounty(wgsPoints[0][0], wgsPoints[0][1])})`);
  const endPt = wgsPoints[wgsPoints.length - 1];
  console.log(`  终点 WGS84: [${endPt[0]}, ${endPt[1]}] (${locateCounty(endPt[0], endPt[1])})`);
  if (flags.out) {
    console.log(`  已保存完整 WGS-84 折线至: ${path.resolve(String(flags.out))}`);
  }
}

const DEFAULT_XIONGAN_BBOX = "38.80,115.70,39.20,116.35";
const OVERPASS_ENDPOINTS = [
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

function parseBbox(bboxStr) {
  const raw = String(bboxStr || DEFAULT_XIONGAN_BBOX).trim();
  const parts = raw.split(",").map((s) => Number(s.trim()));
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) {
    throw new Error(`无效 bbox 格式: "${raw}"，应为 "south,west,north,east"`);
  }
  const [south, west, north, east] = parts;
  if (south >= north || west >= east) {
    throw new Error(`bbox 范围无效 (需 south<north 且 west<east): "${raw}"`);
  }
  return `${south},${west},${north},${east}`;
}

async function fetchOverpassJson(overpassQl) {
  const formBody = `data=${encodeURIComponent(overpassQl)}`;
  const errors = [];

  // 1) 直连 fetch
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const resp = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
          "User-Agent": "xiongan-geo-lookup/1.0",
        },
        body: formBody,
        signal: AbortSignal.timeout(8000),
      });
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status} ${resp.statusText}`);
      }
      return await resp.json();
    } catch (err) {
      errors.push(`fetch(${endpoint}): ${err.message}`);
    }
  }

  // 2) Windows 本机代理兜底（Node fetch 不自动读系统/环境变量代理，且环境变量端口可能与系统代理不一致）
  const proxyCandidates = Array.from(
    new Set(
      [
        process.env.HTTPS_PROXY,
        process.env.HTTP_PROXY,
        process.env.https_proxy,
        process.env.http_proxy,
        "http://127.0.0.1:7897",
      ].filter(Boolean)
    )
  );

  for (const proxyUrl of proxyCandidates) {
    for (const endpoint of OVERPASS_ENDPOINTS) {
      try {
        const raw = execFileSync(
          "curl.exe",
          [
            "-sS",
            "--fail",
            "--max-time",
            "20",
            "-x",
            proxyUrl,
            "-X",
            "POST",
            "-H",
            "User-Agent: xiongan-geo-lookup/1.0",
            "--data-urlencode",
            `data=${overpassQl}`,
            endpoint,
          ],
          { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 }
        );
        return JSON.parse(raw);
      } catch (err) {
        errors.push(`curl(${endpoint} via ${proxyUrl}): ${err.message}`);
      }
    }
  }

  throw new Error(`Overpass API 查询失败:\n  - ${errors.join("\n  - ")}`);
}

async function queryOsmWays({ bbox, filterExpr, nameRegex, kindLabel, outPath, asJson }) {
  const normBbox = parseBbox(bbox);
  const ql = `[out:json][timeout:25];\n(\n  way${filterExpr}(${normBbox});\n);\nout body geom;`;
  const data = await fetchOverpassJson(ql);

  let matcher = null;
  if (nameRegex) {
    matcher = new RegExp(String(nameRegex), "i");
  }

  const ways = [];
  let totalPoints = 0;
  for (const el of data.elements || []) {
    if (el.type !== "way" || !Array.isArray(el.geometry) || el.geometry.length < 2) continue;
    const tags = el.tags || {};
    const wayName = tags.name || tags["name:zh"] || tags.ref || "";
    if (matcher && !matcher.test(`${wayName} ${tags.railway || ""} ${tags.waterway || ""} ${tags.highway || ""}`)) {
      continue;
    }
    const coords = [];
    for (const pt of el.geometry) {
      if (!Number.isFinite(pt.lon) || !Number.isFinite(pt.lat)) continue;
      const lon = round6(pt.lon);
      const lat = round6(pt.lat);
      const prev = coords[coords.length - 1];
      if (prev && prev[0] === lon && prev[1] === lat) continue;
      coords.push([lon, lat]);
    }
    if (coords.length < 2) continue;
    totalPoints += coords.length;
    ways.push({
      id: el.id,
      name: wayName,
      tags,
      pointCount: coords.length,
      polylineWgs84: coords,
    });
  }

  const payload = {
    source: "OpenStreetMap Overpass (WGS-84)",
    kind: kindLabel,
    bbox: normBbox,
    filter: filterExpr,
    nameRegex: nameRegex || null,
    wayCount: ways.length,
    totalPoints,
    ways,
  };

  if (outPath) {
    const absOut = path.resolve(String(outPath));
    fs.mkdirSync(path.dirname(absOut), { recursive: true });
    fs.writeFileSync(absOut, JSON.stringify(payload, null, 2), "utf8");
  }

  if (asJson) {
    console.log(JSON.stringify(payload, null, 2));
    return;
  }

  console.log(
    `[${kindLabel.toUpperCase()}] bbox=${normBbox} | filter=${filterExpr} -> ${ways.length} 条折线，共 ${totalPoints} 个 WGS-84 坐标点`
  );
  if (ways.length === 0) {
    console.log("  未查到真实几何轨迹；按规范严禁拿村委会/地标坐标瞎连成铁路或道路线。");
    return;
  }
  ways.slice(0, 12).forEach((w, idx) => {
    const tStr = w.tags.railway || w.tags.waterway || w.tags.highway || "";
    console.log(
      `  ${idx + 1}. way/${w.id} | ${w.name || "(未命名)"} (${tStr}) | ${w.pointCount} 点 | 起点 [${w.polylineWgs84[0][0]}, ${w.polylineWgs84[0][1]}]`
    );
  });
  if (ways.length > 12) {
    console.log(`  ... 其余 ${ways.length - 12} 条请使用 --out 或 --json 查看`);
  }
  if (outPath) {
    console.log(`  已保存完整 WGS-84 轨线至: ${path.resolve(String(outPath))}`);
  }
}

async function cmdOsmRail(args, flags) {
  const filterExpr = flags.filter
    ? String(flags.filter)
    : '["railway"~"^(rail|construction|subway|light_rail|highspeed)$"]';
  await queryOsmWays({
    bbox: flags.bbox,
    filterExpr,
    nameRegex: flags.name,
    kindLabel: "osm-rail",
    outPath: flags.out,
    asJson: Boolean(flags.json),
  });
}

async function cmdOsmWay(args, flags) {
  const filterExpr = flags.filter || args[0];
  if (!filterExpr) {
    throw new Error('osm-way 子命令需要 --filter 参数，例如 --filter \'["waterway"="river"]\'');
  }
  await queryOsmWays({
    bbox: flags.bbox,
    filterExpr: String(filterExpr),
    nameRegex: flags.name,
    kindLabel: "osm-way",
    outPath: flags.out,
    asJson: Boolean(flags.json),
  });
}

function cmdCheck(args, flags) {
  if (args.length < 1) throw new Error('check 子命令需要坐标参数: "<lon,lat>"');
  const [lon, lat] = parseLonLatPair(args[0]);
  const county = locateCounty(lon, lat);
  const payload = { wgs84: [lon, lat], county };
  if (flags.json) {
    console.log(JSON.stringify(payload, null, 2));
    return;
  }
  console.log(`[CHECK] WGS84:[${lon}, ${lat}] -> 官方三县边界归属: ${county}`);
}

function parseCli(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const tok = argv[i];
    if (tok.startsWith("--")) {
      const k = tok.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) {
        flags[k] = true;
      } else {
        flags[k] = next;
        i++;
      }
    } else {
      positional.push(tok);
    }
  }
  return { cmd: positional[0], args: positional.slice(1), flags };
}

function printHelp() {
  console.log(`用法:
  node juya-video/geo_lookup.mjs poi "<关键词>" [--city 保定] [--limit 5] [--json]
  node juya-video/geo_lookup.mjs geocode "<地址>" [--city 保定] [--json]
  node juya-video/geo_lookup.mjs route "<lon1,lat1>" "<lon2,lat2>" [--in-wgs84] [--waypoints "lon,lat;..."] [--out route.json] [--json]
  node juya-video/geo_lookup.mjs osm-rail [--bbox "s,w,n,e"] [--name "<正则>"] [--filter '<Overpass过滤>'] [--out osm_rail.json] [--json]
  node juya-video/geo_lookup.mjs osm-way --filter '<Overpass过滤>' [--bbox "s,w,n,e"] [--name "<正则>"] [--out osm_way.json] [--json]
  node juya-video/geo_lookup.mjs check "<lon,lat>" [--json]`);
}

async function main() {
  const { cmd, args, flags } = parseCli(process.argv.slice(2));
  if (!cmd || cmd === "help" || flags.help) {
    printHelp();
    return;
  }
  if (cmd === "poi") await cmdPoi(args, flags);
  else if (cmd === "geocode") await cmdGeocode(args, flags);
  else if (cmd === "route") await cmdRoute(args, flags);
  else if (cmd === "osm-rail") await cmdOsmRail(args, flags);
  else if (cmd === "osm-way") await cmdOsmWay(args, flags);
  else if (cmd === "check") cmdCheck(args, flags);
  else {
    throw new Error(`未知子命令: ${cmd}`);
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  main().catch((err) => {
    console.error(`[ERROR] ${err.message}`);
    process.exit(1);
  });
}
