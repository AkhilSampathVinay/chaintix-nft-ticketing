// =====================================================================
//  ChainTix "Behind the scenes" panel
//
//  Shows every call this page makes to the smart contract, as it happens:
//    READ     free data lookups (.call)
//    WRITE    transactions that change data (.send): signing, sending, mining
//    EVENT    what the contract announced in a mined transaction
//    REJECTED why the contract or the user refused a transaction
//
//  It wraps the `contract` object created in app.js, so app.js itself is
//  unchanged. Load this file AFTER app.js, assistant.js and organizer.js.
//  The log is kept in sessionStorage, so it survives the page reload that
//  happens when you switch accounts in MetaMask.
// =====================================================================

(function () {
  "use strict";

  const STORE_KEY = "chaintix-activity";
  const OPEN_KEY = "chaintix-activity-open";
  const $ = (id) => document.getElementById(id);
  const esc = (t) => {
    const d = document.createElement("div");
    d.textContent = String(t);
    return d.innerHTML;
  };
  const short = (a) => (typeof a === "string" && a.startsWith("0x") && a.length > 12 ? a.slice(0, 6) + "…" + a.slice(-4) : String(a));
  const now = () => new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const eth = (wei) => {
    try { return web3.utils.fromWei(String(wei), "ether"); } catch (e) { return String(wei); }
  };
  const store = {
    get(key, fallback) { try { return JSON.parse(sessionStorage.getItem(key)) ?? fallback; } catch (e) { return fallback; } },
    set(key, value) { try { sessionStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage unavailable */ } },
  };

  // ---------------------------------------------------------------
  //  Plain-English descriptions of each contract function
  // ---------------------------------------------------------------
  const READS = {
    eventCount: () => "How many events exist?",
    ticketCount: () => "How many tickets have been issued?",
    eventInfo: (a) => `Get the details of event #${a[0]}`,
    tickets: (a) => `Get the status of ticket #${a[0]}`,
    ownerOf: (a) => `Who owns ticket #${a[0]}?`,
    getTicketsOf: (a) => `Which tickets does ${short(a[0])} own?`,
    verifyTicket: (a) => `Door check: does ${short(a[1])} own ticket #${a[0]}, and is it unused?`,
    tokenURI: (a) => `Get the artwork and details of ticket #${a[0]}`,
    balanceOf: (a) => `How many tickets does ${short(a[0])} hold?`,
    ticketsBought: (a) => `How many tickets has ${short(a[1])} bought for event #${a[0]}?`,
  };
  const WRITES = {
    createEvent: (a) => `Create the event "${a[0]}" with ${a[4]} tickets at ${eth(a[3])} ETH`,
    buyTicket: (a, opts) => `Buy a ticket for event #${a[0]}, paying ${eth(opts.value || 0)} ETH`,
    transferFrom: (a) => `Send ticket #${a[2]} to ${short(a[1])}`,
    safeTransferFrom: (a) => `Send ticket #${a[2]} to ${short(a[1])}`,
    markUsed: (a) => `Check in ticket #${a[0]} (mark it used)`,
    setSalesActive: (a) => `${a[1] ? "Resume" : "Pause"} ticket sales for event #${a[0]}`,
  };
  const EVENTS = {
    EventCreated: (v) => `Event #${v.eventId} "${v.name}" was created by ${short(v.organizer)}`,
    TicketPurchased: (v) => `Ticket #${v.tokenId} for event #${v.eventId} was bought by ${short(v.buyer)}`,
    Transfer: (v) =>
      /^0x0+$/.test(v.from)
        ? `NFT ticket #${v.tokenId} was minted (created) in wallet ${short(v.to)}`
        : `NFT ticket #${v.tokenId} moved from ${short(v.from)} to ${short(v.to)}`,
    TicketUsed: (v) => `Ticket #${v.tokenId} was checked in and is now permanently used`,
    SalesStatusChanged: (v) => `Sales for event #${v.eventId} are now ${v.active ? "open" : "paused"}`,
  };
  const fmtArgs = (args) => args.map((a) => (typeof a === "string" && a.startsWith("0x") ? short(a) : typeof a === "string" ? `"${a}"` : String(a))).join(", ");

  function summarize(name, result) {
    try {
      if (name === "eventInfo") return `"${result.name}", ${result.sold}/${result.maxTickets} sold, ${eth(result.price)} ETH`;
      if (name === "verifyTicket") return result.valid ? "valid" : result.used ? "already used" : /^0x0+$/.test(result.owner) ? "no such ticket" : `owned by ${short(result.owner)}`;
      if (name === "tickets") return result.used ? "used" : "unused";
      if (name === "getTicketsOf") return result.length ? `tickets ${result.map(String).join(", ")}` : "none";
      if (name === "ownerOf") return short(result);
      if (name === "tokenURI") return "metadata + image (Base64)";
      return String(result);
    } catch (e) {
      return "";
    }
  }

  // ---------------------------------------------------------------
  //  The log (kept in sessionStorage)
  // ---------------------------------------------------------------
  let entries = store.get(STORE_KEY, []);
  let nextId = entries.reduce((m, e) => Math.max(m, e.id), 0) + 1;

  function save() {
    if (entries.length > 200) entries = entries.slice(-200);
    store.set(STORE_KEY, entries);
  }

  function add(entry) {
    const e = { id: nextId++, time: now(), ...entry };
    entries.push(e);
    save();
    render();
    return e.id;
  }

  function update(id, changes) {
    const e = entries.find((x) => x.id === id);
    if (!e) return;
    Object.assign(e, changes);
    save();
    render();
  }

  // A page refresh makes many reads at once. Group reads that happen within
  // 1.5 seconds of each other into one entry, listing each distinct lookup.
  function addRead(name, args) {
    const item = { text: READS[name] ? READS[name](args) : `Read ${name}`, code: `${name}(${fmtArgs(args)})` };
    const last = entries[entries.length - 1];
    if (last && last.kind === "read" && Date.now() - last.at < 1500) {
      last.at = Date.now();
      last.calls = (last.calls || 1) + 1;
      if (!last.items.some((i) => i.code === item.code)) last.items.push(item);
      save();
      render();
      return { id: last.id, code: item.code };
    }
    const id = add({ kind: "read", at: Date.now(), calls: 1, items: [item] });
    return { id, code: item.code };
  }

  function setReadResult(ref, result) {
    const e = entries.find((x) => x.id === ref.id);
    const item = e && e.items.find((i) => i.code === ref.code);
    if (!item) return;
    item.result = result;
    save();
    render();
  }

  // ---------------------------------------------------------------
  //  Decode the events in a mined transaction's receipt
  // ---------------------------------------------------------------
  function decodeEvents(receipt) {
    const out = [];
    if (typeof ABI === "undefined") return out;
    const eventAbis = ABI.filter((x) => x.type === "event");
    for (const log of receipt.logs || []) {
      for (const ev of eventAbis) {
        const sig = web3.eth.abi.encodeEventSignature(ev);
        if (!log.topics || log.topics[0] !== sig) continue;
        try {
          const v = web3.eth.abi.decodeLog(ev.inputs, log.data, log.topics.slice(1));
          out.push({ name: ev.name, text: EVENTS[ev.name] ? EVENTS[ev.name](v) : ev.name });
        } catch (e) { /* skip undecodable log */ }
        break;
      }
    }
    return out;
  }

  // ---------------------------------------------------------------
  //  Wrap a contract method so its .call() and .send() are logged
  // ---------------------------------------------------------------
  function wrapMethod(name, args, method) {
    return new Proxy(method, {
      get(target, prop) {
        if (prop === "call") {
          return async (...callArgs) => {
            const ref = addRead(name, args);
            const result = await target.call(...callArgs);
            setReadResult(ref, summarize(name, result));
            return result;
          };
        }
        if (prop === "send") {
          return (opts = {}) => {
            const describe = WRITES[name] ? WRITES[name](args, opts) : `Run ${name}`;
            const id = add({
              kind: "write",
              text: describe,
              code: `${name}(${fmtArgs(args)})` + (opts.value && String(opts.value) !== "0" ? ` + ${eth(opts.value)} ETH` : ""),
              stage: "sign",
              note: "Waiting for you to confirm in MetaMask…",
            });
            const promiEvent = target.send(opts);
            if (promiEvent && typeof promiEvent.on === "function") {
              promiEvent.on("transactionHash", (hash) =>
                update(id, { stage: "sent", hash, note: "Signed and sent to the network. Waiting for it to be mined (about 15 seconds on Sepolia)…" })
              );
            }
            Promise.resolve(promiEvent)
              .then((receipt) => {
                const fee = receipt.effectiveGasPrice ? eth(BigInt(receipt.gasUsed) * BigInt(receipt.effectiveGasPrice)) : null;
                update(id, {
                  stage: "mined",
                  hash: receipt.transactionHash,
                  note: `Mined in block #${Number(receipt.blockNumber).toLocaleString()}. Gas used: ${Number(receipt.gasUsed).toLocaleString()}` + (fee ? ` (fee ${Number(fee).toFixed(6)} ETH)` : ""),
                });
                for (const ev of decodeEvents(receipt)) add({ kind: "event", text: ev.text, code: ev.name });
              })
              .catch((err) => {
                let reason = typeof errorMessage === "function" ? errorMessage(err) : err.message || String(err);
                const m = reason.match(/reason string '([^']+)'/) || reason.match(/reverted:?\s*"?([^"]+)"?$/i);
                if (m) reason = m[1].trim();
                const denied = /denied|rejected the request|user rejected/i.test(reason);
                update(id, {
                  stage: "rejected",
                  note: denied ? "You cancelled it in MetaMask. Nothing changed on the blockchain." : `The contract refused: "${reason}". Nothing changed.`,
                });
              });
            return promiEvent;
          };
        }
        const value = target[prop];
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
  }

  function instrument(c) {
    if (!c || c.__activityWrapped) return c;
    const methods = new Proxy(c.methods, {
      get(target, name) {
        const fn = target[name];
        if (typeof fn !== "function") return fn;
        return (...args) => wrapMethod(String(name), args, fn.apply(target, args));
      },
    });
    return new Proxy(c, {
      get(target, prop) {
        if (prop === "__activityWrapped") return true;
        if (prop === "methods") return methods;
        const value = target[prop];
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
  }

  // ---------------------------------------------------------------
  //  Hook into app.js: log connecting, and wrap `contract` once it exists
  // ---------------------------------------------------------------
  if (typeof connectWallet === "function") {
    const originalConnect = connectWallet;
    // eslint-disable-next-line no-global-assign
    connectWallet = async function () {
      const id = add({ kind: "connect", text: "Asking MetaMask for permission to see your wallet address", note: "Waiting for you in MetaMask…" });
      await originalConnect();
      if (typeof account !== "undefined" && account) {
        let chain = "";
        try { chain = ` (chain id ${Number(await web3.eth.getChainId())})`; } catch (e) { /* ignore */ }
        update(id, { text: `Connected as ${short(account)}`, note: `Your wallet address is now your login. Network: Sepolia${chain}. Connecting is free.` });
      } else {
        update(id, { kind: "rejected-plain", note: "Not connected. MetaMask was closed, missing, or the request was cancelled." });
      }
    };
  }

  if (typeof refreshAll === "function") {
    const originalRefresh = refreshAll;
    // eslint-disable-next-line no-global-assign
    refreshAll = async function () {
      if (typeof contract !== "undefined" && contract && !contract.__activityWrapped) {
        // eslint-disable-next-line no-global-assign
        contract = instrument(contract);
      }
      return originalRefresh();
    };
  }

  // ---------------------------------------------------------------
  //  Render the panel
  // ---------------------------------------------------------------
  const LABELS = { read: "READ", write: "WRITE", event: "EVENT", connect: "CONNECT", "rejected-plain": "CONNECT" };
  const STAGE_LABELS = { sign: "SIGN", sent: "SENT", mined: "MINED", rejected: "REJECTED" };

  function render() {
    const list = $("activityLog");
    if (!list) return;
    if (entries.length === 0) {
      list.innerHTML = '<li class="act-empty">Nothing yet. Connect MetaMask or click any button, and each call to the blockchain will appear here.</li>';
      return;
    }
    const explorer = typeof EXPLORER !== "undefined" ? EXPLORER : "https://sepolia.etherscan.io";
    list.innerHTML = entries
      .map((e) => {
        if (e.kind === "divider") return `<li class="act-divider">${esc(e.text)}</li>`;
        if (e.kind === "read") {
          const items = e.items || [];
          const lines = items
            .map((i) => `<li><span>${esc(i.text)}</span>${i.result ? ` <span class="act-result">→ ${esc(i.result)}</span>` : ""}</li>`)
            .join("");
          const title = items.length === 1 ? esc(items[0].text) + (items[0].result ? ` <span class="act-result">→ ${esc(items[0].result)}</span>` : "") : `Looked up ${items.length} things on the contract`;
          return `
          <li class="act act-read">
            <span class="act-time">${e.time}</span>
            <span class="act-label">READ</span>
            <div class="act-body">
              <p class="act-text">${title}</p>
              ${items.length > 1 ? `<ul class="act-items">${lines}</ul>` : `<code class="act-code">${esc(items[0] ? items[0].code : "")}</code>`}
              <p class="act-note">Free: reading needs no transaction and no MetaMask popup${e.calls > items.length ? ` (${e.calls} calls)` : ""}.</p>
            </div>
          </li>`;
        }
        const label = e.kind === "write" ? STAGE_LABELS[e.stage] || "WRITE" : LABELS[e.kind] || e.kind.toUpperCase();
        const cls = e.kind === "write" ? `act-${e.stage}` : `act-${e.kind}`;
        const count = e.count > 1 ? ` <span class="act-count">×${e.count}</span>` : "";
        const result = e.result ? ` <span class="act-result">→ ${esc(e.result)}</span>` : "";
        const link = e.hash ? ` <a href="${explorer}/tx/${e.hash}" target="_blank" rel="noopener">tx ${short(e.hash)} ↗</a>` : "";
        return `
          <li class="act ${cls}">
            <span class="act-time">${e.time}</span>
            <span class="act-label">${label}</span>
            <div class="act-body">
              <p class="act-text">${esc(e.text)}${count}${result}</p>
              ${e.code ? `<code class="act-code">${esc(e.code)}</code>` : ""}
              ${e.note || link ? `<p class="act-note">${esc(e.note || "")}${link}</p>` : ""}
            </div>
          </li>`;
      })
      .join("");
    list.scrollTop = list.scrollHeight;
  }

  // ---------------------------------------------------------------
  //  Open / close / clear
  // ---------------------------------------------------------------
  const panel = $("activityPanel");
  const toggle = $("activityBtn");

  function setOpen(open) {
    panel.hidden = !open;
    document.body.classList.toggle("activity-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.textContent = open ? "Hide behind the scenes" : "Behind the scenes";
    store.set(OPEN_KEY, open);
    if (open) render();
  }

  toggle.addEventListener("click", () => setOpen(panel.hidden));
  $("activityClose").addEventListener("click", () => setOpen(false));
  $("activityClear").addEventListener("click", () => {
    entries = [];
    save();
    render();
  });

  // Note the reload caused by switching MetaMask accounts
  if (entries.length && performance.getEntriesByType("navigation")[0]?.type === "reload") {
    add({ kind: "divider", text: "Page reloaded (MetaMask account or network changed)" });
  }

  setOpen(store.get(OPEN_KEY, false));
})();
