#!/usr/bin/env python3
"""Painel administrativo Tkinter dos Termos de Uso (PostgreSQL new_terms).

Cada CPF cadastrado em client_terms_acceptances verá o popup dos Termos de Uso
enquanto accepted_at estiver NULL. Ao aceitar, os campos de aceite são
preenchidos e o popup deixa de aparecer para aquele CPF.

O painel permite:
  - listar e buscar CPFs cadastrados (pendentes e aceitos);
  - adicionar CPF manualmente;
  - remover CPF;
  - reabrir o aceite de um CPF (volta a ficar pendente);
  - abrir a URL dos termos do registro selecionado.

Modos de conexão (combo "Ambiente"):
  - Local (.env): usa host/porta/credenciais de TERMS_DATABASE_URL do .env;
  - Produção (VPS via SSH): abre túnel SSH para o PostgreSQL local do VPS
    (vps-megalink) usando as mesmas credenciais/banco do .env.

Uso:
    python3 tools/termos_aceites_gui.py
    python3 tools/termos_aceites_gui.py --test          # lista no ambiente local
    python3 tools/termos_aceites_gui.py --test --prod   # lista em produção (somente leitura)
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
import uuid
import webbrowser
from pathlib import Path

import tkinter as tk
from tkinter import messagebox, simpledialog, ttk

APP_TITLE = "Painel de Administração - Termos de Uso | Megalink"
SSH_HOST = os.environ.get("TERMS_SSH_HOST", "vps-megalink")
REMOTE_DB_HOST = os.environ.get("TERMS_DB_REMOTE_HOST", "127.0.0.1")
REMOTE_DB_PORT = int(os.environ.get("TERMS_DB_REMOTE_PORT", "5432"))
DEFAULT_ENV_PATH = Path(__file__).resolve().parent.parent / ".env"
ENV_PATH = Path(os.environ.get("APIMK_ENV_PATH", str(DEFAULT_ENV_PATH)))

DEFAULT_TERMS_URL = (
    "https://cdn.megalink.net.br/contratos/"
    "TEXTO_NOTIFICACAO_DE_CLIENTES_MEGALINK.pdf"
)

ENV_LOCAL_LABEL = "Local (.env)"
ENV_PROD_LABEL = "Produção (VPS via SSH)"

ACTION_LABELS = {
    "understood": "Entendi",
    "read_terms": "Leu os termos",
}

STATUS_LABELS = {
    "pending": "Pendente",
    "accepted": "Aceito",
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
        "host": parsed.hostname or "127.0.0.1",
        "port": parsed.port or 5432,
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
                raise RuntimeError(
                    f"Falha ao abrir túnel SSH: {error_text or 'processo encerrado'}"
                )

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
        self.local_port = None


class DatabaseConnection:
    """Conexão com o banco de termos, local (.env) ou produção via túnel SSH."""

    def __init__(self, db_config: dict, production: bool) -> None:
        self.db_config = db_config
        self.production = production
        self.tunnel = SshTunnel(SSH_HOST) if production else None
        self._port: int | None = None

    def _ensure_port(self) -> int:
        if self._port is not None:
            return self._port
        if self.tunnel is not None:
            self._port = self.tunnel.start()
        else:
            self._port = int(self.db_config["port"])
        return self._port

    def stop(self) -> None:
        if self.tunnel is not None:
            self.tunnel.stop()
        self._port = None

    def run(
        self,
        sql: str,
        variables: dict | None = None,
        csv_output: bool = False,
    ) -> str:
        local_port = self._ensure_port()
        psql_bin = shutil.which("psql")
        if not psql_bin:
            raise RuntimeError(
                "Comando psql não encontrado. Instale o cliente PostgreSQL."
            )

        env = os.environ.copy()
        host = "127.0.0.1" if self.tunnel is not None else str(self.db_config["host"])
        env.update({
            "PGHOST": host,
            "PGPORT": str(local_port),
            "PGUSER": self.db_config["user"],
            "PGPASSWORD": self.db_config["password"],
            "PGDATABASE": self.db_config["database"],
            "PGCONNECT_TIMEOUT": "10",
            "PGAPPNAME": "termos_admin_gui",
        })

        command = [psql_bin, "-X", "--no-psqlrc", "-v", "ON_ERROR_STOP=1"]
        if csv_output:
            command.append("--csv")
        for key, value in (variables or {}).items():
            command.extend(["-v", f"{key}={value}"])

        result = subprocess.run(
            command,
            input=sql,
            capture_output=True,
            text=True,
            env=env,
            check=False,
        )

        if result.returncode != 0:
            message = result.stderr.strip() or "Erro desconhecido ao consultar o PostgreSQL."
            raise RuntimeError(message)

        return result.stdout


def fetch_acceptances(connection: DatabaseConnection) -> list[dict]:
    sql = """
        SELECT
            id::text AS id,
            cpf AS cpf,
            CASE WHEN accepted_at IS NULL THEN 'pending' ELSE 'accepted' END AS status,
            COALESCE(
                to_char(accepted_at AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD HH24:MI:SS'),
                ''
            ) AS aceito_em,
            COALESCE(action, '') AS action,
            COALESCE(terms_version, '') AS terms_version,
            COALESCE(terms_url, '') AS terms_url,
            to_char(created_at AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD HH24:MI:SS') AS criado_em
        FROM client_terms_acceptances
        ORDER BY (accepted_at IS NULL) DESC, created_at DESC, cpf ASC
    """
    output = connection.run(sql, csv_output=True)
    return list(csv.DictReader(io.StringIO(output)))


def _parse_single_count(output: str, field: str) -> int:
    rows = list(csv.DictReader(io.StringIO(output)))
    if not rows:
        return 0
    try:
        return int(rows[0].get(field) or 0)
    except (TypeError, ValueError):
        return 0


def add_cpf(connection: DatabaseConnection, cpf: str) -> bool:
    sql = """
        WITH inserted AS (
            INSERT INTO client_terms_acceptances (id, cpf)
            VALUES (:'id', :'cpf')
            ON CONFLICT (cpf) DO NOTHING
            RETURNING 1
        )
        SELECT count(*) AS inseridos FROM inserted
    """
    output = connection.run(
        sql,
        variables={"id": str(uuid.uuid4()), "cpf": cpf},
        csv_output=True,
    )
    return _parse_single_count(output, "inseridos") > 0


def remove_cpf(connection: DatabaseConnection, cpf: str) -> bool:
    sql = """
        WITH deleted AS (
            DELETE FROM client_terms_acceptances
            WHERE cpf = :'cpf'
            RETURNING 1
        )
        SELECT count(*) AS removidos FROM deleted
    """
    output = connection.run(sql, variables={"cpf": cpf}, csv_output=True)
    return _parse_single_count(output, "removidos") > 0


def reopen_cpf(connection: DatabaseConnection, cpf: str) -> bool:
    sql = """
        WITH updated AS (
            UPDATE client_terms_acceptances
               SET accepted_at = NULL,
                   action = NULL,
                   terms_version = NULL,
                   terms_url = NULL,
                   updated_at = CURRENT_TIMESTAMP
             WHERE cpf = :'cpf'
               AND accepted_at IS NOT NULL
             RETURNING 1
        )
        SELECT count(*) AS reabertos FROM updated
    """
    output = connection.run(sql, variables={"cpf": cpf}, csv_output=True)
    return _parse_single_count(output, "reabertos") > 0


def normalize_cpf(value: str) -> str:
    return "".join(ch for ch in (value or "") if ch.isdigit())


def format_cpf(value: str) -> str:
    digits = normalize_cpf(value)
    if len(digits) == 11:
        return f"{digits[:3]}.{digits[3:6]}.{digits[6:9]}-{digits[9:]}"
    if len(digits) == 14:
        return f"{digits[:2]}.{digits[2:5]}.{digits[5:8]}/{digits[8:12]}-{digits[12:]}"
    return value or "—"


def action_label(action: str) -> str:
    return ACTION_LABELS.get(action, action or "—")


def status_label(status: str) -> str:
    return STATUS_LABELS.get(status, status or "—")


class TermsApp:
    def __init__(self, root: tk.Tk, db_config: dict) -> None:
        self.root = root
        self.db_config = db_config
        self.connection: DatabaseConnection | None = None
        self.connection_key: str | None = None
        self.rows: list[dict] = []
        self.auto_refresh_job: str | None = None
        self.refreshing = False

        root.title(APP_TITLE)
        root.geometry("1220x640")
        root.minsize(900, 480)
        root.protocol("WM_DELETE_WINDOW", self.on_close)

        self.search_var = tk.StringVar()
        self.auto_refresh_var = tk.BooleanVar(value=True)
        self.environment_var = tk.StringVar(value=ENV_LOCAL_LABEL)
        self.status_var = tk.StringVar(value="Carregando...")
        self.counts_var = tk.StringVar(value="")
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

        header = ttk.Frame(outer)
        header.pack(fill=tk.X)

        title = ttk.Label(
            header,
            text="Painel de Administração · Termos de Uso",
            font=("TkDefaultFont", 14, "bold"),
        )
        title.pack(anchor=tk.W)

        subtitle = ttk.Label(
            header,
            text="Banco new_terms · client_terms_acceptances · CPFs cadastrados aqui veem o popup até aceitarem",
            foreground="#555555",
        )
        subtitle.pack(anchor=tk.W, pady=(0, 10))

        env_bar = ttk.Frame(outer)
        env_bar.pack(fill=tk.X, pady=(0, 8))

        ttk.Label(env_bar, text="Ambiente:").pack(side=tk.LEFT)
        self.environment_combo = ttk.Combobox(
            env_bar,
            textvariable=self.environment_var,
            values=(ENV_LOCAL_LABEL, ENV_PROD_LABEL),
            state="readonly",
            width=26,
        )
        self.environment_combo.pack(side=tk.LEFT, padx=(6, 12))
        self.environment_combo.bind("<<ComboboxSelected>>", self._on_environment_change)

        ttk.Label(
            env_bar,
            text="Local usa o .env; Produção abre túnel SSH para o VPS.",
            foreground="#666666",
        ).pack(side=tk.LEFT)

        self.counts_label = ttk.Label(env_bar, textvariable=self.counts_var, font=("TkDefaultFont", 10, "bold"))
        self.counts_label.pack(side=tk.RIGHT)

        toolbar = ttk.Frame(outer)
        toolbar.pack(fill=tk.X, pady=(0, 8))

        ttk.Label(toolbar, text="Buscar:").pack(side=tk.LEFT)
        self.search_entry = ttk.Entry(toolbar, textvariable=self.search_var, width=28)
        self.search_entry.pack(side=tk.LEFT, padx=(6, 10))
        self.search_var.trace_add("write", lambda *_args: self.render_rows())

        ttk.Button(toolbar, text="Atualizar (F5)", command=self.refresh).pack(side=tk.LEFT)
        ttk.Button(toolbar, text="Adicionar CPF", command=self.add_cpf_dialog).pack(side=tk.LEFT, padx=(8, 0))
        ttk.Button(toolbar, text="Remover CPF", command=self.remove_selected).pack(side=tk.LEFT, padx=(6, 0))
        ttk.Button(toolbar, text="Reabrir aceite", command=self.reopen_selected).pack(side=tk.LEFT, padx=(6, 0))
        ttk.Button(toolbar, text="Abrir URL dos termos", command=self.open_selected_terms).pack(side=tk.LEFT, padx=(6, 0))

        ttk.Checkbutton(
            toolbar,
            text="Atualizar (30s)",
            variable=self.auto_refresh_var,
        ).pack(side=tk.RIGHT)

        table_frame = ttk.Frame(outer)
        table_frame.pack(fill=tk.BOTH, expand=True)

        columns = (
            "status",
            "cpf",
            "aceito_em",
            "action",
            "terms_version",
            "terms_url",
            "criado_em",
            "id",
        )
        self.tree = ttk.Treeview(
            table_frame,
            columns=columns,
            show="headings",
            selectmode="browse",
        )

        headings = {
            "status": ("Status", 90, tk.CENTER),
            "cpf": ("CPF", 145, tk.CENTER),
            "aceito_em": ("Aceito em", 145, tk.CENTER),
            "action": ("Ação", 105, tk.W),
            "terms_version": ("Versão", 95, tk.CENTER),
            "terms_url": ("URL dos termos", 320, tk.W),
            "criado_em": ("Cadastrado em", 145, tk.CENTER),
            "id": ("Registro (UUID)", 270, tk.W),
        }
        for column, (label, width, anchor) in headings.items():
            self.tree.heading(column, text=label)
            self.tree.column(
                column,
                width=width,
                minwidth=70,
                anchor=anchor,
                stretch=(column == "terms_url"),
            )

        self.tree.tag_configure("pending", foreground="#b45309")
        self.tree.tag_configure("accepted", foreground="#166534")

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

    def _is_production(self) -> bool:
        return self.environment_var.get() == ENV_PROD_LABEL

    def _environment_key(self) -> str:
        return "prod" if self._is_production() else "local"

    def _get_connection(self) -> DatabaseConnection:
        key = self._environment_key()
        if self.connection is None or self.connection_key != key:
            if self.connection is not None:
                self.connection.stop()
            self.connection = DatabaseConnection(self.db_config, production=(key == "prod"))
            self.connection_key = key
        return self.connection

    def _stop_connection(self) -> None:
        if self.connection is not None:
            self.connection.stop()
        self.connection = None
        self.connection_key = None

    def _environment_confirm_suffix(self) -> str:
        if self._is_production():
            return "\n\nATENÇÃO: esta ação altera o ambiente de PRODUÇÃO!"
        return ""

    def _on_environment_change(self, _event=None) -> None:
        self._stop_connection()
        self.rows = []
        self.render_rows()
        self.refresh()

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
            rows = fetch_acceptances(self._get_connection())
            self.rows = rows
            self.render_rows()
            now = time.strftime("%d/%m/%Y %H:%M:%S")
            ambiente = "PRODUÇÃO" if self._is_production() else "LOCAL"
            self._set_status(
                f"{len(rows)} registro(s) · ambiente {ambiente} · atualizado em {now}"
            )
        except Exception as exc:
            self._stop_connection()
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
                str(row.get("status", "")),
                status_label(str(row.get("status", ""))),
                str(row.get("cpf", "")),
                format_cpf(str(row.get("cpf", ""))),
                str(row.get("aceito_em", "")),
                str(row.get("criado_em", "")),
                str(row.get("terms_version", "")),
                str(row.get("action", "")),
                action_label(str(row.get("action", ""))),
                str(row.get("terms_url", "")),
                str(row.get("id", "")),
            ]
            if query in " ".join(haystacks).casefold():
                filtered.append(row)
                continue
            if digits_query and any(
                digits_query in "".join(ch for ch in item if ch.isdigit())
                for item in haystacks
            ):
                filtered.append(row)
        return filtered

    def render_rows(self) -> None:
        selected_id = self._selected_record_id()

        for item_id in self.tree.get_children():
            self.tree.delete(item_id)

        filtered = self._filtered_rows()
        for index, row in enumerate(filtered):
            item_id = f"row-{index}"
            status = str(row.get("status", ""))
            self.tree.insert(
                "",
                tk.END,
                iid=item_id,
                values=(
                    status_label(status),
                    format_cpf(str(row.get("cpf", ""))),
                    row.get("aceito_em", ""),
                    action_label(str(row.get("action", ""))),
                    row.get("terms_version", ""),
                    row.get("terms_url", ""),
                    row.get("criado_em", ""),
                    row.get("id", ""),
                ),
                tags=(status,) if status in ("pending", "accepted") else (),
            )
            if selected_id and row.get("id") == selected_id:
                self.tree.selection_set(item_id)

        pending_count = sum(1 for row in self.rows if row.get("status") == "pending")
        accepted_count = sum(1 for row in self.rows if row.get("status") == "accepted")
        self.counts_var.set(
            f"Pendentes: {pending_count} · Aceitos: {accepted_count} · Total: {len(self.rows)}"
        )
        self._update_detail()

    def _selected_record_id(self) -> str | None:
        selection = self.tree.selection()
        if not selection:
            return None
        values = self.tree.item(selection[0], "values")
        if not values:
            return None
        return values[7]

    def _selected_row(self) -> dict | None:
        record_id = self._selected_record_id()
        if not record_id:
            return None
        return next((row for row in self.rows if row.get("id") == record_id), None)

    def _on_select(self, _event=None) -> None:
        self._update_detail()

    def _update_detail(self) -> None:
        row = self._selected_row()
        if not row:
            self.detail_var.set(
                "Selecione um registro para ver os detalhes. Cadastre um CPF manualmente para habilitar o popup."
            )
            return
        status = status_label(str(row.get("status", "")))
        self.detail_var.set(
            f"{status} · CPF {format_cpf(str(row.get('cpf', '')))} · "
            f"cadastrado em {row.get('criado_em', '')} · "
            f"URL: {row.get('terms_url', '') or '— (termos ainda não aceitos)'}"
        )

    def add_cpf_dialog(self) -> None:
        raw = simpledialog.askstring(
            "Adicionar CPF",
            "Informe o CPF (11 dígitos) que deve ver o popup dos Termos de Uso:",
            parent=self.root,
        )
        if raw is None:
            return

        cpf = normalize_cpf(raw)
        if len(cpf) != 11:
            messagebox.showwarning(
                "CPF inválido",
                "Informe um CPF com exatamente 11 dígitos.",
                parent=self.root,
            )
            return

        if not messagebox.askyesno(
            "Confirmar cadastro",
            f"Cadastrar o CPF {format_cpf(cpf)}?\n\n"
            "O popup dos Termos de Uso aparecerá para esse CPF enquanto ele não aceitar."
            f"{self._environment_confirm_suffix()}",
            parent=self.root,
        ):
            return

        try:
            inserted = add_cpf(self._get_connection(), cpf)
        except Exception as exc:
            messagebox.showerror("Erro ao cadastrar CPF", str(exc), parent=self.root)
            return

        if not inserted:
            messagebox.showwarning(
                "CPF já cadastrado",
                f"O CPF {format_cpf(cpf)} já está cadastrado no banco.",
                parent=self.root,
            )
            return

        self.refresh(silent=True)
        messagebox.showinfo(
            "CPF cadastrado",
            f"CPF {format_cpf(cpf)} cadastrado como pendente. "
            "O popup será exibido quando o cliente acessar o sistema.",
            parent=self.root,
        )

    def _require_selected(self, action_description: str) -> dict | None:
        row = self._selected_row()
        if row is None:
            messagebox.showinfo(
                "Selecione um registro",
                f"Selecione um CPF na lista para {action_description}.",
                parent=self.root,
            )
        return row

    def remove_selected(self) -> None:
        row = self._require_selected("remover")
        if row is None:
            return

        cpf = str(row.get("cpf", ""))
        if not messagebox.askyesno(
            "Confirmar remoção",
            f"Remover o CPF {format_cpf(cpf)} do banco?\n\n"
            "Se o aceite ainda não ocorreu, o popup deixará de aparecer para esse CPF."
            f"{self._environment_confirm_suffix()}",
            parent=self.root,
        ):
            return

        try:
            removed = remove_cpf(self._get_connection(), cpf)
        except Exception as exc:
            messagebox.showerror("Erro ao remover CPF", str(exc), parent=self.root)
            return

        if not removed:
            messagebox.showwarning(
                "Registro não encontrado",
                f"O CPF {format_cpf(cpf)} não foi encontrado no banco.",
                parent=self.root,
            )
        self.refresh(silent=True)

    def reopen_selected(self) -> None:
        row = self._require_selected("reabrir o aceite")
        if row is None:
            return

        cpf = str(row.get("cpf", ""))
        if row.get("status") != "accepted":
            messagebox.showinfo(
                "Aceite já pendente",
                f"O CPF {format_cpf(cpf)} ainda não aceitou; o popup já está habilitado.",
                parent=self.root,
            )
            return

        if not messagebox.askyesno(
            "Confirmar reabertura",
            f"Reabrir o aceite do CPF {format_cpf(cpf)}?\n\n"
            "Os dados do aceite serão apagados e o popup voltará a aparecer quando o cliente acessar."
            f"{self._environment_confirm_suffix()}",
            parent=self.root,
        ):
            return

        try:
            reopened = reopen_cpf(self._get_connection(), cpf)
        except Exception as exc:
            messagebox.showerror("Erro ao reabrir aceite", str(exc), parent=self.root)
            return

        if not reopened:
            messagebox.showwarning(
                "Aceite não reaberto",
                f"Não foi possível reabrir o aceite do CPF {format_cpf(cpf)}.",
                parent=self.root,
            )
        self.refresh(silent=True)

    def _open_selected_terms(self, _event=None) -> None:
        row = self._selected_row()
        url = (row or {}).get("terms_url") or DEFAULT_TERMS_URL
        if url:
            webbrowser.open(url, new=2)

    def open_selected_terms(self) -> None:
        row = self._selected_row()
        url = (row or {}).get("terms_url") or DEFAULT_TERMS_URL
        if row is not None and not (row or {}).get("terms_url"):
            messagebox.showinfo(
                "Sem URL registrada",
                "Este CPF ainda não aceitou, então não há URL registrada. "
                "Abrindo a URL padrão dos Termos de Uso.",
                parent=self.root,
            )
        webbrowser.open(url, new=2)

    def on_close(self) -> None:
        if self.auto_refresh_job:
            try:
                self.root.after_cancel(self.auto_refresh_job)
            except tk.TclError:
                pass
        self._stop_connection()
        self.root.destroy()


def run_console_test(production: bool = False) -> int:
    db_config = load_db_config()
    connection = DatabaseConnection(db_config, production=production)
    try:
        rows = fetch_acceptances(connection)
        ambiente = "PRODUÇÃO (via SSH)" if production else "LOCAL (.env)"
        pending = sum(1 for row in rows if row.get("status") == "pending")
        accepted = sum(1 for row in rows if row.get("status") == "accepted")
        print(
            f"Conectado ao banco {db_config['database']} ({ambiente}) · "
            f"{len(rows)} registro(s) · pendentes={pending} · aceitos={accepted}"
        )
        for row in rows[:10]:
            print(
                status_label(str(row.get("status", ""))),
                "|", format_cpf(str(row.get("cpf", ""))),
                "| aceito em", row.get("aceito_em", "") or "—",
                "|", action_label(str(row.get("action", ""))),
                "| versão", row.get("terms_version", "") or "—",
            )
        return 0
    finally:
        connection.stop()


def main() -> int:
    if "--test" in sys.argv:
        return run_console_test(production="--prod" in sys.argv)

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
