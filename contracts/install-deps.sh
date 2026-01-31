#!/bin/bash
# Install Foundry dependencies

echo "Installing Foundry dependencies..."

# Install forge-std (Foundry standard library)
forge install foundry-rs/forge-std --no-commit

# Install OpenZeppelin contracts
forge install OpenZeppelin/openzeppelin-contracts --no-commit

# Install Pyth SDK
forge install pyth-network/pyth-sdk-solidity --no-commit

echo "Dependencies installed!"
echo "Run 'forge build' to compile contracts"
