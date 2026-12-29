#!/bin/sh
# Registers the native host in Brave and Chromium (for your user only).
# Usage: ./install.sh               install
#        ./install.sh --uninstall   uninstall
set -eu
here=$(cd "$(dirname "$0")" && pwd)
name=com.claudio.barra_ajedrez
for base in "$HOME/.config/BraveSoftware/Brave-Browser" "$HOME/.config/chromium"; do
  [ -d "$base" ] || continue
  f="$base/NativeMessagingHosts/$name.json"
  if [ "${1:-}" = "--uninstall" ]; then rm -f "$f"; echo "Removed: $f"; continue; fi
  mkdir -p "$base/NativeMessagingHosts"
  cat > "$f" <<J
{
  "name": "$name",
  "description": "Stockfish evaluation for the chess evaluation bar",
  "path": "$here/host/host.py",
  "type": "stdio",
  "allowed_origins": ["chrome-extension://chbjpfcfikpiadoepjjpgphnokecgecc/"]
}
J
  echo "Installed: $f"
done
