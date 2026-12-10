# NetCheck: LAN Fault Detection and Network Map

NetCheck is a web tool for IT support teams. It keeps a register of every device on the office network, scans them on a schedule, and flags anything that is **offline**, **slow** or **answering on the wrong IP address**. The dashboard shows the network as a colour coded map grouped by switch and port, so a technician knows where to walk before leaving their desk.

I built it as my SIWES project during my IT internship, after seeing how much support time went into walking from desk to desk to find which cable, port or printer was the problem.

**Stack:** Node.js, Express, SQLite, vanilla JS front end · **Tests:** 18 automated, all passing · **Runs on:** Windows, Linux, macOS

![NetCheck dashboard](docs/screenshots/netcheck-dashboard.png)

---

## The problem

When someone says "the network is down", the support person usually doesn't know which device, which switch or which port to check first. Printers change IP addresses, access points slow down quietly, and a laptop with a loose cable looks the same as a broken one until someone walks over.

## What it does

| Feature | What it gives the IT team |
| --- | --- |
| **Device register** | Name, type, IP, MAC address, switch and port for every device |
| **Automatic scans** | Ping and ARP checks every 60 seconds (adjustable), or on demand with "Scan now" |
| **Three fault types** | Offline (no reply), Slow (above 100 ms) and Wrong IP (the device's MAC answers on a different address) |
| **Network map** | Devices grouped by switch and port, coloured green, amber, purple or red |
| **Fault history** | When each fault opened, what to check, and when it was resolved, automatically or by hand |
| **Roles** | Admin and technician accounts. Technicians can't delete devices |
| **Account lockout** | Five wrong passwords lock the account |

| Devices | Fault history |
| --- | --- |
| ![Devices](docs/screenshots/netcheck-devices.png) | ![Faults](docs/screenshots/netcheck-faults.png) |

## Try it in two minutes (no network needed)

Needs [Node.js 18 or later](https://nodejs.org).

```bash
npm install
npm run demo
```

Open http://localhost:3000, log in as `admin` / `NetCheck#2026`, and press **Scan now**. The demo runs on a simulated office network of 12 devices with three faults planted on purpose: an offline laptop, a slow access point and a printer on the wrong IP.

To run it on a real network, use `npm run seed` then `npm start` on a computer connected to that network. Full setup, settings and how to add your own simulated faults are in [docs/SETUP.md](docs/SETUP.md).

## Tests

```bash
npm test                  # 18 tests on a simulated network
node test/real-probe.js   # checks real ping and ARP on this computer
```

The tests cover login and lockout, input validation, duplicate IPs, every fault type opening and closing, and role permissions. Latest results are in [test/results.json](test/results.json).

## How it works

```text
Browser (dashboard, devices, faults)
        |  REST API, session login
Express server  ->  controllers  ->  models  ->  SQLite
        |
Scanner (every SCAN_INTERVAL seconds)
   ping each device   ->  OK / SLOW / OFFLINE
   read ARP table     ->  is this device's MAC answering on another IP?  ->  WRONG_IP
   open or close faults automatically
```

## Product decisions

- **Plain language fault messages.** Each fault says what to check ("Check the cable, switch port, power and IP settings"), because the person reading it may be an intern, not a network engineer.
- **Switch and port on every device.** The map is organised the way the office is wired, so a red tile tells you where to walk.
- **Wrong IP as its own fault.** A printer that moved address is one of the most common office tickets, and ping alone can't see it. Matching MAC addresses through ARP can.
- **Simulated network built in.** Anyone can see it work without access to an office LAN, and every fault can be reproduced on demand for testing.
- **Uses the computer's own ping and arp.** No agents to install on devices and no admin rights on each PC.

## Known limits

- A device set to ignore ping shows as offline even when it works.
- The scanner only sees devices on the same network segment as the computer running it.
- Change both default passwords before real use (`NETCHECK_ADMIN_PASSWORD` sets the admin one at seed time).

## Use it responsibly

Only scan networks you manage or have permission to scan.

## License

MIT
