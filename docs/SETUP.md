# NetCheck

NetCheck is a small web tool for IT support. It keeps a register of network devices, scans them
(ping and ARP), flags devices that are offline, slow or on the wrong IP address, and shows the
network as a colour-coded map with a fault history.

## Requirements
- Node.js 18 or later

## Run it
```
npm install
npm run seed      # creates the users: admin and tech (change these passwords before real use)
npm start         # open http://localhost:3000
```
Default first-use accounts: `admin` / `NetCheck#2026` and `tech` / `Tech#Pass2026`.
Set a different admin password with the NETCHECK_ADMIN_PASSWORD environment variable before seeding.

## Real network vs simulated network
By default NetCheck scans the real network using the computer's own `ping` and `arp` commands
(works on Windows, Linux and macOS). Run it on a computer that is on the same network as the devices.

To try it without a network, run the demo. It starts NetCheck on a simulated sample network
with 12 devices (3 faults on purpose) and its own database, so nothing from real scans mixes in:
```
npm run demo      # then open http://localhost:3000 and press "Scan now"
```
To add your own device in demo mode:
1. Add it on the Devices page (name, type, IP, MAC address, switch and port).
2. Open `test/simnet-demo.json` and add its IP under `hosts` and `arp`, using the same MAC:
   `"192.168.10.14": { "up": true, "ms": 2.5 }` under hosts and `"192.168.10.14": "aa:bb:cc:00:10:14"` under arp.
3. Save the file and press "Scan now". No restart is needed.

To create faults: set `"up": false` (offline), set `"ms"` above 100 (slow), or move the device's
MAC in `arp` to a different IP that is up (wrong IP).

## Settings (environment variables)
PORT (3000), SCAN_INTERVAL in seconds (60), SLOW_MS (100), NETCHECK_DB (netcheck.db), AUTO_SCAN (set 0 to turn off).

## Tests
```
npm test                    # 18 automated tests using a simulated network
node test/real-probe.js     # checks the real ping and ARP path on this computer
```

## Notes
- A device that is set to ignore ping will show as offline even if it works.
- The scanner only sees devices on the same network as the computer running it.
