#!/usr/bin/env python3
import http.server
import socketserver
import webbrowser
import os
import sys

PORT = 8000

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=os.path.dirname(os.path.realpath(__file__)), **kwargs)

print(f"🚀 Starting Murmuration Simulation Server on port {PORT}")
print(f"📂 Serving from: {os.path.dirname(os.path.realpath(__file__))}")
print(f"🌐 Open: http://localhost:{PORT}")
print("💡 Press Ctrl+C to stop the server")
print()

try:
    with socketserver.TCPServer(("", PORT), Handler) as httpd:
        # Auto-open browser
        webbrowser.open(f'http://localhost:{PORT}')
        httpd.serve_forever()
except KeyboardInterrupt:
    print("\n👋 Server stopped!")
except OSError as e:
    if e.errno == 10048:  # Port already in use on Windows
        print(f"❌ Port {PORT} is already in use. Try a different port:")
        print(f"   python serve.py")
        PORT = 8001
        try:
            with socketserver.TCPServer(("", PORT), Handler) as httpd:
                print(f"🔄 Trying port {PORT} instead...")
                webbrowser.open(f'http://localhost:{PORT}')
                httpd.serve_forever()
        except KeyboardInterrupt:
            print("\n👋 Server stopped!")
    else:
        print(f"❌ Error starting server: {e}")