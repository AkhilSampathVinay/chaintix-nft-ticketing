// =====================================================================
//  ChainTix front end - talks to the EventTicket smart contract via Web3.js
// =====================================================================

// 1) After deploying in Remix, paste your contract address here:
const CONTRACT_ADDRESS = "0xea0Bbd0bd46111016d8805DbB6046c40EF28b36b";

// Sepolia testnet chain id (11155111 in hex)
const SEPOLIA_CHAIN_ID = "0xaa36a7";
const EXPLORER = "https://sepolia.etherscan.io";

// 2) ABI = the contract's "menu" of functions. Generated from EventTicket.sol.
//    If you change the contract, copy the new ABI from Remix (Compiler tab -> ABI).
const ABI = [
  {
    "inputs": [],
    "stateMutability": "nonpayable",
    "type": "constructor"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "sender",
        "type": "address"
      },
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      },
      {
        "internalType": "address",
        "name": "owner",
        "type": "address"
      }
    ],
    "name": "ERC721IncorrectOwner",
    "type": "error"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "operator",
        "type": "address"
      },
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "ERC721InsufficientApproval",
    "type": "error"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "approver",
        "type": "address"
      }
    ],
    "name": "ERC721InvalidApprover",
    "type": "error"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "operator",
        "type": "address"
      }
    ],
    "name": "ERC721InvalidOperator",
    "type": "error"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "owner",
        "type": "address"
      }
    ],
    "name": "ERC721InvalidOwner",
    "type": "error"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "receiver",
        "type": "address"
      }
    ],
    "name": "ERC721InvalidReceiver",
    "type": "error"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "sender",
        "type": "address"
      }
    ],
    "name": "ERC721InvalidSender",
    "type": "error"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "ERC721NonexistentToken",
    "type": "error"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "owner",
        "type": "address"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "approved",
        "type": "address"
      },
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "Approval",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "owner",
        "type": "address"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "operator",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "bool",
        "name": "approved",
        "type": "bool"
      }
    ],
    "name": "ApprovalForAll",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "eventId",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "string",
        "name": "name",
        "type": "string"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "organizer",
        "type": "address"
      }
    ],
    "name": "EventCreated",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "eventId",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "bool",
        "name": "active",
        "type": "bool"
      }
    ],
    "name": "SalesStatusChanged",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "eventId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "buyer",
        "type": "address"
      }
    ],
    "name": "TicketPurchased",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "eventId",
        "type": "uint256"
      }
    ],
    "name": "TicketUsed",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "from",
        "type": "address"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "to",
        "type": "address"
      },
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "Transfer",
    "type": "event"
  },
  {
    "inputs": [],
    "name": "MAX_TICKETS_PER_WALLET",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "to",
        "type": "address"
      },
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "approve",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "owner",
        "type": "address"
      }
    ],
    "name": "balanceOf",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "eventId",
        "type": "uint256"
      }
    ],
    "name": "buyTicket",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "payable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "string",
        "name": "name",
        "type": "string"
      },
      {
        "internalType": "string",
        "name": "venue",
        "type": "string"
      },
      {
        "internalType": "uint256",
        "name": "date",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "price",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "maxTickets",
        "type": "uint256"
      }
    ],
    "name": "createEvent",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "eventCount",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "name": "eventInfo",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "id",
        "type": "uint256"
      },
      {
        "internalType": "string",
        "name": "name",
        "type": "string"
      },
      {
        "internalType": "string",
        "name": "venue",
        "type": "string"
      },
      {
        "internalType": "uint256",
        "name": "date",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "price",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "maxTickets",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "sold",
        "type": "uint256"
      },
      {
        "internalType": "address payable",
        "name": "organizer",
        "type": "address"
      },
      {
        "internalType": "bool",
        "name": "salesActive",
        "type": "bool"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "getApproved",
    "outputs": [
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "holder",
        "type": "address"
      }
    ],
    "name": "getTicketsOf",
    "outputs": [
      {
        "internalType": "uint256[]",
        "name": "",
        "type": "uint256[]"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "owner",
        "type": "address"
      },
      {
        "internalType": "address",
        "name": "operator",
        "type": "address"
      }
    ],
    "name": "isApprovedForAll",
    "outputs": [
      {
        "internalType": "bool",
        "name": "",
        "type": "bool"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "markUsed",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "name",
    "outputs": [
      {
        "internalType": "string",
        "name": "",
        "type": "string"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "ownerOf",
    "outputs": [
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "from",
        "type": "address"
      },
      {
        "internalType": "address",
        "name": "to",
        "type": "address"
      },
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "safeTransferFrom",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "from",
        "type": "address"
      },
      {
        "internalType": "address",
        "name": "to",
        "type": "address"
      },
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      },
      {
        "internalType": "bytes",
        "name": "data",
        "type": "bytes"
      }
    ],
    "name": "safeTransferFrom",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "operator",
        "type": "address"
      },
      {
        "internalType": "bool",
        "name": "approved",
        "type": "bool"
      }
    ],
    "name": "setApprovalForAll",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "eventId",
        "type": "uint256"
      },
      {
        "internalType": "bool",
        "name": "active",
        "type": "bool"
      }
    ],
    "name": "setSalesActive",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "bytes4",
        "name": "interfaceId",
        "type": "bytes4"
      }
    ],
    "name": "supportsInterface",
    "outputs": [
      {
        "internalType": "bool",
        "name": "",
        "type": "bool"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "symbol",
    "outputs": [
      {
        "internalType": "string",
        "name": "",
        "type": "string"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "ticketCount",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "name": "tickets",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "eventId",
        "type": "uint256"
      },
      {
        "internalType": "bool",
        "name": "used",
        "type": "bool"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      },
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "name": "ticketsBought",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "tokenURI",
    "outputs": [
      {
        "internalType": "string",
        "name": "",
        "type": "string"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "from",
        "type": "address"
      },
      {
        "internalType": "address",
        "name": "to",
        "type": "address"
      },
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "transferFrom",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      },
      {
        "internalType": "address",
        "name": "holder",
        "type": "address"
      }
    ],
    "name": "verifyTicket",
    "outputs": [
      {
        "internalType": "bool",
        "name": "valid",
        "type": "bool"
      },
      {
        "internalType": "uint256",
        "name": "eventId",
        "type": "uint256"
      },
      {
        "internalType": "bool",
        "name": "used",
        "type": "bool"
      },
      {
        "internalType": "address",
        "name": "owner",
        "type": "address"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  }
];
let web3;       // Web3 instance
let contract;   // contract object
let account;    // connected wallet address

// ---------------------------------------------------------------------
//  Wallet connection
// ---------------------------------------------------------------------
async function connectWallet() {
  if (!window.ethereum) {
    showStatus("MetaMask not found. Please install the MetaMask browser extension.", "error");
    return;
  }
  try {
    web3 = new Web3(window.ethereum);
    const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
    account = accounts[0];

    await ensureSepolia();

    contract = new web3.eth.Contract(ABI, CONTRACT_ADDRESS);

    document.getElementById("accountLabel").textContent = shortAddr(account);
    document.getElementById("connectBtn").textContent = "Connected";
    document.getElementById("connectBtn").disabled = true;
    hideStatus();
    await refreshAll();

    // Reload data if the user switches accounts or networks in MetaMask
    window.ethereum.on("accountsChanged", () => window.location.reload());
    window.ethereum.on("chainChanged", () => window.location.reload());
  } catch (err) {
    showStatus("Could not connect: " + errorMessage(err), "error");
  }
}

async function ensureSepolia() {
  const chainId = await window.ethereum.request({ method: "eth_chainId" });
  if (chainId !== SEPOLIA_CHAIN_ID) {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: SEPOLIA_CHAIN_ID }],
    });
  }
}

