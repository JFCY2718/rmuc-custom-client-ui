import struct
import unittest
from pathlib import Path
from video_packets import access_units, packetize


class VideoPacketsTest(unittest.TestCase):
    def test_headers_and_roundtrip(self):
        original = bytes(range(256)) * 12
        packets = list(packetize(65536, original))
        self.assertEqual(b"".join(p[8:] for p in packets), original)
        for shard, packet in enumerate(packets):
            self.assertEqual(struct.unpack(">HHI", packet[:8]), (0, shard, len(original)))
            self.assertLessEqual(len(packet), 1400)

    def test_fixture_has_twelve_access_units(self):
        data = (Path(__file__).parent / "fixtures/color-bars.hevc").read_bytes()
        units = list(access_units(data))
        self.assertEqual(len(units), 12)
        self.assertEqual(b"".join(units), data)

    def test_invalid_input(self):
        for data in [b"", b"not hevc"]:
            with self.assertRaises(ValueError):
                list(access_units(data))
        with self.assertRaises(ValueError):
            list(packetize(0, b""))


if __name__ == "__main__":
    unittest.main()
