/**
 * Durable tasks, run history and authorized artifacts. The list and runs
 * advance independently. A failed read cannot turn into an empty list, and
 * a response from an old selection cannot replace the current detail.
 */
(function initLisaTasks() {
  let root;
  let targetGeneration = 0;
  let listGeneration = 0;
  let runsGeneration = 0;
  let previewTimer;
  let previewGeneration = 0;
  let previewRejected = false;
  let dialog;
  let form;
  let needsRefresh = false;
  const state = {
    cap: null, tasks: [], selectedId: null, filter: 'all',
    runs: null, runsError: false, loading: false, listError: false,
    busy: false, uncertain: false, notice: '', writeError: '',
  };
  const kindOrder = ['routine', 'watcher', 'goal', 'oneoff'];
  const kindNames = () => ({
    routine: tr('tasks.routine'), watcher: tr('tasks.watcher'),
    goal: tr('tasks.goal'), oneoff: tr('tasks.oneoff'), all: tr('tasks.all'),
  });
  const icons = {
    routine: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3.5 2',
    watcher: 'M2 12q10-15 20 0-10 15-20 0ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
    goal: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 12h.01',
    oneoff: 'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM7 12l3 3 7-7',
    file: 'M6 2h8l5 5v15H5V2ZM13 2v6h6M9 12h6M9 16h4',
  };
  const icon = key => `<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" stroke="currentColor"
    fill="none" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[key] || icons.file}"/></svg>`;
  const status = value => ({
    draft: tr('tasks.draft'), scheduled: tr('tasks.scheduled'), queued: tr('tasks.queued'),
    running: tr('tasks.running'), paused: tr('tasks.paused'), interrupted: tr('tasks.interrupted'),
    succeeded: tr('tasks.succeeded'), failed: tr('tasks.failed'), cancelled: tr('tasks.cancelled'),
    expired: tr('tasks.expired'), awaiting_approval: tr('tasks.awaitingApproval'),
    awaiting_input: tr('tasks.awaitingInput'),
  })[value] || value;
  const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const find = selector => root.querySelector(selector);
  const taskPath = id => '/api/tasks/' + encodeURIComponent(id);
  const selected = () => state.tasks.find(task => task.id === state.selectedId);
  const supportedKinds = () => kindOrder.filter(kind => state.cap?.tasks?.supportedKinds?.includes(kind));
  const canWrite = () => !(state.busy || state.loading || state.listError || state.uncertain);
  const missing = () => state.selectedId && !selected();
  const button = (id, label, style = 'btn-secondary', disabled = false) =>
    `<button type="button" id="${id}" class="${style}" ${disabled ? 'disabled' : ''}>${label}</button>`;

  function formatTime(ms, timeZone) {
    if (!Number.isFinite(ms)) return '—';
    try {
      return new Intl.DateTimeFormat(LISA_LOCALE, {
        month: 'short', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit', timeZone,
      }).format(ms);
    } catch { return new Date(ms).toLocaleString(); }
  }

  // A timed-out write has an UNKNOWN outcome. Never repeat one after a timeout.
  async function request(url, method = 'GET', body = undefined) {
    const abort = new AbortController();
    const timeout = setTimeout(() => abort.abort(), method === 'DELETE' ? 30000 : 15000);
    try {
      const res = await fetch(url, {
        method, cache: 'no-store', signal: abort.signal,
        ...(body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
      });
      return { ok: res.ok, status: res.status, data: await res.json().catch(() => null) };
    } catch {
      return { ok: false, status: 0, data: null };
    } finally { clearTimeout(timeout); }
  }

  function resetRuns() {
    runsGeneration++;
    state.runs = null;
    state.runsError = false;
  }
  async function loadRunsFor(id) {
    const generation = ++runsGeneration;
    state.runsError = false;
    state.runs = null;
    renderRuns();
    const task = selected();
    if (task?.state === 'draft' && task.schedule) {
      void request('/api/tasks/schedule-preview', 'POST', task.schedule).then(({ ok, data }) => {
        if (generation !== runsGeneration || state.selectedId !== id || form || state.busy) return;
        const note = find('#tasksDetailPane .task-note p');
        if (ok && note && Number.isFinite(data?.nextRunAt)) {
          note.textContent = tr('tasks.estimate') + ' · ' + previewText(data);
        }
      });
    }
    const result = await request(taskPath(id) + '/runs');
    if (generation !== runsGeneration || state.selectedId !== id) return;
    const runs = result.data?.runs;
    if (!result.ok || result.data?.incomplete || !Array.isArray(runs) || !runs.every(run =>
      run && typeof run.id === 'string' && typeof run.state === 'string' &&
      (!run.taskId || run.taskId === id))) {
      state.runsError = true;
    } else {
      state.runs = runs;
    }
    renderRuns();
  }

  async function refresh() {
    if (!root || (form && !state.uncertain) || state.busy || dialog) { needsRefresh = true; return; }
    needsRefresh = false;
    const generation = ++listGeneration;
    const checking = state.uncertain;
    state.loading = true;
    state.listError = false;
    render();
    const cap = await request('/api/client-capabilities');
    if (generation !== listGeneration) return;
    const tasksCap = cap.data?.tasks;
    if (!cap.ok || !tasksCap?.status ||
        (tasksCap.status === 'available' && !Array.isArray(tasksCap.supportedKinds))) {
      state.listError = true;
    } else {
      state.cap = cap.data;
      if (tasksCap.status === 'available') {
        const response = await request('/api/tasks');
        if (generation !== listGeneration) return;
        const tasks = response.data?.tasks;
        if (response.ok && !response.data?.incomplete && Array.isArray(tasks) && tasks.every(task => task &&
            typeof task.id === 'string' && typeof task.title === 'string' && typeof task.state === 'string')) {
          state.tasks = tasks;
          state.uncertain = false;
          if (checking) {
            state.notice = tr('tasks.checked');
            if (form) {
              const count = tasks.filter(task => task.title === value('#taskTitleInput')).length;
              state.notice += tr('tasks.sameNames') + count;
            }
            state.writeError = '';
          }
        } else state.listError = true;
      } else {
        state.tasks = [];
      }
    }
    state.loading = false;
    resetRuns();
    if (state.listError) state.runsError = true;
    render();
    if (!state.listError && selected()) await loadRunsFor(state.selectedId);
  }

  // Used by #tasks/<id> from the attention list. Drop stale details before
  // loading capabilities and tasks again. Never substitute the first task.
  window.lisaOpenTaskById = async id => {
    if (!root) mount(document.getElementById('viewTasks'));
    dialog?.close();
    dialog = null;
    form = null;
    clearTimeout(previewTimer);
    targetGeneration++;
    listGeneration++;
    state.loading = true;
    resetRuns();
    state.filter = 'all';
    state.tasks = [];
    state.selectedId = id;
    state.notice = '';
    state.writeError = '';
    render();
    await refresh();
  };

  // ── Creation ────────────────────────────────────────────────────────
  function setupForm() {
    const names = kindNames();
    const kinds = supportedKinds();
    const repeat = [
      ['weekdays', tr('tasks.weekdays')], ['daily', tr('tasks.daily')],
      ...['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map(day => [
        'weekly:' + day,
        tr('tasks.weekly.' + day),
      ]),
      ['custom', tr('tasks.custom')],
    ];
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const options = values => values.map(([value, name]) => `<option value="${value}">${name}</option>`).join('');
    form = document.createElement('form');
    form.className = 'tasks-create-card';
    form.id = 'tasksCreateForm';
    form.innerHTML = `<fieldset>
      <div id="taskKindInput" role="group" aria-label="${tr('tasks.kind')}">
        ${kinds.map(kind => `<button type="button" data-task-kind="${kind}">${icon(kind)}${names[kind]}</button>`).join('')}
      </div>
      <label>${tr('tasks.name')}
        <input id="taskTitleInput" required maxlength="200" placeholder="${tr('tasks.example')}">
      </label>
      <label>${tr('tasks.instruction')}
        <textarea id="taskInstructionInput" rows="2" required maxlength="8000" placeholder="${tr('tasks.instructionHint')}"></textarea>
      </label>
      <label id="taskMilestones">${tr('tasks.milestonesLabel')}
        <textarea id="taskMilestonesInput" rows="2" placeholder="${tr('tasks.milestonesExample')}"></textarea>
      </label>
      <div id="taskWatch" class="task-fields">
        <label>${tr('tasks.webpage')}
          <input id="taskUrlInput" type="url" required maxlength="2000" placeholder="https://example.com">
        </label>
        <label>${tr('tasks.whenChanged')}
          <select id="taskIntervalInput" aria-label="${tr('tasks.interval')}">
            ${options([['every:30m', tr('tasks.minutes30')], ['every:1h', tr('tasks.hour')],
               ['every:6h', tr('tasks.hours6')], ['every:1d', tr('tasks.day')]])}
          </select>
        </label>
      </div>
      <div id="taskSchedule" class="task-fields">
        <label>${tr('tasks.repeat')}<select id="taskRepeatInput">${options(repeat)}</select></label>
        <label>${tr('tasks.time')}<input id="taskTimeInput" type="time" value="09:00" required></label>
        <label><span id="taskExprLabel"></span><input id="taskScheduleInput"></label>
        <label>${tr('tasks.zone')}
          <input id="taskTzInput" value="${esc(zone)}" list="taskZones" placeholder="${tr('tasks.hostZone')}">
          <datalist id="taskZones">${['Asia/Shanghai', 'Asia/Tokyo', 'Europe/London', 'America/New_York', 'America/Los_Angeles', 'UTC'].map(z => `<option value="${z}"></option>`).join('')}</datalist>
        </label>
      </div>
      <div class="task-note" role="status">${icon('routine')}<div><strong id="taskPreviewLabel"></strong><p id="taskPreview"></p></div></div>
      <div role="alert" class="tasks-error" id="tasksFormErr"></div>
      <div class="tasks-form-actions"><small>${tr('tasks.draftHelp')}</small>
        ${button('tasksCancelCreate', tr('tasks.cancel'))}
        <button type="submit" class="view-act">${tr('tasks.save')}</button>
      </div>
    </fieldset>`;
    form.onsubmit = saveDraft;
    form.oninput = event => {
      form.querySelector('#tasksFormErr').textContent = '';
      if (event.target.id === 'taskRepeatInput') showFields(form.dataset.kind);
      else if (event.target.closest('#taskWatch, #taskSchedule')) updateSchedulePreview();
    };
    showFields(kinds[0]);
  }

  function showFields(kind) {
    const routine = kind === 'routine';
    const watcher = kind === 'watcher';
    if (kind !== form.dataset.kind) {
      const expr = form.querySelector('#taskScheduleInput');
      if (form.dataset.kind) expr.dataset[form.dataset.kind] = expr.value;
      expr.value = expr.dataset[kind] || '';
    }
    form.dataset.kind = kind;
    for (const btn of form.querySelectorAll('[data-task-kind]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.taskKind === kind));
    }
    const show = (selector, visible) => {
      const control = form.querySelector(selector);
      control.closest('label').hidden = !visible;
      control.disabled = !visible;
    };
    show('#taskMilestonesInput', kind === 'goal');
    form.querySelector('#taskWatch').hidden = !watcher;
    show('#taskUrlInput', watcher);
    show('#taskIntervalInput', watcher);
    const custom = !routine || value('#taskRepeatInput') === 'custom';
    form.querySelector('#taskSchedule').hidden = watcher;
    show('#taskRepeatInput', routine);
    show('#taskTimeInput', routine && !custom);
    show('#taskScheduleInput', !watcher && custom);
    show('#taskTzInput', !watcher);
    form.querySelector('#taskScheduleInput').required = routine;
    form.querySelector('#taskScheduleInput').placeholder = kind === 'oneoff'
      ? 'at:2030-01-01T09:00:00Z' : 'weekdays:09:00 / every:1h';
    form.querySelector('#taskExprLabel').textContent = routine ?
      tr('tasks.repeating') : tr('tasks.optionalSchedule');
    form.querySelector('#tasksFormErr').textContent = '';
    updateSchedulePreview();
  }

  const value = selector => form.querySelector(selector).value.trim();
  function scheduleForForm() {
    const kind = form.dataset.kind;
    if (kind === 'watcher') return;
    const repeat = value('#taskRepeatInput');
    let expr = value('#taskScheduleInput');
    if (kind === 'routine' && repeat !== 'custom') {
      const time = value('#taskTimeInput');
      if (!time) return;
      expr = repeat + (repeat.startsWith('weekly:') ? '@' : ':') + time;
    }
    if (!expr) return;
    const tz = value('#taskTzInput');
    return tz ? { expr, tz } : { expr };
  }

  function previewText(data) {
    return data.dueNow ? tr('tasks.dueNow')
      : formatTime(data.nextRunAt, data.timeZone) + ' · ' + data.timeZone;
  }
  function scheduleKindError(kind, schedule) {
    const once = schedule && /^at:/i.test(schedule.expr);
    if (kind === 'routine' && (!schedule || once)) return tr('tasks.mustRepeat');
    if (kind === 'oneoff' && schedule && !once) return tr('tasks.onceOnly');
    return '';
  }
  function updateSchedulePreview() {
    clearTimeout(previewTimer);
    previewRejected = false;
    const generation = ++previewGeneration;
    const target = form.querySelector('#taskPreview');
    const label = form.querySelector('#taskPreviewLabel');
    const schedule = scheduleForForm();
    const { kind } = form.dataset;
    label.textContent = schedule ? tr('tasks.estimate') : tr('tasks.how');
    if (!schedule) {
      target.textContent = kind === 'watcher'
        ? tr('tasks.checksOnEnable')
        : kind === 'routine' ? tr('tasks.pickSchedule')
        : tr('tasks.queuedOnEnable');
      return;
    }
    const problem = scheduleKindError(kind, schedule);
    if (problem) {
      target.textContent = problem;
      return;
    }
    target.textContent = tr('tasks.calculating');
    previewTimer = setTimeout(async () => {
      const { data, ok, status } = await request('/api/tasks/schedule-preview', 'POST', schedule);
      if (generation !== previewGeneration || !target.isConnected) return;
      // Only a validation rejection rules out saving. Create also validates
      // the schedule if the preview is pending or the network failed.
      previewRejected = status === 400;
      target.textContent = ok && Number.isFinite(data?.nextRunAt) ? previewText(data) : tr('tasks.previewError');
    }, 180);
  }

  function draftBody() {
    const kind = form.dataset.kind;
    const title = value('#taskTitleInput');
    const instruction = value('#taskInstructionInput');
    if (!title || !instruction) throw new Error(tr('tasks.required'));
    const body = { title, kind, instruction };
    const schedule = scheduleForForm();
    const problem = scheduleKindError(kind, schedule);
    if (problem) throw new Error(problem);
    if (previewRejected) throw new Error(tr('tasks.previewError'));
    if (schedule) body.schedule = schedule;
    if (kind === 'watcher') {
      const url = new URL(value('#taskUrlInput'));
      if (url.username || url.password || !['http:', 'https:'].includes(url.protocol)) {
        throw new Error(tr('tasks.invalidUrl'));
      }
      body.trigger = { kind: 'web', url: url.href, mode: 'changed', every: value('#taskIntervalInput'), onHit: 'run' };
    }
    if (kind === 'goal') {
      const milestones = value('#taskMilestonesInput').split('\n').map(line => line.trim()).filter(Boolean);
      if (milestones.length > 50 || milestones.some(title => title.length > 200)) {
        throw new Error(tr('tasks.milestonesLimit'));
      }
      if (milestones.length) body.goalMilestones = milestones.map((title, i) => ({ id: 'm' + (i + 1), title, done: false }));
    }
    return body;
  }

  function saveDraft(event) {
    event.preventDefault();
    if (!canWrite()) return;
    try { void mutate('create', draftBody()); }
    catch (error) { form.querySelector('#tasksFormErr').textContent = error.message; }
  }

  // ── Listing and details ─────────────────────────────────────────────
  function render() {
    const oldScroll = find('.tasks-scroll')?.scrollTop ?? 0;
    const cap = state.cap;
    const unavailable = cap && cap.tasks.status !== 'available';
    const names = kindNames();
    const kinds = supportedKinds();
    const visible = state.tasks.filter(task => state.filter === 'all' || task.kind === state.filter);
    const task = selected();
    const title = tr('tasks.title');
    const back = form ? title : tr('tasks.dashboard');
    const newTask = tr('tasks.new');
    const retry = tr('tasks.retry');
    let content = '';
    if (state.uncertain) {
      content += `<div class="task-feedback caution" role="alert">
        <span>${esc(state.writeError)} ${tr('tasks.verifyFirst')}</span>
        ${button('tasksRecheck', tr('tasks.checkStatus'), 'btn-secondary', state.loading)}
      </div>`;
    } else if (state.writeError) {
      content += `<div class="task-feedback caution" role="alert">${esc(state.writeError)}</div>`;
    }
    if (state.notice) content += `<div class="task-feedback" role="status">${esc(state.notice)}</div>`;
    if (state.listError) {
      content += `<div class="task-feedback caution" role="alert">
        ${tr('tasks.listError')}
        ${state.uncertain ? '' : button('tasksRetry', retry)}</div>`;
    } else if (state.loading && !state.tasks.length) {
      content += `<div role="status" class="view-empty">${tr('tasks.loading')}</div>`;
    } else if (unavailable) {
      content += emptyState(tr('tasks.disabled'), cap.tasks.reason || '', 'tasksUnavailable');
    }
    if (!unavailable && !form && cap && (state.tasks.length || (!state.listError && !state.loading))) {
      if (missing() && !state.loading && !state.listError) {
        content += `<div id="taskNotFound" role="alert" class="task-feedback caution">
          ${tr('tasks.notFound')}</div>`;
      }
      if (state.tasks.length) {
        content += `<div class="tasks-filters" role="group" aria-label="${tr('tasks.filter')}">
          ${['all', ...kinds].map(k => `<button type="button" class="tasks-filter" data-task-filter="${k}"
            aria-pressed="${state.filter === k}">${names[k]}</button>`).join('')}</div>`;
      }
      if (visible.length) {
        content += `<div class="tasks-layout"><div class="tasks-list">${visible.map(item =>
          `<button type="button" aria-pressed="${item.id === state.selectedId}" class="task-card${item.id === state.selectedId ? ' selected' : ''}" data-task-select="${esc(item.id)}">
            ${icon(item.kind)}<span><strong>${esc(item.title)}</strong>
            <small>${esc(names[item.kind])} · ${esc(status(item.state))}</small></span></button>`
        ).join('')}</div>
        <section class="tasks-detail" id="tasksDetailPane">
          ${task ? renderDetail(task) : `<div class="view-empty">${tr('tasks.selectTask')}</div>`}
        </section></div>`;
      } else if (!missing()) {
        content += state.filter === 'all'
          ? emptyState(tr('tasks.noTasks'), tr('tasks.createHint'))
          : `<div class="view-empty">${tr('tasks.noMatches')}</div>`;
      }
    }
    root.innerHTML = `<div class="view-head">
        <div><button class="tasks-back" id="tasksBack" type="button" ${state.busy ? 'disabled' : ''}>‹ ${back}</button>
          <h2>${form ? newTask : title}</h2></div>
        <div class="tasks-head-actions">
          ${cap ? `<span class="tasks-loc-pill">${cap.location === 'cloud' ? 'Cloud' : tr('tasks.mac')}</span>` : ''}
          ${form ? '' : button('tasksRefresh', tr('tasks.refresh'), 'btn-secondary', state.loading || state.busy)}
          ${!form && !unavailable && kinds.length ? button('tasksNewToggle', '+ ' + newTask, 'view-act', !canWrite()) : ''}
        </div>
      </div>
      <div class="view-scroll tasks-scroll"><div class="tasks-inner${form ? ' creating' : ''}">${content}</div></div>`;
    if (form && !unavailable) {
      form.querySelector('fieldset').disabled = !canWrite();
      find('.tasks-inner').append(form);
    }
    find('.tasks-scroll').scrollTop = oldScroll;
    if (!form && task) {
      renderRuns();
      const card = find('.task-card.selected');
      if (card && root.classList.contains('active')) card.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }

  function emptyState(title, copy, id = 'tasksEmpty') {
    return `<div class="lisa-empty-state" id="${id}"><img src="/assets/visuals/soft-ink-v1/stickers/lisa-make-a-plan.png" alt="">
      <h3>${title}</h3><p>${esc(copy)}</p></div>`;
  }
  function scheduleSummary(task) {
    const spec = task.schedule;
    let summary = spec ? spec.expr + ' (' + (spec.tz || tr('tasks.hostZone')) + ')' : kindNames()[task.kind];
    if (task.kind === 'routine' && spec) {
      const daily = /^(weekdays|daily):(\d{1,2}:\d\d)$/.exec(spec.expr);
      const weekly = /^weekly:(mon|tue|wed|thu|fri|sat|sun)@(\d{1,2}:\d\d)$/.exec(spec.expr);
      const match = daily || weekly;
      if (match) {
        const repeat = tr((weekly ? 'tasks.weekly.' : 'tasks.') + match[1]);
        summary = repeat + ' ' + match[2] + ' · ' + (spec.tz || tr('tasks.hostZone'));
      }
    }
    if (task.trigger) {
      const interval = { 'every:30m': 'minutes30', 'every:1h': 'hour', 'every:6h': 'hours6', 'every:1d': 'day' }[task.trigger.every];
      summary = [task.trigger.url || task.trigger.kind, interval ? tr('tasks.' + interval) : task.trigger.every].filter(Boolean).join(' · ');
    }
    let next = '';
    if (task.nextRunAt) {
      next = (task.trigger ? tr('tasks.nextCheck') : tr('tasks.nextRun')) + ' · ' +
        formatTime(task.nextRunAt, spec?.tz) + (spec?.tz ? ' · ' + spec.tz : '');
    } else if (task.state === 'draft') {
      next = task.trigger ? tr('tasks.checkOnEnable') : spec
        ? tr('tasks.scheduledOnEnable')
        : tr('tasks.queuedOnEnable');
    } else if (task.state === 'paused') {
      next = tr('tasks.pausedRuns') + (task.pausedReason || '');
    }
    return `<div class="task-note">${icon('routine')}<div><strong>${esc(summary)}</strong>
      ${next ? `<p>${esc(next)}</p>` : ''}</div></div>`;
  }
  function renderDetail(task) {
    const action = (key, label, cls = 'btn-secondary') =>
      `<button type="button" class="${cls}" data-task-action="${key}" data-task-id="${esc(task.id)}" ${canWrite() ? '' : 'disabled'}>${label}</button>`;
    const host = task.host === 'cloud' ? 'Cloud' : task.host === 'home'
      ? tr('tasks.homeMac') : state.cap.location === 'cloud' ? 'Cloud' : tr('tasks.mac');
    const toggle = task.enabled ? tr('tasks.pause') : tr('tasks.enable');
    const running = task.activeRunId || task.state === 'queued';
    const run = running ? action('cancel', tr('tasks.stop')) :
      action('run', tr('tasks.run'), task.enabled ? 'view-act' : 'btn-secondary');
    const activate = action('toggle', toggle, task.enabled ? 'btn-secondary' : 'view-act');
    const milestones = Array.isArray(task.goalMilestones) && task.goalMilestones.length
      ? `<div class="task-section"><h4>${tr('tasks.milestones')}</h4><ul class="goal-milestones">
          ${task.goalMilestones.map(ms => `<li class="goal-milestone${ms.done ? ' done' : ''}">
            <span class="gm-check">${ms.done ? '✓' : '○'}</span><div>${esc(ms.title)}
            ${ms.evidence ? `<p>${esc(ms.evidence)}</p>` : ''}</div></li>`).join('')}</ul></div>`
      : '';
    return `<div class="task-detail-head">
        <div><small>${esc(host)} · ${esc(kindNames()[task.kind])}</small><h3>${esc(task.title)}</h3></div>
        <span class="task-state-badge state-${esc(task.state)}">${esc(status(task.state))}</span>
      </div>
      <p class="task-instruction">${esc(task.instruction)}</p>
      ${milestones}${scheduleSummary(task)}
      <div class="task-detail-actions">${task.enabled ? run + activate : activate + run}
        ${action('delete', tr('tasks.delete'))}</div>
      ${!task.enabled ? `<small>${tr('tasks.noPreapproval')}</small>` : ''}
      ${task.lastSummary ? `<div class="task-section"><h4>${tr('tasks.summary')}</h4><p>${esc(task.lastSummary)}</p></div>` : ''}
      <div class="task-section"><h4>${tr('tasks.runs')}</h4><div id="taskRuns" aria-live="polite"></div></div>`;
  }

  function validArtifact(art, run) {
    if (!art || typeof art.id !== 'string' || !art.id || ['.', '..'].includes(art.id)) return false;
    const expected = taskPath(state.selectedId) + '/runs/' + encodeURIComponent(run.id) + '/artifacts/' + encodeURIComponent(art.id);
    return art.previewUrl === expected && art.downloadUrl === expected + '?download=1';
  }
  function download(art) {
    return `<a class="btn-secondary" href="${esc(art.downloadUrl)}" download>${tr('tasks.download')}</a>`;
  }
  function renderRuns() {
    const target = find('#taskRuns');
    if (!target) return;
    if (state.runsError) {
      target.innerHTML = `<div class="task-feedback caution" role="alert">
        <span>${tr('tasks.runsError')}<small>${tr('tasks.detailsAvailable')}</small></span>
        ${button('taskRetryRuns', tr('tasks.retry'))}</div>`;
    } else if (!state.runs) {
      target.textContent = tr('tasks.loadingRuns');
    } else if (!state.runs.length) {
      target.textContent = tr('tasks.noRuns');
    } else {
      target.innerHTML = state.runs.map(run => {
        const artifacts = Array.isArray(run.artifacts) ? run.artifacts.filter(art => validArtifact(art, run)) : [];
        return `<div class="task-run-item">
            <div class="task-run-meta"><strong class="state-${esc(run.state)}">${esc(status(run.state))}</strong>
              ${esc(formatTime(run.startedAt, undefined))}</div>
            ${run.error ? `<p class="tasks-error">${esc(run.error)}</p>` : ''}
            ${run.summary ? `<p>${esc(run.summary)}</p>` : ''}
            ${artifacts.map(art => `<div class="task-artifact-row">
              ${icon('file')}<span>${esc(art.title || art.filename || art.id)}</span>
              <button type="button" class="btn-secondary" data-art-run="${esc(run.id)}" data-art-id="${esc(art.id)}">${tr('tasks.preview')}</button>
              ${download(art)}</div>`).join('')}</div>`;
      }).join('');
    }
  }

  // Native dialogs keep Escape, focus containment and focus return consistent
  // in the browser and WKWebView. No write can start from a dismissed dialog.
  function openDialog(id, title, body) {
    const modal = document.createElement('dialog');
    dialog = modal;
    modal.id = id;
    modal.className = 'task-dialog';
    modal.setAttribute('aria-labelledby', 'taskDialogHeading');
    modal.innerHTML = `<h3 id="taskDialogHeading">${esc(title)}</h3>${body}`;
    document.body.append(modal);
    modal.onclose = () => {
      modal.remove();
      if (dialog !== modal) return;
      dialog = null;
      if (needsRefresh && !state.uncertain) void refresh();
    };
    modal.showModal();
    return modal;
  }
  async function openPreview(art) {
    const modal = openDialog('tasksPreviewModal', art.title || art.filename || art.id,
      `<div class="tasks-preview-body" role="status">${tr('tasks.loadingPreview')}</div>
        <div class="tasks-dialog-footer">${button('tasksPreviewClose', tr('tasks.backRuns'))}${download(art)}</div>`);
    modal.querySelector('button').onclick = () => modal.close();
    const target = modal.querySelector('.tasks-preview-body');
    const abort = new AbortController();
    modal.addEventListener('close', () => abort.abort());
    try {
      const response = await fetch(art.previewUrl, { signal: abort.signal, cache: 'no-store' });
      if (!response.ok) throw new Error();
      if (art.kind === 'link') {
        const url = new URL((await response.json()).url);
        if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error();
        const link = document.createElement('a');
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.href = link.textContent = url.href;
        target.replaceChildren(link);
      } else if (/^(text\/|application\/json)/i.test(response.headers.get('content-type') || '')) {
        target.textContent = await response.text();
      } else {
        target.textContent = tr('tasks.binary');
      }
    } catch {
      target.textContent = tr('tasks.previewFailed');
    }
  }
  function confirmDelete(task) {
    const title = tr('tasks.deleteTitle', { title: task.title });
    const modal = openDialog('tasksDeleteModal', title, `<p>${tr('tasks.deleteImpact')}</p>
      <p class="task-feedback caution">${tr('tasks.irreversible')}</p>
      <div class="tasks-dialog-footer">${button('taskKeep', tr('tasks.keep'))}
        ${button('taskRemove', tr('tasks.confirmDelete'), 'btn-secondary')}</div>`);
    modal.querySelector('#taskKeep').onclick = () => modal.close();
    modal.querySelector('#taskRemove').onclick = () => {
      if (!modal.open || !canWrite() || state.selectedId !== task.id) return;
      dialog = null;
      modal.close();
      void mutate('delete', task);
    };
  }

  // ── Writes ─────────────────────────────────────────────────────────
  async function mutate(action, task) {
    if (!canWrite()) return;
    const creating = action === 'create';
    const target = targetGeneration;
    const url = creating ? '/api/tasks' : taskPath(task.id);
    state.busy = true;
    state.writeError = state.notice = '';
    render();
    const result = action === 'delete' ? await request(url, 'DELETE')
      : action === 'toggle' ? await request(url, 'PATCH', { enabled: !task.enabled })
      : creating ? await request(url, 'POST', task)
      : await request(url + '/' + action, 'POST', {});
    state.busy = false;
    if (target !== targetGeneration) { await refresh(); return; }
    const data = result.data;
    const accepted = result.ok && (creating ? !!data?.task?.id :
      action === 'toggle' ? data?.task?.id === task.id && data.task.enabled === !task.enabled :
      data?.ok === true && (action !== 'cancel' || typeof data.cancelled === 'boolean'));
    if (!accepted) {
      // A transport failure, server error, or unreadable success response may
      // follow a committed write. Preserve the last snapshot until a GET wins.
      state.uncertain = result.ok || !result.status || result.status === 408 || result.status >= 500;
      if (state.uncertain) {
        state.writeError = tr('tasks.uncertain');
      } else {
        const message = data?.message || data?.error || tr('tasks.rejected');
        if (form && creating) form.querySelector('#tasksFormErr').textContent = message;
        else state.writeError = message;
      }
      render();
      find('[role="alert"]')?.scrollIntoView({ block: 'nearest' });
      if (!state.uncertain && (needsRefresh || result.status === 404)) void refresh();
      return;
    }
    if (creating) {
      form = null;
      state.filter = 'all';
      state.selectedId = data.task.id;
      state.tasks = [data.task, ...state.tasks];
      resetRuns();
    } else if (action === 'delete') {
      state.tasks = state.tasks.filter(row => row.id !== task.id);
      if (state.selectedId === task.id) { state.selectedId = null; resetRuns(); }
    } else if (data.task?.id === task.id) {
      state.tasks = state.tasks.map(row => row.id === task.id ? data.task : row);
    }
    state.notice = {
      create: tr('tasks.saved'),
      delete: tr('tasks.deleted'),
      toggle: task.enabled
        ? tr('tasks.pausedSuccess')
        : tr('tasks.enabledSuccess'),
      run: tr('tasks.runSuccess'),
      cancel: data.cancelled ? tr('tasks.stopSuccess') : tr('tasks.noActiveRun'),
    }[action];
    await refresh();
    find('.task-feedback')?.scrollIntoView({ block: 'nearest' });
  }

  function click(event) {
    const btn = event.target.closest('button');
    if (!btn || btn.disabled || state.busy) return;
    const { taskKind, taskFilter, taskSelect, taskAction, artId, artRun } = btn.dataset;
    if (btn.id === 'tasksBack' || btn.id === 'tasksCancelCreate') {
      if (!form) { window.lisaShowView('dashboard'); return; }
      form = null;
      clearTimeout(previewTimer);
      state.notice = '';
      void refresh();
    } else if (btn.id === 'tasksNewToggle') {
      state.notice = state.writeError = '';
      setupForm();
      render();
      find('.tasks-scroll').scrollTop = 0;
    } else if (taskKind) {
      showFields(taskKind);
    } else if (['tasksRefresh', 'tasksRetry', 'tasksRecheck'].includes(btn.id)) {
      void refresh();
    } else if (taskFilter) {
      state.filter = taskFilter;
      if (taskFilter !== 'all' && selected()?.kind !== taskFilter) {
        state.selectedId = null;
        resetRuns();
      }
      render();
    } else if (taskSelect) {
      state.selectedId = taskSelect;
      state.notice = '';
      if (!state.uncertain) state.writeError = '';
      resetRuns();
      render();
      void loadRunsFor(taskSelect);
    } else if (btn.id === 'taskRetryRuns') {
      void loadRunsFor(state.selectedId);
    } else if (taskAction && canWrite() && btn.dataset.taskId === state.selectedId) {
      if (taskAction === 'delete') confirmDelete(selected());
      else if (['toggle', 'run', 'cancel'].includes(taskAction)) void mutate(taskAction, selected());
    } else if (artId) {
      const run = state.runs?.find(item => item.id === artRun);
      const art = run?.artifacts?.find(item => item.id === artId);
      if (art && validArtifact(art, run)) void openPreview(art);
    }
  }

  function mount(element) {
    root = element;
    root.addEventListener('click', click);
    void refresh();
  }
  window.LisaTasks = {
    mount,
    refresh,
    onEvent(event) {
      // SSE should never replace a partly filled form, interrupt a dialog,
      // replay a failed action, or discard a result still being reconciled.
      if (!root || state.uncertain || !['task_updated', 'task_deleted', 'task_run_started',
        'task_run_finished', 'task_result'].includes(event?.type)) return;
      void refresh();
    },
  };
})();