function requireConnection() {
  if (!contract) {
    showStatus("Please connect MetaMask first.", "error");
    return false;
  }
  return true;
}

async function refreshAll() {
  if (!requireConnection()) return;
    await Promise.all([loadEvents(), loadMyTickets(), showBalance()]);
}
// Show the connected wallet's ETH balance next to the address in the header
async function showBalance() {
  try {
    const wei = await web3.eth.getBalance(account);                       // read, free
    const eth = Number(web3.utils.fromWei(wei, "ether")).toFixed(4);     // wei -> ETH
    let el = document.getElementById("balanceLabel");
    if (!el) {
      el = document.createElement("span");
      el.id = "balanceLabel";
      el.style.marginLeft = "8px";
      document.getElementById("accountLabel").insertAdjacentElement("afterend", el);
    }
    el.textContent = eth + " ETH";
  } catch (err) {
    console.error("Could not load balance:", err);
  }
}
// ---------------------------------------------------------------------
//  READ data from the blockchain (.call() - free, no gas)
// ---------------------------------------------------------------------
async function loadEvents() {
  const box = document.getElementById("eventsList");
  try {
    const count = Number(await contract.methods.eventCount().call());
    if (count === 0) {
      box.innerHTML = '<p class="muted">No events yet. Create one below!</p>';
      return;
    }

    box.innerHTML = "";
    for (let id = count; id >= 1; id--) {
      const e = await contract.methods.eventInfo(id).call();
      const isOrganizer = e.organizer.toLowerCase() === account.toLowerCase();
      const sold = Number(e.sold);
      const max = Number(e.maxTickets);
      const soldOut = sold >= max;
      const started = Number(e.date) * 1000 <= Date.now();
      const canBuy = e.salesActive && !soldOut && !started;

      let stateBadge = '<span class="badge ok">On sale</span>';
      if (soldOut) stateBadge = '<span class="badge bad">Sold out</span>';
      else if (started) stateBadge = '<span class="badge bad">Event started</span>';
      else if (!e.salesActive) stateBadge = '<span class="badge bad">Sales paused</span>';

      const div = document.createElement("div");
      div.className = "item";
      div.innerHTML = `
        <h3>${esc(e.name)}</h3>
        <div class="meta">📍 ${esc(e.venue)}</div>
        <div class="meta">📅 ${new Date(Number(e.date) * 1000).toLocaleString()}</div>
        <div class="meta">🎫 ${sold} / ${max} sold</div>
        <div class="price">${web3.utils.fromWei(e.price, "ether")} ETH</div>
        <div class="row">${stateBadge}${isOrganizer ? '<span class="badge org">You are the organizer</span>' : ""}</div>
        <div class="row">
          <button ${canBuy ? "" : "disabled"} onclick="buyTicket(${id}, '${e.price.toString()}')">Buy Ticket</button>
          ${isOrganizer
            ? `<button class="secondary" onclick="setSales(${id}, ${!e.salesActive})">${e.salesActive ? "Pause sales" : "Resume sales"}</button>`
            : ""}
        </div>`;
      box.appendChild(div);
    }
  } catch (err) {
    box.innerHTML = `<p class="muted">Could not load events: ${esc(errorMessage(err))}<br>
      Check that CONTRACT_ADDRESS in app.js is correct and MetaMask is on Sepolia.</p>`;
  }
}

