#!/usr/bin/env python3
"""
Собирает KET Engine в один автономный исполняемый файл для Linux (KET-Engine).
Вся логика остаётся браузерной (HTML5/CSS/TS/PixiJS), а окно открывается
через системный GTK3 + WebKit2GTK 4.1 (0 руб., без Electron и Chromium).
"""
import base64
import io
import os
import stat
import tarfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIST_DIR = ROOT / "dist"
OUT_FILE = ROOT / "KET-Engine"

LAUNCHER_TEMPLATE = '''#!/usr/bin/env python3
import base64
import http.server
import io
import mimetypes
import os
import socketserver
import tarfile
import threading
import webbrowser
from pathlib import Path

APP_NAME = "KET Engine"
DATA_DIR = Path.home() / ".local" / "share" / "ket-engine" / "webview-data"

ARCHIVE_B64 = """__ARCHIVE_B64__"""

def load_assets():
    raw = base64.b64decode(ARCHIVE_B64.encode("ascii"))
    assets = {}
    with tarfile.open(fileobj=io.BytesIO(raw), mode="r:gz") as tf:
        for member in tf.getmembers():
            if member.isfile():
                f = tf.extractfile(member)
                if f is not None:
                    name = member.name.lstrip("./")
                    assets["/" + name] = f.read()
    return assets

ASSETS = load_assets()

# Встроенный MCP AI-мост для прямого подключения к открытому Linux-приложению KET-Engine
import hmac
import json as _json
import secrets

AI_TOKEN = secrets.token_hex(32)
AI_TOKEN_FILE = Path.home() / ".local" / "share" / "ket-engine" / "ai-token"
AI_LOCK = threading.Lock()
AI_SEQ = 0
AI_JOBS = {}

def _write_ai_token():
    try:
        AI_TOKEN_FILE.parent.mkdir(parents=True, exist_ok=True)
        AI_TOKEN_FILE.write_text(AI_TOKEN, encoding="utf-8")
        os.chmod(AI_TOKEN_FILE, 0o600)
    except Exception:
        pass

_write_ai_token()

def _json_reply(handler, code, value):
    body = _json.dumps(value).encode("utf-8")
    handler.send_response(code)
    handler.send_header("Content-Type", "application/json")
    handler.send_header("Cache-Control", "no-store")
    handler.send_header("Content-Length", str(len(body)))
    handler.end_headers()
    handler.wfile.write(body)

def _check_ai_auth(handler):
    auth = handler.headers.get("Authorization", "")
    given = auth[7:] if auth.startswith("Bearer ") else auth
    return hmac.compare_digest(given.encode("utf-8"), AI_TOKEN.encode("utf-8"))

class MemoryHandler(http.server.BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        pass

    def do_POST(self):
        route = self.path.split("?", 1)[0]
        if route.startswith("/__ket_ai__/"):
            if not _check_ai_auth(self):
                return _json_reply(self, 401, {"error": "Unauthorized"})
            length = int(self.headers.get("Content-Length", "0"))
            body = _json.loads(self.rfile.read(length).decode("utf-8") or "{}")
            if route == "/__ket_ai__/call":
                global AI_SEQ
                ev = threading.Event()
                with AI_LOCK:
                    AI_SEQ += 1
                    job_id = str(AI_SEQ)
                    AI_JOBS[job_id] = {
                        "id": job_id,
                        "tool": str(body.get("tool", "")),
                        "args": body.get("args") or {},
                        "delivered": False,
                        "event": ev,
                        "result": None,
                        "error": None,
                    }
                ok = ev.wait(timeout=15.0)
                with AI_LOCK:
                    job = AI_JOBS.pop(job_id, None)
                if not ok or job is None:
                    return _json_reply(self, 504, {"error": "Editor not connected or timed out"})
                if job["error"]:
                    return _json_reply(self, 400, {"error": str(job["error"])})
                return _json_reply(self, 200, job["result"])
            if route == "/__ket_ai__/result":
                job_id = str(body.get("id", ""))
                with AI_LOCK:
                    job = AI_JOBS.get(job_id)
                    if job is None:
                        return _json_reply(self, 404, {"error": "Unknown request"})
                    job["result"] = body.get("result")
                    job["error"] = body.get("error")
                    job["event"].set()
                return _json_reply(self, 200, {"ok": True})
            return _json_reply(self, 404, {"error": "Not found"})
        if route == "/__ket_native__/save_project":
            import json
            import re
            try:
                length = int(self.headers.get("Content-Length", "0"))
                payload = json.loads(self.rfile.read(length).decode("utf-8"))
                project = payload.get("project") or {}
                entries = payload.get("entries") or []
                raw_name = project.get("name") or "project"
                safe_name = re.sub(r"[^\\wа-яА-ЯёЁ\\- ]+", "_", raw_name).strip() or "project"
                folder_hint = project.get("projectFolder") or ""
                if folder_hint.startswith("~/"):
                    base_dir = Path.home() / folder_hint[2:]
                else:
                    base_dir = Path.home() / "KET-Projects" / safe_name
                base_dir = base_dir.resolve()
                if not base_dir.is_relative_to(Path.home().resolve()):
                    raise ValueError("Project folder must be inside the home directory")
                base_dir.mkdir(parents=True, exist_ok=True)
                for entry in entries:
                    rel = (entry.get("path") or "").replace("res://", "").lstrip("/")
                    if not rel:
                        continue
                    target = (base_dir / rel).resolve()
                    if not target.is_relative_to(base_dir) or target == base_dir:
                        raise ValueError("Invalid project path")
                    if entry.get("kind") == "folder":
                        target.mkdir(parents=True, exist_ok=True)
                    else:
                        target.parent.mkdir(parents=True, exist_ok=True)
                        content = entry.get("content") or ""
                        if not isinstance(content, str):
                            raise ValueError("Invalid file content")
                        if content.startswith("data:"):
                            from urllib.parse import unquote_to_bytes
                            header, separator, data = content.partition(",")
                            if not separator:
                                raise ValueError("Invalid data URL")
                            binary = base64.b64decode(data, validate=True) if ";base64" in header else unquote_to_bytes(data)
                            target.write_bytes(binary)
                        else:
                            target.write_text(content, encoding="utf-8")
                resp = json.dumps({"ok": True, "path": str(base_dir)}).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(resp)))
                self.end_headers()
                self.wfile.write(resp)
            except Exception as exc:
                resp = json.dumps({"ok": False, "error": str(exc)}).encode("utf-8")
                self.send_response(500)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(resp)))
                self.end_headers()
                self.wfile.write(resp)
            return
        self.send_response(404)
        self.end_headers()

    def do_GET(self):
        path = self.path.split("?", 1)[0].split("#", 1)[0]
        if path.startswith("/__ket_ai__/"):
            if path == "/__ket_ai__/session":
                return _json_reply(self, 200, {"token": AI_TOKEN})
            if not _check_ai_auth(self):
                return _json_reply(self, 401, {"error": "Unauthorized"})
            if path == "/__ket_ai__/next":
                with AI_LOCK:
                    for job in AI_JOBS.values():
                        if not job["delivered"]:
                            job["delivered"] = True
                            return _json_reply(self, 200, {"id": job["id"], "tool": job["tool"], "args": job["args"]})
                return _json_reply(self, 200, None)
            return _json_reply(self, 404, {"error": "Not found"})
        if path == "/" or path == "":
            path = "/index.html"
        data = ASSETS.get(path)
        if data is None:
            data = ASSETS.get("/index.html")
            path = "/index.html"
        if data is None:
            self.send_response(404)
            self.end_headers()
            return
        mime, _ = mimetypes.guess_type(path)
        if path.endswith(".js") or path.endswith(".mjs"):
            mime = "application/javascript; charset=utf-8"
        elif path.endswith(".css"):
            mime = "text/css; charset=utf-8"
        elif path.endswith(".html"):
            mime = "text/html; charset=utf-8"
        elif path.endswith(".svg"):
            mime = "image/svg+xml"
        self.send_response(200)
        self.send_header("Content-Type", mime or "application/octet-stream")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

class ReusableServer(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True

def start_server():
    # Фиксированный порт нужен, чтобы localStorage и IndexedDB сохранялись между запусками
    try:
        server = ReusableServer(("127.0.0.1", 41753), MemoryHandler)
    except OSError:
        server = ReusableServer(("127.0.0.1", 0), MemoryHandler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, port

def run_gtk(url):
    import gi
    gi.require_version("Gtk", "3.0")
    gi.require_version("WebKit2", "4.1")
    from gi.repository import Gtk, WebKit2, GdkPixbuf

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    manager = WebKit2.WebsiteDataManager(
        base_data_directory=str(DATA_DIR),
        base_cache_directory=str(DATA_DIR / "cache"),
    )
    context = WebKit2.WebContext.new_with_website_data_manager(manager)
    webview = WebKit2.WebView.new_with_context(context)

    settings = webview.get_settings()
    settings.set_enable_webgl(True)
    settings.set_enable_javascript(True)
    settings.set_enable_html5_local_storage(True)
    settings.set_enable_developer_extras(True)
    settings.set_javascript_can_access_clipboard(True)
    try:
        settings.set_hardware_acceleration_policy(WebKit2.HardwareAccelerationPolicy.ALWAYS)
    except Exception:
        pass

    # Диалог выбора файлов для импорта ресурсов и загрузки проектов
    def on_run_file_chooser(wv, request):
        dialog = Gtk.FileChooserDialog(
            title="Выбор файлов",
            parent=window,
            action=Gtk.FileChooserAction.OPEN,
        )
        dialog.add_buttons(
            Gtk.STOCK_CANCEL, Gtk.ResponseType.CANCEL,
            Gtk.STOCK_OPEN, Gtk.ResponseType.OK,
        )
        dialog.set_select_multiple(request.get_select_multiple())
        response = dialog.run()
        if response == Gtk.ResponseType.OK:
            request.select_files(dialog.get_filenames())
        else:
            request.cancel()
        dialog.destroy()
        return True

    webview.connect("run-file-chooser", on_run_file_chooser)

    # Открывать внешние ссылки (например, GitHub Issues) в системном браузере
    def on_decide_policy(wv, decision, decision_type):
        if decision_type == WebKit2.PolicyDecisionType.NEW_WINDOW_ACTION:
            nav_action = decision.get_navigation_action()
            uri = nav_action.get_request().get_uri()
            if uri and (uri.startswith("https://") or uri.startswith("http://")):
                webbrowser.open(uri)
                decision.ignore()
                return True
        return False

    webview.connect("decide-policy", on_decide_policy)

    window = Gtk.Window(title=APP_NAME)
    window.set_default_size(1280, 800)
    window.set_position(Gtk.WindowPosition.CENTER)

    icon_data = ASSETS.get("/icon.png")
    if icon_data:
        try:
            from gi.repository import GLib
            GLib.set_prgname("ket-engine")
            GLib.set_application_name(APP_NAME)
            loader = GdkPixbuf.PixbufLoader.new_with_type("png")
            loader.write(icon_data)
            loader.close()
            pixbuf = loader.get_pixbuf()
            Gtk.Window.set_default_icon(pixbuf)
            window.set_icon(pixbuf)
        except Exception:
            pass

    window.add(webview)
    window.connect("destroy", Gtk.main_quit)
    webview.load_uri(url)
    window.show_all()
    Gtk.main()

def main():
    server, port = start_server()
    url = f"http://127.0.0.1:{port}/index.html"
    try:
        run_gtk(url)
    except Exception:
        webbrowser.open(url)
        try:
            threading.Event().wait()
        except KeyboardInterrupt:
            pass
    finally:
        server.shutdown()

if __name__ == "__main__":
    main()
'''

