(() => {
  const M = window.DeliveryModel;
  const key = 'delivery-lab-ministry-v1';
  const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const date = iso => dateFormat.format(new Date(iso + 'T00:00:00Z'));
  const cycle = month => month === 0 ? date(M.kickoff) : date(M.reviewDate(month));
  const amount = M.money;
  const labels = { dashboard: ['▦', 'Dashboard'], planning: ['▤', 'Planning'], reports: ['▧', 'Reports'], messages: ['✉', 'Messages'], runs: ['◷', 'Past runs'], intro: ['ⓘ', 'Project introduction'] };
  let stored;
  try { stored = JSON.parse(localStorage.getItem(key)); } catch { stored = null; }
  let state = stored?.state ?? M.start();
  let actions = stored?.actions ?? { ...M.defaults };
  let runs = stored?.runs ?? [];
  let page = 'dashboard';
  let toastTimer;
  let storageUnavailable = false;
  const main = document.querySelector('#main');
  const nav = document.querySelector('#nav');
  const dialog = document.querySelector('#new-run');
  const scenarioSelect = document.querySelector('#scenario');

  function toast(text) {
    const feedback = document.querySelector('#feedback');
    feedback.textContent = text;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { feedback.textContent = ''; }, 5000);
  }
  function save() {
    try { localStorage.setItem(key, JSON.stringify({ state, actions, runs })); }
    catch { storageUnavailable = true; }
  }
  const btn = (label, action, style = 'secondary', extra = '') => `<button class="${style}" data-action="${action}" ${extra}>${label}</button>`;
  const badge = (label, tone = '') => `<span class="badge ${tone}">${label}</span>`;
  const severity = level => level === 'High' ? 'bad' : level === 'Moderate' ? 'warn' : 'good';
  const heading = (name, sub, buttons = '') => `<section class="hero"><div><p class="eyebrow">MINISTRY DIGITAL SERVICES</p><h1>${name}</h1><p class="muted">${sub}</p></div><div class="toolbar">${buttons}</div></section>`;
  const metric = (name, value, note) => `<article class="metric"><p class="metric-label">${name}</p><div class="metric-value">${value}</div><p class="muted small">${note}</p></article>`;
  const sumFees = items => items.reduce((sum, item) => sum + item.fee, 0);
  const monthText = s => s.month ? `Month ${s.month}` : 'Kick-off';
  const late = (d, s = state) => d.accepted === null ? M.scheduleDue(d) <= s.month : d.accepted > M.scheduleDue(d);
  const status = d => badge(M.phases[d.stage], d.stage === 5 || d.stage === 2 ? 'good' : d.stage > 0 ? 'warn' : late(d) ? 'bad' : '');
  const moneyAction = d => {
    if (M.finished(state)) return '';
    if (d.stage === 2) return btn('Prepare invoice', 'invoice', 'quiet', `data-id="${d.id}"`);
    if (d.stage === 3) return btn('Authorize payment', 'authorize', 'quiet', `data-id="${d.id}"`);
    return d.stage === 4 ? 'Finance queue' : '—';
  };
  function deliverables(detail = false) {
    const rows = state.items.map(d => `<tr><td><strong>${d.name}</strong><small class="muted">${d.id} · ${d.type}${detail ? ' · ' + d.evidence : ''}</small></td>
      <td class="nowrap">${cycle(M.scheduleDue(d))}${d.extension ? `<small class="muted">Original ${cycle(d.due)}</small>` : ''}${late(d) ? `<small>${badge(d.accepted === null ? 'Overdue' : 'Validated late', 'bad')}</small>` : ''}</td>
      <td>${status(d)}</td><td class="nowrap">${amount(d.fee)}</td>
      <td>${detail ? (d.accepted === null ? '—' : cycle(d.accepted)) : moneyAction(d)}</td></tr>`).join('');
    return `<div class="table-scroll"><table><thead><tr><th>Deliverable</th><th>Contract due</th><th>Status</th><th>Milestone fee</th><th>${detail ? 'Validated on' : 'Payment action'}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }
  function calendar() {
    if (M.finished(state)) return '<p class="muted">This run has ended.</p>';
    const month = state.month + 1;
    const dates = M.meetingDates(month);
    return `<div class="stack">${dates.map((iso, i) => {
      const planned = actions.meetings === 2 || (actions.meetings > 0 && i === 0);
      return `<div class="line-item"><p><strong>${date(iso)}</strong> · Technical meeting</p><span class="small muted">Contractor + beneficiary</span> ${badge(planned ? 'Planned' : actions.meetings === 3 ? 'To postpone' : 'At risk', planned ? '' : 'warn')}</div>`;
    }).join('')}
      <div class="line-item"><p><strong>${cycle(month)}</strong> · Monthly follow-up</p><span class="small muted">Contractor, beneficiary + fiduciary PM</span></div></div>`;
  }
  function risks() {
    const items = [];
    for (const d of state.items) {
      if (!M.accepted(d) && late(d)) items.push([d.name + ' is overdue', 'Key lead expert', 'Agree on a recovery date and confirm the acceptance evidence.']);
      else if (d.stage === 1) items.push([d.name + ' awaits review', 'Beneficiary focal point', 'Confirm written validation or send a list of corrections.']);
      else if (d.stage === 3) items.push([d.name + ' awaits authorization', 'Contractor project manager', 'Review the invoice and written validation, then authorize payment.']);
      else if (d.stage === 4) items.push([d.name + ' awaits payment', 'Fiduciary finance team', 'Confirm processing and the expected release date.']);
      else if (d.stage === 2) items.push([d.name + ' is ready to invoice', 'Contractor contracts team', 'Prepare the invoice using the validation record.']);
    }
    if (state.fatigue >= 45) items.unshift(['Fatigue threatens quality', 'Key lead expert', 'Review workload and protect technical review time.']);
    if (state.usableExperts < state.activeExperts) items.unshift(['Key expert unavailable', 'Contractor project manager', 'Confirm coverage and staged recovery with the key lead expert.']);
    if (state.pending !== null) items.push(['Addendum decision pending', 'Ministry director and fiduciary PM', 'Review the proposal and confirm the decision in writing.']);
    if (!items.length && !M.finished(state)) items.push(['Confirm acceptance evidence early', 'Key lead expert and beneficiary focal point', 'Agree on the evidence at the next technical meeting.']);
    return items;
  }
  function riskList(limit = Infinity) {
    const list = risks().slice(0, limit);
    if (!list.length) return '<p class="muted">No open risks or follow-up actions.</p>';
    return `<div class="stack">${list.map(([title, owner, next]) => `<div class="line-item"><p><strong>${title}</strong></p><p class="small muted">${next}</p><span class="small">${owner}${M.finished(state) ? '' : ' · By ' + cycle(state.month + 1)}</span></div>`).join('')}</div>`;
  }
  function chart() {
    return `<section class="panel"><div class="panel-head"><div><h2>Delivery and cash</h2><p class="muted small">Share of approved contract value</p></div>${badge(M.scenarios[state.scenario].name)}</div>
    <canvas class="trend" id="trend" aria-label="Validated and paid percentage by simulation month" role="img"></canvas><div class="legend"><span><i class="swatch"></i>Validated</span><span><i class="swatch cash"></i>Cash received</span><span><i class="swatch projected"></i>Under current plan</span></div></section>`;
  }
  function dashboard() {
    const completed = state.items.filter(M.accepted).length;
    const overdue = state.items.filter(d => !M.accepted(d) && late(d)).length;
    const invoiced = sumFees(state.items.filter(d => d.stage >= 3));
    return heading('Project dashboard', `${monthText(state)} · ${cycle(state.month)}${M.finished(state) ? ' · Run ended' : ' · Next review ' + cycle(state.month + 1)}`, btn('New scenario', 'new') + btn('Plan next month', 'planning', 'primary')) +
      `<div class="metrics">${metric('Deliverables validated', `${completed} of ${state.items.length}`, overdue ? `${overdue} overdue` : 'Across all contract milestones')}${metric('Invoices prepared', amount(invoiced), `${amount(sumFees(state.items.filter(d => d.stage === 3 || d.stage === 4)))} awaiting payment`)}${metric('Cash received', amount(M.receipts(state)), `of ${amount(M.total(state))} approved value`)}${metric('Key experts available', `${state.usableExperts} of ${state.activeExperts}`, `${state.desiredExperts} planned · ${state.fatigue}% fatigue`)}</div>
      <div class="split">${chart()}<section class="panel"><div class="panel-head"><div><h2>Meeting calendar</h2><p class="muted small">Contract signed ${date(M.signature)}<br>Kick-off held ${date(M.kickoff)}</p></div></div>${calendar()}</section></div>
      <section class="panel"><div class="panel-head"><div><h2>Contract deliverables</h2><p class="muted small">Payment follows written beneficiary validation and PM authorization.</p></div>${badge(M.risk(state) + ' risk', severity(M.risk(state)))}</div>${deliverables()}</section>
      <div class="split"><section class="panel"><div class="panel-head"><h2>Risks and next actions</h2>${btn('View reports', 'reports', 'quiet')}</div>${riskList(3)}</section><section class="panel"><div class="panel-head"><h2>Latest message</h2>${btn('Open inbox', 'messages', 'quiet')}</div><h3>${state.messages[0].subject}</h3><p class="small muted">${state.messages[0].from}</p><p>${state.messages[0].body}</p></section></div>`;
  }
  const field = (id, label, help, options) => `<div class="field"><label for="${id}">${label}</label><select id="${id}" name="${id}">${options.map(([value, name]) => `<option value="${value}" ${String(actions[id]) === String(value) ? 'selected' : ''}>${name}</option>`).join('')}</select><small>${help}</small></div>`;
  const check = (id, label) => `<label class="check"><input type="checkbox" name="${id}" ${actions[id] ? 'checked' : ''}> ${label}</label>`;
  function forecastPanel() {
    const planned = M.forecast(state, actions);
    const controlled = M.forecast(state, { ...actions, pressure: 0, meetings: 2 });
    const high = M.forecast(state, { ...actions, pressure: 2, meetings: 0 });
    const outcomes = [['Your plan', planned], ['Controlled pressure, all meetings', controlled], ['High pressure, missed meetings', high]];
    return `<section class="panel"><h2>Three-month forecast</h2><p class="muted small">Assumes prompt invoicing and authorization, with the selected decisions repeated. An addendum is proposed only in the first month.</p><div class="table-scroll"><table><thead><tr><th>Response</th><th>Validated</th><th>Cash received</th><th>Fatigue</th><th>New rework</th></tr></thead><tbody>${outcomes.map(([label, s]) => `<tr><td>${label}</td><td>${s.items.filter(M.accepted).length}/${s.items.length}</td><td>${amount(M.receipts(s))}</td><td>${s.fatigue}%</td><td>${s.rework - state.rework} units</td></tr>`).join('')}</tbody></table></div></section>`;
  }
  function addenda() {
    if (!state.addenda.length) return '<p class="muted">No contract changes proposed.</p>';
    return `<div class="stack">${state.addenda.map(a => `<div class="line-item"><p><strong>${a.id} · ${a.type === 'scope' ? 'No-cost scope reduction' : 'Funded recovery addendum'}</strong> ${badge(a.status, a.status === 'Signed' ? 'good' : 'warn')}</p><p class="small muted">Proposed ${cycle(a.proposed)}${a.signed ? ' · Signed ' + cycle(a.signed) : ''}</p>${a.detail ? `<p>${a.detail}</p>` : ''}</div>`).join('')}</div>`;
  }
  function planning() {
    const locked = M.finished(state);
    const target = M.changeTarget(state);
    const addendumOptions = [['none', 'No new proposal']];
    if (target && state.pending === null) addendumOptions.push(['scope', 'No-cost scope reduction'], ['funded', 'Funded recovery and schedule extension']);
    return heading('Monthly planning', locked ? 'This run has ended.' : `Decisions for month ${state.month + 1} · Review on ${cycle(state.month + 1)}`, btn('New scenario', 'new')) +
      (locked ? '' : `<div class="split"><section class="panel"><h2>Decisions for the next month</h2><form id="decisions"><div class="form-grid">
      ${field('experts', 'Planned key experts', 'Staffing changes take one month to take effect.', [2, 3, 4, 5, 6].map(n => [n, n + ' key experts']))}
      ${field('pressure', 'Schedule pressure', 'Higher pressure raises fatigue and the risk of rework.', [[0, 'Controlled'], [1, 'Elevated'], [2, 'High']])}
      ${field('meetings', 'Technical meeting coverage', 'Postponed agenda items move to the next scheduled session.', [[2, 'Protect all scheduled meetings'], [3, 'Hold the first and postpone the rest'], [1, 'Hold only the first meeting'], [0, 'Miss all technical meetings']])}
      ${field('addendum', 'Contract addendum', target && state.pending === null ? `First eligible deliverable is ${target.name}. Changes take effect after approval.` : 'No new proposal is available this month.', addendumOptions)}
      ${check('escalation', 'Escalate review or contract blockers to the ministry director')}
      ${check('finance', 'Follow up with the fiduciary team about authorized payments')}
      </div><div class="toolbar planning-bottom">${btn('Advance one month', 'advance', 'primary', 'type="button"')}</div></form></section>
      <section class="panel"><h2>Upcoming meetings</h2>${calendar()}</section></div><div id="forecast">${forecastPanel()}</div>`) +
      `<section class="panel"><h2>Contract schedule and acceptance criteria</h2>${deliverables(true)}</section><section class="panel"><h2>Addendum register</h2><p class="muted small">Original value ${amount(300000)} · Approved value ${amount(M.total(state))}</p>${addenda()}</section>`;
  }
  const kickMinutes = 'The fiduciary project manager, contractor team and ministry beneficiary team introduced their leads. They confirmed four key experts, the inception report, the validation and payment process, and both recurring meeting schedules.';
  function reports() {
    return heading('Reports', 'Meeting outcomes, contract evidence, risk and payment history.') +
      `<section class="panel"><h2>Kick-off minutes</h2><p class="small muted">${date(M.kickoff)} · Facilitated by the fiduciary project manager</p><p>${kickMinutes}</p><p><strong>First action:</strong> The key lead expert shares the inception draft with the focal point by ${date(M.meetingDates(1)[0])}.</p></section>
      <section class="panel"><h2>Risk and action register</h2>${riskList()}</section>
      <section class="panel messages"><h2>Monthly progress reports</h2><p class="muted small">Monthly follow-up records are for oversight. Contract milestones carry the fees shown below.</p>${state.reports.length ? state.reports.map((r, i) => `<details ${i === 0 ? 'open' : ''}><summary>Month ${r.month} · ${cycle(r.month)} · ${badge(r.risk + ' risk', severity(r.risk))}</summary><p>${r.actions}</p><p>${r.decisions}</p><p>Contractor cost ${amount(r.cost)} · Cash received ${amount(r.paid)}</p><p>${r.meetings.map(m => `${date(m.date)} · ${m.status}`).join('<br>')}</p><p>${r.meetingOutcome ?? ''}</p></details>`).join('') : '<p class="muted">The first report is generated after the first monthly follow-up.</p>'}</section>
      <section class="panel"><h2>Validation and payment history</h2><div class="table-scroll"><table><thead><tr><th>Deliverable</th><th>Submitted</th><th>Written validation</th><th>Invoiced</th><th>Authorized</th><th>Paid</th></tr></thead><tbody>${state.items.map(d => `<tr><td><strong>${d.name}</strong><small class="muted">${amount(d.fee)} · ${d.evidence}</small></td>${['submitted', 'accepted', 'invoiced', 'authorized', 'paid'].map(k => `<td class="nowrap">${d[k] == null ? '—' : cycle(d[k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`;
  }
  function messages() {
    return heading('Messages', 'Simulated project correspondence from the contractor, ministry, and fiduciary team.') +
      `<section class="panel messages">${state.messages.map((m, i) => `<details ${i === 0 ? 'open' : ''}><summary>${m.subject}<span class="small muted"> · ${m.from} · ${cycle(m.month)}</span></summary><p>${m.body}</p></details>`).join('')}</section>`;
  }
  function pastRuns() {
    const all = [{ state, current: true }, ...runs];
    return heading('Past runs', 'Compare live and archived scenarios.', btn('New scenario', 'new', 'primary')) +
      `<section class="panel"><div class="table-scroll"><table><thead><tr><th>Run</th><th>On-time validation</th><th>Final validation</th><th>Rework</th><th>Signed changes</th><th>Cost</th><th>Cash received</th></tr></thead><tbody>${all.map(({ state: s, current }) => `<tr><td><strong>${M.scenarios[s.scenario].name}</strong><small class="muted">${current ? 'Current' : 'Archived'} · ${monthText(s)}</small></td><td>${s.items.filter(d => M.accepted(d) && !late(d, s)).length}/${s.items.length}</td><td>${s.items.every(M.accepted) ? cycle(Math.max(...s.items.map(d => d.accepted))) : 'Pending'}</td><td>${s.rework} units</td><td>${s.addenda.filter(a => a.status === 'Signed').length}</td><td>${amount(s.cost)}</td><td>${amount(M.receipts(s))}</td></tr>`).join('')}</tbody></table></div></section>
      <section class="panel runs"><h2>Archived decision logs</h2>${runs.length ? runs.map(({ state: s }) => `<details><summary>${M.scenarios[s.scenario].name} · ${monthText(s)}</summary>${s.reports.length ? [...s.reports].reverse().map(r => `<p><strong>Month ${r.month}</strong> · ${r.decisions}<br>${r.actions}.</p>`).join('') : '<p>Archived at kick-off.</p>'}</details>`).join('') : '<p class="muted">Starting a new scenario archives your current run here.</p>'}</section>`;
  }
  function intro() {
    return heading('Project introduction', 'A fictional ministry digital services contract.', btn('Open dashboard', 'dashboard', 'primary')) +
      `<section class="panel"><h2>From signature to delivery</h2><p>The ${amount(300000)} contract was signed on <strong>${date(M.signature)}</strong>. The contractual delivery calendar starts at the <strong>${date(M.kickoff)}</strong> kick-off. Final handover is due on <strong>${cycle(M.contract.at(-1).due)}</strong> under the original schedule.</p><p>${kickMinutes}</p><div class="people"><article><h3>Contractor</h3><p>You own the high-level design and monthly oversight. The key lead expert coordinates the specialists, technical work and submissions.</p></article><article><h3>Ministry beneficiary</h3><p>The focal point co-leads technical meetings and validates deliverables in writing. The ministry director handles escalations and contract decisions.</p></article><article><h3>Fiduciary team</h3><p>The fiduciary project manager coordinates contract and financial follow-up. Finance checks the validation, invoice and authorization before payment.</p></article></div></section>
      <section class="panel"><h2>How to run a monthly review</h2><ol><li>Check the meeting calendar, messages and milestone deadlines.</li><li>Prepare invoices for validated deliverables and authorize them for finance.</li><li>Use Planning to set staffing, meeting coverage, pressure and follow-up. Compare the forecasts before advancing.</li><li>Review the new report and act on delays, corrections and payment notices.</li></ol></section>
      <section class="panel"><h2>How the model responds</h2><p>Scheduled work accumulates in a backlog. Each available expert does a share of it. Staffing changes take one month, and sustained pressure raises fatigue and defects. Protecting technical meetings reduces defects and clears more of the review queue. Returned deliverables add work back to the backlog. Written acceptance unlocks invoicing. Authorized invoices clear in a later month.</p><p>The model uses fixed assumptions so runs are comparable. A run ends when all milestones are paid or after 18 months. Progress and archived runs are saved in this browser. All dates, payments and messages are simulated.</p></section>`;
  }
  const views = { dashboard, planning, reports, messages, runs: pastRuns, intro };
  function drawChart() {
    const canvas = document.querySelector('#trend');
    if (!canvas) return;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w < 100 || h < 100) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = w * ratio;
    canvas.height = h * ratio;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(ratio, ratio);
    const horizon = Math.max(M.lastDue(state) + 1, state.month + 1);
    const projection = M.forecast(state, actions, horizon - state.month);
    const x = month => 40 + month * (w - 55) / horizon;
    const y = percentage => 12 + (100 - percentage) * (h - 40) / 100;
    ctx.font = '12px Segoe UI, sans-serif';
    ctx.fillStyle = '#546767';
    ctx.strokeStyle = '#dae6e3';
    for (const n of [0, 25, 50, 75, 100]) {
      ctx.fillText(n + '%', 0, y(n) + 4);
      ctx.beginPath();
      ctx.moveTo(x(0), y(n));
      ctx.lineTo(x(horizon), y(n));
      ctx.stroke();
    }
    for (let m = 0; m <= horizon; m += w < 520 ? 3 : 2) ctx.fillText(m === 0 ? 'Start' : 'M' + m, x(m) - 6, h - 5);
    for (const [fieldName, color] of [['validated', '#087969'], ['paid', '#5074a2']]) {
      const segments = [state.history, projection.history.slice(state.history.length - 1)];
      segments.forEach((points, index) => {
        ctx.beginPath();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = color;
        ctx.setLineDash(index ? [5, 4] : []);
        points.forEach((point, i) => {
          if (i === 0) ctx.moveTo(x(point.month), y(point[fieldName]));
          else ctx.lineTo(x(point.month), y(point[fieldName]));
        });
        ctx.stroke();
        if (index === 0) {
          ctx.fillStyle = color;
          for (const point of points) {
            ctx.beginPath();
            ctx.arc(x(point.month), y(point[fieldName]), 3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      });
    }
    const now = state.history.at(-1);
    canvas.setAttribute('aria-label', `Contract value validated ${now.validated}% and paid ${now.paid}%. Forecast through month ${projection.month}.`);
  }
  function render() {
    nav.innerHTML = Object.entries(labels).map(([id, [icon, name]]) => `<button class="nav-item" data-action="${id}" ${id === page ? 'aria-current="page"' : ''}><span class="nav-icon" aria-hidden="true">${icon}</span>${name}</button>`).join('');
    main.innerHTML = (storageUnavailable ? '<p class="note">This browser cannot save progress. The current run stays available while this page is open.</p>' : '') + views[page]();
    drawChart();
  }
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const action = button.dataset.action;
    if (Object.hasOwn(views, action)) {
      page = action;
      render();
      window.scrollTo(0, 0);
      main.focus();
    } else if (action === 'new') {
      scenarioSelect.value = state.scenario;
      scenarioSelect.dispatchEvent(new Event('change'));
      dialog.showModal();
    } else if (action === 'advance' && !M.finished(state)) {
      M.advance(state, actions);
      actions.addendum = 'none';
      page = 'dashboard';
      save();
      render();
      window.scrollTo(0, 0);
      main.focus();
      toast(`${monthText(state)} reviewed. The monthly report is ready.`);
    } else if (['invoice', 'authorize'].includes(action) && !M.finished(state) && M.transact(state, button.dataset.id, action)) {
      save();
      render();
      const next = [...main.querySelectorAll('[data-id]')].find(candidate => candidate.dataset.id === button.dataset.id);
      (next ?? main).focus();
      toast(action === 'invoice' ? 'Invoice prepared and ready for authorization.' : 'Payment authorized and sent to the finance queue.');
    }
  });
  main.addEventListener('change', event => {
    const input = event.target;
    if (!input.closest('#decisions') || !Object.hasOwn(actions, input.name)) return;
    actions[input.name] = input.type === 'checkbox' ? input.checked : input.name === 'addendum' ? input.value : Number(input.value);
    save();
    document.querySelector('#forecast').innerHTML = forecastPanel();
    const calendarPanel = main.querySelector('.split > .panel:last-child');
    calendarPanel.innerHTML = '<h2>Upcoming meetings</h2>' + calendar();
  });
  scenarioSelect.innerHTML = Object.entries(M.scenarios).map(([id, s]) => `<option value="${id}">${s.name}</option>`).join('');
  scenarioSelect.addEventListener('change', () => {
    document.querySelector('#scenario-detail').textContent = M.scenarios[scenarioSelect.value].description;
  });
  document.querySelector('#cancel-run').addEventListener('click', () => dialog.close());
  document.querySelector('#run-form').addEventListener('submit', event => {
    event.preventDefault();
    runs.unshift({ state, archivedAt: new Date().toISOString() });
    state = M.start(scenarioSelect.value);
    actions = { ...M.defaults };
    page = 'dashboard';
    dialog.close();
    save();
    render();
    window.scrollTo(0, 0);
    main.focus();
    toast('New scenario started. The previous run is in Past runs.');
  });
  window.addEventListener('resize', drawChart);
  render();
})();
