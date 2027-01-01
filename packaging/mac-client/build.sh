#!/usr/bin/env bash
#
# Build Lisa.app — native Mac client hosting the full chat GUI.
#
# Phases:
#   1. swift build -c release  (universal binary, falls back to host arch)
#   2. iconset → .icns from src/web/assets/lisa-mascot.png (1024x1024)
#   3. assemble Lisa.app bundle (Contents/MacOS, Resources, Info.plist)
#   3.5 embed the backend + a Node runtime (embed-runtime.sh) so the app is
#       self-contained — compiles the backend; LISA_SKIP_EMBED=1 skips it
#   4. ad-hoc codesign so Gatekeeper at least doesn't reject outright
#
# Output: packaging/mac-client/Lisa.app
#
# Usage:
#   bash build.sh           # release (default)
#   bash build.sh --debug   # debug
#
set -euo pipefail

CONFIG="release"
if [ "${1:-}" = "--debug" ]; then
    CONFIG="debug"
fi

# Resolve this script's directory BEFORE the cd, and use it for every sibling
# path below. `dirname "$0"` is relative to the ORIGINAL cwd, so re-deriving it
# after the cd resolves against the wrong base: `bash packaging/mac-client/build.sh`
# from the repo root looked for packaging/mac-client/packaging/mac-client/… .
# CI happens to invoke this as `cd packaging/mac-client && bash build.sh`, where
# dirname is "." and the bug is invisible.
HERE="$(cd "$(dirname "$0")" && pwd)"
cd "$HERE"
REPO_ROOT="$(cd ../.. && pwd)"
# App icon: the dedicated pixel-girl icon (scripts/generate-app-icon.ts),
# falling back to the website mascot if it hasn't been generated.
MASCOT="$HERE/Resources/app-icon-1024.png"
if [ ! -f "$MASCOT" ]; then
    MASCOT="$REPO_ROOT/src/web/assets/lisa-mascot.png"
fi

if [ ! -f "$MASCOT" ]; then
    echo "✗ icon PNG not found at $MASCOT" >&2
    echo "  (this script expects to be run from packaging/mac-client/ inside the LISA repo)" >&2
    exit 1
fi

# ── 1. compile ──────────────────────────────────────────────────────
echo "▸ swift build -c $CONFIG"
if ! swift build -c "$CONFIG" --arch arm64 --arch x86_64 2>/dev/null; then
    echo "  (universal build failed, falling back to host arch)"
    swift build -c "$CONFIG"
fi

BIN=""
for candidate in \
    ".build/apple/Products/Release/Lisa" \
    ".build/apple/Products/Debug/Lisa" \
    ".build/release/Lisa" \
    ".build/debug/Lisa" ; do
    if [ -x "$candidate" ]; then
        BIN="$candidate"
        break
    fi
done
if [ -z "$BIN" ]; then
    echo "✗ couldn't find compiled binary; check 'swift build' output above" >&2
    exit 1
fi
echo "▸ found binary at $BIN"

# ── 2. icon ─────────────────────────────────────────────────────────
echo "▸ generating .icns from $MASCOT"
ICONSET=".build/AppIcon.iconset"
rm -rf "$ICONSET"
mkdir -p "$ICONSET"

# Apple's iconutil expects these specific filenames + sizes.
declare -a SIZES=(
    "16:icon_16x16.png"
    "32:icon_16x16@2x.png"
    "32:icon_32x32.png"
    "64:icon_32x32@2x.png"
    "128:icon_128x128.png"
    "256:icon_128x128@2x.png"
    "256:icon_256x256.png"
    "512:icon_256x256@2x.png"
    "512:icon_512x512.png"
    "1024:icon_512x512@2x.png"
)
for entry in "${SIZES[@]}"; do
    SIZE="${entry%%:*}"
    NAME="${entry##*:}"
    sips -z "$SIZE" "$SIZE" "$MASCOT" --out "$ICONSET/$NAME" >/dev/null
done

ICNS=".build/AppIcon.icns"
iconutil -c icns "$ICONSET" -o "$ICNS"
echo "▸ icon: $ICNS"

# ── 3. assemble bundle ──────────────────────────────────────────────
APP="Lisa.app"
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS"
mkdir -p "$APP/Contents/Resources"

cp "$BIN" "$APP/Contents/MacOS/Lisa"
chmod +x "$APP/Contents/MacOS/Lisa"
cp Resources/Info.plist "$APP/Contents/Info.plist"
# Stamp the real version into the bundle (the static plist value is only a
# fallback). Single source of truth: LISA_APP_VERSION (set by build-mac-apps.sh)
# else the repo's package.json — so the About box tracks the release instead of
# being stuck at a hardcoded number.
APP_VERSION="${LISA_APP_VERSION:-$(node -p "require('../../package.json').version" 2>/dev/null || echo "")}"
if [ -n "$APP_VERSION" ]; then
    /usr/libexec/PlistBuddy -c "Set :CFBundleShortVersionString $APP_VERSION" "$APP/Contents/Info.plist" 2>/dev/null || true
    /usr/libexec/PlistBuddy -c "Set :CFBundleVersion $APP_VERSION" "$APP/Contents/Info.plist" 2>/dev/null || true
    echo "    version:  $APP_VERSION"
fi
cp "$ICNS" "$APP/Contents/Resources/AppIcon.icns"
cp -R Resources/*.lproj "$APP/Contents/Resources/"
cp Resources/Wakie-LICENSE "$APP/Contents/Resources/"
# The first-run, agent and Room recovery views also render without a backend.
ART="$REPO_ROOT/src/web/assets"
cp "$ART"/visuals/soft-ink-v1/{welcome,room}.webp \
   "$ART"/visuals/soft-ink-motion-v1/confused-static.webp \
   "$ART"/agents/{lisa,claude,codex}.webp "$APP/Contents/Resources/"
# Menu bar icon — small face crop loaded by MenuBarController. Bundled
# at 36×36 (we set image.size to 18pt at runtime so AppKit treats it
# as a retina-ready image source).
if [ -f Resources/MenuBarIcon.png ]; then
    cp Resources/MenuBarIcon.png "$APP/Contents/Resources/MenuBarIcon.png"
fi

# ── 3.5 embed the backend + Node runtime ────────────────────────────
# Without this the app is only a window: it spawns `lisa serve --web` off the
# login shell's PATH, so a user who just downloaded the DMG has no backend at
# all. embed-runtime.sh stages dist/ + production node_modules + an official
# node into Contents/Resources. LISA_SKIP_EMBED=1 skips it for fast Swift-only
# iteration (the app falls back to `lisa` on PATH, as it always did).
bash "$HERE/embed-runtime.sh" "$APP"

# ── 4. ad-hoc sign ──────────────────────────────────────────────────
# Proper signing (Developer ID + notarization) is Phase 4.
# NB: the embedded node is signed by embed-runtime.sh — --deep does not reach
# a bare Mach-O under Resources/, and it must be signed to run on arm64.
codesign --force --deep --sign - "$APP" >/dev/null 2>&1 || true

# Force Finder/Dock to pick up the new icon (the system caches by bundle path).
touch "$APP" "$APP/Contents/Info.plist"

echo ""
echo "✓ built $(pwd)/$APP"
echo ""
echo "To launch:    open $APP"
echo "To install:   cp -r $APP /Applications/"
