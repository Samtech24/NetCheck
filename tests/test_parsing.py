"""Tests for the parts that read command output. Run: python -m unittest -v"""

import json
import os
import tempfile
import unittest

from netcheck.netinfo import (parse_gateway, parse_prefix_linux, parse_prefix_mac,
                            parse_prefix_windows)
from netcheck.report import diff
from netcheck.scanner import guess_kind, parse_arp, parse_ping

WINDOWS_IPCONFIG = """
Windows IP Configuration


Ethernet adapter Ethernet:

   Connection-specific DNS Suffix  . : office.local
   IPv4 Address. . . . . . . . . . . : 192.168.10.45
   Subnet Mask . . . . . . . . . . . : 255.255.254.0
   Default Gateway . . . . . . . . . : 192.168.10.1

Wireless LAN adapter Wi-Fi:

   Media State . . . . . . . . . . . : Media disconnected
"""

WINDOWS_IPCONFIG_IPV6_GW = """
Ethernet adapter Ethernet:

   IPv4 Address. . . . . . . . . . . : 10.0.0.20
   Subnet Mask . . . . . . . . . . . : 255.255.255.0
   Default Gateway . . . . . . . . . : fe80::1%12
                                       10.0.0.1
"""


class TestNetinfo(unittest.TestCase):
    def test_windows_prefix(self):
        self.assertEqual(parse_prefix_windows(WINDOWS_IPCONFIG, "192.168.10.45"), 23)

    def test_linux_prefix(self):
        text = "2: eth0    inet 172.16.4.9/20 brd 172.16.15.255 scope global eth0"
        self.assertEqual(parse_prefix_linux(text, "172.16.4.9"), 20)

    def test_mac_prefix(self):
        text = "inet 192.168.1.7 netmask 0xffffff00 broadcast 192.168.1.255"
        self.assertEqual(parse_prefix_mac(text, "192.168.1.7"), 24)

    def test_gateways(self):
        self.assertEqual(parse_gateway(WINDOWS_IPCONFIG), "192.168.10.1")
        self.assertEqual(parse_gateway(WINDOWS_IPCONFIG_IPV6_GW), "10.0.0.1")
        self.assertEqual(parse_gateway("default via 192.168.0.254 dev wlan0"), "192.168.0.254")
        self.assertEqual(parse_gateway("   gateway: 10.1.1.1\n"), "10.1.1.1")
        self.assertIsNone(parse_gateway("nothing here"))


class TestPing(unittest.TestCase):
    def test_windows_reply(self):
        out = "Reply from 192.168.1.1: bytes=32 time=3ms TTL=64"
        self.assertEqual(parse_ping(out), (True, 3.0))

    def test_windows_sub_ms(self):
        self.assertEqual(parse_ping("Reply from 192.168.1.1: bytes=32 time<1ms TTL=64"), (True, 1.0))

    def test_windows_unreachable_is_not_alive(self):
        out = "Reply from 192.168.1.45: Destination host unreachable."
        self.assertEqual(parse_ping(out), (False, None))

    def test_linux_reply(self):
        out = "64 bytes from 192.168.1.1: icmp_seq=1 ttl=64 time=0.412 ms"
        self.assertEqual(parse_ping(out), (True, 0.412))

    def test_timeout(self):
        self.assertEqual(parse_ping("Request timed out."), (False, None))


class TestArp(unittest.TestCase):
    def test_windows_arp(self):
        text = """
Interface: 192.168.10.45 --- 0x7
  Internet Address      Physical Address      Type
  192.168.10.1          a4-2b-b0-11-22-33     dynamic
  192.168.10.255        ff-ff-ff-ff-ff-ff     static
  224.0.0.22            01-00-5e-00-00-16     static
"""
        self.assertEqual(parse_arp(text), {"192.168.10.1": "a4:2b:b0:11:22:33"})

    def test_linux_arp(self):
        text = ("? (192.168.1.1) at 00:11:22:33:44:55 [ether] on eth0\n"
                "? (192.168.1.9) at <incomplete> on eth0")
        self.assertEqual(parse_arp(text), {"192.168.1.1": "00:11:22:33:44:55"})


class TestGuessKind(unittest.TestCase):
    def test_kinds(self):
        self.assertEqual(guess_kind([9100, 80]), "Printer")
        self.assertEqual(guess_kind([139, 445]), "Windows PC / server")
        self.assertEqual(guess_kind([3389]), "Windows PC / server")
        self.assertEqual(guess_kind([5060]), "IP phone / VoIP")
        self.assertEqual(guess_kind([80, 443]), "Web managed device (switch, AP, camera)")
        self.assertEqual(guess_kind([], is_gateway=True), "Router / gateway")
        self.assertEqual(guess_kind([]), "Unknown")


class TestDiff(unittest.TestCase):
    def test_diff(self):
        old = {"devices": [{"ip": "10.0.0.1", "mac": "aa:aa:aa:aa:aa:aa", "kind": "Router / gateway"},
                           {"ip": "10.0.0.5", "mac": "bb:bb:bb:bb:bb:bb", "kind": "Printer"}]}
        new = {"devices": [{"ip": "10.0.0.1", "mac": "cc:cc:cc:cc:cc:cc", "kind": "Router / gateway"},
                           {"ip": "10.0.0.9", "mac": "dd:dd:dd:dd:dd:dd", "kind": "Unknown"}]}
        with tempfile.TemporaryDirectory() as tmp:
            paths = []
            for name, data in (("old.json", old), ("new.json", new)):
                p = os.path.join(tmp, name)
                with open(p, "w") as f:
                    json.dump(data, f)
                paths.append(p)
            added, missing, changed = diff(*paths)
        self.assertEqual([d["ip"] for d in added], ["10.0.0.9"])
        self.assertEqual([d["ip"] for d in missing], ["10.0.0.5"])
        self.assertEqual(len(changed), 1)


if __name__ == "__main__":
    unittest.main()
