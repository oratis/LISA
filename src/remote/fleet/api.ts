import type { RemoteHost } from "../host.js";
import { spawn } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { FleetHostService, LOCAL_DEVICE, type FleetHostOptions } from "./host-service.js";
import { FleetController } from "./controller.js";
import { LocalClaude } from "./claude.js";
import { LocalCodexWorkspace } from "./codex-workspace.js";
import { LocalCodex } from "./codex.js";
import { getCurrentHub } from "../../integrations/current-hub.js";
import {
  digest,
  FleetError,
  fleetRoute,
  HOST_API,
  HOST_ID,
  requiredText,
  uuid,
  type FleetPeer,
  type FleetViewer,
} from "./types.js";
import { selectSecretBackend } from "../../warden/secrets-open.js";
import { KeychainSecretStore } from "../../warden/secrets-keychain.js";
import { EncryptedFileSecretStore, localKeyFile } from "../../warden/secrets-file.js";
import { loadControlPolicy } from "../../control/policy.js";
import { contextBlock, projectContext, projectNames } from "./context.js";

/** Editors a workspace can open in, by their macOS application names and CLIs. */
const EDITORS: Record<string, { app: string; cli: string }> = {
  vscode: { app: "Visual Studio Code", cli: "code" },
  cursor: { app: "Cursor", cli: "cursor" },
  zed: { app: "Zed", cli: "zed" },
  xcode: { app: "Xcode", cli: "xed" },
  finder: { app: "Finder", cli: "xdg-open" },
  terminal: { app: "Terminal", cli: "x-terminal-emulator" },
};
/** Open a registered workspace in an editor on this Mac. Only this Mac's owner can ask. */
function openWorkspace(root: string, app: unknown) {
  const editor = typeof app === "string" ? EDITORS[app] : undefined;
  if (!editor) throw new FleetError(400, "unknown_editor");
  const [command, args] =
    process.platform === "darwin"
      ? ["/usr/bin/open", ["-a", editor.app, root]]
      : [editor.cli, [root]];
  const child = spawn(command, args, { detached: true, stdio: "ignore" });
  child.on("error", () => {
    /* reported as opened; a missing editor shows nothing */
  });
  child.unref();
  return { opened: true, app };
}

/** This Mac's owner, at its loopback page: every workspace, full control. */
export function routeLocal(
  host: FleetHostService,
  route: string,
  method: string,
  body: Record<string, unknown>,
) {
  if (!fleetRoute(method, route)) throw new FleetError(404, "route_not_found");
  const peer: FleetPeer = {
    hostId: host.localHostId(),
    deviceId: LOCAL_DEVICE,
    workspaces: host.workspaces().map((w) => w.id),
    control: true,
  };
  return routeFleet(host, peer, route, method, body);
}
/** One host route for one caller, after its grant has been worked out. */
export function routeFleet(
  host: FleetHostService,
  effective: FleetPeer,
  route: string,
  method: string,
  body: Record<string, unknown>,
) {
  if (method === "POST") host.assertGeneration(body);
  if (route === HOST_API + "/goals")
    return method === "GET" ? host.goals(effective) : host.createGoal(effective, body);
  const goal = /^\/api\/agent-host\/v1\/goals\/([a-f0-9-]{36})\/confirm$/.exec(route);
  if (goal && method === "POST") return host.confirmGoal(effective, uuid(goal[1]), body);
  if (method === "GET" && route.startsWith(HOST_API + "/issues?"))
    return host.issues(
      effective,
      uuid(new URLSearchParams(route.slice(route.indexOf("?") + 1)).get("workspace")),
    );
  const review = /^\/api\/agent-host\/v1\/runs\/([a-f0-9-]{36})\/([a-z-]+)(?:\?(.*))?$/.exec(route);
  if (review) {
    const id = uuid(review[1]),
      action = review[2],
      query = new URLSearchParams(review[3] ?? "");
    if (method === "GET" && action === "comments") return host.comments(effective, id);
    if (method === "GET" && action === "pr") return host.pullRequestOf(effective, id);
    if (method === "GET" && (action === "files" || action === "file" || action === "search"))
      return host.browse(effective, id, action, query);
    if (method === "POST" && action === "review") return host.review(effective, id, body);
    if (method === "POST" && action === "comments-resolve")
      return host.resolveComments(effective, id, body);
    if (method === "POST" && action === "pr-preview")
      return host.previewPullRequest(effective, id, body);
    if (method === "POST" && action === "pr") return host.pullRequest(effective, id, body);
    if (method === "POST" && action === "file-save") return host.saveFile(effective, id, body);
    if (method === "POST" && action === "tests") return host.runTests(effective, id, body);
    if (method === "POST" && action === "verify") return host.verify(effective, id, body);
    if (method === "POST" && action === "launch") return host.launchDraft(effective, id, body);
    if (method === "POST" && action === "send") return host.send(effective, id, body);
    if (method === "GET" && action === "mail") return host.mail(effective, id);
    if (method === "POST" && action === "discard") return host.discard(effective, id, body);
    if (method === "POST" && action === "pr-settings") return host.prSettings(effective, id, body);
  }
  if (method === "POST" && route.endsWith("/continue-preview"))
    return host.previewContinuation(effective, uuid(route.split("/").at(-2)), body);
  if (method === "POST" && route.endsWith("/handoff-preview"))
    return host.previewHandoff(effective, uuid(route.split("/").at(-2)), body);
  if (method === "POST" && route.endsWith("/merge-preview"))
    return host.previewMerge(effective, uuid(route.split("/").at(-2)), body);
  if (method === "POST" && route.endsWith("/merge"))
    return host.merge(effective, uuid(route.split("/").at(-2)), body);
  if (method === "POST" && route.endsWith("/restore-preview"))
    return host.previewRestore(effective, uuid(route.split("/").at(-2)), body);
  if (method === "POST" && route.endsWith("/restore"))
    return host.restore(effective, uuid(route.split("/").at(-2)), body);
  return method === "GET" ? host.read(effective, route) : host.mutate(effective, route, body);
}

