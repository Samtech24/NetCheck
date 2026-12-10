"""Print, save and compare scan results."""

import csv
import html
import json
from datetime import datetime


def table(devices):
    rows = [("IP", "MAC", "Name", "Type", "Ping", "Open ports")]
    for d in devices:
        tag = " (gateway)" if d.is_gateway else " (you)" if d.is_this_pc else ""
        rows.append((
            d.ip + tag,
            d.mac or "-",
            (d.hostname or "-")[:28],
            d.kind,
            f"{d.latency_ms:g} ms" if d.latency_ms is not None else ("yes" if d.alive else "blocked"),
            ", ".join(str(p) for p in d.open_ports) or "-",
        ))
    widths = [max(len(r[i]) for r in rows) for i in range(len(rows[0]))]
    lines = ["  ".join(c.ljust(w) for c, w in zip(r, widths)) for r in rows]
    lines.insert(1, "  ".join("-" * w for w in widths))
    return "\n".join(lines)


def save_json(devices, network, path):
    data = {"scanned_at": datetime.now().isoformat(timespec="seconds"),
            "network": str(network),
            "devices": [d.to_dict() for d in devices]}
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)


def save_csv(devices, path):
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["ip", "mac", "hostname", "type", "alive", "latency_ms",
                    "open_ports", "gateway"])
        for d in devices:
            w.writerow([d.ip, d.mac or "", d.hostname or "", d.kind, d.alive,
                        d.latency_ms if d.latency_ms is not None else "",
                        " ".join(map(str, d.open_ports)), d.is_gateway])


def save_html(devices, network, path, checks=None):
    esc = html.escape
    rows = "".join(
        f"<tr><td>{esc(d.ip)}{' <b>(gateway)</b>' if d.is_gateway else ''}"
        f"{' <b>(you)</b>' if d.is_this_pc else ''}</td>"
        f"<td>{esc(d.mac or '-')}</td><td>{esc(d.hostname or '-')}</td>"
        f"<td>{esc(d.kind)}</td>"
        f"<td>{'%g ms' % d.latency_ms if d.latency_ms is not None else ('yes' if d.alive else 'blocked')}</td>"
        f"<td>{esc(', '.join(map(str, d.open_ports)) or '-')}</td></tr>"
        for d in devices)
    check_html = ""
    if checks:
        items = "".join(f"<li class='{'ok' if ok else 'bad'}'>{esc(n)}: {esc(str(det))}</li>"
                        for n, ok, det in checks)
        check_html = f"<h2>Health checks</h2><ul>{items}</ul>"
    page = f"""<!DOCTYPE html><html><head><meta charset="utf-8">
<title>NetCheck {esc(str(network))}</title>
<style>
body{{font-family:Segoe UI,Arial,sans-serif;margin:32px;color:#1d2433}}
table{{border-collapse:collapse;width:100%}}th,td{{padding:8px 10px;border-bottom:1px solid #e3e6ec;text-align:left;font-size:14px}}
th{{background:#f4f6f9}}.ok{{color:#137333}}.bad{{color:#b3261e}}small{{color:#667}}
</style></head><body>
<h1>NetCheck: {esc(str(network))}</h1>
<small>Scanned {datetime.now():%d %b %Y, %H:%M} · {len(devices)} devices found</small>
{check_html}
<h2>Devices</h2>
<table><tr><th>IP</th><th>MAC</th><th>Name</th><th>Type</th><th>Ping</th><th>Open ports</th></tr>{rows}</table>
</body></html>"""
    with open(path, "w", encoding="utf-8") as f:
        f.write(page)


def diff(old_path, new_path):
    """Compare two saved JSON scans. Returns (new, missing, changed) lists."""
    def load(p):
        with open(p, encoding="utf-8") as f:
            return {d["ip"]: d for d in json.load(f)["devices"]}
    old, new = load(old_path), load(new_path)
    added = [new[ip] for ip in new if ip not in old]
    missing = [old[ip] for ip in old if ip not in new]
    changed = [(old[ip], new[ip]) for ip in new
               if ip in old and old[ip].get("mac") and new[ip].get("mac")
               and old[ip]["mac"] != new[ip]["mac"]]
    return added, missing, changed
