// Hardhat config - only needed for the automated tests (npx hardhat test).
// Remix does not use this file.
require("@nomicfoundation/hardhat-toolbox");

module.exports = {
  solidity: {
    version: "0.8.24",
    // Optimizer OFF to match Remix's default settings
    settings: { evmVersion: "cancun", optimizer: { enabled: false } },
  },
};
