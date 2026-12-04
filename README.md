# 🎟️ ChainTix — NFT Event Ticketing on Ethereum

ChainTix is a decentralized application (dApp) for selling and verifying event tickets. Each ticket is an **ERC-721 NFT**. Organizers create events, buyers pay in ETH and receive a ticket NFT in their wallet, and at the door the organizer verifies ownership and checks the ticket in. Because ownership is recorded on the blockchain, a ticket can't be faked, copied, or used twice.

> Blockchain final project. Group project for the course, deployed on the **Sepolia** Ethereum testnet.

![ChainTix screenshot](docs/images/Homepage.png)

---

## 🔗 Links

| | |
|---|---|
| **Live site** | https://akhilsampathvinay.github.io/chaintix-nft-ticketing/ |
| **Contract address (Sepolia)** |0xea0Bbd0bd46111016d8805DbB6046c40EF28b36b|
| **Contract on Etherscan** | https://sepolia.etherscan.io/address/0xea0Bbd0bd46111016d8805DbB6046c40EF28b36b |
| **Demo video** |https://canva.link/dyme16gz3xr6bvu|

---

## ✨ Features

- **Create events:** name, venue, date, price in ETH, and ticket limit
- **Buy tickets:** pay ETH; a unique ERC-721 NFT is minted to your wallet and the payment goes straight to the organizer
- **My Tickets:** see every ticket NFT your wallet owns, with a link to view it on Etherscan
- **Transfer tickets:** send a ticket to a friend's wallet
- **Organizer dashboard:** totals for your events (tickets sold, ETH earned, guests checked in), per-event progress bars, pause/resume sales, and a guest list with one-click check-in
- **Door check-in:** the organizer verifies that a wallet owns the ticket, then marks it used
- **Rules enforced by the smart contract:**
  - wrong payment amounts are rejected
  - sold-out events and events that have already started can't sell tickets
  - only the event's organizer can check tickets in
  - used tickets can't be transferred or resold
  - each wallet can buy at most **4 tickets per event** (anti-scalping)
- **Ember, the help assistant:** a chat box that answers common questions and reads live data from the smart contract (events and tickets left, your tickets, your balance). It is rule-based, so it needs no API key.
- **Help & support panel:** FAQs, chat, and email support with a pre-filled problem report.
- **Behind the scenes panel:** a live log of every call the page makes to the smart contract: free reads, transactions being signed, sent and mined (block, gas, Etherscan link), the events the contract emits, and the reason when the contract rejects something
- **Live stats:** the page header shows events and tickets issued, read from the contract.
- **On-chain NFT artwork and metadata:** `tokenURI()` generates each ticket's image and details on the blockchain itself, so MetaMask and Etherscan can display the ticket with no server or IPFS needed. The status changes from "Valid" to "Used" after check-in.
  
![NFT Evet Lst](docs/images/Events.png)

![NFT ticket artwork](docs/images/Ticket.png)

---

## 🏗️ Architecture

```
 User (browser)
      │
      ▼
 index.html / style.css / app.js      ← front end
      │   Web3.js  (.call() = read, free · .send() = write, costs gas)
      ▼
 MetaMask wallet                      ← signs transactions
      │
      ▼
 Ethereum Sepolia testnet
      │
      ▼
 EventTicket.sol (ERC-721 smart contract, built on OpenZeppelin)
```

## 🧰 Tech Stack

| Layer | Technology |
|---|---|
| Smart contract | Solidity ^0.8.24, OpenZeppelin ERC-721 |
| Blockchain | Ethereum Sepolia testnet |
| Development / deploy | Remix IDE + MetaMask |
| Front end | HTML, CSS, JavaScript |
| Blockchain library | Web3.js v4 |

---

## 📁 Project Structure

```
chaintix/
├── contracts/
│   └── EventTicket.sol    # Solidity smart contract (ERC-721)
├── test/
│   └── EventTicket.test.js # 35 automated tests (Hardhat)
├── hardhat.config.js      # Test configuration (not needed for Remix)
├── package.json           # Test dependencies
├── index.html             # Web page layout
├── style.css              # Styling
├── app.js                 # Web3.js logic + contract ABI
├── assistant.js           # Ember chat assistant, help panel, live stats
├── organizer.js           # Organizer dashboard (sales, earnings, guest list)
├── activity.js            # Behind the scenes: live blockchain activity log
├── docs/images/           # Dragon art, screenshots for README / report
├── report/                # Final report, slides, declaration worksheet
└── README.md
```

> The website files sit in the root folder so GitHub Pages can host them directly.

---

## 🚀 How to Run

### 1. Set up MetaMask
1. Install the [MetaMask](https://metamask.io) browser extension.
2. Turn on **Show test networks** and switch to **Sepolia**.
3. Get free Sepolia test ETH from a faucet. Search "Sepolia faucet."

### 2. Deploy the contract
1. Open [Remix](https://remix.ethereum.org) and create `EventTicket.sol` with the code from `contracts/`.
2. **Solidity Compiler** tab: choose version **0.8.24 or newer**, then click **Compile**.
3. **Deploy & Run** tab: set Environment to **Injected Provider – MetaMask**, then click **Deploy**.
4. Copy the deployed contract address.

### 3. Connect the front end
1. In `app.js`, replace `PASTE_YOUR_CONTRACT_ADDRESS_HERE` with your contract address.
2. Serve the folder with a local web server. For example, use VS Code → **Live Server** → *Open with Live Server*. Opening the file directly won't work with MetaMask.
3. Click **Connect MetaMask**.

> If you change the contract, copy the new ABI from Remix (Compiler tab → ABI) into `app.js`.

### 4. Run the automated tests (optional)
Requires [Node.js](https://nodejs.org) 18 or newer.
```bash
npm install
npx hardhat test          # runs all 35 tests
npm run test:gas          # same, plus gas cost per function
```

---

## 🎬 Demo Script

1. **Organizer account:** create an event (e.g. "UAB Spring Concert", 0.001 ETH).
2. **Buyer account:** buy a ticket. It appears under *My Tickets*.
3. Open the NFT on Etherscan to show it's a real on-chain token.
4. Transfer the ticket to a friend's address.
5. **Organizer:** verify against the old owner's wallet (❌ wrong owner), then the friend's wallet (✅ valid).
6. Click **Check In**, then verify again (❌ already used).

---

## ⚠️ Limitations & Future Work

- Check-in uses an address the attendee provides. A production version would use a **wallet-signed QR code**.
- The 4-per-wallet limit counts purchases, so a scalper with many wallets can still buy more. Identity checks would be needed to stop that fully.
- There is no resale price cap or royalty for organizers.
- There are no refunds for cancelled events.
- Every write costs gas, and users need a crypto wallet.

---

## 👥 Team

| Member | Role |
|---|---|
| CH.Akhil Sampath Vinay | Smart contract, Github Repo & Webste Live |
| Knazara | Sepolia Deploymment |
| Neil Castelino | web3.js integration |
| G.Trisha Reedy| Front end (HTML/CSS) & Demo|
| N.Sarayu | Presentation & report |

### Team Git workflow
1. **Pull** before you start working (`git pull`, or *Fetch/Pull* in GitHub Desktop).
2. Make your changes and **commit** with a clear message, e.g. `Add ticket transfer button`.
3. **Push** your commits.
4. For bigger changes, work on a **branch** and open a **pull request** so a teammate can review it.
5. Never commit private keys or MetaMask seed phrases.
