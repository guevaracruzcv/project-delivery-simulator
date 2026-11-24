(function () {
  const contract = [
    { id: 'D01', name: 'Inception report', type: 'Report', due: 1, fee: 45000, units: 32, evidence: 'Approved work plan, governance and baseline schedule' },
    { id: 'D02', name: 'Diagnostic & progress report', type: 'Report', due: 4, fee: 60000, units: 60, evidence: 'Validated baseline, findings and periodic progress update' },
    { id: 'D03', name: 'System design package', type: 'Report', due: 7, fee: 75000, units: 70, evidence: 'Signed functional design and acceptance criteria' },
    { id: 'D04', name: 'Pilot system & test report', type: 'System', due: 10, fee: 67500, units: 83, evidence: 'Working pilot, test results and beneficiary sign-off' },
    { id: 'D05', name: 'Handover & final report', type: 'Report', due: 11, fee: 52500, units: 43, evidence: 'Training, handover records and final acceptance' },
  ];
  const scenarios = {
    baseline: { name: 'Baseline delivery', description: 'Normal staffing, ministry reviews and finance processing.' },
    review: { name: 'Ministry review delay', description: 'Reduced focal point availability during months 3–5. Technical meetings and director escalation can help.' },
    staffing: { name: 'Key expert unavailable', description: 'One key expert is unavailable during months 3–5. Staffing changes take one month to become effective.' },
    finance: { name: 'Fiduciary processing delay', description: 'Payments take two processing months. Finance follow-up can shorten the wait.' },
    combined: { name: 'Combined disruption', description: 'Expert absence, slower validation and longer payment processing overlap.' },
  };
  const defaults = { experts: 4, pressure: 0, meetings: 2, escalation: false, finance: false, addendum: 'none' };
  const signature = '2027-01-06';
  const kickoff = '2027-01-18';
  const day = 86400000;
  const kickoffTime = Date.parse(kickoff);
  const iso = epoch => new Date(epoch).toISOString().slice(0, 10);
  const cycleStart = month => Date.UTC(2027, month - 1, 18);
  const reviewDate = month => iso(cycleStart(month + 1) - day);
  function meetingDates(month) {
    const start = cycleStart(month);
    const end = cycleStart(month + 1);
    const cadence = 14 * day;
    const first = Math.max(1, Math.ceil((start - kickoffTime) / cadence));
    const dates = [];
    for (let time = kickoffTime + first * cadence; time < end; time += cadence) dates.push(iso(time));
    return dates;
  }
  const phases = ['In production', 'Technical review', 'Validated', 'Invoiced', 'Authorized', 'Paid'];
  const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const money = value => currency.format(value);
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const copy = obj => JSON.parse(JSON.stringify(obj));
  const message = (s, from, subject, body) => s.messages.unshift({ month: s.month, from, subject, body });
  const accepted = d => d.stage >= 2;
  const paid = d => d.stage === 5;
  const sum = (items, fn) => items.reduce((total, item) => total + fn(item), 0);
  const total = s => sum(s.items, d => d.fee);
  const receipts = s => sum(s.items.filter(paid), d => d.fee);
  const backlog = s => sum(s.items, d => d.remaining + d.defects);
  const scheduleDue = d => d.due + d.extension;
  const lastDue = s => Math.max(...s.items.map(scheduleDue));
  const costCap = s => 245000 + s.funding;
  function record(s) {
    s.history.push({
      month: s.month, backlog: Math.round(backlog(s)), validated: Math.round(sum(s.items.filter(accepted), d => d.fee) / total(s) * 100),
      paid: Math.round(receipts(s) / total(s) * 100), rework: s.rework, cost: s.cost,
    });
  }
  function start(scenario = 'baseline') {
    const items = contract.map(d => ({ ...d, remaining: d.units, defects: 0, stage: 0, extension: 0, submitted: null, accepted: null, paid: null, wait: 0 }));
    const s = {
      scenario, month: 0, items, history: [], messages: [], fatigue: 0, trust: 70, activeExperts: 4, desiredExperts: 4, usableExperts: 4,
      funding: 0, cost: 0, rework: 0, pending: null, addenda: [], reports: [],
    };
    record(s);
    message(s, 'Fiduciary project manager', 'Kick-off minutes and payment process', 'The three teams confirmed the schedule and agreed that written beneficiary validation is required before invoicing and project manager authorization.');
    message(s, 'Beneficiary focal point', 'Technical meeting calendar confirmed', 'The contractor and beneficiary will meet every two weeks. Send the draft inception report and proposed acceptance evidence before the first meeting.');
    message(s, 'Key lead expert', 'Inception work plan underway', 'Four key experts are mobilized. The first technical meeting will cover scope, reporting and the delivery baseline.');
    return s;
  }
  function changeTarget(s) {
    return s.items.find(d => d.stage === 0 && d.id !== 'D01' && d.units >= 42 && !s.addenda.some(a => a.id === d.id && a.status === 'Signed'));
  }
  function addendum(s, type) {
    const d = changeTarget(s);
    if (!d || s.pending || !['scope', 'funded'].includes(type)) return false;
    const a = { id: d.id, type, proposed: s.month, status: 'Pending', signed: null };
    s.addenda.push(a);
    s.pending = s.addenda.length - 1;
    message(s, 'Project management', 'Addendum submitted for review', `${d.name} · ${type === 'scope' ? 'Remove optional work through a no-cost scope reduction.' : 'Request a funded recovery package and one extra contract month.'}`);
    return true;
  }
  function settleAddendum(s, actions) {
    if (s.pending === null) return;
    const a = s.addenda[s.pending];
    const d = s.items.find(item => item.id === a.id);
    if (s.month <= a.proposed) return;
    if (d.stage !== 0) {
      a.status = 'Closed';
      s.pending = null;
      message(s, 'Ministry director', 'Addendum closed', `${d.name} has already entered review. The existing terms apply.`);
      return;
    }
    if (s.trust < 65 && !actions.escalation) {
      message(s, 'Ministry director', 'Addendum decision pending', 'Confirm the change at director level before revising the delivery baseline.');
      return;
    }
    if (a.type === 'scope') {
      const removed = Math.min(14, d.remaining);
      d.remaining -= removed;
      d.units -= removed;
      a.detail = `${removed} work units removed from optional scope. Core acceptance criteria and milestone fee retained.`;
    } else {
      s.funding += 20000;
      s.cost += 8000;
      d.fee += 20000;
      s.items.filter(item => item.due >= d.due && item.stage === 0).forEach(item => { item.extension += 1; });
      d.remaining = Math.max(0, d.remaining - 12);
      a.detail = '$20,000 added to the contract and budget. $8,000 committed to recovery support, completing up to 12 work units. Remaining affected milestones move one month.';
    }
    a.status = 'Signed';
    a.signed = s.month;
    s.pending = null;
    message(s, 'Ministry director', 'Addendum signed', `${d.name}. ${a.detail}`);
  }
  function risk(s) {
    const overdue = s.items.filter(d => !accepted(d) && scheduleDue(d) <= s.month).length;
    const review = s.items.filter(d => d.stage === 1 && d.wait >= 1).length;
    const unpaid = s.items.filter(d => accepted(d) && !paid(d) && s.month - d.accepted >= 2).length;
    const score = overdue * 2 + review + unpaid + (s.fatigue >= 45 ? 2 : 0) + (s.usableExperts < 3 ? 1 : 0) + (s.cost > costCap(s) ? 2 : 0);
    return score >= 4 ? 'High' : score >= 2 ? 'Moderate' : 'Low';
  }
  function transact(s, id, type) {
    const d = s.items.find(item => item.id === id);
    if (!d) return false;
    if (type === 'invoice' && d.stage === 2) {
      d.stage = 3;
      d.invoiced = s.month;
      message(s, 'Company contracts team', 'Invoice ready for authorization', `${d.name} · ${money(d.fee)}. Beneficiary validation is recorded.`);
      return true;
    }
    if (type === 'authorize' && d.stage === 3) {
      d.stage = 4;
      d.authorized = s.month;
      d.wait = 0;
      message(s, 'Fiduciary finance team', 'Payment authorization received', `${d.name} · ${money(d.fee)} is in the finance queue.`);
      return true;
    }
    return false;
  }
  function advance(s, actions) {
    if (finished(s)) return;
    if (actions.addendum !== 'none') addendum(s, actions.addendum);
    s.month += 1;
    const disrupted = s.month >= 3 && s.month <= 5;
    const staffingShock = disrupted && ['staffing', 'combined'].includes(s.scenario);
    const reviewShock = disrupted && ['review', 'combined'].includes(s.scenario);
    const financeShock = ['finance', 'combined'].includes(s.scenario);
    const outcome = [];
    const dates = meetingDates(s.month);
    const held = actions.meetings === 2 ? dates.length : actions.meetings === 3 ? 1 : actions.meetings;
    const meetings = dates.map((date, index) => ({
      date,
      status: index < held ? 'Held' : actions.meetings === 3 ? 'Postponed' : 'Missed',
    }));
    const allMeetings = held === dates.length;
    const hasDeliveryWork = s.items.some(d => !accepted(d));
    if (hasDeliveryWork) {
      s.activeExperts = s.desiredExperts;
      s.desiredExperts = actions.experts;
      s.usableExperts = Math.max(1, s.activeExperts - Number(staffingShock));
      s.fatigue = clamp(s.fatigue + [-11, 12, 30][actions.pressure], 0, 100);
      s.trust = clamp(s.trust + (held ? held * 4 : -9) + (actions.escalation ? 7 : 0) - actions.pressure * 3, 0, 100);
      s.cost += 2900 * s.activeExperts + 800 * held + 1800 * actions.pressure;
    }
    s.cost += 450;
    settleAddendum(s, actions);
    const reviewCapacity = Math.max(0, 1 + Number(allMeetings) + Number(actions.escalation) - 2 * Number(reviewShock) - Number(s.trust < 40));
    let reviewSlots = reviewCapacity;
    for (const d of s.items) {
      if (d.stage === 4) {
        d.wait += 1;
        if (d.wait >= (financeShock && !actions.finance ? 2 : 1)) {
          d.stage = 5;
          d.paid = s.month;
          outcome.push(`${d.id} paid`);
          message(s, 'Fiduciary finance team', 'Payment released', `${d.name} · ${money(d.fee)} paid following PM authorization.`);
        }
      }
      if (d.stage !== 1) continue;
      d.wait += 1;
      if (!reviewSlots || d.wait < 1) continue;
      reviewSlots -= 1;
      if (d.defects >= 5) {
        const rework = d.defects;
        d.remaining = rework;
        d.defects = 0;
        d.stage = 0;
        s.rework += rework;
        s.trust = clamp(s.trust - 9, 0, 100);
        outcome.push(`${d.id} returned for rework`);
        message(s, 'Beneficiary focal point', 'Revisions requested', `${d.name} returned with ${rework} work units of corrective action before validation.`);
      } else {
        d.stage = 2;
        d.defects = 0;
        d.accepted = s.month;
        outcome.push(`${d.id} validated`);
        message(s, 'Beneficiary focal point', 'Technical validation recorded', `${d.name} meets the acceptance criteria. The validation pack is available for invoicing and PM authorization.`);
      }
    }
    let capacity = Math.max(0, Math.round(s.usableExperts * 8 * (1 + actions.pressure * 0.19) * (1 - s.fatigue / 160)));
    for (const d of s.items.filter(item => item.stage === 0)) {
      const work = Math.min(d.remaining, capacity);
      d.remaining -= work;
      capacity -= work;
      const defectRate = Math.max(0, s.fatigue / 200 + actions.pressure * 0.055 - Math.min(2, held) * 0.045 - 0.045);
      // Small correction packages do not recursively generate another batch of defects.
      if (!d.submitted || d.remaining + work > 12) d.defects += Math.round(work * defectRate);
      if (d.remaining > 0) continue;
      d.stage = 1;
      d.submitted = s.month;
      d.wait = 0;
      outcome.push(`${d.id} submitted`);
      message(s, 'Key lead expert', 'Deliverable submitted', `${d.name} has been sent to the beneficiary focal point for review.`);
      // The inception package can be reviewed in the kick-off cycle when the technical calendar is protected.
      if (s.month === 1 && d.id === 'D01' && allMeetings && d.defects < 5 && reviewSlots > 0) {
        reviewSlots -= 1;
        d.stage = 2;
        d.defects = 0;
        d.accepted = s.month;
        outcome.push(`${d.id} validated`);
        message(s, 'Beneficiary focal point', 'Inception report validated', 'The written acceptance confirms the work plan, governance and baseline schedule.');
      }
    }
    if (staffingShock || reviewShock || s.fatigue >= 45) {
      const notes = [
        staffingShock ? 'One key expert is unavailable.' : '',
        reviewShock ? 'Ministry technical review capacity is reduced.' : '',
        s.fatigue >= 45 ? `Team fatigue is at ${s.fatigue}%. Expect lower effective capacity and more rework.` : '',
      ].filter(Boolean);
      message(s, 'Key lead expert', 'Monthly risk update', notes.join(' '));
    }
    const summary = outcome.join(' · ') || 'Work and follow-up in progress';
    const meetingOutcome = allMeetings
      ? 'The technical teams reviewed drafts and confirmed the evidence required for acceptance.'
      : 'The key lead expert and beneficiary focal point will revisit unresolved technical items at the next scheduled session.';
    s.reports.unshift({
      month: s.month, actions: summary, cost: s.cost, paid: receipts(s), risk: risk(s), meetings, meetingOutcome,
      decisions: `${actions.experts} planned experts · ${['Controlled', 'Elevated', 'High'][actions.pressure]} pressure · ${held} of ${dates.length} technical meetings held${actions.escalation ? ' · Director follow-up' : ''}${actions.finance ? ' · Finance follow-up' : ''}`,
    });
    message(s, 'Key lead expert', 'Periodic progress report', summary + '. See Reports for the monthly financial and risk snapshot.');
    if (actions.finance && s.items.some(d => d.stage >= 3)) {
      message(s, 'Fiduciary project manager', 'Finance follow-up completed', 'The monthly review checked the authorized payment queue. See Reports for the recorded payment dates.');
    }
    record(s);
  }
  const finished = s => s.items.every(paid) || s.month >= 18;
  function forecast(s, actions, months = 3) {
    const sim = copy(s);
    for (let i = 0; i < months && !finished(sim); i += 1) {
      for (const d of sim.items) {
        transact(sim, d.id, 'invoice');
        transact(sim, d.id, 'authorize');
      }
      advance(sim, { ...actions, addendum: i === 0 ? actions.addendum : 'none' });
    }
    return sim;
  }
  globalThis.DeliveryModel = { contract, scenarios, defaults, phases, money, copy, start, advance, transact, forecast, risk, finished, costCap, total, receipts, backlog, scheduleDue, lastDue, accepted, paid, changeTarget, signature, kickoff, reviewDate, meetingDates };
})();
