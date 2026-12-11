import assert from "node:assert/strict";
import http from "node:http";
import { test } from "node:test";
import { PICKER, startDesignProxy } from "./design-proxy.js";

test("the design proxy adds the picker to html, lets the page be framed, and passes the rest through", async () => {
  const app = http.createServer((req, res) => {
    if (req.url === "/api.json") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end('{"ok":true}');
      return;
    }
    res.writeHead(200, {
      "content-type": "text/html; charset=utf-8",
      "x-frame-options": "DENY",
      "content-security-policy": "frame-ancestors 'none'",
    });
    res.end("<html><body><button id=go>Go</button></body></html>");
  });
  await new Promise<void>((resolve) => app.listen(0, "127.0.0.1", resolve));
  const port = (app.address() as { port: number }).port;
  const proxy = await startDesignProxy(port);
  try {
    assert.notEqual(proxy.port, port, "a separate origin from the app and from LISA");
    const page = await fetch(`http://127.0.0.1:${proxy.port}/`);
    assert.equal(page.headers.get("x-frame-options"), null);
    assert.equal(page.headers.get("content-security-policy"), null);
    const html = await page.text();
    assert.ok(html.includes("<button id=go>Go</button><script>"));
    assert.ok(html.includes(PICKER.slice(0, 40)));
    const json = await fetch(`http://127.0.0.1:${proxy.port}/api.json`);
    assert.equal(await json.text(), '{"ok":true}');
    // The picker answers only the page that switched it on.
    assert.match(PICKER, /e\.source !== parent/);
    assert.match(PICKER, /\}, parentOrigin\);/);
  } finally {
    proxy.close();
    app.close();
  }
});
