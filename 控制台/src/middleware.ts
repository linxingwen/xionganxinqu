import { NextRequest, NextResponse } from "next/server";

/**
 * 本机回环守卫：控制台是 localhost 工具，拒绝一切非回环访问。
 *  - Host 头域名必须是 127.0.0.1 / localhost / ::1（拦 DNS rebinding：攻击者域名解析到 127.0.0.1 也过不了 Host 检查）
 *  - Origin 头（浏览器跨站请求会带）域名同样必须回环（拦恶意网页对本地接口的跨站调用）
 *  - 无 Origin 的请求（curl / 同源 GET）放行
 */

const LOOPBACK = new Set(["127.0.0.1", "localhost", "::1"]);

function hostnameOf(raw: string | null): string | null {
  if (!raw) return null;
  try {
    return new URL(`http://${raw}`).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function middleware(req: NextRequest) {
  const host = hostnameOf(req.headers.get("host"));
  if (!host || !LOOPBACK.has(host)) {
    return new NextResponse("Forbidden: non-loopback host\n", { status: 403 });
  }
  const origin = req.headers.get("origin");
  if (origin) {
    let originHost: string | null = null;
    try {
      originHost = new URL(origin).hostname.toLowerCase();
    } catch {
      originHost = null;
    }
    if (!originHost || !LOOPBACK.has(originHost)) {
      return new NextResponse("Forbidden: cross-origin request\n", { status: 403 });
    }
  }
  return NextResponse.next();
}

export const config = {
  // 静态资源与 HMR 不做拦截，减少开销
  matcher: ["/((?!_next/).*)"],
};
