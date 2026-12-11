# Mira (agent workspace, mira.pro, formerly Mirasim) — and, separately, TOP's Telegram-native Mira

Research date: 2026-12-11. Reading conventions used below:

- **[docs]** = stated in the vendor's own documentation, pricing page or changelog (first-party, but more specific and checkable than launch copy).
- **[marketing]** = stated only in launch posts, landing-page copy, maker comments or the maker's own X account. Treat as unverified.
- **[third-party]** = directory listing, trade press or a competitor's blog.
- All pages were read as text through a summarising fetch tool. UI labels are reported as that tool returned them and were not checked against a running copy of the app; nothing was downloaded or executed.

## 1. Disambiguation: which "Mira" is the coding-agent workspace?

### Takeaway
The multi-agent coding workspace is **Mira at mira.pro, made by Mirasim, Inc. and called "Mirasim" until 2 December 2026**. Confidence is high: its Product Hunt description names Orca and T3 Code directly, and its own docs describe every element in the brief (parallel agents on worktrees, cloud or own-machine hosts, teammates in the same session, linked Claude Code / Codex subscriptions). Note that "MiraSim" is therefore not an unrelated product, it is this product's former name.

### Cited Findings
- The Product Hunt post at the URL given in the brief is for Mira, website mira.pro, in the categories AI Coding Agents and Vibe Coding Tools. Its description lists directing many agents at once, AI triage, cross-session @-handoffs, multiplayer cloud workspaces with mobile approvals, plain files on disk, and one-click import from Cursor, Orca and T3 Code — which is why it is discussed alongside those two. [marketing] — [Product Hunt post 1321414](https://www.producthunt.com/posts/1321414)
- Product Hunt files the product under the slug "mirasim"; the X account is @Mirasim_ADE. — [Product Hunt product page](https://producthunt.com/products/mirasim)
- The landing page carries a banner announcing the rename from Mirasim to Mira; the footer names Mirasim, Inc., a Delaware corporation, with contact support@mirasim.ai. [docs] — [mira.pro](https://mira.pro/)
- The changelog entry for 2 Dec 2026 (v0.0.859) announces the rename with mira.pro as the primary domain (mirasim.ai stays live); 3 Dec (v0.0.863) renames the desktop app and migrates installs in place. [docs] — [Mira changelog](https://mira.pro/changelog)
- Candidates found, and why each was ruled in or out:
  - **Mira (mira.pro, ex-Mirasim)** — coding-agent workspace. Selected. — [mira.pro](https://mira.pro/)
  - **Mira by The Open Platform (TOP)** — messenger-native agent inside Telegram, not a coding workspace. Covered in section 13. — [Dataconomy, 2026-05-20](https://dataconomy.com/2026/05/20/telegrams-ai-agent-ecosystem-mira/)
  - **Serviceform Mira** — a sales/customer-facing AI agent for websites. Unrelated. — [serviceform.com/mira](https://www.serviceform.com/mira)
  - **Mira "PC powered by AI cursors" (waitlist)** — a Product Hunt listing, reported in search results as launched 7 Dec 2025. Unrelated to coding-agent orchestration. The exact Product Hunt URL was not opened; the nearest result is — [Product Hunt "mira-6"](https://www.producthunt.com/products/mira-6/reviews)
  - **Mira OSS / research agent** — an open-source-style project site for long-running research, plus a PyPI package "mira-engine" described as a lightweight personal assistant framework. Unrelated. — [mira-intelligence.github.io](https://mira-intelligence.github.io/en/); [PyPI mira-engine](https://pypi.org/project/mira-engine/0.3.0/)
  - **Smartsupp Mira AI** (shopping assistant), **HeyMira** (Shopify sales app), **Mira the AI Moderator** (Product Hunt), **Mira by Psyrin** and **Dataline Labs Mira** (G2 listings) — all unrelated. — [Smartsupp help](https://help.smartsupp.com/en_US/ai-shopping-assistant); [Shopify app](https://apps.shopify.com/mira-sales-copilot); [Product Hunt](https://www.producthunt.com/products/mira-the-ai-moderator/built-with); [G2 Psyrin](https://www.g2.com/products/mira-by-psyrin/reviews); [G2 Dataline Labs](https://www.g2.com/products/dataline-labs-mira/reviews)

### Inferences
- The brief's phrasing (agents on separate branches/worktrees, conflicts raised in the item's shared thread, linking Claude Code / Codex / Gemini subscriptions) matches two maker replies by Xiaotong Shi on the Product Hunt post almost point for point, so the brief was almost certainly written from that page.
- Anyone searching for "MiraSim" as a separate product will find the same company; older directory listings (Slashdot) still use the old name.

### Gaps
- **Meltwater Mira** did not surface in any search run for these notes, so it is listed as a candidate from the brief only; nothing here confirms or describes it.
- The Product Hunt URL for the "AI cursors PC" product was not opened directly; the 7 Dec 2025 date comes from a search-result summary.

## 2. Identity, makers, launch, platforms, licence, pricing and status

### Takeaway
Mira is a generally available, closed-source (no public repo found) desktop-first app for macOS, Windows and Linux with iOS, Android, web and CLI/TUI surfaces. The app is free when run on your own machine with your own agent accounts; revenue comes from token credits, per-space subscriptions, hosted cloud spaces and enterprise seats.

### Cited Findings
**Name, company, people**
- Official name Mira (formerly Mirasim); company Mirasim, Inc. (Delaware). [docs] — [mira.pro](https://mira.pro/)
- Two directories name the company as "Dadao" instead. [third-party] — [EveryDev listing](https://www.everydev.ai/tools/mira-pro); [Slashdot listing](https://slashdot.org/software/p/Mirasim/). This conflicts with the site footer; the footer is the primary source.
- Makers identifying themselves on Product Hunt: Jeremy Wen (handle @chenye_wen) and Xiaotong Shi; launch team also lists fmerian and Peppa Shen. Xiaotong Shi says they incubated TRAE at ByteDance in 2023. [marketing] — [Product Hunt post](https://www.producthunt.com/posts/1321414); [Product Hunt product page](https://producthunt.com/products/mirasim)

**Dates**
- Earliest changelog entry on the page: 15 Aug 2026, v0.0.194 (already shipping Windows/Linux fixes and a worktree checkbox). [docs] — [changelog](https://mira.pro/changelog)
- Latest entry at time of reading: 11 Dec 2026, v0.0.889. Releases are near-daily, often several per day. [docs] — [changelog](https://mira.pro/changelog)
- Product Hunt: listed as launched this week, #1 of the day, 373 upvotes, 788 followers at time of reading; the leaderboard link points to 2026-12-11, while a maker forum post announced a Sunday launch. — [Product Hunt post](https://www.producthunt.com/posts/1321414)
- Maker claim: 792 builds of Mira shipped using Mira in 60 days. [marketing] — [Product Hunt post](https://www.producthunt.com/posts/1321414)

**Platforms** [docs] — [docs: surfaces](https://mira.pro/docs/surfaces); [docs: reference](https://mira.pro/docs/reference)
- Desktop: macOS 13+ (Apple silicon and Intel DMGs), Windows 10 1809+ (x64 and Arm64 installers), Linux AppImage and .deb (x86_64 and arm64).
- Phone/tablet: Android 8.0+ (Google Play or signed APK), iPhone/iPad iOS 15+ (App Store, TestFlight betas). iPad mirrors the desktop layout with a rail on each side.
- Browser: mira.pro/spaces shows the desktop UI on a computer and the phone UI on a phone, nothing to install.
- CLI/TUI ships with the desktop app; a standalone install script exists for headless Linux/macOS/Windows servers.
- Platform gaps: goal boards are unavailable on Windows; the GUI pane is macOS-only.
- UI languages: English, Chinese, Japanese. — [mira.pro](https://mira.pro/)

**Pricing (as of 2026-12-11)** [docs] — [pricing](https://mira.pro/pricing)
- **Free, $0**: your own accounts/keys, no credits needed, no added fees; 11 built-in agents; sync across desktop, phone and iPad; bot teammates; a team space for up to 3 people; macOS/Windows/Linux.
- **Personal Plus, $19/month**: Live Data from 35 platforms, link up to 10 of your own computers, 10 credits a month, 50% bonus on token packs, priority lane.
- **Space Plus, from $19 per space per month** (members do not pay): 6 people included, extra seats $6/month, collaborators linking in from their own spaces, per-workspace permissions, publishing of pages/services/agents, optional cloud space from $49/month; 7-day trial without a card.
- **Enterprise, from $30 per seat per month**: seat and credit pools, audit log; SSO, SCIM, SLA and self-hosting by contract.
- **Token packs**: $1 = 1 credit, one-time, never auto-renew, valid 6 months; packs $10 to $1,000. Each model burns credits at a multiplier; the page claims more tokens per $10 than Cursor/OpenCode (for example 2x for Claude Opus/Sonnet 5.5, a time-limited 10x for GPT-6.2).
- **Cloud space**: from $49/month, runs on Mira's machines, includes Space Plus; extra cloud seats $30/person/month; Linux cloud spaces can add 50 GB disk for $12/month; up to 25 people including the owner. One temporary trial cloud space per account, data not kept afterwards.
- **Organisation slots** (30 days, no auto-renew): Lite $99 (25 credits), Standard $169 (40 credits), Pro $249 (60 credits), each with 5 seats; extra seat $30/month. [docs] — [docs: organizations](https://mira.pro/docs/organizations)
- Payment: monthly card auto-renew or a one-time 30-day payment; WeChat Pay for one-time payments only. Refund windows range from 72 hours to 7 days by purchase type. — [pricing](https://mira.pro/pricing)
- Maker confirmation on Product Hunt: the $10 is a one-time pack, not a subscription; with your own Claude or ChatGPT account or API key, Mira itself costs nothing. [marketing, consistent with docs] — [Product Hunt post](https://www.producthunt.com/posts/1321414)

**Licence / open source**
- No GitHub link on the landing page, and the Product Hunt page does not mention open source or a repo. — [mira.pro](https://mira.pro/); [Product Hunt product page](https://producthunt.com/products/mirasim)
- A directory listing does not state a licence. [third-party] — [EveryDev listing](https://www.everydev.ai/tools/mira-pro)

### Inferences
- Mira is almost certainly proprietary: a web search for a "mirasim" repository returned nothing, binaries are distributed from mira.pro with a SHA256SUMS file, and self-hosting is sold "by contract".
- The version counter moved from 0.0.194 to 0.0.889 between 15 Aug and 11 Dec 2026, roughly 700 numbered builds in under four months, which is at least consistent in order of magnitude with the makers' build-count claim.
- The $49/month entry cloud space probably corresponds to the "Basic" 2-core machine in the docs, since organisation slot prices start at Lite; the pricing page does not say so explicitly.
- GA status: nothing on the site mentions a waitlist; sign-up, download and web access are open. The only gated item found is collab spaces on a self-installed server, which the docs say support must enable per account.

### Gaps
- Exact Product Hunt launch day is unclear (leaderboard link says 11 Dec; a maker post says Sunday, which would be 6 Dec).
- No funding, headcount or revenue information was found.
- Company-name conflict (Mirasim, Inc. vs "Dadao") is unresolved.
- First public release date before 15 Aug 2026 is not visible on the changelog page.

## 3. Headline selling points and positioning, in the product's own order

### Takeaway
Mira sells itself as a throughput multiplier for builders and small teams: unlimited parallel agents coordinated by a dispatcher bot, cheap or free model access, and a multiplayer space where your data stays on a machine you control. It targets both solo developers and teams, and deliberately positions against single-player tools such as T3 Code, Conductor and Cursor.

### Cited Findings
- Hero headline: "Build anything with anyone. At 100x throughput." Calls to action are a macOS download and a try-on-web button. [marketing] — [mira.pro](https://mira.pro/)
- Landing-page order of sections: (1) why it works — unlimited agents, zero intrusion, compounding tasks, built-in apps, agent tools, solo and team use, with a demo of one bot handing 50 instructions to 12 assistants; (2) pricing and models — one plan for all frontier models, pay-as-you-go, live bidding, your own accounts; (3) data ownership — your machine, no third-party cloud, private deployment, files on your disk. [marketing] — [mira.pro](https://mira.pro/)
- Product Hunt positioning: an agent workspace for builders who ship constantly; the maker frames the bottleneck as the user's own attention and lists three pains — long-running agents die when the laptop closes, work stays single-player, tools stop at writing code. [marketing] — [Product Hunt post](https://www.producthunt.com/posts/1321414)
- Product Hunt feature list: AI triage and cross-session @-handoffs; frontier models on one plan from $10 or bring your own accounts free; built-in Agent Tools for 35 platforms, 128 APIs and 60+ MCP servers; multiplayer cloud workspaces with mobile approvals; plain files on disk; one-click import from Cursor, Orca and T3 Code. [marketing] — [Product Hunt post](https://www.producthunt.com/posts/1321414)
- The compare hub pits Mira against Grok Bot, Claude Cowork, Devin, OpenClaw, Cursor, Claude Code, Codex, Conductor, OpenCode, T3 Code, Google Antigravity, Windsurf and Manus. Recurring claims: every frontier model in its native agent, up to 10x usage per dollar, teammates in the live session, local or cloud. [marketing] — [mira.pro/compare](https://mira.pro/compare)
- Docs describe three product layers: a free local **Workbench**; a **Team** layer with no separate charge (channels, threads, comments, notes on artifacts, every turn showing its sender); and a paid **Cloud** layer (always-on Linux or Mac spaces). [docs] — [docs: concepts](https://mira.pro/docs/concepts)
- Two operating modes are offered at first run: **Mira Bot** (delegated work) or **Sessions** (hands-on steering). Both use the same agents and credit. [docs] — [docs: quickstart](https://mira.pro/docs)
- Since November 2026 the default interface puts people and assistants first and sessions one level down; the classic layout can be restored under Appearance. [docs] — [docs: bots](https://mira.pro/docs/bots); [changelog](https://mira.pro/changelog)

### Inferences
- Target user is deliberately both: the free tier is a solo workbench with a 3-person space, and every paid tier is about adding people, hosts or always-on compute. The "100x" and "one-person company" framing aims at founders and very small teams rather than large engineering organisations.
- "Zero intrusion" most plausibly means Mira drives the vendors' native CLIs without rewriting their configuration: the docs repeatedly say imports only read source files and that agent sign-ins stay inside each CLI.
- Scope has widened well beyond coding: documents, a Library, tables, public pages, published apps, social-data lookups and computer use all ship in the same app, so "agent workspace" is meant broadly.

### Gaps
- "Live bidding" and "compounding tasks" appear only as landing-page tags; no docs page read here explains either.
- The numbers on compare cards (for example a score such as 6 vs 2) are unexplained and unsourced on the hub page.

## 4. Shared / multiplayer model

### Takeaway
Multiplayer is built on a **space** (one host machine plus its members), with Slack-like chat layered over agent sessions. Sessions are private to their creator until explicitly shared; a shared session is a single transcript where each prompt is signed and only one turn runs at a time. There is no documented automatic conflict detection: the "conflicts surface in the thread" claim describes ordinary human review on separate branches.

### Cited Findings
**Objects**
- **Space = host**: the machine where agents run and where files, worktrees, session history, artifacts and schedules live. Each host appears as a space in a switcher at the top of the left column; each space opens in its own window. [docs] — [docs: concepts](https://mira.pro/docs/concepts); [docs: cloud-hosts](https://mira.pro/docs/cloud-hosts)
- **Workspace** = a folder added to the space. **Session** = one agent, one model, one reasoning level, in a workspace folder or its own worktree, with its own transcript, prompt queue and terminals. [docs] — [docs: concepts](https://mira.pro/docs/concepts)
- **Chat** objects: channels (every space starts with a Lobby; only owners/admins create channels), DMs, per-session comment rooms, and threads via reply-in-thread. Group chats were added 2 Dec 2026. [docs] — [docs: team](https://mira.pro/docs/team); [changelog](https://mira.pro/changelog)
- **Work item** = numbered T-1, T-2…; one owner (or unclaimed), optional collaborators. See section 8. [docs] — [docs: team](https://mira.pro/docs/team)
- **Thread** in the assistant sense: every @-mention request to an assistant or Mira Bot in a channel gets its own thread, results return there, and messages posted in that thread go straight to the session doing the work. [docs] — [docs: bots](https://mira.pro/docs/bots); [docs: best-practices](https://mira.pro/docs/best-practices)

**Roles and seats** [docs] — [docs: team](https://mira.pro/docs/team)
- Owner (cannot be demoted or leave; only the owner appoints admins), Admin (updates Mira, installs agents, configures models, manages people), Collaborator (uses workspaces, sessions, terminals; cannot change credentials, models, agents or settings), Observer (read-only on sessions, files, members and chat; cannot @ an assistant, drive a session, open a terminal or change files; can ask to collaborate).
- Team spaces have 5 collaborator seats (expandable to 25 people including the owner); a free computer space has 2 collaborator seats plus the owner; up to 100 observers outside the seat count. When seats are full, new invitees join as observers.
- Invites by email, invite link, or approval of join requests. Role changes reach open windows in about 15 seconds; removing a member disconnects all their windows at once. An access history logs adds, promotions, demotions and removals.

**Joining a running agent session** [docs] — [docs: team](https://mira.pro/docs/team)
- Sessions are private by default; only the creator can send. Others can read and choose fork-for-me (their own copy), press request-access, or the creator turns on share-with-members in the session menu.
- Only one turn runs at a time; others can send once it ends. The space owner can stop someone else's turn after confirming.
- Every prompt is signed with the sender's name and avatar, and the sidebar row shows who has written in the session. An All/Mine switch filters the list.
- Session sharing first shipped 1 Oct 2026 (v0.0.390); the observer role on 12 Oct; team spaces on 10 Oct. — [changelog](https://mira.pro/changelog)

**Presence** [docs] — [docs: team](https://mira.pro/docs/team)
- Classic UI: up to five faces with a +N overflow; a dot means a turn is running, a dimmed face means away; a hover card shows role, device, last activity and running sessions.
- New UI: a Now list under Members; an Activity view in settings shows who is doing what.

**Comments, mentions, inbox** [docs] — [docs: team](https://mira.pro/docs/team); [docs: queue](https://mira.pro/docs/queue)
- Hover any turn to comment; @ a person to pull them in; hand-to-agent sends the comment into the session as your own turn; resolve closes it.
- A For-you view collects @-mentions, replies, followed threads and keyword hits; @everyone and @here are supported; per-room notification levels, a daily Do Not Disturb schedule, and chat export.
- The composer's @ can reference a session, member, work item, document, app or workspace file.

**Who may answer an agent** [docs] — [docs: bots](https://mira.pro/docs/bots)
- Assistant work runs as the requester. Only the person who handed off the work can answer the assistant's questions; others see a notice that only that named person can answer.

**Conflicting instructions**
- Maker reply on Product Hunt: humans make the final call, usually the task owner or whoever has merge rights; agents work on separate branches or worktrees and conflicts show up in the shared thread like a normal pull request. [marketing] — [Product Hunt product page](https://producthunt.com/products/mirasim)
- The members-and-collaboration docs page does not describe any conflict-detection or conflict-resolution feature. — [docs: team](https://mira.pro/docs/team)
- Mira Bot's optional reminders include a "Duplicate work" category, which periodically reviews the space and DMs the people involved. [docs] — [docs: bots](https://mira.pro/docs/bots)

**Cross-space collaboration**
- Space Plus lists collaborators linking in from their own spaces, and per-workspace permissions. [docs, pricing page only] — [pricing](https://mira.pro/pricing)
- Cross-space requests appear under a Notifications area; approvals exist for join requests, paid joins on connected computers and session access requests. [docs] — [docs: team](https://mira.pro/docs/team); [docs: orchestrate](https://mira.pro/docs/orchestrate)

### Inferences
- The design avoids simultaneous-instruction conflicts structurally, not by detection: single-writer sessions by default, one turn at a time in shared sessions, one named answerer per delegated job, one owner per work item, and one worktree per parallel session. Whatever conflict remains is a Git merge conflict or a disagreement in chat.
- "Teammates join the same thread" maps to two distinct mechanisms: (a) a shared session transcript where several people prompt the same agent, and (b) a chat thread attached to a delegated job, whose messages are forwarded into the worker session.
- For parity, the minimum data model is: space → members(role) → workspaces → sessions(owner, shared flag, signed turns) plus chat rooms(channel/DM/thread/session-comments) and work items(owner, collaborators, status).

### Gaps
- How per-workspace permissions are configured and enforced in the UI was not found on any docs page read (only the server-side prerequisites, see section 5).
- "Space Network" (linking Macs and clouds; collaborators linking in from their own spaces) is named in the 2 Dec changelog and pricing page but not explained in the chapters read.
- No documentation of what happens when two people queue contradictory prompts in a shared session beyond turn ordering.

## 5. Where agents run: local, your-computer-as-collab-space, cloud spaces, SSH

### Takeaway
Agents always run on a **host**: by default your own computer, optionally exposed to phones and teammates through an end-to-end encrypted relay, or a Mira-hosted Linux/macOS machine that stays up when the laptop closes. Isolation between members on one host is weak by default — collaborators effectively act as the host's system user — with an optional bubblewrap-based per-workspace permission mode.

### Cited Findings
**Local host (default)**
- Agent CLIs are installed on the machine running Mira and work directly in its folders. Host state lives in `~/.mirasim/`; project config meant for the repo lives in `<workspace>/.mirasim/`. [docs] — [docs: quickstart](https://mira.pro/docs); [docs: concepts](https://mira.pro/docs/concepts)
- The desktop app runs a local server (port 4970 by default; `mirasim serve` defaults to 4939; per-server port and local access token are written under `~/.mirasim/run/`). [docs] — [docs: reference](https://mira.pro/docs/reference)

**Your own computer as a collab space** [docs] — [docs: attach](https://mira.pro/docs/attach); [docs: surfaces](https://mira.pro/docs/surfaces)
- A single switch in the space menu or space settings, marked free. The docs say nothing is uploaded and the only thing opened is an end-to-end encrypted relay channel; no inbound ports, and the phone need not share the Wi-Fi.
- Other devices on the same account see it as "My computer"; invitees see it as the owner's computer.
- Headless path: an install script signs in (GitHub, Google or email one-time code), registers Mira as a service (systemd, launchd, or a Windows sign-in entry) and prints a browser address plus an invite link. Supported: glibc Linux, Apple-silicon Mac, 64-bit Windows 10/11; not musl Linux or Intel Macs for this path.
- What teammates get: members act as the system user that ran Mira — they can run commands, read and write files and run agents with that user's access. The docs warn to invite only trusted people and say the app repeats the warning at each invite/approval point.
- Optional macOS desktop sharing lets anyone who can reach the computer view the screen and control keyboard and mouse.
- A LAN-only alternative: a connection code (containing an access token) pairs a phone on the same Wi-Fi without making the computer a collab space.

**What persists when the laptop sleeps** [docs] — [docs: surfaces](https://mira.pro/docs/surfaces); [docs: orchestrate](https://mira.pro/docs/orchestrate)
- A sleeping computer shows offline: phones cannot connect and automations do not run; missed runs are skipped, not caught up.
- Mitigation is to keep the machine awake: keep-screen-awake is on by default, and a keep-computer-awake setting offers Always (default), While tasks run, or Off.
- Sessions run whether or not they are on screen; closing a group or window only closes the view. — [docs: sessions](https://mira.pro/docs/sessions)

**Cloud spaces (hosted by Mira)** [docs] — [docs: cloud-hosts](https://mira.pro/docs/cloud-hosts)
- Machine tiers: Basic (Linux, 2 cores, 4 GB, 30 GB), Lite (Linux, 4 cores, 8 GB, 50 GB), Standard (Linux, 8 cores, 16 GB, 100 GB), Pro (macOS on Apple silicon, 10 cores, 16 GB, for Xcode work). Linux disks are expandable.
- Claude Code and Codex come preinstalled; project toolchains are installed by the user from the space's terminal.
- The space keeps running through laptop close, network loss or device switches; windows reconnect automatically and every device sees the same state.
- Getting code in: connect GitHub, GitLab, Gitee or self-hosted GitLab / GitHub Enterprise / Gitea per member; each Git operation runs as the person who started it. A bring-over action copies a local workspace up (files, sessions and agent memory) and a sync-changes action sends deltas; nothing syncs automatically. Credentials, `~/.ssh` and `~/.aws` are never copied.
- Developer conveniences: localhost ports started by an agent show up as running pages with an in-app preview; a remote desktop is available for browser sign-ins inside the space.
- AWS access is brokered per member through an IAM role the customer creates, one-hour temporary credentials, the member's verified email as source identity, and CloudTrail attribution.
- Lifecycle: the window warns before the end date; after it the space is paused, then erased after a further date. The docs advise pushing code to a remote.
- Not available from mainland China, Hong Kong or Macau; the local workbench and phone app still work there with users' own accounts.

**SSH servers** [docs] — [docs: surfaces](https://mira.pro/docs/surfaces)
- Mira can bootstrap itself onto a Linux/macOS server over SSH with no preinstall and no open ports; agents keep running after the window closes. This path is marked as being retired, is reachable only from the connecting computer and cannot have members.

**Sandboxing / isolation**
- The cloud-spaces page describes no container, VM or process sandbox. — [docs: cloud-hosts](https://mira.pro/docs/cloud-hosts)
- Per-workspace permissions (a Plus feature) on a self-hosted Linux server require running as root with bubblewrap, socat and setpriv installed. [docs] — [docs: attach](https://mira.pro/docs/attach)
- In cloud spaces, members with root access may be able to read saved API keys from disk. [docs] — [docs: models](https://mira.pro/docs/models)
- Observers can be limited to permitted files (changelog 21 Oct 2026). — [changelog](https://mira.pro/changelog)

### Inferences
- "Runs on your own machine" plus "teammates can join" is implemented as remote access to one user account on one machine through a relay, not as per-user sandboxes. This is the cheapest architecture to copy but it shifts trust entirely onto the invite list.
- The bubblewrap/socat/setpriv requirement strongly suggests per-workspace permissions are enforced by launching each member's agent processes inside a namespace sandbox with a restricted filesystem view and proxied sockets, dropping privileges per member.
- The product's answer to "agents stop when the laptop closes" is twofold: keep-awake defaults for local hosts, and paid always-on cloud hosts. There is no documented checkpoint-and-resume of an agent across hosts.

### Gaps
- Relay internals (provider, key exchange, whether traffic is truly opaque to Mira's servers) are not documented beyond the phrase end-to-end encrypted.
- What happens to an in-flight agent turn when a local host sleeps mid-run is not stated.
- Cloud region, tenancy model (VM vs container) and network egress policy are not documented.
- The exact retention window between pause and erasure of an expired cloud space is not given.

## 6. Branch / worktree model, review, diff, PR and merge

### Takeaway
Parallel isolation is plain Git: tick a worktree checkbox and the session gets its own checkout on its own branch under `~/mirasim-worktrees`. Review happens in a built-in Git panel with per-file diffs and commit/push; merging is left to the human and ordinary Git/PR tooling. Conversation forking, rerun and rewind are separate from Git branching.

### Cited Findings
**Worktrees** [docs] — [docs: branches](https://mira.pro/docs/branches); [docs: privacy](https://mira.pro/docs/privacy)
- A worktree toggle sits under the composer next to the workspace and checkout pickers. On send, Mira creates a new worktree with an automatic name and runs the session in it, branching off the chosen checkout's current branch.
- The checkout picker can also target the repository folder itself, an existing worktree, or a new worktree from a typed branch name.
- New worktrees are created under `~/mirasim-worktrees`.
- Deleting a session offers to remove its worktree; Git refuses while uncommitted changes remain. A worktree row can archive its conversations and remove the worktree while keeping the branch.
- Sidebar: each worktree is a row showing its branch with sessions nested beneath; an optional by-status grouping sorts rows into In progress, In review and Merged based on their pull request.
- The worktree checkbox dates from at least 15 Aug 2026 (v0.0.194). — [changelog](https://mira.pro/changelog)

**Conversation-level branching** [docs] — [docs: branches](https://mira.pro/docs/branches)
- New-session-from-here on any reply forks the transcript into a separate session that inherits history to that point; the original keeps running. Branches fold under their source in the sidebar; a fork tree view was added 1 Dec 2026.
- Re-run repeats a turn with the same agent, model and effort; re-running an earlier turn drops later turns; agents that cannot rewind in place (Codex is named) re-ask at the end instead.
- Rewind on a sent message restores the conversation, the code, or both to the state before that message and returns the text to the composer.

**Review, commit, push** [docs] — [docs: workspace](https://mira.pro/docs/workspace)
- Source-control panel: staged and unstaged lists, per-file diff side-by-side or inline, stage/unstage per file or all, discard with confirmation, restore a file to HEAD.
- Commit staged, commit everything, or commit-and-push; commit messages can be AI-drafted. Branch switcher, ahead/behind status, pull and push.
- Git failures name the cause and offer fixes such as stash-and-pull or pull-with-rebase; nothing changes until the user chooses.
- Optional background fetch keeps ahead/behind counts current, and an auto-update option fast-forwards clean checkouts that have no session running.
- A repo/worktree change view (28 Nov) and Git commit history (3 Dec) were added recently. — [changelog](https://mira.pro/changelog)

**Pull requests and merge**
- PRs are tracked as work items (changelog 6 Nov 2026); one-click GitHub and GitLab OAuth landed 6 Dec; GitHub, GitLab and Jira issue import landed 3 Nov. [docs] — [changelog](https://mira.pro/changelog)
- The branches chapter describes no in-app compare view, PR creation flow or merge button; merging and discarding are ordinary Git operations. — [docs: branches](https://mira.pro/docs/branches)
- Best-practice guidance is one worktree per parallel session, then review the diffs and decide how to merge yourself. [docs] — [docs: best-practices](https://mira.pro/docs/best-practices)
- Maker statement: humans make merge decisions. [marketing] — [Product Hunt post](https://www.producthunt.com/posts/1321414)

### Inferences
- Parallel agents "avoid overwriting each other" only when the user ticks the worktree box; a session started in the repository folder without it shares the working tree with any other session there. Isolation is opt-in per session, not enforced.
- PR status grouping implies Mira reads PR state from the connected Git host (or the `gh` CLI, which it detects), but the creation step is probably delegated to the agent or the user's Git tooling.
- There is no merge queue, no automated conflict resolution agent and no documented multi-attempt comparison (run the same task N ways and pick one) — a possible differentiation point for a competitor.

### Gaps
- Worktree naming pattern and the exact Git commands Mira runs are not documented.
- Whether Mira itself can open a PR from the Git panel was not confirmed from the pages read.
- Setup scripts for new worktrees are mentioned only in the Conductor migration page (imported copy-files and setup-script settings are applied to new worktrees after confirmation). — [docs: migrate-from-conductor](https://mira.pro/docs/migrate-from-conductor)

## 7. Agents, models, and "link your existing subscription"

### Takeaway
Mira wraps **eleven vendor agent CLIs** rather than implementing its own agent loop, so "linking a subscription" simply means signing in to the vendor CLI on the host; Mira then reads quota windows and can rotate among several signed-in accounts. Gemini is reached through Google's Antigravity agent. The alternative is Mira credit (a metered relay) or your own API keys.

### Cited Findings
**Built-in agents (11)** [docs] — [docs: models](https://mira.pro/docs/models)
- Claude Code, Codex, Kimi Code, DSH (DeepSeek Harness), Pi (minimal agent for any configured model), Antigravity (Google, Gemini models), Qwen Code, ZCode (GLM), Grok Build, OpenCode, CodeBuddy Code.
- Settings can install missing agent CLIs and show installed vs latest versions. One-click ACP directory agents were added 10 Dec 2026. — [changelog](https://mira.pro/changelog)
- Mira Bot itself works only through Claude Code or Codex. — [docs: quickstart](https://mira.pro/docs)
- Mira does not run Cursor's agent. — [docs: migrate-from-conductor](https://mira.pro/docs/migrate-from-conductor)

**How linking works** [docs] — [docs: models](https://mira.pro/docs/models)
- Subscription sign-ins use each CLI's own login flow in a terminal (for Claude, the CLI's auth login command). Mira does not import subscription sign-ins from other tools; they must be signed in on the host.
- API keys: add an endpoint and key as a model provider and scan for models; Anthropic, OpenAI, Google and OpenAI-compatible endpoints including OpenRouter. Keys go into the system keychain.
- Import-from-this-computer reads endpoints, keys and model names from CC Switch, claude-code-router, Claude Code and Codex config files and the standard API-key shell variables; a one-way follow mode mirrors provider switches made in CC Switch.
- OpenCode uses the accounts and providers already configured for it; Mira does not modify those files.
- Local models: Ollama (detect, start, pull, delete) and mlx-lm on macOS; other OpenAI-compatible local servers as custom providers.
- Gemini: an Antigravity sign-in was added 7 Sep 2026, multiple Google accounts 17 Nov, and Google AI Ultra sign-in 11 Dec. — [changelog](https://mira.pro/changelog)
- Maker reply: existing Claude Code, Codex or Gemini subscriptions can be linked and used free within their own quotas. [marketing, consistent with docs] — [Product Hunt post](https://www.producthunt.com/posts/1321414)

**Multiple accounts, rotation and quota** [docs] — [docs: models](https://mira.pro/docs/models)
- Claude Code, Codex and Antigravity can each hold several sign-ins; DSH can hold several keys. With Auto, Mira picks an account per session and moves to another when one runs out.
- Each account shows usage per window (for example 5-hour and 7-day) with reset time; a Usage button shows all agents' accounts plus Mira credit.
- The maker's X post says routing picks the account with the most headroom, judged by cache warmth, reset timing or remaining capacity. [marketing] — [YouMind copy of @Mirasim_ADE post, 2026-11-26](https://youmind.com/landing/x-viral-articles/mira-vs-t3-code-migration)
- From the phone, the user can switch which subscription account an agent uses on the computer, effective from the next turn. — [docs: surfaces](https://mira.pro/docs/surfaces)

**Credit sources and limits** [docs] — [docs: models](https://mira.pro/docs/models); [docs: privacy](https://mira.pro/docs/privacy)
- Per session, paying-with is one of: Agent/Model account (own sign-in or key, no Mira credit), Personal credit, or Space credit. There is no automatic fallback between sources; only account rotation is automatic.
- Mira-credit turns route through Mira's relay; own-account, API-key and local-model turns go straight to the provider.
- Team sharing: admins can share a provider key with members, who use it without seeing the key or endpoint; admins can also let members run on agent accounts signed in on the host. Space credit can be capped per member (no caps, fixed split, periodic split, per person, custom).
- Model and reasoning level are per session; a queued prompt keeps the settings it was sent with; some Claude models run with the full one-million-token window.
- Switching a session's agent while keeping its conversation is listed as a feature by a directory. [third-party] — [EveryDev listing](https://www.everydev.ai/tools/mira-pro)

### Inferences
- Because Mira launches the official CLIs with the user's own login, subscription rate limits and the vendors' terms apply unchanged; Mira adds visibility and rotation, not extra quota. Letting teammates run on accounts signed in on a shared host is a place where vendor account-sharing terms could matter; the models page read here carries no warning about that.
- Per-agent capability differences leak through (Codex cannot rewind in place; some agents cannot fork or accept mid-turn input), which is the cost of wrapping native CLIs instead of normalising on one harness.
- The headline "one plan for all frontier models" is the credit relay; the headline "$0" is bring-your-own. They are separate paths with an explicit no-silent-fallback rule, which is a sensible trust design to copy.

### Gaps
- How Mira reads subscription quota windows (CLI output, local files or vendor endpoints) is not documented.
- "Live bidding" is unexplained.
- How Mira prices credits below list token prices (the up-to-10x claims) is not explained; treat as promotional and time-limited.
- Per-agent feature matrix (fork, rewind, mid-turn steering, goals) is not published in one place.

## 8. Task model: Mira Bot, assistants, work items, boards, integrations

### Takeaway
Mira has a real lightweight tracker — numbered work items with owner, status, due date, list/board/table views and goals — fused with a dispatcher bot. Mira Bot routes a request to named assistants, each job becomes a session plus a work item, and anything waiting on a human is sorted to the top. This "what needs me" triage is the feature early users single out.

### Cited Findings
**Mira Bot and assistants** [docs] — [docs: bots](https://mira.pro/docs/bots)
- Mira Bot is the space's coordinator and does not do the work itself: it knows each assistant's job and tools, splits a request, hands each part to a suitable assistant, and reports on progress when asked. Parts run in parallel, each in its own session and thread.
- An assistant is a named agent with a job, backed by an underlying agent (Claude Code, Codex, Pi and, since 9 Nov, Kimi, Qwen, OpenCode, ZCode and Antigravity) and a model. Settings: a one-sentence job description, name and avatar, model and effort, credit source, who may use it, default workspace, which other assistants it may call, skills and MCP servers.
- Standing rules can be added conversationally (a "from now on" instruction). Only the owner/admins can add or change assistants.
- An Assistant market offers single assistants and ready-made teams led by Mira Bot (for example a one-person-company team of four: product, users, posts, books). — [docs: best-practices](https://mira.pro/docs/best-practices)
- Chatting is not delegation: an assistant opens a session and creates a work item only when it takes a job on. Assistants keep no private notes — chats, sessions, work items and files are shared in the space.
- Ways to hand off: tell Mira Bot in chat or @-mention it in a channel; DM or @-mention a specific assistant (skips routing); open a work item and hand it to Mira Bot, an assistant or a session; or schedule it.
- History: an assistant named Matrix appeared 15 Oct 2026 and was renamed mira bot on 22 Oct; stall alerts for handed-out tasks arrived 29 Oct; Mira Bot could create assistants from 17 Nov. — [changelog](https://mira.pro/changelog)

**Triage** [docs] — [docs: bots](https://mira.pro/docs/bots); [docs: sessions](https://mira.pro/docs/sessions); [docs: orchestrate](https://mira.pro/docs/orchestrate)
- The assistant work-items list groups in-progress items with those asking the user first, then running, then finished-and-read. Searchable, filterable by assistant, groupable by work item or by goal; archive-read clears everything already read.
- Sessions that paused to ask appear at the top of the Sessions list under a needs-you heading, with a count badge on the rail icon.
- Optional reminders: Mira Bot periodically reviews the space and DMs the relevant people — Daily brief, Duplicate work, Risky commands, Stopped tasks, Goal summaries, with Quiet hours. Reminders run on their own model and credit source.
- Maker description: Mira Bot manages tasks, reports what matters and flags which need a human decision. [marketing] — [Product Hunt post](https://www.producthunt.com/posts/1321414)

**Work items** [docs] — [docs: team](https://mira.pro/docs/team)
- Numbered T-n; one owner or unclaimed until someone claims; optional collaborators; assign with a handoff note.
- Statuses: Triage, In progress, Archived. Closing offers Done, Won't do (with reason) or duplicate. Due dates turn yellow then red. Goals group items.
- Views: Waiting on me, Mine, All, Goals, Archived; display as List, Board or Table (added 3 Nov 2026). Items gained comments and activity tabs on 17 Nov. — [changelog](https://mira.pro/changelog)
- Replies can be turned into items (8 Oct); routing rules can send feedback and repo issues into work items. — [changelog](https://mira.pro/changelog); [docs: best-practices](https://mira.pro/docs/best-practices)

**Integrations**
- Git hosts: GitHub, GitLab, Gitee, self-hosted GitLab, GitHub Enterprise, Gitea. [docs] — [docs: cloud-hosts](https://mira.pro/docs/cloud-hosts)
- Issue import from GitHub, GitLab and Jira (3 Nov); plugins for Zoom, Lark, Airtable and Trello (30 Nov); DataForSEO and Perplexity connectors (3 Dec). [docs] — [changelog](https://mira.pro/changelog)
- A curated connector market of MCP servers plus custom MCP servers by command or URL; the CLI can search the official MCP registry. [docs] — [docs: skills-tools](https://mira.pro/docs/skills-tools)
- Agent Tools / Social data: 35 platforms and 128 endpoints on by default with no API keys, including Similarweb, Google Search and Trends, Amazon, App Store, G2, Trustpilot, GitHub, Xiaohongshu, X, TikTok, YouTube and Douyin; each call that returns data is charged to credit. [docs] — [docs: skills-tools](https://mira.pro/docs/skills-tools)
- Publishing: pages, web services and agents at a public mira.pro path per space, with review, open, list-only or paid options; interface apps accept webhooks and external events; space apps are internal. [docs] — [docs: skills-tools](https://mira.pro/docs/skills-tools)
- The skills-and-tools chapter does not mention Slack or Linear. — [docs: skills-tools](https://mira.pro/docs/skills-tools)

### Inferences
- Mira replaces Slack and Linear for a small team rather than integrating with them: channels, DMs, threads, an inbox, a tracker and a doc Library are all native. Teams already on Slack/Linear would rely on generic MCP connectors.
- The triage is mostly deterministic sorting of "blocked on a named human" states plus periodic LLM review jobs; it is not a separate scoring model as far as the docs show. That makes it cheap to replicate: a unified needs-me queue across sessions, delegated jobs, automations and chat.
- Making the requester the sole answerer is a deliberate accountability rule that also prevents two people answering the same agent question differently.

### Gaps
- The "60+ MCP servers" count from the launch post is not stated in the docs chapter read.
- No documented limit on number of assistants or how Mira Bot decides routing beyond job descriptions and tools.
- Whether a native Slack or Linear integration exists was not established; only that the chapter read does not list one.

## 9. Notifications, mobile, automations, goals, memory and agent-to-agent orchestration

### Takeaway
Three orchestration layers coexist: scheduled **automations**, **session messaging** tools that let any agent read, message or spawn other sessions (with explicit loop breakers), and a **Goal room** where an orchestrator turns a conversation into a spec and a task graph run by worker agents. Phones are full clients for answering and approving, not just notification endpoints.

### Cited Findings
**Session lifecycle signals** [docs] — [docs: sessions](https://mira.pro/docs/sessions)
- States: Running, Needs you (question, permission or decision; answered in place), Queued, Stalled (with reason: quiet for N seconds, a named tool still running, awaiting model, or process alive but idle), Done/failed. A concurrency cap shows excess sessions as waiting for a slot.
- A turn island (off by default) is a top-centre strip showing only your own turns across this computer and connected spaces, prioritising needs-you, then failed, then finished. Permission cards offer allow once, allow for this session, or deny.
- System notifications fire when a session finishes, fails, stalls or waits while the window is unfocused. — [docs: orchestrate](https://mira.pro/docs/orchestrate)

**Queue and steering** [docs] — [docs: queue](https://mira.pro/docs/queue)
- While a turn runs: Send (queue), Steer (inject at the next step, marked in the transcript), Stop-and-run (interrupt), Remove (back to composer). Queue is reorderable; it pauses if the preceding turn fails, with send-all or remove-all. A side-question command (/btw) exists. — [changelog](https://mira.pro/changelog)

**Mobile** [docs] — [docs: surfaces](https://mira.pro/docs/surfaces)
- Phone bottom bar: Chats, Sessions, Work items, Members, More (Workspaces, Automations, Library). Users can start sessions, answer agent questions and permission requests, send images and files, DM Mira Bot and @-mention assistants. Work runs on the computer or team space, never on the phone.
- Push notifications when a session finishes or waits for an answer, only for turns the user started.
- The phone can switch subscription accounts and trigger a remote update of the computer's app.

**Automations** [docs] — [docs: orchestrate](https://mira.pro/docs/orchestrate)
- A session prompt on a clock. Created from one natural-language sentence that Mira expands into name, instructions, schedule, workspace and agent for review.
- Schedules: presets (daily, weekdays, Mondays, hourly, every 30 min), 5-field cron in local time, or once; minimum interval 10 minutes.
- Stored in `<workspace>/.mirasim/schedules.json` (committable) or on the host when workspace-less. Every run continues the automation's own session, so results accumulate there.
- Needs-attention list for three consecutive failures or a run missed while the computer was off; paused automations auto-archive after 14 days.
- Only time triggers are documented; they fire only while Mira is running.

**Goals** [docs] — [docs: orchestrate](https://mira.pro/docs/orchestrate)
- A /goal command plus a completion condition keeps one agent working until it judges the goal met (needs a recent Claude Code or Codex).
- **Goal room**: master conversation on one side, generated read-only spec on the other (outcome, acceptance criteria, scope, boundaries, non-goals, decisions and assumptions, open questions).
- Phases: Aligning → Review and confirm a specific revision (no agent work before this) → Running (mission graph, board, live per-task status, marked critical path) → Needs you (only for scope, safety, permission or irreversible decisions, each showing how many workers it blocks) → Acceptance (criteria checked against evidence; each node carries its artifact, verification and worker record).
- Team goals live under work items; items can be filed under a goal; goals can be linked to channels (28 Nov). — [changelog](https://mira.pro/changelog)

**Agent-to-agent messaging** [docs] — [docs: messaging](https://mira.pro/docs/messaging)
- Sessions are isolated until connected. Naming a session with an @session mention (up to three per message) connects the two; sessions started by an agent's start-session tool are connected automatically.
- Tools exposed to agents: list sessions (workspace-scoped, optionally all spaces and computers), read session (summary of the last four turns, up to 2 KB, with an optional wait), send session message (up to 8 KB, optional single expected reply), read session message, start session (agent, model, effort, folder, opening task; non-blocking).
- Delivery semantics depend on the target: idle → starts a new turn; running and accepts mid-turn input → joins at the next step; otherwise held up to five minutes then expires; terminal-mode sessions are read-only.
- Loop protection: burst of 30 messages then one per two seconds; identical text to the same session within 30 seconds dropped; relay chains stop at 24 hops (human input resets); a ping-pong breaker blocks a sender after 12 messages to one session in five minutes without human input.
- Every message is logged locally as monthly JSONL under `~/.mirasim/messages/`, kept 90 days, never uploaded. Received messages are labelled with their source session in the UI.
- Session-to-session @ handoffs first shipped 18 Aug 2026 (v0.0.208). — [changelog](https://mira.pro/changelog)

**Memory and shared context**
- Shared context is the space itself: assistants can read other assistants' chats, sessions, work items and files. [docs] — [docs: bots](https://mira.pro/docs/bots)
- The Workspaces page has Files, Git and Memory tabs; bringing a workspace to a cloud space copies agent memory too. [docs] — [docs: workspace](https://mira.pro/docs/workspace); [docs: cloud-hosts](https://mira.pro/docs/cloud-hosts)
- The maker's X post names a system called AFV (Agentic File Virtualization) that keeps agent memory, files and past work so agents do not start from zero and what one agent learns is usable by teammates' agents. [marketing] — [YouMind copy of @Mirasim_ADE post](https://youmind.com/landing/x-viral-articles/mira-vs-t3-code-migration)
- Transcripts are searchable (command palette full-text search), forkable and exportable; context compaction is automatic with a manual option and a cache-hit-rate readout. [docs] — [docs: sessions](https://mira.pro/docs/sessions)

**Other capability surfaces**
- Skills: named instruction sets, global (installed from a GitHub URL or created) or per workspace under `.mirasim/skills`; seven bundled skills include an operate skill that lets agents change Mira's own settings, sessions, automations, accounts and members through the CLI, and a needs-you skill for sign-ins, approvals and codes. [docs] — [docs: skills-tools](https://mira.pro/docs/skills-tools)
- Computer Use (off by default): embedded browser, a separate managed Chrome with copied logins, or an extension in the user's own browser; macOS and Windows app control; controls include tab scoping, take-back, pause-agent and site allow/block lists. [docs] — [docs: computer-use](https://mira.pro/docs/computer-use)
- A full control CLI (`ui-cli`) mirrors nearly every UI action — prompt, send, watch, stop, answer, queue operations, session/workspace/account/model/MCP/skill/connector/schedule management, publish. [docs] — [docs: reference](https://mira.pro/docs/reference)
- Layout: groups (scenes), tiles in a split tree, tabs, document stacks; window modes with 1, 4 or 8 panes. [docs] — [docs: concepts](https://mira.pro/docs/concepts); [changelog](https://mira.pro/changelog)

### Inferences
- The messaging tool set (list, read-summary, send, read-message, start) with size caps and four loop breakers is a compact, copyable specification for safe cross-session orchestration; the small read payload (four turns, 2 KB) forces agents to exchange summaries instead of whole transcripts.
- Exposing the product's own control plane to agents as a bundled skill is how Mira Bot can create assistants, schedule automations and manage sessions without bespoke tool integrations.
- The Goal room is a spec-first orchestration pattern: human gate before execution, interruptions restricted to four decision classes, and evidence-backed acceptance. It is the most differentiated orchestration design in the product.
- Missed-run-is-skipped plus time-only triggers means automations are not a reliable event system on a laptop host; reliability is effectively sold through cloud spaces.

### Gaps
- AFV has no docs page among those read; its mechanism (file layout, indexing, sharing rules) is unknown.
- No event triggers (webhook, PR opened, issue created) were documented for automations, although interface apps accept webhooks.
- Per-goal budgets, iteration caps and worker concurrency limits are not documented.
- Voice input and recording are hinted at (local speech-to-text per a directory, Qwen3-ASR in the changelog, a Zoom integration) but not described in the chapters read.

## 10. Security and privacy: where code and credentials live

### Takeaway
The privacy story is "everything is plain files on the host you chose": local hosts keep code, transcripts and settings on disk and send model requests straight to the provider unless Mira credit is used. The weak points are the trust model on shared hosts and the absence of published detail on the relay, sandboxing or compliance.

### Cited Findings
- All data lives on the selected host: project files in workspace folders, worktrees under `~/mirasim-worktrees`, each agent's own transcripts, settings and usage under `~/.mirasim`, workspace config under `<workspace>/.mirasim`. [docs] — [docs: privacy](https://mira.pro/docs/privacy)
- Own-account, API-key and local-model turns go directly to the chosen provider and do not pass through Mira's credit relay; Mira-credit turns and hosted cloud spaces route through Mira's relay under its privacy policy, with opt-out of model improvement and deletion on request. [docs] — [docs: privacy](https://mira.pro/docs/privacy)
- Credentials: provider and connector keys go into the system keychain where available; Git credentials are never stored in a team space; `~/.ssh` and `~/.aws` are never copied to cloud spaces; AWS access uses one-hour temporary credentials not written to the environment. [docs] — [docs: privacy](https://mira.pro/docs/privacy); [pricing FAQ](https://mira.pro/pricing); [docs: cloud-hosts](https://mira.pro/docs/cloud-hosts)
- Telemetry: local per-call usage recording (model, route, status, latency, tokens; no message content) is on by default and can be disabled by environment variable or a marker file; feature-usage statistics exclude prompts, code and paths, and can be reduced to a presence heartbeat or fully disabled; leaderboard sync is off by default. [docs] — [docs: privacy](https://mira.pro/docs/privacy); [docs: reference](https://mira.pro/docs/reference)
- Share links make a conversation readable to anyone holding the link, including any paths or secrets printed in it; links can expire and be revoked. Document share links support permissions, expiry and watermarks (5 Dec). [docs] — [docs: privacy](https://mira.pro/docs/privacy); [changelog](https://mira.pro/changelog)
- Collab-space members act as the host's system user; connection codes embed an access token. [docs] — [docs: attach](https://mira.pro/docs/attach); [docs: privacy](https://mira.pro/docs/privacy)
- Organisation controls: audit log of invitations, role changes, payments, settings and enter-as-admin events with CSV export; domain verification by DNS TXT record with auto-join or ask-to-join policy; usage by space, member or model. [docs] — [docs: organizations](https://mira.pro/docs/organizations)
- Landing-page claims: data stays on your machine, model requests go only to the selected model, and a private deployment keeps them inside your network. [marketing] — [mira.pro](https://mira.pro/)
- Release integrity: a SHA256SUMS file covers installers. [docs] — [docs: reference](https://mira.pro/docs/reference)

### Inferences
- A sign-in is mandatory even for purely local use, and collab spaces, phone access and credit all depend on Mira's account and relay services, so "nothing on Mira's servers" cannot be literally true for account, membership, billing and relay metadata. The landing-page storage comparison should be read as applying to content, not metadata.
- For a security-sensitive team the practical posture is: bring-your-own accounts on a self-controlled host, per-workspace permissions enabled, share links disabled by policy. Mira offers the first two but no documented org-level policy for the third.

### Gaps
- No SOC 2, ISO 27001 or similar compliance claim was found on the pages read.
- End-to-end encryption design for the relay is undocumented.
- No published retention periods; no description of how voice, meeting or screen data are handled.
- Self-hosting / private deployment is offered only by contract, with no public documentation.

## 11. Known limitations, user reviews and complaints

### Takeaway
There is essentially no independent evaluation yet: the product was renamed nine days before this research and reached Product Hunt this week. Available feedback is a handful of friendly launch-day comments; the limitations below come from the vendor's own docs and from gaps between launch copy and documentation.

### Cited Findings
**User feedback**
- Product Hunt comments are few and positive: a newcomer found it easier to start than expected and credited Mira Bot with pointing them at what to look at; another found it smooth for new projects and asked about the $10; a third observed that babysitting many agents is the real problem and called triage and handoffs the interesting parts. Questions were raised about conflicting teammate instructions and connecting existing subscriptions. — [Product Hunt post](https://www.producthunt.com/posts/1321414)
- No rating or review count was visible on the Product Hunt product page. — [Product Hunt product page](https://producthunt.com/products/mirasim)
- The Slashdot listing (still under the old name) shows no user reviews. [third-party, per search result] — [Slashdot listing](https://slashdot.org/software/p/Mirasim/)
- A web search found no Reddit or Hacker News threads and no independent hands-on reviews; a roundup-style comparison of Orca vs T3 Code does not include Mira. — [Bitdoze: Orca vs T3 Code](https://www.bitdoze.com/orca-vs-t3-code/)
- The maker's X post comparing Mira with T3 Code reportedly drew about 160K views and 259 comments. [marketing reach, comment content not reviewed] — [YouMind copy](https://youmind.com/landing/x-viral-articles/mira-vs-t3-code-migration)

**Documented limitations**
- Local hosts go offline when asleep; automations are skipped, not caught up. — [docs: surfaces](https://mira.pro/docs/surfaces); [docs: orchestrate](https://mira.pro/docs/orchestrate)
- Collaborators on a shared computer get the owner's system-user access unless per-workspace permissions are set up. — [docs: attach](https://mira.pro/docs/attach)
- Cloud spaces and platform credit are refused from mainland China, Hong Kong and Macau; AWS China and GovCloud accounts are unsupported. — [docs: cloud-hosts](https://mira.pro/docs/cloud-hosts)
- Expired cloud spaces are paused and then erased. — [docs: cloud-hosts](https://mira.pro/docs/cloud-hosts)
- Platform gaps: no goal boards on Windows, GUI pane macOS-only; headless collab install excludes Intel Macs and musl Linux; SSH hosts are being retired. — [docs: surfaces](https://mira.pro/docs/surfaces); [docs: attach](https://mira.pro/docs/attach)
- Only the requester can answer a delegated assistant's question, so a job can block on one absent person. — [docs: bots](https://mira.pro/docs/bots)
- Phone notifications cover only turns the user started. — [docs: surfaces](https://mira.pro/docs/surfaces)
- No automatic fallback between credit sources when one runs out. — [docs: models](https://mira.pro/docs/models)
- Wrapped agents differ in capability (fork, rewind, mid-turn input). — [docs: branches](https://mira.pro/docs/branches); [docs: messaging](https://mira.pro/docs/messaging)
- The interface changed wholesale on 1 Nov 2026 and a restore-classic option had to be added two days later. — [changelog](https://mira.pro/changelog)

**Launch copy vs documentation**
- Launch copy promises one-click import from Cursor, Orca and T3 Code. Docs confirm imports from Claude Code, Codex, Conductor and CC Switch; the Conductor guide says Cursor chats are not imported because Mira does not run Cursor; the compare hub and the maker's X post assert a T3 Code import; no Orca import appeared in the docs or the changelog portions read. — [Product Hunt post](https://www.producthunt.com/posts/1321414); [docs: migrate-from-conductor](https://mira.pro/docs/migrate-from-conductor); [mira.pro/compare](https://mira.pro/compare)
- "Unlimited agents" is bounded in practice by a sessions-at-once setting (memory-based default on Windows) and by subscription quotas. — [docs: sessions](https://mira.pro/docs/sessions)
- Price-advantage claims rest on time-limited multipliers and a comparison with Cursor's price as checked by the vendor on 2026-11-12. — [mira.pro](https://mira.pro/); [pricing](https://mira.pro/pricing)

### Inferences
- Release cadence of several builds a day and a full UI swap inside one week suggest churn risk for teams wanting stability; it also means any snapshot of the feature set (including this one) ages quickly.
- The breadth (chat, tracker, docs, publishing, social data, computer use, eleven agents) is a selling point and a likely source of rough edges; depth per feature is unverified.
- Absence of complaints is absence of evidence: the product is too new under this name for review sites to have caught up.

### Gaps
- No independent benchmarks, reliability reports, security reviews or pricing teardown exist yet.
- Comment threads under the maker's X post were not read; they may contain the first real user criticism.
- Actual user or revenue numbers are not published.

## 12. Feature-parity checklist (synthesis for a team building equivalents)

### Takeaway
Parity breaks down into about a dozen separable subsystems; the ones that carry Mira's positioning are the needs-me triage queue, shared signed sessions, host-as-space with relay access, account rotation over native CLIs, and safe cross-session messaging.

### Cited Findings
- Each subsystem below is documented in the sections above; primary sources are the docs chapters for [sessions](https://mira.pro/docs/sessions), [queue](https://mira.pro/docs/queue), [branches](https://mira.pro/docs/branches), [messaging](https://mira.pro/docs/messaging), [bots](https://mira.pro/docs/bots), [team](https://mira.pro/docs/team), [attach](https://mira.pro/docs/attach), [cloud-hosts](https://mira.pro/docs/cloud-hosts), [models](https://mira.pro/docs/models), [orchestrate](https://mira.pro/docs/orchestrate) and [reference](https://mira.pro/docs/reference).

### Inferences
Ordered roughly by how central each is to the pitch:
1. **Unified needs-me queue**: one list across hand-driven sessions, delegated jobs, automations and chat mentions; fixed priority order (needs you → failed → finished → running); answer permission prompts and multiple-choice questions inline or from a phone.
2. **Dispatcher bot + named assistants**: assistant = underlying agent + model + one-line job + credit source + allowed users + default workspace + callable peers + skills/MCP; each accepted job creates a session and a work item; requester is the only answerer; periodic review jobs for stalls, duplicates, risky commands and daily briefs.
3. **Parallel sessions on native CLIs**: one process, transcript and queue per session; concurrency cap with a waiting state; five visible states including a reasoned Stalled; queue/steer/interrupt semantics; context meter with compaction.
4. **Opt-in worktree per session** from a composer checkbox, a fixed worktree root, branch-named sidebar rows grouped by PR status, three-level delete (record, agent transcript, worktree).
5. **Conversation fork, rerun and rewind** (conversation, code or both).
6. **Cross-session messaging tools** with size caps, delivery rules by target state and four loop breakers, plus a local audit log.
7. **Space = host**: local server with token; relay-based remote access without inbound ports; same UI on desktop, web and phone; keep-awake defaults; hosted Linux/macOS machines as the always-on option.
8. **Multiplayer**: four roles with seat accounting and free observers; private-by-default sessions with share, request-access and fork-for-me; signed turns; turn comments convertible into prompts; channels, DMs, threads and a personal inbox.
9. **Accounts and cost**: several sign-ins per agent with automatic rotation and quota-window display; three explicit credit sources with no silent fallback; shared keys that members can use but not see; per-member caps; per-call local cost ledger.
10. **Work items and goals**: numbered items with owner/claim/assign-with-note, three statuses, list/board/table, due-date colouring, goals as grouping; spec-first Goal room with confirm gate, task graph and evidence-based acceptance.
11. **Automations**: natural-language creation, cron in a committable workspace file, one persistent session per automation, needs-attention on repeated failure.
12. **Extensibility**: global and per-workspace skills, connector market over MCP, a self-operating CLI skill, metered built-in data tools, computer use with tab scoping and site rules, publishing of pages/services/agents.
13. **Onboarding by import**: read-only import of existing Claude Code, Codex, Conductor and CC Switch state so sessions resume where they left off.

### Gaps
- This checklist reflects documented behaviour only; none of it was exercised in a running copy of the product.

## 13. Separate product: TOP's Telegram-native Mira (brief)

### Takeaway
This Mira is a consumer/community assistant from The Open Platform that lives inside Telegram chats; it is unrelated to the coding workspace. Its distinctive idea is distribution and shared context through group chats — one agent that a whole group addresses with @mira, acting through each member's own connected accounts.

### Cited Findings
**Identity and timeline**
- Made by The Open Platform (TOP), the company behind the Telegram wallet now called Walt. Quiet availability from February 2026; global launch announced 20 May 2026. — [IT Brief Australia, 2026-05-20](https://itbrief.com.au/story/mira-ai-agent-launches-inside-telegram-group-chats); [Dataconomy, 2026-05-20](https://dataconomy.com/2026/05/20/telegrams-ai-agent-ecosystem-mira/)
- The launch followed Telegram's 7 May 2026 bot update adding guest AI bots and bot-to-bot communication. — [Dataconomy](https://dataconomy.com/2026/05/20/telegrams-ai-agent-ecosystem-mira/)
- Daria Yakovleva was named Mira's CEO at launch; a competitor's blog says TOP's October 2026 Walt announcement named Andrey Klebanov as Mira's CEO. [third-party, conflicting over time] — [IT Brief](https://itbrief.com.au/story/mira-ai-agent-launches-inside-telegram-group-chats); [Carly blog, 2026-11-12](https://www.usecarly.com/blog/mira-ai/)

**Selling points**
- Zero-install: add @mira to a group or message it directly; works in personal and group chats, with voice on mobile and desktop. — [IT Brief](https://itbrief.com.au/story/mira-ai-agent-launches-inside-telegram-group-chats)
- Shared group agent with memory across personal and group interactions; uses include scheduling meetings, summarising discussions, coordinating projects and creating content; popular specialised agents cover finance, careers and nutrition. — [IT Brief](https://itbrief.com.au/story/mira-ai-agent-launches-inside-telegram-group-chats)
- More than 900 service integrations cited at launch (Google Calendar, Notion, Gmail, GitHub, Canva). — [Dataconomy](https://dataconomy.com/2026/05/20/telegrams-ai-agent-ecosystem-mira/)
- A competitor's review says integrations run through Composio, that each teammate connects their own apps so Mira acts through that person's account, that unapproved actions need approval, that event triggers are capped at 10 per user, and that recurring "Skills" (scheduled jobs) need a paid plan. It also notes the advertised integration count varies from 500+ to 1,000+ across TOP's own pages. [third-party, competitor] — [Carly blog](https://www.usecarly.com/blog/mira-ai/)
- Multi-provider routing per task across OpenAI, Anthropic, Minimax, ByteDance and ElevenLabs. — [IT Brief](https://itbrief.com.au/story/mira-ai-agent-launches-inside-telegram-group-chats)
- Private Mode runs inference on Cocoon, a decentralised GPU network tied to TON, instead of external providers. — [Dataconomy](https://dataconomy.com/2026/05/20/telegrams-ai-agent-ecosystem-mira/)
- Trading and payments: a roadmap sub-wallet lets users delegate spending within limits; Walt's agentic trading (perpetual futures via a connected, separately funded account, order execution off by default) reportedly launched 20 October 2026 with Mira, ChatGPT or Claude as the connected agent. [trade press per search results; competitor blog] — [Crypto Briefing](https://cryptobriefing.com/walt-ai-agents-perpetuals-trading-chatgpt-claude/); [The Block, 2026-11-10](https://theblock.co/news/ecosystems/2026-11-10-walt-standalone-crypto-trading-app-436981); [Carly blog](https://www.usecarly.com/blog/mira-ai/)
- Pricing per the competitor review: Free; Pro from $27/month; Pro Max $99/month; media generation billed in tokens bought with Telegram Stars. [third-party] — [Carly blog](https://www.usecarly.com/blog/mira-ai/)

**Scale claims (all company-reported)**
- As of 20 May 2026: over 2 million users, over 500,000 monthly actives said to be doubling month on month, more than 50,000 groups, and more than a third of new users first meeting Mira in a group. — [IT Brief](https://itbrief.com.au/story/mira-ai-agent-launches-inside-telegram-group-chats); [Dataconomy](https://dataconomy.com/2026/05/20/telegrams-ai-agent-ecosystem-mira/)
- As of November 2026: about 739,000 monthly users shown on Mira's Telegram page and over 150,000 groups claimed on its team-agent page. [third-party report of first-party figures] — [Carly blog](https://www.usecarly.com/blog/mira-ai/)

**Analyst caveats**
- Distribution inside Telegram is seen as the main advantage; integration breadth may be shallow; reliability on multi-step work is unproven; it is not an enterprise product today. — [Efficiently Connected](https://www.efficientlyconnected.com/mira-telegram-messenger-native-ai-agent/)

### Inferences
- Design lessons transferable to a coding workspace: the group chat as both the collaboration surface and the acquisition loop; per-person credentials behind a shared agent; shared group memory with the privacy trade-off that facts shared in a group are visible to members.
- If the May-to-November figures are comparable, monthly actives grew from about 500K to about 739K in six months, far below the doubling-monthly trajectory claimed at launch.

### Gaps
- No independent verification of user numbers or integration counts.
- Composio as the integration layer comes from a competitor's blog only; TOP's own pages were not read.
- The Efficiently Connected article's date and author were not shown on the page as fetched.
