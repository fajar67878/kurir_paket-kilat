"""
Paket Kilat Simulator — Python Server
======================================
Jalankan:
    python server.py

Lalu buka browser di:  http://localhost:8080

Tidak perlu install library tambahan — hanya Python standard library.
"""

import http.server
import socketserver
import os
import webbrowser
import threading
import sys

PORT = 8080
BASE_DIR = os.path.dirname(os.path.abspath(__file__))


class Handler(http.server.SimpleHTTPRequestHandler):
    """Serve file dari folder yang sama dengan server.py."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=BASE_DIR, **kwargs)

    def log_message(self, fmt, *args):
        # Tampilkan log yang lebih bersih
        print(f"  [{self.address_string()}] {fmt % args}")


def buka_browser():
    """Buka browser setelah server siap."""
    import time
    time.sleep(0.8)
    url = f"http://localhost:{PORT}"
    print(f"\n  ✅ Membuka browser → {url}\n")
    webbrowser.open(url)


if __name__ == "__main__":
    os.chdir(BASE_DIR)

    print("=" * 50)
    print("  🛵  PAKET KILAT SIMULATOR")
    print("=" * 50)
    print(f"\n  Server berjalan di: http://localhost:{PORT}")
    print("  Tekan Ctrl+C untuk menghentikan.\n")

    # Buka browser di thread terpisah
    t = threading.Thread(target=buka_browser, daemon=True)
    t.start()

    try:
        with socketserver.TCPServer(("", PORT), Handler) as httpd:
            httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n\n  Server dihentikan. Sampai jumpa! 👋\n")
        sys.exit(0)
    except OSError as e:
        if "Address already in use" in str(e):
            print(f"\n  ⚠️  Port {PORT} sudah dipakai.")
            print(f"  Coba ganti PORT di baris 12 file ini, atau tutup aplikasi lain.\n")
        else:
            raise