async function loadMyTickets() {
  const box = document.getElementById("myTickets");
  try {
    const ids = await contract.methods.getTicketsOf(account).call();
    if (ids.length === 0) {
      box.innerHTML = '<p class="muted">You don\'t own any tickets yet.</p>';
      return;
    }

    box.innerHTML = "";
    for (const rawId of ids) {
      const tokenId = Number(rawId);
      const t = await contract.methods.tickets(tokenId).call();
      const e = await contract.methods.eventInfo(t.eventId).call();

      const div = document.createElement("div");
      div.className = "item";
      div.innerHTML = `
        <h3>Ticket #${tokenId}</h3>
        <div class="meta">${esc(e.name)} · ${esc(e.venue)}</div>
        <div class="meta">📅 ${new Date(Number(e.date) * 1000).toLocaleString()}</div>
        ${t.used ? '<span class="badge bad">Used</span>' : '<span class="badge ok">Valid</span>'}
        <a class="meta" target="_blank" rel="noopener"
           href="${EXPLORER}/nft/${CONTRACT_ADDRESS}/${tokenId}">View NFT on Etherscan ↗</a>
        ${t.used ? "" : `
          <input id="to-${tokenId}" placeholder="Send to address 0x..." />
          <button class="secondary" onclick="transferTicket(${tokenId})">Transfer Ticket</button>`}`;
      box.appendChild(div);
    }
  } catch (err) {
    box.innerHTML = `<p class="muted">Could not load tickets: ${esc(errorMessage(err))}</p>`;
  }
}

async function verifyTicket() {
  if (!requireConnection()) return;
  const tokenId = document.getElementById("vTokenId").value;
  const holder = document.getElementById("vHolder").value.trim();
  const out = document.getElementById("verifyResult");

  if (!tokenId || !web3.utils.isAddress(holder)) {
    out.innerHTML = '<span class="badge bad">Enter a ticket ID and a valid wallet address</span>';
    return;
  }
  try {
    const r = await contract.methods.verifyTicket(tokenId, holder).call();
    if (r.owner === "0x0000000000000000000000000000000000000000") {
      out.innerHTML = '<span class="badge bad">❌ Ticket does not exist</span>';
    } else if (r.valid) {
      const e = await contract.methods.eventInfo(r.eventId).call();
      out.innerHTML = `<span class="badge ok">✅ VALID</span> Ticket #${tokenId} for <b>${esc(e.name)}</b> belongs to this wallet and has not been used.`;
    } else if (r.used) {
      out.innerHTML = '<span class="badge bad">❌ Already used</span> This ticket has already been checked in.';
    } else {
      out.innerHTML = `<span class="badge bad">❌ Wrong owner</span> This ticket belongs to ${shortAddr(r.owner)}.`;
    }
  } catch (err) {
    out.innerHTML = `<span class="badge bad">Error: ${esc(errorMessage(err))}</span>`;
  }
}

