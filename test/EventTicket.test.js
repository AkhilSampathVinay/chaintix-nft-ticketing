// Automated tests for EventTicket.sol (ChainTix)
// Run with:  npx hardhat test
const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("ChainTix EventTicket", function () {
  let ticket, organizer, buyer, friend, stranger;
  const PRICE = ethers.parseEther("0.001");
  let eventDate;

  // Helper: decode the base64 JSON returned by tokenURI
  function decodeTokenURI(uri) {
    const prefix = "data:application/json;base64,";
    expect(uri.startsWith(prefix)).to.equal(true);
    return JSON.parse(Buffer.from(uri.slice(prefix.length), "base64").toString("utf8"));
  }

  beforeEach(async function () {
    [organizer, buyer, friend, stranger] = await ethers.getSigners();
    ticket = await ethers.deployContract("EventTicket");
    eventDate = (await time.latest()) + 7 * 24 * 60 * 60; // one week from now
    await ticket.connect(organizer).createEvent("UAB Spring Concert", "Bartow Arena", eventDate, PRICE, 10);
  });

  // ------------------------------------------------------------------
  describe("1. Deployment & ERC-721 standard", function () {
    it("has the right name and symbol", async function () {
      expect(await ticket.name()).to.equal("ChainTix Ticket");
      expect(await ticket.symbol()).to.equal("CTIX");
    });

    it("supports the ERC-721 and ERC-721 Metadata interfaces (ERC-165)", async function () {
      expect(await ticket.supportsInterface("0x80ac58cd")).to.equal(true); // ERC-721
      expect(await ticket.supportsInterface("0x5b5e139f")).to.equal(true); // ERC-721 Metadata
    });
  });

  // ------------------------------------------------------------------
  describe("2. createEvent", function () {
    it("stores the event with the caller as organizer", async function () {
      const e = await ticket.eventInfo(1);
      expect(e.name).to.equal("UAB Spring Concert");
      expect(e.venue).to.equal("Bartow Arena");
      expect(e.price).to.equal(PRICE);
      expect(e.maxTickets).to.equal(10n);
      expect(e.sold).to.equal(0n);
      expect(e.organizer).to.equal(organizer.address);
      expect(e.salesActive).to.equal(true);
      expect(await ticket.eventCount()).to.equal(1n);
    });

    it("emits EventCreated", async function () {
      await expect(ticket.createEvent("Hackathon", "UAB CS Building", eventDate, 0, 5))
        .to.emit(ticket, "EventCreated")
        .withArgs(2, "Hackathon", organizer.address);
    });

    it("rejects an empty name", async function () {
      await expect(ticket.createEvent("", "Venue", eventDate, PRICE, 5)).to.be.revertedWith("Name required");
    });

    it("rejects zero tickets", async function () {
      await expect(ticket.createEvent("X", "Venue", eventDate, PRICE, 0)).to.be.revertedWith("Need at least 1 ticket");
    });

    it("rejects a date in the past", async function () {
      const past = (await time.latest()) - 60;
      await expect(ticket.createEvent("X", "Venue", past, PRICE, 5)).to.be.revertedWith("Date must be in the future");
    });
  });

  // ------------------------------------------------------------------
  describe("3. buyTicket", function () {
    it("mints an NFT to the buyer and updates counters", async function () {
      await ticket.connect(buyer).buyTicket(1, { value: PRICE });
      expect(await ticket.ownerOf(1)).to.equal(buyer.address);
      expect(await ticket.balanceOf(buyer.address)).to.equal(1n);
      expect((await ticket.eventInfo(1)).sold).to.equal(1n);
      expect(await ticket.ticketsBought(1, buyer.address)).to.equal(1n);
      const t = await ticket.tickets(1);
      expect(t.eventId).to.equal(1n);
      expect(t.used).to.equal(false);
    });

    it("sends the payment straight to the organizer", async function () {
      await expect(ticket.connect(buyer).buyTicket(1, { value: PRICE })).to.changeEtherBalances(
        [buyer, organizer, ticket],
        [-PRICE, PRICE, 0]
      );
    });

    it("emits TicketPurchased", async function () {
      await expect(ticket.connect(buyer).buyTicket(1, { value: PRICE }))
        .to.emit(ticket, "TicketPurchased")
        .withArgs(1, 1, buyer.address);
    });

    it("rejects the wrong price (too little or too much)", async function () {
      await expect(ticket.connect(buyer).buyTicket(1, { value: PRICE - 1n })).to.be.revertedWith("Send the exact ticket price");
      await expect(ticket.connect(buyer).buyTicket(1, { value: PRICE + 1n })).to.be.revertedWith("Send the exact ticket price");
    });

    it("rejects an event that does not exist", async function () {
      await expect(ticket.connect(buyer).buyTicket(99, { value: PRICE })).to.be.revertedWith("Event does not exist");
    });

    it("rejects purchases when sold out", async function () {
      await ticket.createEvent("Small Show", "Room 101", eventDate, PRICE, 1);
      await ticket.connect(buyer).buyTicket(2, { value: PRICE });
      await expect(ticket.connect(friend).buyTicket(2, { value: PRICE })).to.be.revertedWith("Sold out");
    });

    it("rejects purchases after the event has started", async function () {
      await time.increaseTo(eventDate + 1);
      await expect(ticket.connect(buyer).buyTicket(1, { value: PRICE })).to.be.revertedWith("Event already started");
    });

    it("works for free events (price 0)", async function () {
      await ticket.createEvent("Free Talk", "Hall", eventDate, 0, 5);
      await ticket.connect(buyer).buyTicket(2, { value: 0 });
      expect(await ticket.ownerOf(1)).to.equal(buyer.address);
    });
  });

  // ------------------------------------------------------------------
  describe("4. Improvement: per-wallet ticket limit (anti-scalping)", function () {
    it("allows up to MAX_TICKETS_PER_WALLET and blocks the next one", async function () {
      const max = await ticket.MAX_TICKETS_PER_WALLET();
      expect(max).to.equal(4n);
      for (let i = 0; i < Number(max); i++) {
        await ticket.connect(buyer).buyTicket(1, { value: PRICE });
      }
      await expect(ticket.connect(buyer).buyTicket(1, { value: PRICE })).to.be.revertedWith("Ticket limit per wallet reached");
    });

    it("counts the limit per event, not across all events", async function () {
      await ticket.createEvent("Second Event", "Hall", eventDate, PRICE, 10);
      for (let i = 0; i < 4; i++) await ticket.connect(buyer).buyTicket(1, { value: PRICE });
      await ticket.connect(buyer).buyTicket(2, { value: PRICE }); // still allowed
      expect(await ticket.ticketsBought(2, buyer.address)).to.equal(1n);
    });

    it("does not limit other wallets", async function () {
      for (let i = 0; i < 4; i++) await ticket.connect(buyer).buyTicket(1, { value: PRICE });
      await ticket.connect(friend).buyTicket(1, { value: PRICE });
      expect(await ticket.balanceOf(friend.address)).to.equal(1n);
    });
  });

  // ------------------------------------------------------------------
  describe("5. setSalesActive", function () {
    it("lets the organizer pause and resume sales", async function () {
      await expect(ticket.setSalesActive(1, false)).to.emit(ticket, "SalesStatusChanged").withArgs(1, false);
      await expect(ticket.connect(buyer).buyTicket(1, { value: PRICE })).to.be.revertedWith("Sales are closed");
      await ticket.setSalesActive(1, true);
      await ticket.connect(buyer).buyTicket(1, { value: PRICE });
    });

    it("rejects anyone who is not the organizer", async function () {
      await expect(ticket.connect(stranger).setSalesActive(1, false)).to.be.revertedWith("Only organizer");
    });
  });

  // ------------------------------------------------------------------
  describe("6. Transfers (standard ERC-721)", function () {
    beforeEach(async function () {
      await ticket.connect(buyer).buyTicket(1, { value: PRICE });
    });

    it("lets the owner transfer a ticket to a friend", async function () {
      await ticket.connect(buyer).transferFrom(buyer.address, friend.address, 1);
      expect(await ticket.ownerOf(1)).to.equal(friend.address);
      expect(await ticket.getTicketsOf(friend.address)).to.deep.equal([1n]);
      expect(await ticket.getTicketsOf(buyer.address)).to.deep.equal([]);
    });

    it("blocks someone else from transferring your ticket", async function () {
      await expect(ticket.connect(stranger).transferFrom(buyer.address, stranger.address, 1))
        .to.be.revertedWithCustomError(ticket, "ERC721InsufficientApproval");
    });

    it("blocks transferring a ticket that has been used", async function () {
      await ticket.connect(organizer).markUsed(1);
      await expect(ticket.connect(buyer).transferFrom(buyer.address, friend.address, 1))
        .to.be.revertedWith("Used tickets cannot be transferred");
    });
  });

  // ------------------------------------------------------------------
  describe("7. verifyTicket & markUsed (door check-in)", function () {
    beforeEach(async function () {
      await ticket.connect(buyer).buyTicket(1, { value: PRICE });
    });

    it("reports a valid, unused ticket for its owner", async function () {
      const r = await ticket.verifyTicket(1, buyer.address);
      expect(r.valid).to.equal(true);
      expect(r.eventId).to.equal(1n);
      expect(r.used).to.equal(false);
      expect(r.owner).to.equal(buyer.address);
    });

    it("reports invalid for the wrong wallet", async function () {
      expect((await ticket.verifyTicket(1, stranger.address)).valid).to.equal(false);
    });

    it("reports invalid for a ticket that does not exist", async function () {
      const r = await ticket.verifyTicket(42, buyer.address);
      expect(r.valid).to.equal(false);
      expect(r.owner).to.equal(ethers.ZeroAddress);
    });

    it("lets the organizer check a ticket in, after which it is invalid", async function () {
      await expect(ticket.connect(organizer).markUsed(1)).to.emit(ticket, "TicketUsed").withArgs(1, 1);
      const r = await ticket.verifyTicket(1, buyer.address);
      expect(r.valid).to.equal(false);
      expect(r.used).to.equal(true);
    });

    it("rejects a second check-in of the same ticket", async function () {
      await ticket.connect(organizer).markUsed(1);
      await expect(ticket.connect(organizer).markUsed(1)).to.be.revertedWith("Ticket already used");
    });

    it("rejects check-in by anyone who is not the organizer (even the ticket owner)", async function () {
      await expect(ticket.connect(buyer).markUsed(1)).to.be.revertedWith("Only organizer");
      await expect(ticket.connect(stranger).markUsed(1)).to.be.revertedWith("Only organizer");
    });

    it("rejects check-in of a ticket that does not exist", async function () {
      await expect(ticket.connect(organizer).markUsed(42)).to.be.revertedWith("Ticket does not exist");
    });
  });

  // ------------------------------------------------------------------
  describe("8. Improvement: on-chain NFT metadata (tokenURI)", function () {
    beforeEach(async function () {
      await ticket.connect(buyer).buyTicket(1, { value: PRICE });
    });

    it("returns valid JSON metadata with name, image and attributes", async function () {
      const meta = decodeTokenURI(await ticket.tokenURI(1));
      expect(meta.name).to.equal("ChainTix #1 - UAB Spring Concert");
      expect(meta.description).to.contain("Bartow Arena");
      expect(meta.image.startsWith("data:image/svg+xml;base64,")).to.equal(true);
      const status = meta.attributes.find((a) => a.trait_type === "Status");
      expect(status.value).to.equal("Valid");
      const date = meta.attributes.find((a) => a.trait_type === "Event Date");
      expect(date.value).to.equal(eventDate);
    });

    it("updates the status to Used after check-in", async function () {
      await ticket.connect(organizer).markUsed(1);
      const meta = decodeTokenURI(await ticket.tokenURI(1));
      expect(meta.attributes.find((a) => a.trait_type === "Status").value).to.equal("Used");
      const svg = Buffer.from(meta.image.split(",")[1], "base64").toString("utf8");
      expect(svg).to.contain("Used");
    });

    it("keeps the JSON valid even if the event name has quotes or HTML", async function () {
      await ticket.createEvent('Rock "Live" <Night> & More', 'Hall "B"', eventDate, PRICE, 5);
      await ticket.connect(friend).buyTicket(2, { value: PRICE });
      const meta = decodeTokenURI(await ticket.tokenURI(2)); // would throw if JSON broke
      expect(meta.name).to.not.contain('"');
      const svg = Buffer.from(meta.image.split(",")[1], "base64").toString("utf8");
      expect(svg).to.not.contain("<Night>");
    });

    it("reverts for a ticket that does not exist", async function () {
      await expect(ticket.tokenURI(99)).to.be.revertedWithCustomError(ticket, "ERC721NonexistentToken");
    });
  });

  // ------------------------------------------------------------------
  describe("9. Full demo scenario", function () {
    it("create -> buy -> transfer -> verify -> check in", async function () {
      await ticket.connect(buyer).buyTicket(1, { value: PRICE });
      await ticket.connect(buyer).transferFrom(buyer.address, friend.address, 1);
      expect((await ticket.verifyTicket(1, buyer.address)).valid).to.equal(false);
      expect((await ticket.verifyTicket(1, friend.address)).valid).to.equal(true);
      await ticket.connect(organizer).markUsed(1);
      const r = await ticket.verifyTicket(1, friend.address);
      expect(r.valid).to.equal(false);
      expect(r.used).to.equal(true);
    });
  });
});
