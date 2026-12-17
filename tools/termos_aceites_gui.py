#!/usr/bin/env python3
"""Visualizador Tkinter dos aceites dos Termos de Uso (PostgreSQL new_terms).

Lê TERMS_DATABASE_URL do .env do apimk e abre um túnel SSH automático para o
PostgreSQL local do VPS (vps-megalink), sem precisar expor a porta do banco.

Uso:
    python3 tools/termos_aceites_gui.py
    python3 tools/termos_aceites_gui.py --test   # teste rápido no terminal
"""

import csv
import io
import os
import shutil
import socket
import subprocess
import sys
import time
import urllib.parse
import webbrowser
from pathlib import Path

import tkinter as tk
from tkinter import messagebox, ttk

APP_TITLE = "Aceites dos Termos de Uso - Megalink"
SSH_HOST = os.environ.get("TERMS_SSH_HOST", "vps-megalink")
REMOTE_DB_HOST = os.environ.get("TERMS_DB_REMOTE_HOST", "127.0.0.1")
REMOTE_DB_PORT = int(os.environ.get("TERMS_DB_REMOTE_PORT", "5432"))
DEFAULT_ENV_PATH = Path(__file__).resolve().parent.parent / ".env"
ENV_PATH = Path(os.environ.get("APIMK_ENV_PATH", str(DEFAULT_ENV_PATH)))

ACTION_LABELS = {
    "understood": "Entendi",
    "read_terms": "Leu os termos",
}


def load_db_config(env_path: Path = ENV_PATH) -> dict:
    if not env_path.is_file():
        raise RuntimeError(f"Arquivo .env não encontrado em {env_path}")

    env = {}
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in ("'", '"'):
            value = value[1:-1]
        env.setdefault(key, value)

    database_url = env.get("TERMS_DATABASE_URL", "").strip()
    if not database_url:
        raise RuntimeError("TERMS_DATABASE_URL não encontrada no .env")

    parsed = urllib.parse.urlparse(database_url)
    if parsed.scheme not in ("postgres", "postgresql"):
        raise RuntimeError("TERMS_DATABASE_URL inválida")

    database = urllib.parse.unquote(parsed.path.lstrip("/"))
    if not database:
        raise RuntimeError("Banco de dados não informado em TERMS_DATABASE_URL")

    return {
        "user": urllib.parse.unquote(parsed.username or ""),
        "password": urllib.parse.unquote(parsed.password or ""),
        "database": database,
        "host": parsed.hostname or REMOTE_DB_HOST,
        "port": parsed.port or REMOTE_DB_PORT,
    }


def find_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind(("127.0.0.1", 0))
        return int(sock.getsockname()[1])


class SshTunnel:
    def __init__(self, host: str) -> None:
        self.host = host
        self.process: subprocess.Popen | None = None
        self.local_port: int | None = None

    def start(self) -> int:
        if self.process is not None and self.process.poll() is None and self.local_port:
            return self.local_port

        self.stop()
        self.local_port = find_free_port()
        ssh_bin = shutil.which("ssh")
        if not ssh_bin:
            raise RuntimeError("Comando ssh não encontrado.")

        command = [
            ssh_bin,
            "-o", "BatchMode=yes",
            "-o", "ExitOnForwardFailure=yes",
            "-o", "ConnectTimeout=10",
            "-o", "ServerAliveInterval=30",
            "-N",
            "-L", f"127.0.0.1:{self.local_port}:{REMOTE_DB_HOST}:{REMOTE_DB_PORT}",
            self.host,
        ]
        self.process = subprocess.Popen(
            command,
            stdin=subprocess.DEVNULL,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.PIPE,
            text=True,
        )

        deadline = time.time() + 12
        while time.time() < deadline:
            if self.process.poll() is not None:
                error_text = ""
                if self.process.stderr is not None:
                    error_text = self.process.stderr.read().strip()
                self.process = None
                self.local_port = None
                raise RuntimeError(f"Falha ao abrir túnel SSH: {error_text or 'processo encerrado'}")

            try:
                with socket.create_connection(("127.0.0.1", self.local_port), timeout=0.3):
                    return self.local_port
            except OSError:
                time.sleep(0.15)

        self.stop()
        raise RuntimeError("Tempo esgotado ao abrir o túnel SSH.")

    def stop(self) -> None:
        if self.process is not None and self.process.poll() is None:
            self.process.terminate()
            try:
                self.process.wait(timeout=3)
            except subprocess.TimeoutExpired:
                self.process.kill()
                try:
                    self.process.wait(timeout=2)
                except subprocess.TimeoutExpired:
                    pass
        self.process = None


