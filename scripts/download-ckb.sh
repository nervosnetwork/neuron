#!/usr/bin/env bash
set -euo pipefail

CKB_VERSION=$(tr -d '\r\n' < .ckb-version)
CKB_LIGHT_VERSION=$(tr -d '\r\n' < .ckb-light-version)
ROOT_DIR=$(pwd) # Be sure to run this from root directory!
GITHUB_RELEASE_URL="https://github.com/nervosnetwork/ckb/releases/download"

function extract_zip() {
  local zip_file="$1"
  if command -v unzip >/dev/null 2>&1; then
    unzip -o "$zip_file"
  elif command -v pwsh >/dev/null 2>&1; then
    pwsh -NoProfile -Command "Expand-Archive -LiteralPath '${zip_file}' -DestinationPath '.' -Force"
  elif command -v powershell.exe >/dev/null 2>&1; then
    powershell.exe -NoProfile -Command "Expand-Archive -LiteralPath '${zip_file}' -DestinationPath '.' -Force"
  elif command -v 7z >/dev/null 2>&1; then
    7z x -y "$zip_file"
  else
    echo "Error: no zip extractor found (tried unzip, pwsh, powershell.exe, 7z)" >&2
    exit 1
  fi
}

function verify_non_empty() {
  local target_file="$1"
  if [[ ! -s "$target_file" ]]; then
    echo "Error: expected file is missing or empty: $target_file" >&2
    exit 1
  fi
}

function download_macos() {
  download_macos_x86_64
  download_macos_aarch64
}

function download_macos_x86_64() {
  # for macOS x64
  CKB_FILENAME="ckb_${CKB_VERSION}_x86_64-apple-darwin-portable"
  mkdir -p "$ROOT_DIR/packages/neuron-wallet/bin/mac"
  cd "$ROOT_DIR/packages/neuron-wallet/bin/mac"

  curl -fSL -O "${GITHUB_RELEASE_URL}/${CKB_VERSION}/${CKB_FILENAME}.zip"
  extract_zip "${CKB_FILENAME}.zip"
  cp "${CKB_FILENAME}/ckb" ./ckb-x64
  verify_non_empty ./ckb-x64
  rm -rf "$CKB_FILENAME" "${CKB_FILENAME}.zip"
}

function download_macos_aarch64() {
  # for macOS arm64
  CKB_FILENAME="ckb_${CKB_VERSION}_aarch64-apple-darwin-portable"
  mkdir -p "$ROOT_DIR/packages/neuron-wallet/bin/mac"
  cd "$ROOT_DIR/packages/neuron-wallet/bin/mac"

  curl -fSL -O "${GITHUB_RELEASE_URL}/${CKB_VERSION}/${CKB_FILENAME}.zip"
  extract_zip "${CKB_FILENAME}.zip"
  cp "${CKB_FILENAME}/ckb" ./ckb-arm64
  verify_non_empty ./ckb-arm64
  rm -rf "$CKB_FILENAME" "${CKB_FILENAME}.zip"
}

function download_macos_light() {
  # macOS
  CKB_FILENAME="ckb-light-client_${CKB_LIGHT_VERSION}-x86_64-darwin-portable"
  mkdir -p "$ROOT_DIR/packages/neuron-wallet/bin/mac" "$ROOT_DIR/packages/neuron-wallet/light"
  cd "$ROOT_DIR/packages/neuron-wallet/bin/mac"

  curl -fSL -O "https://github.com/nervosnetwork/ckb-light-client/releases/download/${CKB_LIGHT_VERSION}/${CKB_FILENAME}.tar.gz"
  tar -xzvf "${CKB_FILENAME}.tar.gz"
  cp ./config/testnet.toml ../../light/ckb_light_testnet.toml
  cp ./config/mainnet.toml ../../light/ckb_light_mainnet.toml
  verify_non_empty ./ckb-light-client
  verify_non_empty ../../light/ckb_light_testnet.toml
  verify_non_empty ../../light/ckb_light_mainnet.toml
  rm -rf ./config "${CKB_FILENAME}.tar.gz"
}

