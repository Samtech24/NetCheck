"""Find devices on the LAN and work out what they probably are."""

import re
import socket
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field, asdict

from .netinfo import SYSTEM, run

# Ports worth checking on an office LAN, and what an open port suggests
COMMON_PORTS = {
    22: "SSH",
    53: "DNS",
    80: "Web",
    139: "NetBIOS",
    443: "Web (HTTPS)",
    445: "File sharing (SMB)",
    515: "Printer (LPD)",
    631: "Printer (IPP)",
    3389: "Remote Desktop",
    5060: "VoIP (SIP)",
    8080: "Web (alt)",
    9100: "Printer (RAW)",
}

MAC_RE = r"([0-9a-fA-F]{2}(?:[:-][0-9a-fA-F]{2}){5})"
IP_RE = r"(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})"


@dataclass
class Device:
    ip: str
    alive: bool = False
    latency_ms: float = None
    mac: str = None
    hostname: str = None
    open_ports: list = field(default_factory=list)
    kind: str = "Unknown"
    is_gateway: bool = False
    is_this_pc: bool = False

    def to_dict(self):
        return asdict(self)


# ---------------------------------------------------------------- ping

def ping_command(ip, timeout_ms=800):
    if SYSTEM == "Windows":
        return ["ping", "-n", "1", "-w", str(timeout_ms), ip]
    if SYSTEM == "Darwin":
        return ["ping", "-c", "1", "-W", str(timeout_ms), ip]
    return ["ping", "-c", "1", "-W", str(max(1, round(timeout_ms / 1000))), ip]


def parse_ping(text):
    """Return (alive, latency_ms) from ping output.

    A reply always contains "ttl=". Checking for it (rather than the exit
    code) avoids a Windows quirk where "Destination host unreachable"
    still exits with code 0.
    """
    lower = text.lower()
    if "ttl=" not in lower:
        return False, None
    m = re.search(r"time[=<]\s*([\d.]+)\s*ms", lower)
    return True, float(m.group(1)) if m else None


def ping(ip, timeout_ms=800):
    return parse_ping(run(ping_command(ip, timeout_ms), timeout=timeout_ms / 1000 + 3))


# ---------------------------------------------------------------- ports

def port_open(ip, port, timeout=0.5):
    try:
        with socket.create_connection((ip, port), timeout=timeout):
            return True
    except OSError:
        return False


def scan_ports(ip, ports=COMMON_PORTS, timeout=0.5):
    return [p for p in ports if port_open(ip, p, timeout)]


# ---------------------------------------------------------------- ARP and names

def parse_arp(text):
    """Map IP to MAC from `arp -a` (Windows, Linux, macOS) or `ip neigh` output."""
    table = {}
    for line in text.splitlines():
        ip_m = re.search(IP_RE, line)
        mac_m = re.search(MAC_RE, line)
        if not ip_m or not mac_m:
            continue
        mac = mac_m.group(1).lower().replace("-", ":")
        if mac in ("ff:ff:ff:ff:ff:ff", "00:00:00:00:00:00") or mac.startswith("01:00:5e"):
            continue  # broadcast and multicast entries are not devices
        table[ip_m.group(1)] = mac
    return table


def arp_table():
    return parse_arp(run(["arp", "-a"]))


def hostname(ip):
    try:
        return socket.gethostbyaddr(ip)[0]
    except (OSError, UnicodeError):
        return None


# ---------------------------------------------------------------- guess device type

def guess_kind(ports, is_gateway=False):
    p = set(ports)
    if is_gateway:
        return "Router / gateway"
    if p & {9100, 515, 631}:
        return "Printer"
    if 5060 in p:
        return "IP phone / VoIP"
    if 3389 in p or {139, 445} <= p:
        return "Windows PC / server"
    if 22 in p and not p & {139, 445}:
        return "Linux device / network gear"
    if 53 in p:
        return "DNS server"
    if p & {80, 443, 8080}:
        return "Web managed device (switch, AP, camera)"
    return "Unknown"


# ---------------------------------------------------------------- main scan

def scan(network, gateway=None, this_ip=None, check_ports=True, workers=64,
         timeout_ms=800, progress=None):
    """Ping every host in the network and describe the ones that answer.

    Devices that block ping but appear in the ARP table (they answered at
    the network level) are still listed, so firewalled PCs aren't missed.
    """
    hosts = [str(h) for h in network.hosts()]
    found = {}

    def probe(ip):
        alive, latency = ping(ip, timeout_ms)
        if progress:
            progress()
        return ip, alive, latency

    with ThreadPoolExecutor(max_workers=workers) as pool:
        for ip, alive, latency in pool.map(probe, hosts):
            if alive:
                found[ip] = Device(ip=ip, alive=True, latency_ms=latency)

    arp = arp_table()
    for ip, mac in arp.items():
        if ip in hosts:
            found.setdefault(ip, Device(ip=ip, alive=False)).mac = mac

    if this_ip and this_ip in hosts:
        found.setdefault(this_ip, Device(ip=this_ip, alive=True)).is_this_pc = True

    def describe(dev):
        dev.is_gateway = dev.ip == gateway
        dev.hostname = hostname(dev.ip)
        if check_ports:
            dev.open_ports = scan_ports(dev.ip)
        dev.kind = "This computer" if dev.is_this_pc else guess_kind(dev.open_ports, dev.is_gateway)
        return dev

    with ThreadPoolExecutor(max_workers=16) as pool:
        devices = list(pool.map(describe, found.values()))

    return sorted(devices, key=lambda d: tuple(int(x) for x in d.ip.split(".")))
