"""Find out about the network this computer is on: its IP, subnet and gateway."""

import ipaddress
import platform
import re
import socket
import subprocess

SYSTEM = platform.system()  # "Windows", "Linux" or "Darwin" (macOS)


def run(cmd, timeout=10):
    """Run a command and return its text output, or "" if it fails."""
    try:
        out = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout,
                             errors="replace")
        return out.stdout + out.stderr
    except (OSError, subprocess.SubprocessError):
        return ""


def local_ip():
    """IP address of the interface used to reach the internet.

    Opening a UDP socket does not send any packets; it only asks the OS
    which local address it would use.
    """
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("8.8.8.8", 80))
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


def parse_prefix_linux(text, ip):
    m = re.search(rf"inet {re.escape(ip)}/(\d+)", text)
    return int(m.group(1)) if m else None


def parse_prefix_mac(text, ip):
    m = re.search(rf"inet {re.escape(ip)} netmask (0x[0-9a-fA-F]+)", text)
    if not m:
        return None
    return bin(int(m.group(1), 16)).count("1")


def parse_prefix_windows(text, ip):
    """Find the subnet mask in the ipconfig block that holds our IP."""
    for block in re.split(r"\r?\n\s*\r?\n(?=\S)", text):
        if ip in block:
            m = re.search(r"Subnet Mask[ .]*:\s*([\d.]+)", block)
            if m:
                return ipaddress.IPv4Network(f"0.0.0.0/{m.group(1)}").prefixlen
    return None


def local_network(ip=None):
    """Return the local network, e.g. IPv4Network('192.168.1.0/24').

    Falls back to a /24 around our IP if the mask can't be read.
    """
    ip = ip or local_ip()
    prefix = None
    if SYSTEM == "Windows":
        prefix = parse_prefix_windows(run(["ipconfig"]), ip)
    elif SYSTEM == "Darwin":
        prefix = parse_prefix_mac(run(["ifconfig"]), ip)
    else:
        prefix = parse_prefix_linux(run(["ip", "-o", "-f", "inet", "addr", "show"]), ip)
    return ipaddress.IPv4Network(f"{ip}/{prefix or 24}", strict=False)


def parse_gateway(text):
    """Pull the default gateway out of ipconfig, ip route or route output."""
    patterns = [
        r"Default Gateway[ .]*:\s*(?:[0-9a-fA-F:%.]+\s+)*?(\d+\.\d+\.\d+\.\d+)",  # Windows
        r"default via (\d+\.\d+\.\d+\.\d+)",                                     # Linux
        r"gateway:\s*(\d+\.\d+\.\d+\.\d+)",                                      # macOS
    ]
    for p in patterns:
        m = re.search(p, text)
        if m:
            return m.group(1)
    return None


def default_gateway():
    if SYSTEM == "Windows":
        return parse_gateway(run(["ipconfig"]))
    if SYSTEM == "Darwin":
        return parse_gateway(run(["route", "-n", "get", "default"]))
    return parse_gateway(run(["ip", "route"]))
