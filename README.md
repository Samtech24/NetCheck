# NetCheck: Network Troubleshooting Tool

A small command line tool that maps every device on an office network and answers the first question in any IT support call: **is the problem this computer, the LAN, DNS or the internet?**

I built this as my SIWES project during my IT internship, after spending a lot of time walking between desks checking printers, cables and switch ports by hand.

**Stack:** Python 3, standard library only (nothing to install) · **Runs on:** Windows, Linux, macOS · **Status:** v1.0

---

## The problem

When a user says "the network is down", the support person has no quick way to see what is actually connected. Finding a printer's IP, spotting an IP conflict, or telling a dead cable from a DNS problem usually means checking several tools and machines one at a time.

## What it does

| Command | What you get |
| --- | --- |
| `scan` | Every device on the LAN: IP, MAC, name, how fast it answers, open ports, and a best guess at what it is (printer, router, Windows PC, IP phone...) |
| `diagnose` | Four checks from the inside out (this PC's IP, gateway, internet, DNS) and one plain sentence saying where the fault is |
| `diff` | Compares two saved scans: new devices, missing devices, and IPs whose MAC changed (a sign of an IP conflict or a swapped device) |

Reports can be saved as **HTML** (open in a browser, good for handing to a supervisor), **CSV** (opens in Excel, good for an IT asset register) or **JSON** (for `diff`).

## Quick start

Needs Python 3.8 or newer. Nothing else.

```bash
# map the network this PC is on
python -m netcheck scan

# same, and save a report you can open in a browser
python -m netcheck scan --html lan-report.html

# "is it me or the network?"
python -m netcheck diagnose

# take a baseline today, scan again later, and compare
python -m netcheck scan --json monday.json
python -m netcheck scan --json friday.json
python -m netcheck diff monday.json friday.json
```

Useful options for `scan`:

| Option | What it does |
| --- | --- |
| `--subnet 192.168.1.0/24` | Scan a specific network instead of this PC's one |
| `--no-ports` | Skip the port checks (much faster) |
| `--timeout 400` | Ping timeout in milliseconds (default 800) |
| `--csv devices.csv` | Save a spreadsheet |
| `--force` | Allow scans bigger than 1,024 addresses |

## Example output

Illustrative, from a small test network:

```text
This PC: 192.168.10.45   Network: 192.168.10.0/24   Gateway: 192.168.10.1
Scanning 254 addresses...

IP                      MAC                Name           Type                  Ping     Open ports
----------------------  -----------------  -------------  --------------------  -------  ----------
192.168.10.1 (gateway)  a4:2b:b0:11:22:33  -              Router / gateway      1 ms     53, 80, 443
192.168.10.20           3c:52:82:aa:10:02  PRN-HR-01      Printer               2 ms     80, 631, 9100
192.168.10.31           00:1a:a0:44:55:66  ACC-PC-03      Windows PC / server   blocked  139, 445, 3389
192.168.10.45 (you)     -                  IT-INTERN      This computer         yes      -
192.168.10.60           00:04:f2:12:34:56  -              IP phone / VoIP       4 ms     80, 5060

5 devices found.
```

```text
$ python -m netcheck diagnose
  [OK] This computer has an IP: 192.168.10.45
  [OK] Gateway / router answers: 192.168.10.1, 1.0 ms
  [OK] Internet reachable: 38.2 ms to a public DNS server
  [FAIL] DNS resolves names: Names don't resolve: check DNS settings

Internet works but DNS doesn't: change DNS server or check the DNS service.
```

## How it works

1. **Find the network.** Reads this PC's IP, subnet mask and default gateway from `ipconfig`, `ip` or `ifconfig`.
2. **Ping sweep.** Pings every address at once (64 in parallel), so a /24 takes seconds, not minutes.
3. **ARP table.** Reads `arp -a` to get MAC addresses, and to catch PCs whose firewall blocks ping but which still answered at the network level. These show as "blocked" instead of being missed.
4. **Port checks.** Tries a short list of ports common on office networks (file sharing, remote desktop, printers, VoIP, web admin pages).
5. **Guess the device.** Uses the open ports: 9100 or 631 means printer, 5060 means IP phone, 3389 or 445 means a Windows machine, and so on.

## Product thinking behind it

- **Who it's for:** an IT support officer or intern on a small to mid sized office LAN, often without admin rights to install software.
- **Why standard library only:** office PCs are locked down. If it needs `pip install`, it won't get used.
- **Why a one sentence verdict:** the person reading it is often not a network engineer. "Problem is between this computer and the router" is more useful than four green and red lights.
- **Why diff:** most network faults are changes. Knowing what's new or missing since yesterday narrows the search fast.
- **Deliberately not built:** OS fingerprinting, vulnerability scanning and anything that floods the network. This is a support tool, not a security scanner.

## Use it responsibly

Only scan networks you manage or have permission to scan. Running scans on a network you don't own can break workplace policy or the law.

## Project structure

```text
netcheck/
  __main__.py   command line interface
  netinfo.py    this PC's IP, subnet and gateway
  scanner.py    ping sweep, ARP, port checks, device type guess
  diagnose.py   health checks and the verdict sentence
  report.py     table, HTML, CSV, JSON and diff
tests/          unit tests for all the output parsing
docs/           SIWES report notes
```

## Run the tests

```bash
python -m unittest -v
```

## Ideas for v2

- MAC vendor lookup from the IEEE list, so devices show their maker
- Scheduled scans that email the HTML report each morning
- Show which switch port a device is on, using SNMP
