// =====================================================================
//  ChainTix extras: live hero stats, "Ember" help assistant, and the
//  Help & support panel.
//
//  Ember is a rule-based assistant: it matches keywords in the question
//  and answers from a built-in FAQ, or reads LIVE data from the smart
//  contract (events, tickets left, your tickets). It needs no API key.
//
//  It reuses `web3`, `contract`, `account` and `CONTRACT_ADDRESS`
//  from app.js, so app.js must be loaded first.
// =====================================================================

// Replace with your team's real email address
const SUPPORT_EMAIL = "chaintix.team@example.com";

(function () {
  "use strict";

  // ---------- helpers ----------
  const $ = (id) => document.getElementById(id);
  const isConnected = () => typeof contract !== "undefined" && contract && account;
  const escapeHtml = (text) => {
    const d = document.createElement("div");
    d.textContent = String(text);
    return d.innerHTML;
  };
  const short = (a) => a.slice(0, 6) + "…" + a.slice(-4);
  const NOT_CONNECTED =
    "I can't read the blockchain yet. Click <b>Connect MetaMask</b> at the top of the page, then ask me again.";

  // =====================================================================
  //  1. Live stats in the hero
  // =====================================================================
  async function updateStats() {
    if (!isConnected()) return;
    try {
      const [events, tickets] = await Promise.all([
        contract.methods.eventCount().call(),
        contract.methods.ticketCount().call(),
      ]);
      $("statEvents").textContent = String(events);
      $("statTickets").textContent = String(tickets);
      $("statsNote").textContent = "Live from the smart contract";
    } catch (err) {
      $("statsNote").textContent = "Couldn't read the contract. Check the address in app.js.";
    }
  }
  // Refresh the stats whenever app.js refreshes the page (after connecting
  // and after every transaction), instead of polling in the background.
  if (typeof refreshAll === "function") {
    const originalRefreshAll = refreshAll;
    // eslint-disable-next-line no-global-assign
    refreshAll = async function () {
      await originalRefreshAll();
      await updateStats();
    };
  }

  // =====================================================================
  //  2. Ember, the help assistant
  // =====================================================================

  // Live answers (read from the blockchain)
  async function answerEvents() {
    if (!isConnected()) return NOT_CONNECTED;
    const count = Number(await contract.methods.eventCount().call());
    if (count === 0) return "There are no events yet. An organizer can create one under <b>For organizers</b>.";
    const lines = [];
    for (let id = count; id >= 1 && lines.length < 5; id--) {
      const e = await contract.methods.eventInfo(id).call();
      const left = Number(e.maxTickets) - Number(e.sold);
      const started = Number(e.date) * 1000 <= Date.now();
      let state = `${left} of ${e.maxTickets} left`;
      if (started) state = "already started";
      else if (left <= 0) state = "sold out";
      else if (!e.salesActive) state = "sales paused";
      lines.push(
        `<li><b>${escapeHtml(e.name)}</b> at ${escapeHtml(e.venue)}, ` +
          `${new Date(Number(e.date) * 1000).toLocaleDateString()}: ` +
          `${web3.utils.fromWei(e.price, "ether")} ETH, ${state}</li>`
      );
    }
    return `Here's what's on right now:<ul>${lines.join("")}</ul>Click <b>Buy Ticket</b> on any event card to get one.`;
  }

  async function answerMyTickets() {
    if (!isConnected()) return NOT_CONNECTED;
    const ids = await contract.methods.getTicketsOf(account).call();
    if (ids.length === 0) {
      return `The wallet ${short(account)} doesn't own any tickets yet. Pick an event above and click <b>Buy Ticket</b>.`;
    }
    const lines = [];
    for (const raw of ids) {
      const t = await contract.methods.tickets(raw).call();
      const e = await contract.methods.eventInfo(t.eventId).call();
      lines.push(`<li>Ticket #${raw} for <b>${escapeHtml(e.name)}</b>: ${t.used ? "used" : "valid"}</li>`);
    }
    return `Your wallet ${short(account)} owns ${ids.length} ticket${ids.length > 1 ? "s" : ""}:<ul>${lines.join("")}</ul>`;
  }

  async function answerBalance() {
    if (!isConnected()) return NOT_CONNECTED;
    const wei = await web3.eth.getBalance(account);
    const eth = Number(web3.utils.fromWei(wei, "ether")).toFixed(4);
    return `Your wallet ${short(account)} has <b>${eth} Sepolia ETH</b>. ` +
      (Number(eth) < 0.005 ? "That's low; get more free test ETH from a Sepolia faucet." : "That's plenty for a few tickets.");
  }

  function answerContract() {
    const addr = typeof CONTRACT_ADDRESS !== "undefined" ? CONTRACT_ADDRESS : "";
    if (!addr || addr.startsWith("PASTE")) return "The contract address hasn't been added to the site yet.";
    return `The ChainTix smart contract lives at <a href="https://sepolia.etherscan.io/address/${addr}" target="_blank" rel="noopener">${short(addr)}</a> on Sepolia. Anyone can inspect it on Etherscan.`;
  }

  // Keyword rules, checked in order. Each rule: words to look for, and an answer.
  const RULES = [
    { words: ["hello", "hi ", "hey", "sup", "good morning", "good evening"],
      answer: "Hey, Blazer! I'm Ember. Ask me about events, buying a ticket, your wallet or check-in." },
    { words: ["thank", "thanks", "thx", "appreciate"],
      answer: "Anytime. Go Blazers!" },
    { words: ["how does it work", "how it works", "what is chaintix", "what is this", "explain"],
      answer: "ChainTix is a box office on the blockchain. Organizers create events, fans buy tickets that arrive in their wallet as NFTs, tickets can be sent to friends, and the organizer checks them in at the door. A smart contract enforces every rule, so tickets can't be faked." },
    { words: ["connect", "metamask", "log in", "login", "sign in"],
      answer: "ChainTix uses your MetaMask wallet instead of a password. Install the MetaMask browser extension, switch it to the <b>Sepolia</b> test network, then click <b>Connect MetaMask</b> at the top right." },
    { words: ["my ticket", "do i have", "do i own", "own any", "my nft", "what tickets"],
      answer: answerMyTickets },
    { words: ["balance", "how much eth", "my eth", "my wallet"],
      answer: answerBalance },
    { words: ["create", "organize", "host", "make an event"],
      answer: "Scroll to <b>For organizers → Create an event</b>, fill in the name, venue, date, price and number of tickets, and confirm in MetaMask. You become the organizer and receive the payments." },
    { words: ["transfer", "send", "give", "friend", "gift"],
      answer: "Under <b>My tickets</b>, paste your friend's wallet address into the box on the ticket and click <b>Transfer Ticket</b>. Once it's sent, it's theirs; you can't use it anymore. Used tickets can't be transferred." },
    { words: ["check in", "check-in", "checkin", "door", "verify", "entry", "scan"],
      answer: "At the door, the organizer enters your ticket number and wallet address under <b>Door check-in</b> and clicks <b>Verify ticket</b>. If it's valid, they click <b>Check in</b> and the ticket is marked used forever." },
    { words: ["refund", "cancel", "money back"],
      answer: "Refunds aren't supported yet: the payment goes straight to the organizer when you buy. If an event is cancelled, contact the organizer, or use <b>Help → Email support</b>." },
    { words: ["fake", "safe", "scam", "secure", "trust", "counterfeit"],
      answer: "Every ticket is an NFT recorded on the Ethereum blockchain, so its owner is public and can't be forged. A used ticket is locked by the smart contract and can never be reused or resold." },
    { words: ["nft", "erc-721", "erc721", "token"],
      answer: "An NFT is a unique digital token. ChainTix tickets follow the ERC-721 standard, so each one has its own number, one owner, and shows up in wallets and on Etherscan." },
    { words: ["sepolia", "test eth", "faucet", "testnet", "free eth"],
      answer: "Sepolia is Ethereum's test network: it works like the real one, but the ETH is free. Search for a <b>Sepolia faucet</b> (Google Cloud and Alchemy run one) and paste your wallet address to get test ETH." },
    { words: ["gas", "fee"],
      answer: "Gas is the small fee paid to the Ethereum network for every action that changes data, like buying or transferring. Reading data, like checking a ticket, is free." },
    { words: ["limit", "per wallet", "how many can i", "maximum", "scalp"],
      answer: "Each wallet can buy up to <b>4 tickets per event</b>. The smart contract enforces this to slow down scalpers." },
    { words: ["price", "cost", "how much"],
      answer: "Each event sets its own price in ETH; it's shown on the gold stub of the ticket. You also pay a small gas fee to the network. On Sepolia all of this is free test ETH." },
    { words: ["buy", "purchase", "get a ticket", "how do i get"],
      answer: "Find an event under <b>Upcoming events</b> and click <b>Buy Ticket</b>. MetaMask asks you to confirm the payment. After about 15 seconds the ticket appears under <b>My tickets</b> as an NFT in your wallet." },
    { words: ["event", "what's on", "whats on", "show", "concert", "game", "left", "available", "sold out", "upcoming"],
      answer: answerEvents },
    { words: ["contract", "address", "etherscan"],
      answer: answerContract },
    { words: ["error", "failed", "not working", "broken", "stuck", "help"],
      answer: "Sorry it's not working. Common fixes: make sure MetaMask is on <b>Sepolia</b>, that you have some test ETH, and that you sent the exact ticket price. Still stuck? Open <b>Help</b> at the top and email our team." },
    { words: ["blazer", "dragon", "uab", "go blazers"],
      answer: "Go Blazers! I'm Ember, ChainTix's dragon helper. I may be small, but I know every ticket on this contract." },
  ];

  const SUGGESTIONS = ["What events are on?", "Do I have tickets?", "How do I buy a ticket?", "How do I send a ticket to a friend?", "What is gas?"];

  async function getAnswer(question) {
    const q = " " + question.toLowerCase() + " ";
    for (const rule of RULES) {
      if (rule.words.some((w) => q.includes(w))) {
        try {
          return typeof rule.answer === "function" ? await rule.answer() : rule.answer;
        } catch (err) {
          return "I couldn't read the blockchain just now. Check that MetaMask is on Sepolia and try again.";
        }
      }
    }
    return "I'm not sure about that one. Try one of the questions below, or open <b>Help</b> to email the ChainTix team.";
  }

  // ---------- chat UI ----------
  const panel = $("chatPanel");
  const log = $("chatLog");
  const form = $("chatForm");
  const input = $("chatInput");
  const launcher = $("chatLauncher");

  function addMessage(html, who) {
    const msg = document.createElement("div");
    msg.className = "chat-msg " + (who === "user" ? "from-user" : "from-bot");
    msg.innerHTML = html;
    log.appendChild(msg);
    log.scrollTop = log.scrollHeight;
    return msg;
  }

  function renderSuggestions() {
    const box = $("chatChips");
    box.innerHTML = "";
    for (const text of SUGGESTIONS) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "chat-chip";
      chip.textContent = text;
      chip.addEventListener("click", () => ask(text));
      box.appendChild(chip);
    }
  }

  async function ask(question) {
    if (!question.trim()) return;
    addMessage(escapeHtml(question), "user");
    const typing = addMessage('<span class="typing" aria-label="Ember is typing"><i></i><i></i><i></i></span>', "bot");
    const [answer] = await Promise.all([getAnswer(question), new Promise((r) => setTimeout(r, 450))]);
    typing.innerHTML = answer;
    log.scrollTop = log.scrollHeight;
  }

  function openChat(question) {
    panel.hidden = false;
    launcher.setAttribute("aria-expanded", "true");
    launcher.classList.add("is-open");
    if (!log.childElementCount) {
      addMessage("Hey, Blazer! I'm <b>Ember</b>, the ChainTix helper. I can answer questions and look up live ticket info on the blockchain.", "bot");
      renderSuggestions();
    }
    if (question) ask(question);
    input.focus();
  }

  function closeChat() {
    panel.hidden = true;
    launcher.setAttribute("aria-expanded", "false");
    launcher.classList.remove("is-open");
    launcher.focus();
  }

  launcher.addEventListener("click", () => (panel.hidden ? openChat() : closeChat()));
  $("chatClose").addEventListener("click", closeChat);
  panel.addEventListener("keydown", (e) => { if (e.key === "Escape") closeChat(); });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const q = input.value;
    input.value = "";
    ask(q);
  });

  // "How it works" in the hero opens the chat with that question
  $("heroHowBtn").addEventListener("click", () => openChat("How does it work?"));

  // =====================================================================
  //  3. Help & support panel
  // =====================================================================
  const dialog = $("supportDialog");

  function mailLink(subject) {
    const wallet = isConnected() ? account : "not connected";
    const body =
      "Describe what happened:\n\n\n" +
      "---\nWallet: " + wallet +
      "\nPage: " + window.location.href +
      "\nBrowser: " + navigator.userAgent;
    return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  $("helpBtn").addEventListener("click", () => {
    $("supportEmail").href = mailLink("ChainTix support request");
    $("supportReport").href = mailLink("ChainTix problem report");
    $("supportEmailText").textContent = SUPPORT_EMAIL;
    dialog.showModal();
  });
  $("supportClose").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
  $("supportChat").addEventListener("click", () => { dialog.close(); openChat(); });
})();
