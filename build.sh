#!/bin/zsh
set -eu
cd "${0:A:h}"
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
app="$stage/PetCursor.app"
icons="$stage/AppIcon.iconset"
mkdir -p "$app/Contents/"{MacOS,Resources} "$icons" dist
for size in 16 32 128 256 512; do
    sips -z $size $size Assets/AppIcon.png --out "$icons/icon_${size}x${size}.png" >/dev/null
    sips -z $((size*2)) $((size*2)) Assets/AppIcon.png --out "$icons/icon_${size}x${size}@2x.png" >/dev/null
done
iconutil -c icns "$icons" -o "$app/Contents/Resources/AppIcon.icns"
cp Resources/{cat.js,yarn.js,outfit.js,native_bridge.js} LICENSE "$app/Contents/Resources/"
[ -d Resources/Sounds ] && cp -R Resources/Sounds "$app/Contents/Resources/Sounds"
cp Info.plist "$app/Contents/"

# Build Universal binary (arm64 + x86_64) — Native JavaScriptCore + CoreGraphics (zero WKWebView!)
SWIFT_SRCS=(main.swift NativeRenderer.swift VFXOverlay.swift VolumeObserver.swift)
FRAMEWORKS=(-framework Cocoa -framework SwiftUI -framework AVFoundation -framework JavaScriptCore -framework CoreAudio -framework AudioToolbox)
xcrun swiftc -O -target arm64-apple-macosx14.0 "${FRAMEWORKS[@]}" "${SWIFT_SRCS[@]}" -o "$stage/PetCursor-arm64"
xcrun swiftc -O -target x86_64-apple-macosx14.0 "${FRAMEWORKS[@]}" "${SWIFT_SRCS[@]}" -o "$stage/PetCursor-x86_64"
lipo -create "$stage/PetCursor-arm64" "$stage/PetCursor-x86_64" -output "$app/Contents/MacOS/PetCursor"
strip -x "$app/Contents/MacOS/PetCursor"
xattr -cr "$app"
codesign --force --sign - "$app"
codesign --verify --strict "$app"
ditto -c -k --norsrc --noextattr --keepParent "$app" "$stage/PetCursor-macOS-Universal.zip"
mv "$stage/PetCursor-macOS-Universal.zip" "dist/PetCursor-macOS-Universal.zip"
rm -rf "dist/PetCursor.app"
ditto --norsrc --noextattr "$app" "dist/PetCursor.app"
codesign --verify "dist/PetCursor.app"
echo "Built: dist/PetCursor.app + dist/PetCursor-macOS-Universal.zip"