def main():
    import shutil
    import subprocess
    import tempfile

    if not DIST_DIR.exists():
        raise SystemExit("Папка dist/ не найдена. Сначала выполните npm run build.")

    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w:gz", compresslevel=9) as tf:
        for file_path in sorted(DIST_DIR.rglob("*")):
            if file_path.is_file():
                rel = file_path.relative_to(DIST_DIR)
                tf.add(file_path, arcname=str(rel))
        icon_path = ROOT / "src" / "assets" / "mascot" / "cat_sleep.png"
        if icon_path.exists():
            tf.add(icon_path, arcname="icon.png")

    b64 = base64.b64encode(buf.getvalue()).decode("ascii")
    # Перенос строк по 76 символов для аккуратного файла
    wrapped = "\n".join(b64[i:i+76] for i in range(0, len(b64), 76))
    script = LAUNCHER_TEMPLATE.replace("__ARCHIVE_B64__", wrapped)
    script_bytes = script.encode("utf-8")

    gcc = shutil.which("gcc")
    if gcc:
        # Собираем настоящий ELF-бинарник, чтобы Linux/Nemo воспринимал файл как приложение, а не текст
        with tempfile.TemporaryDirectory() as tmp:
            c_path = Path(tmp) / "stub.c"
            # Pass the compressed archive directly through the pipe.
            # The Python launcher reads it from stdin without base64 encoding.
            launcher = LAUNCHER_TEMPLATE.replace('ARCHIVE_B64 = """__ARCHIVE_B64__"""', 'import sys')
            launcher = launcher.replace('base64.b64decode(ARCHIVE_B64.encode("ascii"))', 'sys.stdin.buffer.read()')
            launcher_c = ", ".join(str(b) for b in launcher.encode("utf-8") + b"\0")
            payload_c = ", ".join(str(b) for b in buf.getvalue())
            c_code = f"""
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <sys/wait.h>

static const char LAUNCHER[] = {{ {launcher_c} }};
static const unsigned char PAYLOAD[] = {{ {payload_c} }};
static const size_t PAYLOAD_LEN = sizeof(PAYLOAD);

int main(void) {{
    int fd[2];
    if (pipe(fd) != 0) return 1;
    pid_t pid = fork();
    if (pid < 0) return 1;
    if (pid == 0) {{
        close(fd[1]);
        dup2(fd[0], STDIN_FILENO);
        close(fd[0]);
        char *args[] = {{ "python3", "-c", (char *)LAUNCHER, NULL }};
        execvp("python3", args);
        _exit(127);
    }}
    close(fd[0]);
    size_t written = 0;
    while (written < PAYLOAD_LEN) {{
        ssize_t n = write(fd[1], PAYLOAD + written, PAYLOAD_LEN - written);
        if (n <= 0) break;
        written += (size_t)n;
    }}
    close(fd[1]);
    int status = 0;
    waitpid(pid, &status, 0);
    return WIFEXITED(status) ? WEXITSTATUS(status) : 1;
}}
"""
            c_path.write_text(c_code, encoding="utf-8")
            subprocess.run([gcc, "-O2", "-s", "-o", str(OUT_FILE), str(c_path)], check=True)
    else:
        OUT_FILE.write_text(script, encoding="utf-8")

    mode = OUT_FILE.stat().st_mode
    OUT_FILE.chmod(mode | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)

    size_kb = OUT_FILE.stat().st_size / 1024
    kind = "ELF" if gcc else "Python"
    print(f"Готово ({kind}): {OUT_FILE} ({size_kb:.1f} КБ)")

if __name__ == "__main__":
    main()
