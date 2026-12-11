import http from "node:http";

/**
 * Design Mode: the task's dev server, seen through a proxy on its own port,
 * with a small picker script added to its HTML. The proxy is a different
 * origin from LISA, so code in the app being built can never call LISA's own
 * APIs; the picker talks only to the page that framed it, by postMessage, and
 * only after that page switched it on.
 *
 * A picked element is described, not executed: a CSS path, the start of its
 * HTML, its text, and a handful of computed styles.
 */
export const PICKER = `(() => {
  let parentOrigin = null, on = false, box = null;
  const path = (el) => {
    const parts = [];
    for (let n = el; n && n.nodeType === 1 && parts.length < 6; n = n.parentElement) {
      let part = n.localName;
      if (n.id) { parts.unshift(part + "#" + n.id); break; }
      const cls = [...n.classList].slice(0, 2).join(".");
      if (cls) part += "." + cls;
      const same = n.parentElement ? [...n.parentElement.children].filter((c) => c.localName === n.localName) : [];
      if (same.length > 1) part += ":nth-of-type(" + (same.indexOf(n) + 1) + ")";
      parts.unshift(part);
    }
    return parts.join(" > ");
  };
  const outline = (el) => {
    box = box || Object.assign(document.createElement("div"), { style: "position:fixed;pointer-events:none;z-index:2147483647;border:2px solid #6ad4ff;background:rgba(106,212,255,.12);border-radius:3px" });
    if (!box.isConnected) document.documentElement.append(box);
    const r = el.getBoundingClientRect();
    Object.assign(box.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px", display: "block" });
  };
  const move = (e) => { if (on) outline(e.target); };
  const pick = (e) => {
    if (!on) return;
    e.preventDefault(); e.stopPropagation();
    const el = e.target, cs = getComputedStyle(el);
    const styles = {};
    for (const k of ["color", "background-color", "font-size", "font-weight", "font-family", "margin", "padding", "display", "width", "height", "border-radius"]) styles[k] = cs.getPropertyValue(k);
    parent.postMessage({ type: "lisa-pick", selector: path(el), html: el.outerHTML.slice(0, 4000), text: (el.innerText || "").slice(0, 500), styles, page: location.pathname }, parentOrigin);
  };
  addEventListener("message", (e) => {
    if (e.source !== parent || !e.data || e.data.type !== "lisa-design") return;
    parentOrigin = e.origin; on = !!e.data.on;
    if (!on && box) box.style.display = "none";
  });
  addEventListener("mousemove", move, true);
  addEventListener("click", pick, true);
})();`;

const MAX_HTML = 5 * 1024 * 1024;

export interface DesignProxy {
  port: number;
  close(): void;
}

/** A proxy to the dev server on `target`, listening on a free loopback port. */
export function startDesignProxy(target: number): Promise<DesignProxy> {
  const server = http.createServer((req, res) => {
    const headers = { ...req.headers, host: `127.0.0.1:${target}` };
    // Ask for plain HTML so the picker can be added; other content passes through untouched.
    delete headers["accept-encoding"];
    const upstream = http.request(
      { host: "127.0.0.1", port: target, path: req.url, method: req.method, headers },
      (up) => {
        const out = { ...up.headers };
        // The proxy's page is framed by LISA's: drop what forbids that.
        delete out["x-frame-options"];
        delete out["content-security-policy"];
        if (!String(up.headers["content-type"] ?? "").includes("text/html")) {
          res.writeHead(up.statusCode ?? 502, out);
          up.pipe(res);
          return;
        }
        const chunks: Buffer[] = [];
        let size = 0;
        up.on("data", (c: Buffer) => {
          size += c.length;
          if (size <= MAX_HTML) chunks.push(c);
        });
        up.on("end", () => {
          let html = Buffer.concat(chunks).toString("utf8");
          const tag = "<script>" + PICKER + "</script>";
          html = html.includes("</body>") ? html.replace("</body>", tag + "</body>") : html + tag;
          delete out["content-length"];
          res.writeHead(up.statusCode ?? 200, out);
          res.end(html);
        });
      },
    );
    upstream.on("error", () => {
      if (!res.headersSent) res.writeHead(502, { "content-type": "text/plain" });
      res.end("The dev server is not answering yet.");
    });
    req.pipe(upstream);
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") return reject(new Error("no_port"));
      resolve({ port: address.port, close: () => server.close() });
    });
  });
}
