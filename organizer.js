// =====================================================================
//  ChainTix organizer dashboard
//
//  Shows the connected wallet's own events: tickets sold, ETH earned,
//  check-ins, a sales on/off switch, and a guest list with one-click
//  check-in. Everything is read from the existing smart contract
//  (no contract changes needed).
//
//  Uses `web3`, `contract`, `account`, `sendTx`, `setSales` and
//  `refreshAll` from app.js, so app.js must be loaded first.
// =====================================================================

(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const isConnected = () => typeof contract !== "undefined" && contract && account;
  const esc = (text) => {
    const d = document.createElement("div");
    d.textContent = String(text);
    return d.innerHTML;
  };
  const short = (a) => a.slice(0, 6) + "…" + a.slice(-4);
  const pct = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

  const openGuestLists = new Set();   // remembers which guest lists are expanded
  let loading = false;

  // ---------------------------------------------------------------
  //  Read the organizer's data from the blockchain
  // ---------------------------------------------------------------
  async function readDashboardData() {
    const [eventCount, ticketCount] = (
      await Promise.all([contract.methods.eventCount().call(), contract.methods.ticketCount().call()])
    ).map(Number);

    // 1. Events created by this wallet
    const ids = Array.from({ length: eventCount }, (_, i) => i + 1);
    const allEvents = await Promise.all(ids.map((id) => contract.methods.eventInfo(id).call()));
    const mine = new Map();
    allEvents.forEach((e, i) => {
      if (e.organizer.toLowerCase() === account.toLowerCase()) {
        mine.set(ids[i], { id: ids[i], e, guests: [], checkedIn: 0 });
      }
    });
    if (mine.size === 0) return [];

    // 2. Tickets that belong to those events (owner + used status)
    const tokenIds = Array.from({ length: ticketCount }, (_, i) => i + 1);
    const tickets = await Promise.all(tokenIds.map((t) => contract.methods.tickets(t).call()));
    const relevant = tokenIds.filter((t, i) => mine.has(Number(tickets[i].eventId)));
    const owners = await Promise.all(relevant.map((t) => contract.methods.ownerOf(t).call()));

    relevant.forEach((t, i) => {
      const tk = tickets[t - 1];
      const ev = mine.get(Number(tk.eventId));
      ev.guests.push({ tokenId: t, owner: owners[i], used: tk.used });
      if (tk.used) ev.checkedIn++;
    });

    return Array.from(mine.values()).sort((a, b) => Number(a.e.date) - Number(b.e.date));
  }

  // ---------------------------------------------------------------
  //  Render
  // ---------------------------------------------------------------
  function renderSummary(events) {
    let sold = 0, capacity = 0, checked = 0, revenueWei = 0n;
    for (const { e, checkedIn } of events) {
      sold += Number(e.sold);
      capacity += Number(e.maxTickets);
      checked += checkedIn;
      revenueWei += BigInt(e.sold) * BigInt(e.price);
    }
    const revenue = Number(web3.utils.fromWei(revenueWei, "ether"));
    return `
      <dl class="dash-summary">
        <div><dt>Your events</dt><dd>${events.length}</dd></div>
        <div><dt>Tickets sold</dt><dd>${sold}<small> / ${capacity}</small></dd></div>
        <div><dt>ETH earned</dt><dd>${revenue.toLocaleString(undefined, { maximumFractionDigits: 4 })}</dd></div>
        <div><dt>Checked in</dt><dd>${checked}<small> / ${sold}</small></dd></div>
      </dl>`;
  }

  function eventStatus(e) {
    const started = Number(e.date) * 1000 <= Date.now();
    const soldOut = Number(e.sold) >= Number(e.maxTickets);
    if (started) return '<span class="badge">Started</span>';
    if (soldOut) return '<span class="badge bad">Sold out</span>';
    if (!e.salesActive) return '<span class="badge bad">Paused</span>';
    return '<span class="badge ok">On sale</span>';
  }

  function renderGuestList(ev) {
    if (ev.guests.length === 0) {
      return '<p class="muted guest-empty">No tickets sold yet.</p>';
    }
    const rows = ev.guests
      .map((g) => `
        <li class="guest ${g.used ? "is-used" : ""}">
          <span class="guest-ticket">Ticket #${g.tokenId}</span>
          <span class="guest-owner" title="${esc(g.owner)}">${short(g.owner)}</span>
          ${g.used
            ? '<span class="badge bad">Checked in</span>'
            : `<button type="button" class="btn btn-green btn-sm" data-action="checkin" data-token="${g.tokenId}">Check in</button>`}
        </li>`)
      .join("");
    return `<ul class="guest-list">${rows}</ul>`;
  }

  function renderEvents(events) {
    return events
      .map((ev) => {
        const { id, e, checkedIn } = ev;
        const sold = Number(e.sold);
        const max = Number(e.maxTickets);
        const revenue = web3.utils.fromWei(BigInt(e.sold) * BigInt(e.price), "ether");
        const started = Number(e.date) * 1000 <= Date.now();
        const open = openGuestLists.has(id);
        return `
        <article class="dash-event">
          <div class="dash-event-main">
            <div class="dash-event-title">
              <h4>${esc(e.name)}</h4>
              ${eventStatus(e)}
            </div>
            <p class="meta">${esc(e.venue)}, ${new Date(Number(e.date) * 1000).toLocaleString()}</p>
          </div>

          <div class="dash-metric">
            <span class="dash-metric-label">Sold</span>
            <span class="dash-metric-value">${sold} / ${max}</span>
            <span class="bar"><span style="width:${pct(sold, max)}%"></span></span>
          </div>
          <div class="dash-metric">
            <span class="dash-metric-label">Checked in</span>
            <span class="dash-metric-value">${checkedIn} / ${sold}</span>
            <span class="bar bar-gold"><span style="width:${pct(checkedIn, sold)}%"></span></span>
          </div>
          <div class="dash-metric">
            <span class="dash-metric-label">Earned</span>
            <span class="dash-metric-value">${Number(revenue)} ETH</span>
          </div>

          <div class="dash-actions">
            <button type="button" class="btn btn-quiet btn-sm" data-action="guests" data-event="${id}" aria-expanded="${open}">
              ${open ? "Hide guest list" : `Guest list (${ev.guests.length})`}
            </button>
            ${started ? "" : `<button type="button" class="btn btn-quiet btn-sm" data-action="sales" data-event="${id}" data-active="${!e.salesActive}">
              ${e.salesActive ? "Pause sales" : "Resume sales"}</button>`}
          </div>

          ${open ? `<div class="dash-guests">${renderGuestList(ev)}</div>` : ""}
        </article>`;
      })
      .join("");
  }

  async function loadDashboard() {
    const box = $("orgDashboard");
    if (!box) return;
    if (!isConnected()) {
      box.innerHTML = '<p class="muted">Connect your wallet to see the events you organize.</p>';
      return;
    }
    if (loading) return;
    loading = true;
    try {
      const events = await readDashboardData();
      if (events.length === 0) {
        box.innerHTML = `
          <div class="dash-empty">
            <p><b>You haven't created any events with this wallet yet.</b></p>
            <p class="muted">Create one below. Its sales, earnings and guest list will appear here.</p>
          </div>`;
        return;
      }
      box.innerHTML = `
        <div class="dash-head">
          <p class="muted">Events created by ${short(account)}, read live from the smart contract.</p>
          <button type="button" class="btn btn-quiet btn-sm" data-action="refresh">Refresh</button>
        </div>
        ${renderSummary(events)}
        <div class="dash-events">${renderEvents(events)}</div>`;
    } catch (err) {
      box.innerHTML = `<p class="muted">Couldn't load your dashboard: ${esc(err.message || err)}</p>`;
    } finally {
      loading = false;
    }
  }

  // ---------------------------------------------------------------
  //  Button actions (one listener for the whole dashboard)
  // ---------------------------------------------------------------
  document.addEventListener("click", async (event) => {
    const btn = event.target.closest("#orgDashboard [data-action]");
    if (!btn) return;
    const action = btn.dataset.action;

    if (action === "refresh") {
      loadDashboard();
    } else if (action === "guests") {
      const id = Number(btn.dataset.event);
      openGuestLists.has(id) ? openGuestLists.delete(id) : openGuestLists.add(id);
      loadDashboard();
    } else if (action === "sales") {
      await setSales(Number(btn.dataset.event), btn.dataset.active === "true");   // from app.js
    } else if (action === "checkin") {
      const tokenId = Number(btn.dataset.token);
      await sendTx(contract.methods.markUsed(tokenId), {}, `Ticket #${tokenId} checked in.`);   // from app.js
    }
  });

  // ---------------------------------------------------------------
  //  Refresh the dashboard whenever app.js refreshes the page
  //  (after connecting and after every transaction)
  // ---------------------------------------------------------------
  if (typeof refreshAll === "function") {
    const originalRefreshAll = refreshAll;
    // eslint-disable-next-line no-global-assign
    refreshAll = async function () {
      await originalRefreshAll();
      await loadDashboard();
    };
  }
})();
