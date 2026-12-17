#!/usr/bin/env bash
# Install or upgrade Padcall from a release tarball on a Raspberry Pi
# (Raspberry Pi OS Bookworm or later) or another Debian-based system.
#
#   sudo ./deploy/install.sh            # run from an unpacked release
#
# Safe to run again for upgrades: the database and settings are kept.
set -euo pipefail

if [[ $EUID -ne 0 ]]; then
	echo "Run with sudo: sudo $0" >&2
	exit 1
fi

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
VERSION="$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' "$HERE/package.json" | head -1)"
NODE_MAJOR_MIN=22

echo "==> Installing Padcall ${VERSION}"

# Node.js 22.17 or newer (built-in SQLite, no native modules to compile).
need_node=1
if command -v node >/dev/null 2>&1; then
	major="$(node -p 'process.versions.node.split(".")[0]')"
	minor="$(node -p 'process.versions.node.split(".")[1]')"
	if (( major > NODE_MAJOR_MIN || (major == NODE_MAJOR_MIN && minor >= 17) )); then need_node=0; fi
fi
if (( need_node )); then
	echo "==> Installing Node.js 22 from NodeSource"
	apt-get update
	apt-get install -y ca-certificates curl gnupg
	curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
	apt-get install -y nodejs
fi

# mDNS so phones can open http://padcall.local
apt-get install -y avahi-daemon openssl >/dev/null

id padcall >/dev/null 2>&1 || useradd --system --home /var/lib/padcall --shell /usr/sbin/nologin padcall
install -d -o padcall -g padcall -m 0750 /var/lib/padcall
install -d -m 0755 /etc/padcall /opt/padcall

# Each version in its own directory; "current" points at the live one.
target="/opt/padcall/padcall-${VERSION}"
rm -rf "$target"
cp -a "$HERE" "$target"
ln -sfn "$target" /opt/padcall/current

if [[ ! -f /etc/padcall/padcall.env ]]; then
	cp "$HERE/deploy/padcall.env.example" /etc/padcall/padcall.env
fi

if [[ ! -f /etc/padcall/tls/cert.pem ]]; then
	echo "==> Creating a self-signed certificate for padcall.local"
	install -d -m 0750 -g padcall /etc/padcall/tls
	openssl req -x509 -newkey rsa:2048 -nodes -days 3650 \
		-keyout /etc/padcall/tls/key.pem -out /etc/padcall/tls/cert.pem \
		-subj "/CN=padcall.local" \
		-addext "subjectAltName=DNS:padcall.local,DNS:localhost,IP:10.42.0.1" >/dev/null 2>&1
	chgrp padcall /etc/padcall/tls/key.pem /etc/padcall/tls/cert.pem
	chmod 0640 /etc/padcall/tls/key.pem
fi

cp "$HERE/deploy/padcall.service" /etc/systemd/system/padcall.service
systemctl daemon-reload
systemctl enable padcall >/dev/null
systemctl restart padcall

echo "==> Padcall ${VERSION} is running."
echo "    Open http://padcall.local (or http://$(hostname -I | awk '{print $1}'))"
echo "    Set the hostname with: sudo hostnamectl set-hostname padcall"
