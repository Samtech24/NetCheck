"""Command line entry point.

    python -m netcheck scan                 map the network this PC is on
    python -m netcheck scan --html map.html  also save a report you can open in a browser
    python -m netcheck diagnose             is it me, the LAN, DNS or the internet?
    python -m netcheck diff old.json new.json  what joined, left or changed
"""

import argparse
import ipaddress
import sys
import threading

from . import __version__
from .diagnose import run_checks, verdict
from .netinfo import default_gateway, local_ip, local_network
from .report import diff, save_csv, save_html, save_json, table
from .scanner import scan

MAX_HOSTS = 1024


def cmd_scan(args):
    ip = local_ip()
    network = ipaddress.IPv4Network(args.subnet, strict=False) if args.subnet else local_network(ip)
    gateway = default_gateway()
    count = network.num_addresses - 2
    if count > MAX_HOSTS and not args.force:
        sys.exit(f"{network} has {count} addresses. That is a big scan; "
                 f"pass --subnet with something smaller, or --force.")

    print(f"This PC: {ip}   Network: {network}   Gateway: {gateway or 'not found'}")
    print(f"Scanning {count} addresses...")

    done = [0]
    lock = threading.Lock()

    def tick():
        with lock:
            done[0] += 1
            if done[0] % 16 == 0 or done[0] == count:
                print(f"\r  {done[0]}/{count}", end="", flush=True)

    devices = scan(network, gateway=gateway, this_ip=ip, check_ports=not args.no_ports,
                   timeout_ms=args.timeout, progress=tick)
    print("\n")
    print(table(devices))
    print(f"\n{len(devices)} devices found.")

    checks = run_checks(ip, gateway) if args.html else None
    if args.json:
        save_json(devices, network, args.json)
        print(f"Saved {args.json}")
    if args.csv:
        save_csv(devices, args.csv)
        print(f"Saved {args.csv}")
    if args.html:
        save_html(devices, network, args.html, checks)
        print(f"Saved {args.html}")


def cmd_diagnose(_args):
    ip, gateway = local_ip(), default_gateway()
    results = run_checks(ip, gateway)
    for name, ok, detail in results:
        print(f"  [{'OK' if ok else 'FAIL'}] {name}: {detail}")
    print("\n" + verdict(results))


def cmd_diff(args):
    added, missing, changed = diff(args.old, args.new)
    for d in added:
        print(f"  NEW      {d['ip']:<16} {d.get('mac') or '-':<18} {d.get('kind')}")
    for d in missing:
        print(f"  MISSING  {d['ip']:<16} {d.get('mac') or '-':<18} {d.get('kind')}")
    for o, n in changed:
        print(f"  CHANGED  {n['ip']:<16} MAC {o['mac']} -> {n['mac']} (possible IP conflict or replaced device)")
    if not (added or missing or changed):
        print("  No changes between the two scans.")


def main(argv=None):
    p = argparse.ArgumentParser(prog="netcheck", description="Map and troubleshoot a local network.")
    p.add_argument("--version", action="version", version=f"netcheck {__version__}")
    sub = p.add_subparsers(dest="command", required=True)

    s = sub.add_parser("scan", help="find every device on the LAN")
    s.add_argument("--subnet", help="network to scan, e.g. 192.168.1.0/24 (default: this PC's network)")
    s.add_argument("--no-ports", action="store_true", help="skip port checks (faster)")
    s.add_argument("--timeout", type=int, default=800, help="ping timeout in ms (default 800)")
    s.add_argument("--json", help="save results as JSON (needed for diff)")
    s.add_argument("--csv", help="save results as CSV (opens in Excel)")
    s.add_argument("--html", help="save a report you can open in a browser")
    s.add_argument("--force", action="store_true", help=f"allow scans bigger than {MAX_HOSTS} addresses")
    s.set_defaults(func=cmd_scan)

    d = sub.add_parser("diagnose", help="check this PC, the gateway, internet and DNS")
    d.set_defaults(func=cmd_diagnose)

    f = sub.add_parser("diff", help="compare two saved JSON scans")
    f.add_argument("old")
    f.add_argument("new")
    f.set_defaults(func=cmd_diff)

    args = p.parse_args(argv)
    args.func(args)


if __name__ == "__main__":
    main()