def fetch_acceptances(tunnel: SshTunnel, db_config: dict) -> list[dict]:
    local_port = tunnel.start()
    psql_bin = shutil.which("psql")
    if not psql_bin:
        raise RuntimeError("Comando psql não encontrado. Instale o cliente PostgreSQL.")

    env = os.environ.copy()
    env.update({
        "PGHOST": "127.0.0.1",
        "PGPORT": str(local_port),
        "PGUSER": db_config["user"],
        "PGPASSWORD": db_config["password"],
        "PGDATABASE": db_config["database"],
        "PGCONNECT_TIMEOUT": "10",
        "PGAPPNAME": "aceites_termos_gui",
    })

    sql = """
        SELECT
            id::text AS id,
            COALESCE(cpf, '') AS cpf,
            client_id AS client_id,
            terms_version AS terms_version,
            action AS action,
            to_char(accepted_at AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD HH24:MI:SS') AS aceito_em,
            accepted_at::text AS aceito_em_iso,
            COALESCE(terms_url, '') AS terms_url
        FROM client_terms_acceptances
        ORDER BY accepted_at DESC, id DESC
    """

    result = subprocess.run(
        [psql_bin, "-X", "--no-psqlrc", "--csv", "-v", "ON_ERROR_STOP=1", "-c", sql],
        capture_output=True,
        text=True,
        env=env,
        check=False,
    )

    if result.returncode != 0:
        message = result.stderr.strip() or "Erro desconhecido ao consultar o PostgreSQL."
        raise RuntimeError(message)

    return list(csv.DictReader(io.StringIO(result.stdout)))


def format_document(value: str) -> str:
    digits = "".join(ch for ch in (value or "") if ch.isdigit())
    if len(digits) == 11:
        return f"{digits[:3]}.{digits[3:6]}.{digits[6:9]}-{digits[9:]}"
    if len(digits) == 14:
        return f"{digits[:2]}.{digits[2:5]}.{digits[5:8]}/{digits[8:12]}-{digits[12:]}"
    return value or "—"


def action_label(action: str) -> str:
    return ACTION_LABELS.get(action, action or "—")


