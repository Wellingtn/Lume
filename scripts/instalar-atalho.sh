#!/usr/bin/env bash
# Coloca a Estante no menu de aplicativos do Linux (só para o seu usuário), com o logo.
set -euo pipefail
DIR="$(cd "$(dirname "$0")/.." && pwd)"
ICONS="$HOME/.local/share/icons/hicolor"
for s in 16 32 48 64 128 256 512; do
  mkdir -p "$ICONS/${s}x${s}/apps"
  cp "$DIR/src/assets/icons/${s}x${s}.png" "$ICONS/${s}x${s}/apps/estante.png"
done
mkdir -p "$ICONS/scalable/apps"
cp "$DIR/src/assets/logo.svg" "$ICONS/scalable/apps/estante.svg"
gtk-update-icon-cache -f -t "$ICONS" >/dev/null 2>&1 || true

DEST="$HOME/.local/share/applications/estante.desktop"
mkdir -p "$(dirname "$DEST")"
cat > "$DEST" <<DESKTOP
[Desktop Entry]
Type=Application
Name=Estante
Comment=Leitor de livros PDF e EPUB
Exec=sh -c 'cd "$DIR" && npx electron .'
Icon=estante
StartupWMClass=Estante
Terminal=false
Categories=Office;Viewer;
DESKTOP
update-desktop-database "$(dirname "$DEST")" >/dev/null 2>&1 || true
echo "Atalho criado em $DEST"
