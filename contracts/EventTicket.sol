// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

// OpenZeppelin's audited libraries. Remix downloads these imports automatically.
import "@openzeppelin/contracts/token/ERC721/ERC721.sol";   // the NFT standard
import "@openzeppelin/contracts/utils/Base64.sol";          // encode metadata on-chain
import "@openzeppelin/contracts/utils/Strings.sol";         // uint256 -> string

/// @title  ChainTix - EventTicket
/// @notice NFT event ticketing. Organizers create events; buyers pay ETH and receive
///         an ERC-721 ticket. At the door the organizer verifies ownership and marks
///         the ticket as used. Used tickets can never be transferred or reused.
/// @dev    Version 2 (Member 1): adds a per-wallet purchase limit (anti-scalping) and
///         fully on-chain NFT metadata + artwork through tokenURI().
contract EventTicket is ERC721 {
    using Strings for uint256;

    // =====================================================================
    //  Data
    // =====================================================================

    struct EventInfo {
        uint256 id;
        string name;
        string venue;
        uint256 date;              // Unix timestamp (seconds)
        uint256 price;             // ticket price in wei
        uint256 maxTickets;
        uint256 sold;
        address payable organizer;
        bool salesActive;
    }

    struct Ticket {
        uint256 eventId;
        bool used;
    }

    /// @notice A single wallet can buy at most this many tickets per event.
    uint256 public constant MAX_TICKETS_PER_WALLET = 4;

    uint256 public eventCount;    // events created so far (ids start at 1)
    uint256 public ticketCount;   // tickets minted so far (token ids start at 1)

    mapping(uint256 => EventInfo) public eventInfo;                        // eventId => event
    mapping(uint256 => Ticket) public tickets;                             // tokenId => ticket
    mapping(uint256 => mapping(address => uint256)) public ticketsBought;  // eventId => buyer => count

    // =====================================================================
    //  Events (logs the front end and Etherscan can read)
    // =====================================================================

    event EventCreated(uint256 indexed eventId, string name, address indexed organizer);
    event TicketPurchased(uint256 indexed tokenId, uint256 indexed eventId, address indexed buyer);
    event TicketUsed(uint256 indexed tokenId, uint256 indexed eventId);
    event SalesStatusChanged(uint256 indexed eventId, bool active);

    constructor() ERC721("ChainTix Ticket", "CTIX") {}

    // =====================================================================
    //  Organizer functions
    // =====================================================================

    /// @notice Create a new event. The caller becomes its organizer.
    /// @param name       event name (e.g. "UAB Spring Concert")
    /// @param venue      location
    /// @param date       start time as a Unix timestamp; must be in the future
    /// @param price      ticket price in wei (0 = free event)
    /// @param maxTickets total tickets available (at least 1)
    function createEvent(
        string calldata name,
        string calldata venue,
        uint256 date,
        uint256 price,
        uint256 maxTickets
    ) external returns (uint256) {
        require(bytes(name).length > 0, "Name required");
        require(maxTickets > 0, "Need at least 1 ticket");
        require(date > block.timestamp, "Date must be in the future");

        eventCount++;
        eventInfo[eventCount] = EventInfo({
            id: eventCount,
            name: name,
            venue: venue,
            date: date,
            price: price,
            maxTickets: maxTickets,
            sold: 0,
            organizer: payable(msg.sender),
            salesActive: true
        });

        emit EventCreated(eventCount, name, msg.sender);
        return eventCount;
    }

    /// @notice Pause or resume ticket sales. Only the event's organizer.
    function setSalesActive(uint256 eventId, bool active) external {
        require(msg.sender == eventInfo[eventId].organizer, "Only organizer");
        eventInfo[eventId].salesActive = active;
        emit SalesStatusChanged(eventId, active);
    }

    /// @notice Check a ticket in at the door. Only the event's organizer.
    function markUsed(uint256 tokenId) external {
        require(_ownerOf(tokenId) != address(0), "Ticket does not exist");
        Ticket storage t = tickets[tokenId];
        require(msg.sender == eventInfo[t.eventId].organizer, "Only organizer");
        require(!t.used, "Ticket already used");

        t.used = true;
        emit TicketUsed(tokenId, t.eventId);
    }

    // =====================================================================
    //  Buyer functions
    // =====================================================================

    /// @notice Buy one ticket. Send exactly the ticket price in ETH.
    ///         Mints a new NFT to the buyer and forwards the payment to the organizer.
    function buyTicket(uint256 eventId) external payable returns (uint256) {
        EventInfo storage e = eventInfo[eventId];
        require(e.id != 0, "Event does not exist");
        require(e.salesActive, "Sales are closed");
        require(block.timestamp < e.date, "Event already started");
        require(e.sold < e.maxTickets, "Sold out");
        require(msg.value == e.price, "Send the exact ticket price");
        require(
            ticketsBought[eventId][msg.sender] < MAX_TICKETS_PER_WALLET,
            "Ticket limit per wallet reached"
        );

        // Checks-Effects-Interactions: update state BEFORE any external call
        e.sold++;
        ticketsBought[eventId][msg.sender]++;
        ticketCount++;
        uint256 tokenId = ticketCount;
        tickets[tokenId] = Ticket({eventId: eventId, used: false});

        _safeMint(msg.sender, tokenId);

        // Pay the organizer
        (bool ok, ) = e.organizer.call{value: msg.value}("");
        require(ok, "Payment to organizer failed");

        emit TicketPurchased(tokenId, eventId, msg.sender);
        return tokenId;
    }

    // Transfers use the standard ERC-721 functions inherited from OpenZeppelin:
    //   transferFrom(from, to, tokenId) and safeTransferFrom(from, to, tokenId)

    // =====================================================================
    //  Read-only (free) functions
    // =====================================================================

    /// @notice Door check: does `holder` own this ticket, and is it unused?
    function verifyTicket(uint256 tokenId, address holder)
        external
        view
        returns (bool valid, uint256 eventId, bool used, address owner)
    {
        owner = _ownerOf(tokenId);
        if (owner == address(0)) {
            return (false, 0, false, address(0));
        }
        Ticket memory t = tickets[tokenId];
        valid = (owner == holder) && !t.used;
        return (valid, t.eventId, t.used, owner);
    }

    /// @notice All ticket token ids owned by an address.
    function getTicketsOf(address holder) external view returns (uint256[] memory) {
        uint256 count = balanceOf(holder);
        uint256[] memory result = new uint256[](count);
        uint256 idx = 0;
        for (uint256 i = 1; i <= ticketCount && idx < count; i++) {
            if (_ownerOf(i) == holder) {
                result[idx] = i;
                idx++;
            }
        }
        return result;
    }

    /// @notice ERC-721 metadata, generated fully on-chain (no server, no IPFS needed).
    ///         Wallets and Etherscan read this to show the ticket's name, details and image.
    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        _requireOwned(tokenId);   // reverts if the ticket does not exist

        Ticket memory t = tickets[tokenId];
        EventInfo storage e = eventInfo[t.eventId];

        string memory name = _clean(e.name);
        string memory venue = _clean(e.venue);
        string memory status = t.used ? "Used" : "Valid";
        string memory image = Base64.encode(bytes(_svg(tokenId, name, venue, status)));

        string memory part1 = string.concat(
            '{"name":"ChainTix #', tokenId.toString(), " - ", name, '",',
            '"description":"NFT ticket for ', name, " at ", venue, '.",',
            '"image":"data:image/svg+xml;base64,', image, '",'
        );
        string memory part2 = string.concat(
            '"attributes":[{"trait_type":"Event ID","value":', t.eventId.toString(), "},",
            '{"trait_type":"Venue","value":"', venue, '"},',
            '{"display_type":"date","trait_type":"Event Date","value":', e.date.toString(), "},",
            '{"trait_type":"Status","value":"', status, '"}]}'
        );

        return string.concat(
            "data:application/json;base64,",
            Base64.encode(bytes(string.concat(part1, part2)))
        );
    }

    // =====================================================================
    //  Internal helpers
    // =====================================================================

    /// @dev Rule: used tickets cannot be transferred or resold.
    ///      OpenZeppelin v5 calls _update on every mint, transfer and burn.
    function _update(address to, uint256 tokenId, address auth)
        internal
        override
        returns (address)
    {
        address from = _ownerOf(tokenId);
        if (from != address(0) && to != address(0)) {
            require(!tickets[tokenId].used, "Used tickets cannot be transferred");
        }
        return super._update(to, tokenId, auth);
    }

    /// @dev Builds the ticket artwork as an SVG image.
    function _svg(
        uint256 tokenId,
        string memory name,
        string memory venue,
        string memory status
    ) internal pure returns (string memory) {
        string memory color = keccak256(bytes(status)) == keccak256("Used") ? "#ef4444" : "#22c55e";
        return string.concat(
            '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">',
            '<rect width="400" height="400" rx="24" fill="#0f172a"/>',
            '<rect x="20" y="20" width="360" height="360" rx="18" fill="#16213d" stroke="#6366f1" stroke-width="3"/>',
            '<text x="40" y="80" font-family="Arial" font-size="30" font-weight="bold" fill="#e2e8f0">ChainTix</text>',
            '<text x="40" y="150" font-family="Arial" font-size="22" fill="#a5b4fc">', name, "</text>",
            '<text x="40" y="190" font-family="Arial" font-size="18" fill="#94a3b8">', venue, "</text>",
            string.concat(
                '<text x="40" y="300" font-family="Arial" font-size="20" fill="#e2e8f0">Ticket #', tokenId.toString(), "</text>",
                '<text x="40" y="340" font-family="Arial" font-size="20" font-weight="bold" fill="', color, '">', status, "</text>",
                "</svg>"
            )
        );
    }

    /// @dev Replaces characters that would break the JSON or SVG (" \ < > & and control
    ///      characters) with spaces, so user-entered names can't corrupt the metadata.
    function _clean(string memory input) internal pure returns (string memory) {
        bytes memory b = bytes(input);
        for (uint256 i = 0; i < b.length; i++) {
            bytes1 c = b[i];
            if (c == '"' || c == "\\" || c == "<" || c == ">" || c == "&" || uint8(c) < 0x20) {
                b[i] = " ";
            }
        }
        return string(b);
    }
}
