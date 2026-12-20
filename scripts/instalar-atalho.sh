#!/usr/bin/env bash
# Coloca o Lume no menu de aplicativos do Linux (só para o seu usuário), com o logo.
set -euo pipefail
DIR="$(cd "$(dirname "$0")/.." && pwd)"
ICONS="$HOME/.local/share/icons/hicolor"
for s in 16 32 48 64 128 256 512; do
  mkdir -p "$ICONS/${s}x${s}/apps"
  cp "$DIR/src/assets/icons/${s}x${s}.png" "$ICONS/${s}x${s}/apps/lume.png"
done
mkdir -p "$ICONS/scalable/apps"
cp "$DIR/src/assets/logo.svg" "$ICONS/scalable/apps/lume.svg"
gtk-update-icon-cache -f -t "$ICONS" >/dev/null 2>&1 || true

DEST="$HOME/.local/share/applications/lume.desktop"
mkdir -p "$(dirname "$DEST")"
cat > "$DEST" <<DESKTOP
[Desktop Entry]
Type=Application
Name=Lume
Comment=Leitor de livros PDF e EPUB
Exec=sh -c 'cd "$DIR" && npx electron .'
Icon=lume
StartupWMClass=Lume
Terminal=false
Categories=Office;Viewer;
DESKTOP
update-desktop-database "$(dirname "$DEST")" >/dev/null 2>&1 || true
echo "Atalho criado em $DEST"
