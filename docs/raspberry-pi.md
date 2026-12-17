# Running Padcall on a Raspberry Pi at the field

Padcall is built to run on a Raspberry Pi that makes its own Wi-Fi hotspot. Every
tablet and phone at the launch joins that hotspot; nothing needs the internet.

## What you need

| Item                                                 | Notes                                                                        |
| ---------------------------------------------------- | ---------------------------------------------------------------------------- |
| Raspberry Pi 4 or 5 (a 3B+ works for small launches) | 2 GB RAM is plenty                                                           |
| 16 GB or larger microSD card                         | A2-rated cards boot faster                                                   |
| Power                                                | A USB-C power bank or a 12 V battery with a car USB adapter lasts a full day |
| Tablets for the RSO and LCO                          | Any recent Android tablet or iPad; turn brightness to maximum                |
| Optional: a printer                                  | For blank paper cards at the prep table                                      |
| Optional: an outdoor access point                    | Extends the hotspot down a long flight line                                  |

## 1. Prepare the Pi

1. Flash **Raspberry Pi OS Lite (64-bit, Bookworm or later)** with Raspberry Pi Imager.
2. In the Imager settings, set the hostname to `padcall`, create a user, and enable SSH.
3. Boot the Pi on your home network (Ethernet or Wi-Fi) for the install. It needs the
   internet only now, to download Node.js and Padcall.

## 2. Install Padcall

```bash
VERSION=v1.0.0
curl -fsSLO https://github.com/lobojoel2003/Padcall/releases/download/$VERSION/padcall-$VERSION.tar.gz
```

```bash
tar -xzf padcall-$VERSION.tar.gz && sudo ./padcall-$VERSION/deploy/install.sh
```

The installer:

- installs Node.js 22 if the Pi does not have 22.17 or newer,
- installs `avahi-daemon`, so devices can open `http://padcall.local`,
- creates a `padcall` system user and stores the database in `/var/lib/padcall`,
- writes settings to `/etc/padcall/padcall.env`,
- creates a self-signed HTTPS certificate in `/etc/padcall/tls/`,
- installs and starts the `padcall` systemd service.

Check it is running:

```bash
systemctl status padcall
```

```bash
curl http://localhost/api/health
```

## 3. Turn the Pi into a hotspot

NetworkManager (the default on Bookworm) can do this in one command. Pick a password
flyers can read off a sign at the check-in table.

```bash
sudo nmcli device wifi hotspot ifname wlan0 con-name Padcall ssid Padcall password "launchday"
```

```bash
sudo nmcli connection modify Padcall connection.autoconnect yes connection.autoconnect-priority 100
```

The Pi now answers at `10.42.0.1`. Devices that support mDNS also reach it at
`http://padcall.local`. To make that name work on every device, including older
Android phones, let the hotspot's DNS answer it:

```bash
echo "address=/padcall.local/10.42.0.1" | sudo tee /etc/NetworkManager/dnsmasq-shared.d/padcall.conf
```

```bash
sudo nmcli connection up Padcall
```

> Keep the Pi on Ethernet at home if you want internet there: the hotspot uses the
> Wi-Fi radio.

## 4. Set up the club

Open `http://padcall.local/settings` from any device on the hotspot.

1. **Officer PIN.** Set one before the first launch. Flyers can fill in and print
   cards without it; the RSO table, pad board and settings need it.
2. **Club and rules.** Club name, units, how many days to keep personal data, and
   the class that must use the away cell.
3. **Range layout.** Name your racks, set each rack's distance from the flight
   line in feet, and list each pad's launcher and largest motor class. Padcall
   only suggests pads that meet the NAR safety code distance for each flight.
4. **Field address.** Leave it as `http://padcall.local` unless you use another
   name. It is printed in every card's QR code.

Share the card maker link from **Print** on your club website so flyers can print
cards at home.

## 5. Camera scanning and HTTPS

Browsers only let a web page use the camera on a secure (HTTPS) address. You have
two options at the RSO table:

- **Photo of card** works everywhere, on plain HTTP: the tablet takes a photo and
  Padcall reads the QR code from it.
- **Live scanning** needs HTTPS. Open `https://padcall.local` once on the RSO tablet
  and accept the certificate warning (the certificate was made by your own Pi).
  The tablet remembers the choice.

Phones that scan a card's QR code with their own camera app open the plain HTTP
address and need nothing extra.

## Launch day checklist

- [ ] Pi powered and the `Padcall` Wi-Fi visible
- [ ] Open the launch: **Home → Open launch**
- [ ] RSO tablet on `/rso`, LCO tablet on `/lco`, theme set to **Sun**
- [ ] Optional: a screen at the flight line on `/display`
- [ ] Blank paper cards printed for flyers without phones
- [ ] At the end of the day: **Settings → Close launch**

## Backups and upgrades

The whole state is one SQLite file. To back it up after a launch:

```bash
sudo cp /var/lib/padcall/padcall.db ~/padcall-$(date +%F).db
```

To upgrade, download the new release and run its `deploy/install.sh`. Your database
and settings are kept. To roll back, point `/opt/padcall/current` at the old version
directory and restart:

```bash
sudo systemctl restart padcall
```

## Docker instead

If you prefer containers, the image is published for `linux/arm64` and `linux/arm/v7`:

```bash
docker run -d --name padcall --restart unless-stopped -p 80:3000 -v padcall-data:/data ghcr.io/lobojoel2003/padcall:latest
```

## Troubleshooting

| Symptom                                | Fix                                                                       |
| -------------------------------------- | ------------------------------------------------------------------------- |
| `padcall.local` does not open          | Use `http://10.42.0.1`, or add the dnsmasq line above                     |
| "Reconnecting…" shows in the header    | The device left Wi-Fi range; changes catch up when it returns             |
| Camera button missing at the RSO table | The page is on HTTP; use **Photo of card** or open the `https://` address |
| Service will not start                 | `journalctl -u padcall -n 50`                                             |