class TermsApp:
    def __init__(self, root: tk.Tk, db_config: dict) -> None:
        self.root = root
        self.db_config = db_config
        self.tunnel = SshTunnel(SSH_HOST)
        self.rows: list[dict] = []
        self.auto_refresh_job: str | None = None
        self.refreshing = False

        root.title(APP_TITLE)
        root.geometry("1120x600")
        root.minsize(820, 440)
        root.protocol("WM_DELETE_WINDOW", self.on_close)

        self.search_var = tk.StringVar()
        self.auto_refresh_var = tk.BooleanVar(value=True)
        self.status_var = tk.StringVar(value="Carregando...")
        self.detail_var = tk.StringVar(value="")

        self._build_ui()

        root.bind("<F5>", lambda _event: self.refresh())
        root.bind("<Control-f>", self._focus_search)
        root.bind("<Control-F>", self._focus_search)

        self.root.after(100, self.refresh)
        self._schedule_auto_refresh()

    def _build_ui(self) -> None:
        outer = ttk.Frame(self.root, padding=12)
        outer.pack(fill=tk.BOTH, expand=True)

        title = ttk.Label(
            outer,
            text="Aceites dos Termos de Uso",
            font=("TkDefaultFont", 14, "bold"),
        )
        title.pack(anchor=tk.W)

        subtitle = ttk.Label(
            outer,
            text="Banco new_terms · client_terms_acceptances",
            foreground="#555555",
        )
        subtitle.pack(anchor=tk.W, pady=(0, 10))

        toolbar = ttk.Frame(outer)
        toolbar.pack(fill=tk.X, pady=(0, 8))

        ttk.Label(toolbar, text="Buscar:").pack(side=tk.LEFT)
        self.search_entry = ttk.Entry(toolbar, textvariable=self.search_var, width=36)
        self.search_entry.pack(side=tk.LEFT, padx=(6, 12))
        self.search_var.trace_add("write", lambda *_args: self.render_rows())

        ttk.Button(toolbar, text="Atualizar (F5)", command=self.refresh).pack(side=tk.LEFT)

        ttk.Checkbutton(
            toolbar,
            text="Atualizar automaticamente (30s)",
            variable=self.auto_refresh_var,
        ).pack(side=tk.LEFT, padx=(12, 0))

        ttk.Label(
            toolbar,
            text="Busca por CPF/CNPJ, ID cliente, ação ou versão",
            foreground="#666666",
        ).pack(side=tk.RIGHT)

        table_frame = ttk.Frame(outer)
        table_frame.pack(fill=tk.BOTH, expand=True)

        columns = ("aceito_em", "cpf", "client_id", "action", "terms_version", "id")
        self.tree = ttk.Treeview(
            table_frame,
            columns=columns,
            show="headings",
            selectmode="browse",
        )

        headings = {
            "aceito_em": ("Aceito em", 150, tk.W),
            "cpf": ("CPF/CNPJ", 155, tk.CENTER),
            "client_id": ("ID cliente", 100, tk.CENTER),
            "action": ("Ação", 115, tk.W),
            "terms_version": ("Versão", 100, tk.CENTER),
            "id": ("Registro (UUID)", 280, tk.W),
        }
        for column, (label, width, anchor) in headings.items():
            self.tree.heading(column, text=label)
            self.tree.column(column, width=width, minwidth=70, anchor=anchor, stretch=(column == "id"))

        y_scroll = ttk.Scrollbar(table_frame, orient=tk.VERTICAL, command=self.tree.yview)
        x_scroll = ttk.Scrollbar(table_frame, orient=tk.HORIZONTAL, command=self.tree.xview)
        self.tree.configure(yscrollcommand=y_scroll.set, xscrollcommand=x_scroll.set)

        self.tree.grid(row=0, column=0, sticky="nsew")
        y_scroll.grid(row=0, column=1, sticky="ns")
        x_scroll.grid(row=1, column=0, sticky="ew")
        table_frame.rowconfigure(0, weight=1)
        table_frame.columnconfigure(0, weight=1)

        self.tree.bind("<<TreeviewSelect>>", self._on_select)
        self.tree.bind("<Double-1>", self._open_selected_terms)

        detail = ttk.Label(outer, textvariable=self.detail_var, foreground="#444444")
        detail.pack(fill=tk.X, pady=(6, 0))

        status_frame = ttk.Frame(outer)
        status_frame.pack(fill=tk.X, pady=(8, 0))
        self.status_label = ttk.Label(status_frame, textvariable=self.status_var)
        self.status_label.pack(side=tk.LEFT)

    def _focus_search(self, _event=None) -> str:
        self.search_entry.focus_set()
        self.search_entry.select_range(0, tk.END)
        return "break"

    def _schedule_auto_refresh(self) -> None:
        self.auto_refresh_job = self.root.after(30000, self._auto_refresh)

    def _auto_refresh(self) -> None:
        if self.auto_refresh_var.get() and not self.refreshing:
            self.refresh(silent=True)
        self._schedule_auto_refresh()

    def _set_status(self, text: str, error: bool = False) -> None:
        self.status_var.set(text)
        self.status_label.configure(foreground="#b00020" if error else "")

    def refresh(self, silent: bool = False) -> None:
        if self.refreshing:
            return
        self.refreshing = True
        self._set_status("Consultando banco...")
        self.root.update_idletasks()

        try:
            rows = fetch_acceptances(self.tunnel, self.db_config)
            self.rows = rows
            self.render_rows()
            now = time.strftime("%d/%m/%Y %H:%M:%S")
            self._set_status(f"{len(rows)} registro(s) encontrado(s) · atualizado em {now}")
        except Exception as exc:
            self.tunnel.stop()
            message = str(exc)
            self._set_status(f"Erro: {message}", error=True)
            if not silent:
                messagebox.showerror("Erro ao consultar o banco", message, parent=self.root)
        finally:
            self.refreshing = False

    def _filtered_rows(self) -> list[dict]:
        query = self.search_var.get().strip().casefold()
        if not query:
            return self.rows

        digits_query = "".join(ch for ch in query if ch.isdigit())
        filtered = []
        for row in self.rows:
            haystacks = [
                str(row.get("aceito_em", "")),
                str(row.get("cpf", "")),
                str(row.get("client_id", "")),
                str(row.get("terms_version", "")),
                str(row.get("action", "")),
                action_label(str(row.get("action", ""))),
                format_document(str(row.get("cpf", ""))),
                str(row.get("id", "")),
            ]
            if query in " ".join(haystacks).casefold():
                filtered.append(row)
                continue
            if digits_query and any(digits_query in "".join(ch for ch in item if ch.isdigit()) for item in haystacks):
                filtered.append(row)
        return filtered

    def render_rows(self) -> None:
        selected_id = None
        selection = self.tree.selection()
        if selection:
            selected_id = self.tree.set(selection[0], "id")

        for item_id in self.tree.get_children():
            self.tree.delete(item_id)

        filtered = self._filtered_rows()
        for index, row in enumerate(filtered):
            item_id = f"row-{index}"
            self.tree.insert(
                "",
                tk.END,
                iid=item_id,
                values=(
                    row.get("aceito_em", ""),
                    format_document(row.get("cpf", "")),
                    row.get("client_id", ""),
                    action_label(row.get("action", "")),
                    row.get("terms_version", ""),
                    row.get("id", ""),
                ),
            )
            if selected_id and row.get("id") == selected_id:
                self.tree.selection_set(item_id)
        self._update_detail()

    def _selected_row(self) -> dict | None:
        selection = self.tree.selection()
        if not selection:
            return None
        values = self.tree.item(selection[0], "values")
        if not values:
            return None
        record_id = values[5]
        return next((row for row in self.rows if row.get("id") == record_id), None)

    def _on_select(self, _event=None) -> None:
        self._update_detail()

    def _update_detail(self) -> None:
        row = self._selected_row()
        if not row:
            self.detail_var.set("Selecione um registro para ver a URL dos termos.")
            return
        self.detail_var.set(
            f"Registro {row.get('id', '')} · cliente {row.get('client_id', '')} · "
            f"CPF/CNPJ {format_document(row.get('cpf', ''))} · {row.get('terms_url', '')}"
        )

    def _open_selected_terms(self, _event=None) -> None:
        row = self._selected_row()
        url = (row or {}).get("terms_url", "")
        if url:
            webbrowser.open(url, new=2)

    def on_close(self) -> None:
        if self.auto_refresh_job:
            try:
                self.root.after_cancel(self.auto_refresh_job)
            except tk.TclError:
                pass
        self.tunnel.stop()
        self.root.destroy()


def run_console_test() -> int:
    db_config = load_db_config()
    tunnel = SshTunnel(SSH_HOST)
    try:
        rows = fetch_acceptances(tunnel, db_config)
        print(f"Conectado ao banco {db_config['database']} · {len(rows)} registro(s)")
        for row in rows[:10]:
            print(
                row.get("aceito_em", ""),
                "|", format_document(row.get("cpf", "")),
                "| ID", row.get("client_id", ""),
                "|", action_label(row.get("action", "")),
                "| versão", row.get("terms_version", ""),
            )
        return 0
    finally:
        tunnel.stop()


def main() -> int:
    if "--test" in sys.argv:
        return run_console_test()

    try:
        db_config = load_db_config()
    except Exception as exc:
        root = tk.Tk()
        root.withdraw()
        messagebox.showerror("Configuração do banco", str(exc), parent=root)
        root.destroy()
        return 1

    root = tk.Tk()
    TermsApp(root, db_config)
    root.mainloop()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