// ---------------------------------------------------------------------
//  WRITE data to the blockchain (.send() - transaction, costs gas)
// ---------------------------------------------------------------------
async function createNewEvent() {
  if (!requireConnection()) return;
  const name = document.getElementById("evName").value.trim();
  const venue = document.getElementById("evVenue").value.trim();
  const dateStr = document.getElementById("evDate").value;
  const priceEth = document.getElementById("evPrice").value;
  const max = document.getElementById("evMax").value;

  if (!name || !venue || !dateStr || priceEth === "" || !max) {
    showStatus("Please fill in every field.", "error");
    return;
  }
  const date = Math.floor(new Date(dateStr).getTime() / 1000);   // to Unix seconds
  const priceWei = web3.utils.toWei(priceEth, "ether");          // ETH -> wei

  await sendTx(
    contract.methods.createEvent(name, venue, date, priceWei, max),
    {},
    "Event created!"
  );
}

async function buyTicket(eventId, priceWei) {
  if (!requireConnection()) return;
  await sendTx(contract.methods.buyTicket(eventId), { value: priceWei }, "Ticket purchased! It's now in My Tickets.");
}

async function transferTicket(tokenId) {
  if (!requireConnection()) return;
  const to = document.getElementById(`to-${tokenId}`).value.trim();
  if (!web3.utils.isAddress(to)) {
    showStatus("Enter a valid recipient address.", "error");
    return;
  }
  // Standard ERC-721 transfer function
  await sendTx(contract.methods.transferFrom(account, to, tokenId), {}, `Ticket #${tokenId} transferred!`);
}

async function markUsed() {
  if (!requireConnection()) return;
  const tokenId = document.getElementById("vTokenId").value;
  const holder = document.getElementById("vHolder").value.trim();
  if (!tokenId || !web3.utils.isAddress(holder)) {
    showStatus("Enter the ticket number and the guest's wallet address first.", "error");
    return;
  }
  // Only check in if this wallet really owns an unused ticket
  const r = await contract.methods.verifyTicket(tokenId, holder).call();
  if (!r.valid) {
    showStatus(`Check-in blocked: this wallet doesn't hold a valid ticket #${tokenId}.`, "error");
    await verifyTicket();
    return;
  }
  await sendTx(contract.methods.markUsed(tokenId), {}, `Ticket #${tokenId} checked in.`);
  await verifyTicket();
}

// Shared helper: send a transaction, show progress, refresh the page data
async function sendTx(method, extra, successMsg) {
  try {
    showStatus("Please confirm the transaction in MetaMask…", "info");
    const receipt = await method.send({ from: account, ...extra });
    showStatus(
      `${successMsg} <a target="_blank" rel="noopener" href="${EXPLORER}/tx/${receipt.transactionHash}">View transaction ↗</a>`,
      "success"
    );
    await refreshAll();
  } catch (err) {
    showStatus("Transaction failed: " + esc(errorMessage(err)), "error");
  }
}

// ---------------------------------------------------------------------
//  Small utilities
// ---------------------------------------------------------------------
function showStatus(html, type) {
  const s = document.getElementById("status");
  s.className = "status " + type;
  s.innerHTML = html;
}
function hideStatus() {
  document.getElementById("status").className = "status hidden";
}
function shortAddr(a) {
  return a.slice(0, 6) + "…" + a.slice(-4);
}
function esc(text) {
  const d = document.createElement("div");
  d.textContent = String(text);
  return d.innerHTML;
}
function errorMessage(err) {
  // Pull the most useful message (e.g. the Solidity require() reason) out of the error
  return (
    err?.innerError?.message ||
    err?.cause?.message ||
    err?.data?.message ||
    err?.reason ||
    err?.message ||
    String(err)
  ).replace("execution reverted: ", "");
}

// Footer link to the contract on Etherscan
document.getElementById("contractLink").textContent = CONTRACT_ADDRESS;
document.getElementById("contractLink").href = `${EXPLORER}/address/${CONTRACT_ADDRESS}`;