function download_linux() {
  # Linux
  CKB_FILENAME="ckb_${CKB_VERSION}_x86_64-unknown-linux-gnu-portable"
  mkdir -p "$ROOT_DIR/packages/neuron-wallet/bin/linux"
  cd "$ROOT_DIR/packages/neuron-wallet/bin/linux"

  curl -fSL -O "${GITHUB_RELEASE_URL}/${CKB_VERSION}/${CKB_FILENAME}.tar.gz"
  tar -xzvf "${CKB_FILENAME}.tar.gz"
  cp "${CKB_FILENAME}/ckb" ./
  verify_non_empty ./ckb
  rm -rf "$CKB_FILENAME" "${CKB_FILENAME}.tar.gz"
}

function download_linux_light() {
  # Linux
  CKB_FILENAME="ckb-light-client_${CKB_LIGHT_VERSION}-x86_64-linux-portable"
  mkdir -p "$ROOT_DIR/packages/neuron-wallet/bin/linux" "$ROOT_DIR/packages/neuron-wallet/light"
  cd "$ROOT_DIR/packages/neuron-wallet/bin/linux"

  curl -fSL -O "https://github.com/nervosnetwork/ckb-light-client/releases/download/${CKB_LIGHT_VERSION}/${CKB_FILENAME}.tar.gz"
  tar -xzvf "${CKB_FILENAME}.tar.gz"
  cp ./config/testnet.toml ../../light/ckb_light_testnet.toml
  cp ./config/mainnet.toml ../../light/ckb_light_mainnet.toml
  verify_non_empty ./ckb-light-client
  verify_non_empty ../../light/ckb_light_testnet.toml
  verify_non_empty ../../light/ckb_light_mainnet.toml
  rm -rf ./config "${CKB_FILENAME}.tar.gz"
}

function download_windows() {
  # Windows
  CKB_FILENAME="ckb_${CKB_VERSION}_x86_64-pc-windows-msvc"
  mkdir -p "$ROOT_DIR/packages/neuron-wallet/bin/win"
  cd "$ROOT_DIR/packages/neuron-wallet/bin/win"

  curl -fSL -O "${GITHUB_RELEASE_URL}/${CKB_VERSION}/${CKB_FILENAME}.zip"
  extract_zip "${CKB_FILENAME}.zip"
  cp "${CKB_FILENAME}/ckb.exe" ./
  verify_non_empty ./ckb.exe
  rm -rf "$CKB_FILENAME" "${CKB_FILENAME}.zip"
}

function download_windows_light() {
  # Windows
  CKB_FILENAME="ckb-light-client_${CKB_LIGHT_VERSION}-x86_64-windows"
  mkdir -p "$ROOT_DIR/packages/neuron-wallet/bin/win" "$ROOT_DIR/packages/neuron-wallet/light"
  cd "$ROOT_DIR/packages/neuron-wallet/bin/win"

  curl -fSL -O "https://github.com/nervosnetwork/ckb-light-client/releases/download/${CKB_LIGHT_VERSION}/${CKB_FILENAME}.tar.gz"
  tar -xzvf "${CKB_FILENAME}.tar.gz"
  cp ./config/testnet.toml ../../light/ckb_light_testnet.toml
  cp ./config/mainnet.toml ../../light/ckb_light_mainnet.toml
  verify_non_empty ./ckb-light-client.exe
  verify_non_empty ../../light/ckb_light_testnet.toml
  verify_non_empty ../../light/ckb_light_mainnet.toml
  rm -rf ./config "${CKB_FILENAME}.tar.gz"
}

case "${1:-}" in
  mac)    download_macos; download_macos_light;;
  linux)  download_linux; download_linux_light;;
  win)    download_windows; download_windows_light;;
  *)
    if [[ "$OSTYPE" == "darwin"* ]]; then
      download_macos
      download_macos_light
    elif [[ "$OSTYPE" == "linux-gnu"* ]]; then
      download_linux
      download_linux_light
    else
      download_windows
      download_windows_light
    fi
  ;;
esac
