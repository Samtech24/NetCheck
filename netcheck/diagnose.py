"""Quick health checks that answer "is it me, the LAN, DNS or the internet?"."""

import socket
import time

from .scanner import ping


def tcp_latency(host, port, timeout=2.0):
    """Milliseconds to open a TCP connection, or None if it fails."""
    start = time.perf_counter()
    try:
        with socket.create_connection((host, port), timeout=timeout):
            return round((time.perf_counter() - start) * 1000, 1)
    except OSError:
        return None


def dns_works(name="www.google.com"):
    try:
        socket.gethostbyname(name)
        return True
    except OSError:
        return False


def run_checks(ip, gateway):
    """Run checks from the inside out and return a list of (name, ok, detail)."""
    results = []

    results.append(("This computer has an IP", not ip.startswith(("127.", "169.254.")),
                    ip if not ip.startswith("169.254.") else
                    f"{ip} (169.254.x.x means DHCP failed: check cable or Wi-Fi)"))

    if gateway:
        alive, ms = ping(gateway)
        results.append(("Gateway / router answers", alive,
                        f"{gateway}, {ms} ms" if alive else f"{gateway} not answering ping"))
    else:
        results.append(("Gateway / router answers", False, "No default gateway found"))

    ms = tcp_latency("8.8.8.8", 53) or tcp_latency("1.1.1.1", 53)
    results.append(("Internet reachable", ms is not None,
                    f"{ms} ms to a public DNS server" if ms else "No route to the internet"))

    ok = dns_works()
    results.append(("DNS resolves names", ok,
                    "www.google.com resolved" if ok else "Names don't resolve: check DNS settings"))

    return results


def verdict(results):
    """Turn the check results into one plain sentence."""
    status = {name: ok for name, ok, _ in results}
    if not status["This computer has an IP"]:
        return "Problem is on this computer: it has no valid IP address."
    if not status["Gateway / router answers"]:
        return "Problem is between this computer and the router: check cable, switch port or Wi-Fi."
    if not status["Internet reachable"]:
        return "LAN is fine but the internet link is down: check the router or ISP."
    if not status["DNS resolves names"]:
        return "Internet works but DNS doesn't: change DNS server or check the DNS service."
    return "Everything checks out: LAN, internet and DNS are working."
