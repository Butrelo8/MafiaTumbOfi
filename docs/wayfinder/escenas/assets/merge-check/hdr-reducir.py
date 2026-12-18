"""hdr-reducir.py <in.hdr> <out.hdr> <factor>: box-average an equirect Radiance HDR by an integer factor, keeping the peaks' energy (no clipping).
Ticket 29 round 2: ph shanghai_bund_1k.hdr (1024x512) -> shanghai-bund-256.hdr (256x128), factor 4.
Run: uv run -q --with numpy python -I hdr-reducir.py in.hdr out.hdr 4   (hdr-lib.py sits next to it)"""
import sys, importlib.util, os
spec = importlib.util.spec_from_file_location('hdrlib', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'hdr-lib.py'))
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
src, dst, f = sys.argv[1], sys.argv[2], int(sys.argv[3])
m.write_hdr(dst, m.down(m.read_hdr(src), f))
