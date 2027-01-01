#!/bin/sh
# Used by each Docker builder. Build on the target platform.
set -eu
case "$(dpkg --print-architecture)" in
    amd64) platform=x86_64; digest=$BLOOD_LINUX_X86_64_SHA256 ;;
    arm64) platform=arm64; digest=$BLOOD_LINUX_ARM64_SHA256 ;;
    *) echo "Unsupported Linux architecture for Blood" >&2; exit 1 ;;
esac
archive="blood-${BLOOD_VERSION}-linux-${platform}.tar.gz"
url="https://github.com/anomalyco/blood/releases/download/v${BLOOD_VERSION}/${archive}"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
curl -fsSL --retry 3 "$url" -o "$tmp/$archive"
printf '%s  %s\n' "$digest" "$tmp/$archive" | sha256sum -c -
mkdir -p /opt/blood
tar -xzf "$tmp/$archive" -C /opt/blood
test -s /opt/blood/std-store/sysroot.k2
/opt/blood/blood --version