export class FleetApi {
  readonly host: FleetHostService;
  readonly controller: FleetController;
  constructor(home: string, port: number, hooks: { notify?: FleetHostOptions["notify"] } = {}) {
    this.host = new FleetHostService(home, new LocalClaude(home, port), {
      ...hooks,
      codex: new LocalCodex(home, port),
      codexWorkspace: new LocalCodexWorkspace(home, port),
      observed: () => getCurrentHub()?.list() ?? [],
      serverPort: port,
      publish: true,
    });
    // The controller private key must never resolve through a model-facing secret:// handle.
    const dir = path.join(home, "fleet");
    const secrets =
      selectSecretBackend({ home }) === "keychain"
        ? new KeychainSecretStore({
            service: "ai.lisa.fleet." + digest(path.resolve(home)).slice(0, 12),
            indexFile: path.join(dir, "identity.index.json"),
          })
        : new EncryptedFileSecretStore({
            backend: "file",
            scope: "fleet-controller",
            file: path.join(dir, "identity.enc.json"),
            keys: localKeyFile(path.join(dir, "identity.key")),
          });
    this.controller = new FleetController(home, secrets);
  }
  peer(peer: FleetPeer, route: string, method: string, body: Record<string, unknown>) {
    const effective = { ...peer, control: peer.control && loadControlPolicy().remoteControl };
    return this.dispatch(effective, route, method, body);
  }
  /**
   * The owner at this Mac's own loopback page runs tasks here directly: no
   * relay, no pairing, every registered workspace, and not subject to the
   * remote-control switch, which governs other devices.
   */
  local(route: string, method: string, body: Record<string, unknown>) {
    return routeLocal(this.host, route, method, body);
  }
  private dispatch(
    effective: FleetPeer,
    route: string,
    method: string,
    body: Record<string, unknown>,
  ) {
    return routeFleet(this.host, effective, route, method, body);
  }
  viewer(
    link: RemoteHost,
    viewer: FleetViewer,
    route: string,
    method: string,
    body: Record<string, unknown>,
  ) {
    const grant = (device: string) => {
      const peer = link.fleetController(device);
      return peer && { ...peer, control: peer.control && loadControlPolicy().remoteControl };
    };
    return method === "GET"
      ? this.host.readViewer(viewer, route, grant)
      : this.host.decideViewer(viewer, route, body, grant);
  }
  async owner(link: RemoteHost, route: string, method: string, body: Record<string, unknown>) {
    if (method === "GET" && route === "/api/fleet/hosts") {
      const here = {
        id: this.host.localHostId(),
        name: os.hostname().replace(/\.local$/, "") || "This Mac",
        online: true,
        paired: true,
        local: true,
      };
      // Without an account link this Mac still runs its own tasks.
      let directory: { scope: string; hosts: { id: string }[] } = { scope: "local", hosts: [] };
      try {
        directory = await this.controller.list();
      } catch {
        /* no account or relay: only this Mac */
      }
      const linkedId = link.status().hostId;
      return {
        ...directory,
        hosts: [here, ...directory.hosts.filter((h) => h.id !== linkedId && h.id !== here.id)],
      };
    }
    if (method === "GET" && route.startsWith("/api/fleet/context?")) {
      const id = uuid(new URLSearchParams(route.slice(route.indexOf("?") + 1)).get("workspaceId"));
      const w = this.host.workspaces().find((x) => x.id === id);
      if (!w) throw new FleetError(404, "workspace_not_found");
      const notes = [
        ...(await projectContext(projectNames(w.root, w.name))),
        ...this.host.reviewLessons(w.id),
      ];
      return { notes, text: contextBlock(notes) };
    }
    if (method === "GET" && route.startsWith("/api/fleet/dev-server?"))
      return this.host.devServerStatus(
        uuid(new URLSearchParams(route.slice(route.indexOf("?") + 1)).get("runId")),
      );
    if (method === "GET" && route === "/api/fleet/local")
      return {
        link: link.status(),
        workspaces: this.host.workspaces(),
        concurrency: this.host.concurrency(),
        keepAwake: this.host.keepAwake(),
        scripts: this.host.scriptStatus(),
        runs: this.host.ownerRuns(),
        checkpointRuns: this.host.checkpointRuns(),
        storage: this.host.storage(),
        maintenance: this.host.maintenanceStatus(),
        shares: this.host.ownerShares(
          link.status().hostId ?? "",
          link.status().devices.flatMap((d) => {
            const viewer = link.pocketDevice(d.id);
            return viewer ? [viewer] : [];
          }),
        ),
      };
    if (method !== "POST") throw new FleetError(405, "method_not_allowed");
    switch (route) {
      case "/api/fleet/shares": {
        const viewer = link.pocketDevice(String(body.deviceId));
        if (!viewer) throw new FleetError(403, "secure_pocket_required");
        if (typeof body.enabled !== "boolean") throw new FleetError(400, "invalid_share");
        if (body.approve !== undefined && typeof body.approve !== "boolean")
          throw new FleetError(400, "invalid_share");
        return this.host.share(viewer, uuid(body.runId), body.enabled, body.approve === true);
      }
      case "/api/fleet/maintenance/release":
        return this.host.releaseMaintenance(body.confirmed === true);
      case "/api/fleet/storage":
        return this.host.configureStorage(body);
      case "/api/fleet/concurrency":
        return this.host.configureConcurrency(body.limit);
      case "/api/fleet/keep-awake":
        return this.host.configureKeepAwake(body.enabled);
      case "/api/fleet/dev-server":
        return this.host.devServer(uuid(body.runId), body.action);
      case "/api/fleet/open":
        return openWorkspace(this.host.workspaceRoot(uuid(body.workspaceId)), body.app);
      case "/api/fleet/scripts/trust":
        if (typeof body.trusted !== "boolean") throw new FleetError(400, "invalid_trust");
        return this.host.trustScripts(uuid(body.workspaceId), body.hash, body.trusted);
      case "/api/fleet/ledger/preview":
        return this.host.previewCleanup();
      case "/api/fleet/ledger/clear":
        return this.host.clearLedger(body);
      case "/api/fleet/worktrees":
        return this.host.createWorktree(uuid(body.workspaceId));
      case "/api/fleet/checkpoints/clear":
        return this.host.clearCheckpoints(uuid(body.runId));
      case "/api/fleet/workspaces":
        return this.host.register(body.name, body.directory);
      case "/api/fleet/local-stop":
        return this.host.ownerStop(uuid(body.runId), body.confirmUnknown === true);
      case "/api/fleet/grants": {
        if (
          !Array.isArray(body.workspaces) ||
          !body.workspaces.length ||
          body.workspaces.length > 32 ||
          typeof body.control !== "boolean"
        )
          throw new FleetError(400, "workspace_grant_required");
        const ids = body.workspaces.map(uuid);
        if (!ids.every((id) => this.host.workspaces().some((w) => w.id === id)))
          throw new FleetError(400, "workspace_not_found");
        const code = requiredText(body.code, 40);
        try {
          link.approve(String(body.deviceId), code, { workspaces: ids, control: body.control });
        } catch (err) {
          if (err instanceof Error && err.message === "pairing_expired")
            throw new FleetError(409, "pairing_expired");
          throw err;
        }
        return { approved: true };
      }
    }
    const id = String(body.hostId);
    if (!HOST_ID.test(id)) throw new FleetError(400, "invalid_host_id");
    if (route === "/api/fleet/pair")
      return this.controller.pair(
        id,
        body.code === undefined ? undefined : requiredText(body.code, 40),
      );
    if (route === "/api/fleet/forget") {
      await this.controller.forget(id);
      return { forgotten: true };
    }
    if (route === "/api/fleet/request" && id === this.host.localHostId()) {
      const payload = body.payload;
      if (
        payload !== undefined &&
        (!payload || typeof payload !== "object" || Array.isArray(payload))
      )
        throw new FleetError(400, "invalid_payload");
      return this.local(
        HOST_API + String(body.path),
        String(body.method),
        (payload as Record<string, unknown> | undefined) ?? {},
      );
    }
    if (route === "/api/fleet/request") {
      const payload = body.payload;
      if (
        payload !== undefined &&
        (!payload || typeof payload !== "object" || Array.isArray(payload))
      )
        throw new FleetError(400, "invalid_payload");
      const reply = await this.controller.request(String(body.scope), id, {
        method: String(body.method),
        route: HOST_API + String(body.path),
        body: payload as Record<string, unknown> | undefined,
      });
      if (reply.status !== 200)
        throw new FleetError(
          reply.status,
          String(reply.data?.error || "remote_error").slice(0, 120),
        );
      return reply.data;
    }
    throw new FleetError(404, "route_not_found");
  }
}
