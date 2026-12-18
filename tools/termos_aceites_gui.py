#!/usr/bin/env python3
"""Painel administrativo Tkinter do PostgreSQL new_terms (estilo phpMyAdmin).

A barra lateral lista dinamicamente todas as tabelas do schema public: qualquer
tabela nova aparece ao atualizar e pode ser aberta/visualizada. Para a tabela
client_terms_acceptances continuam disponíveis as ações administrativas dos
Termos de Uso:

  - listar e buscar CPFs cadastrados (pendentes e aceitos);
  - adicionar CPF manualmente;
  - importar CPFs de arquivos CSV, TSV/TXT, XML, JSON e XLSX (procura o
    campo "documento" e extrai os CPFs com 11 dígitos);
  - remover CPF;
  - reabrir o aceite de um CPF (volta a ficar pendente);
  - abrir a URL dos termos do registro selecionado.

As demais tabelas são exibidas em modo de visualização (até 500 linhas por
carga), com busca no conteúdo carregado.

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
import json
import os
import re
import shutil
import socket
import subprocess
import sys
import time
import unicodedata
import urllib.parse
import uuid
import webbrowser
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

import tkinter as tk
from tkinter import filedialog, messagebox, simpledialog, ttk

APP_TITLE = "Painel Administrativo - PostgreSQL new_terms | Megalink"
SSH_HOST = os.environ.get("TERMS_SSH_HOST", "vps-megalink")
REMOTE_DB_HOST = os.environ.get("TERMS_DB_REMOTE_HOST", "127.0.0.1")
REMOTE_DB_PORT = int(os.environ.get("TERMS_DB_REMOTE_PORT", "5432"))
DEFAULT_ENV_PATH = Path(__file__).resolve().parent.parent / ".env"
ENV_PATH = Path(os.environ.get("APIMK_ENV_PATH", str(DEFAULT_ENV_PATH)))

DEFAULT_TERMS_URL = (
    "https://cdn.megalink.net.br/contratos/"
    "TEXTO_NOTIFICACAO_DE_CLIENTES_MEGALINK.pdf"
)

DB_SCHEMA = "public"
TERMS_TABLE = "client_terms_acceptances"
GENERIC_ROW_LIMIT = 500
IMPORT_FIELD_NAME = "documento"
IMPORT_CHUNK_SIZE = 200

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

TERMS_COLUMN_DEFS = [
    # (tree_key, row_key, label, width, anchor)
    ("status", "status", "Status", 85, tk.CENTER),
    ("cpf", "cpf", "CPF", 135, tk.CENTER),
    ("aceito_em", "aceito_em", "Aceito em", 135, tk.CENTER),
    ("action", "action", "Ação", 100, tk.W),
    ("terms_version", "terms_version", "Versão", 85, tk.CENTER),
    ("terms_url", "terms_url", "URL dos termos", 260, tk.W),
    ("criado_em", "criado_em", "Cadastrado em", 135, tk.CENTER),
    ("id", "id", "Registro (UUID)", 240, tk.W),
]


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
    """Conexão com o banco new_terms, local (.env) ou produção via túnel SSH."""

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


def quote_ident(identifier: str) -> str:
    return '"' + identifier.replace('"', '""') + '"'


def fetch_tables(connection: DatabaseConnection) -> list[str]:
    sql = """
        SELECT table_name
        FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_type = 'BASE TABLE'
        ORDER BY table_name
    """
    output = connection.run(sql, csv_output=True)
    return [row["table_name"] for row in csv.DictReader(io.StringIO(output))]


def fetch_table_columns(connection: DatabaseConnection, table_name: str) -> list[dict]:
    sql = """
        SELECT column_name, data_type
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = :'table_name'
        ORDER BY ordinal_position
    """
    output = connection.run(
        sql,
        variables={"table_name": table_name},
        csv_output=True,
    )
    return [
        {"name": row["column_name"], "data_type": row.get("data_type", "")}
        for row in csv.DictReader(io.StringIO(output))
    ]


def fetch_table_count(connection: DatabaseConnection, table_name: str) -> int:
    qualified = f'{quote_ident(DB_SCHEMA)}.{quote_ident(table_name)}'
    sql = f"SELECT count(*)::bigint AS total FROM {qualified}"
    output = connection.run(sql, csv_output=True)
    return _parse_single_count(output, "total")


def fetch_table_rows(
    connection: DatabaseConnection,
    table_name: str,
    limit: int = GENERIC_ROW_LIMIT,
) -> list[dict]:
    qualified = f'{quote_ident(DB_SCHEMA)}.{quote_ident(table_name)}'
    safe_limit = max(1, int(limit))
    sql = f"SELECT * FROM {qualified} LIMIT {safe_limit}"
    output = connection.run(sql, csv_output=True)
    return list(csv.DictReader(io.StringIO(output)))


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


def remove_cpfs(connection: DatabaseConnection, cpfs: list[str]) -> int:
    unique: list[str] = []
    seen: set[str] = set()
    for cpf in cpfs:
        normalized = normalize_cpf(cpf)
        if normalized and normalized not in seen:
            seen.add(normalized)
            unique.append(normalized)

    removed_total = 0
    for start in range(0, len(unique), IMPORT_CHUNK_SIZE):
        chunk = unique[start:start + IMPORT_CHUNK_SIZE]
        variables = {f"cpf_{index}": cpf for index, cpf in enumerate(chunk)}
        placeholders = ", ".join(f":'cpf_{index}'" for index in range(len(chunk)))
        sql = f"""
            WITH deleted AS (
                DELETE FROM client_terms_acceptances
                WHERE cpf IN ({placeholders})
                RETURNING 1
            )
            SELECT count(*) AS removidos FROM deleted
        """
        output = connection.run(sql, variables=variables, csv_output=True)
        removed_total += _parse_single_count(output, "removidos")
    return removed_total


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


class ImportParseError(RuntimeError):
    pass


def normalize_field_name(value: str) -> str:
    text = unicodedata.normalize("NFKD", str(value or ""))
    text = "".join(ch for ch in text if not unicodedata.combining(ch))
    return text.strip().casefold()


def _read_text_auto(path: Path) -> str:
    raw = path.read_bytes()
    for encoding in ("utf-8-sig", "utf-8", "cp1252", "latin-1"):
        try:
            return raw.decode(encoding)
        except UnicodeDecodeError:
            continue
    return raw.decode("latin-1", errors="replace")


def _find_document_column(rows: list[list[str]]) -> tuple[int, int] | None:
    for row_index, row in enumerate(rows[:50]):
        for column_index, cell in enumerate(row):
            if normalize_field_name(cell) == IMPORT_FIELD_NAME:
                return row_index, column_index
    return None


def _detect_csv_delimiter(text: str, default: str = ",") -> str:
    sample = "\n".join(line for line in text.splitlines()[:20] if line.strip())
    if not sample:
        return default
    try:
        dialect = csv.Sniffer().sniff(sample, delimiters=";,\t|")
        return dialect.delimiter
    except csv.Error:
        pass
    lines = sample.splitlines()
    counts = {
        delimiter: sum(line.count(delimiter) for line in lines)
        for delimiter in (";", ",", "\t", "|")
    }
    best = max(counts, key=counts.get)
    return best if counts[best] > 0 else default


def _extract_document_values_tabular(text: str, delimiter: str | None = None) -> list[str]:
    chosen = delimiter or _detect_csv_delimiter(text)
    rows = list(csv.reader(io.StringIO(text), delimiter=chosen))
    header = _find_document_column(rows)
    if header is None:
        raise ImportParseError(
            f"Campo '{IMPORT_FIELD_NAME}' não encontrado no arquivo."
        )
    header_index, column_index = header
    values = []
    for row in rows[header_index + 1:]:
        if len(row) <= column_index:
            continue
        value = str(row[column_index] or "").strip()
        if value:
            values.append(value)
    return values


def _xml_local_name(tag: str) -> str:
    return str(tag).rsplit("}", 1)[-1]


def _extract_document_values_xml(text: str) -> list[str]:
    try:
        root = ET.fromstring(text)
    except ET.ParseError as exc:
        raise ImportParseError(f"XML inválido: {exc}") from exc

    values: list[str] = []

    def walk(element: ET.Element) -> None:
        for key, value in element.attrib.items():
            if normalize_field_name(_xml_local_name(key)) == IMPORT_FIELD_NAME:
                text_value = str(value or "").strip()
                if text_value:
                    values.append(text_value)

        for key, value in element.attrib.items():
            if normalize_field_name(_xml_local_name(key)) in ("nome", "name"):
                if normalize_field_name(value) == IMPORT_FIELD_NAME:
                    text_value = "".join(element.itertext()).strip()
                    if text_value:
                        values.append(text_value)
                break

        if normalize_field_name(_xml_local_name(element.tag)) == IMPORT_FIELD_NAME:
            text_value = "".join(element.itertext()).strip()
            if text_value:
                values.append(text_value)

        for child in element:
            walk(child)

    walk(root)
    if not values:
        raise ImportParseError(
            f"Campo '{IMPORT_FIELD_NAME}' não encontrado no arquivo XML."
        )
    return values


def _append_json_scalars(value, values: list[str]) -> None:
    if isinstance(value, dict):
        for nested in value.values():
            _append_json_scalars(nested, values)
    elif isinstance(value, list):
        for nested in value:
            _append_json_scalars(nested, values)
    elif isinstance(value, bool) or value is None:
        return
    else:
        text_value = str(value).strip()
        if text_value:
            values.append(text_value)


def _extract_document_values_json(text: str) -> list[str]:
    try:
        data = json.loads(text)
    except json.JSONDecodeError as exc:
        raise ImportParseError(f"JSON inválido: {exc}") from exc

    values: list[str] = []

    def walk(node) -> None:
        if isinstance(node, dict):
            for key, value in node.items():
                if normalize_field_name(key) == IMPORT_FIELD_NAME:
                    _append_json_scalars(value, values)
                else:
                    walk(value)
        elif isinstance(node, list):
            for item in node:
                walk(item)

    walk(data)
    if not values:
        raise ImportParseError(
            f"Campo '{IMPORT_FIELD_NAME}' não encontrado no arquivo JSON."
        )
    return values


def _xlsx_shared_strings(archive: zipfile.ZipFile) -> list[str]:
    if "xl/sharedStrings.xml" not in archive.namelist():
        return []
    root = ET.fromstring(archive.read("xl/sharedStrings.xml"))
    strings = []
    for item in root:
        if _xml_local_name(item.tag) != "si":
            continue
        strings.append(
            "".join(
                node.text or ""
                for node in item.iter()
                if _xml_local_name(node.tag) == "t"
            )
        )
    return strings


def _xlsx_column_index(cell_ref: str) -> int | None:
    letters = "".join(ch for ch in str(cell_ref or "") if ch.isalpha())
    if not letters:
        return None
    index = 0
    for letter in letters.upper():
        index = index * 26 + (ord(letter) - ord("A") + 1)
    return index - 1


def _xlsx_cell_value(cell: ET.Element, shared_strings: list[str]) -> str:
    cell_type = cell.attrib.get("t", "")
    if cell_type == "inlineStr":
        return "".join(
            node.text or ""
            for node in cell.iter()
            if _xml_local_name(node.tag) == "t"
        )
    value_node = next(
        (child for child in cell if _xml_local_name(child.tag) == "v"),
        None,
    )
    raw = value_node.text if value_node is not None and value_node.text else ""
    if cell_type == "s":
        try:
            return shared_strings[int(raw)]
        except (ValueError, IndexError):
            return ""
    return raw


def _extract_document_values_xlsx(path: Path) -> list[str]:
    try:
        archive = zipfile.ZipFile(path)
    except zipfile.BadZipFile as exc:
        raise ImportParseError("Arquivo XLSX inválido.") from exc

    with archive:
        shared_strings = _xlsx_shared_strings(archive)
        sheet_names = sorted(
            name
            for name in archive.namelist()
            if re.match(r"xl/worksheets/sheet\d+\.xml$", name)
        )
        if not sheet_names:
            raise ImportParseError("Nenhuma planilha encontrada no arquivo XLSX.")
        for sheet_name in sheet_names:
            try:
                root = ET.fromstring(archive.read(sheet_name))
            except ET.ParseError:
                continue
            rows: list[list[str]] = []
            for row_element in root.iter():
                if _xml_local_name(row_element.tag) != "row":
                    continue
                cells: dict[int, str] = {}
                max_index = -1
                for cell in row_element:
                    if _xml_local_name(cell.tag) != "c":
                        continue
                    cell_index = _xlsx_column_index(cell.attrib.get("r", ""))
                    if cell_index is None:
                        cell_index = max_index + 1
                    cells[cell_index] = _xlsx_cell_value(cell, shared_strings).strip()
                    max_index = max(max_index, cell_index)
                if cells:
                    rows.append([cells.get(i, "") for i in range(max_index + 1)])
            header = _find_document_column(rows)
            if header is None:
                continue
            header_index, column_index = header
            values = []
            for row in rows[header_index + 1:]:
                if len(row) <= column_index:
                    continue
                value = str(row[column_index] or "").strip()
                if value:
                    values.append(value)
            return values

    raise ImportParseError(
        f"Campo '{IMPORT_FIELD_NAME}' não encontrado no arquivo XLSX."
    )


def extract_document_values(path: str | Path) -> list[str]:
    file_path = Path(path)
    if not file_path.is_file():
        raise ImportParseError(f"Arquivo não encontrado: {file_path}")

    suffix = file_path.suffix.lower()
    if suffix == ".xml":
        return _extract_document_values_xml(_read_text_auto(file_path))
    if suffix == ".json":
        return _extract_document_values_json(_read_text_auto(file_path))
    if suffix in (".xlsx", ".xlsm"):
        return _extract_document_values_xlsx(file_path)
    if suffix == ".xls":
        raise ImportParseError(
            "Formato .xls antigo não é suportado. Salve a planilha como .xlsx ou .csv."
        )
    if suffix in (".csv", ".tsv", ".txt"):
        text = _read_text_auto(file_path)
        delimiter = "\t" if suffix == ".tsv" else None
        return _extract_document_values_tabular(text, delimiter)

    raise ImportParseError(
        "Formato não suportado. Use CSV, TSV/TXT, XML, JSON ou XLSX."
    )


def extract_cpfs_from_file(path: str | Path) -> dict:
    values = extract_document_values(path)
    cpfs: list[str] = []
    seen: set[str] = set()
    ignored = 0
    for value in values:
        digits = normalize_cpf(value)
        if len(digits) == 11:
            if digits not in seen:
                seen.add(digits)
                cpfs.append(digits)
        else:
            ignored += 1
    return {
        "cpfs": cpfs,
        "total_valores": len(values),
        "ignorados": ignored,
    }


def import_cpfs(connection: DatabaseConnection, cpfs: list[str]) -> dict:
    unique: list[str] = []
    seen: set[str] = set()
    for value in cpfs:
        digits = normalize_cpf(value)
        if len(digits) == 11 and digits not in seen:
            seen.add(digits)
            unique.append(digits)

    if not unique:
        return {"total": 0, "inseridos": 0, "ja_existentes": 0}

    existing_output = connection.run(
        "SELECT cpf FROM client_terms_acceptances",
        csv_output=True,
    )
    existing = {
        row["cpf"]
        for row in csv.DictReader(io.StringIO(existing_output))
        if row.get("cpf")
    }
    to_insert = [cpf for cpf in unique if cpf not in existing]
    already_existing = len(unique) - len(to_insert)

    inserted = 0
    for start in range(0, len(to_insert), IMPORT_CHUNK_SIZE):
        chunk = to_insert[start:start + IMPORT_CHUNK_SIZE]
        variables: dict[str, str] = {}
        placeholders = []
        for index, cpf in enumerate(chunk):
            variables[f"id_{index}"] = str(uuid.uuid4())
            variables[f"cpf_{index}"] = cpf
            placeholders.append(f"(:'id_{index}', :'cpf_{index}')")
        sql = f"""
            WITH inserted AS (
                INSERT INTO client_terms_acceptances (id, cpf)
                VALUES {", ".join(placeholders)}
                ON CONFLICT (cpf) DO NOTHING
                RETURNING 1
            )
            SELECT count(*) AS inseridos FROM inserted
        """
        output = connection.run(sql, variables=variables, csv_output=True)
        inserted += _parse_single_count(output, "inseridos")

    return {
        "total": len(unique),
        "inseridos": inserted,
        "ja_existentes": already_existing + (len(to_insert) - inserted),
    }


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
        self.tables: list[str] = []
        self.current_table: str | None = None
        self.view_mode = "terms"
        self.rows: list[dict] = []
        self.current_columns: list[str] = []
        self.column_defs: list[tuple] = []
        self._iid_rows: dict[str, dict] = {}
        self._loaded_total = 0
        self._generic_truncated = False
        self.auto_refresh_job: str | None = None
        self.refreshing = False

        root.title(APP_TITLE)
        root.geometry("1460x700")
        root.minsize(1100, 520)
        root.protocol("WM_DELETE_WINDOW", self.on_close)

        self.search_var = tk.StringVar()
        self.auto_refresh_var = tk.BooleanVar(value=True)
        self.environment_var = tk.StringVar(value=ENV_LOCAL_LABEL)
        self.status_var = tk.StringVar(value="Carregando...")
        self.counts_var = tk.StringVar(value="")
        self.detail_var = tk.StringVar(value="")
        self.sidebar_count_var = tk.StringVar(value="")
        self.table_path_var = tk.StringVar(value="")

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
            text="Painel Administrativo · PostgreSQL new_terms",
            font=("TkDefaultFont", 14, "bold"),
        )
        title.pack(anchor=tk.W)

        subtitle = ttk.Label(
            header,
            text="Navegue pelas tabelas na barra lateral · client_terms_acceptances gerencia os CPFs do popup dos Termos de Uso",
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

        self.counts_label = ttk.Label(
            env_bar,
            textvariable=self.counts_var,
            font=("TkDefaultFont", 10, "bold"),
        )
        self.counts_label.pack(side=tk.RIGHT)

        body = ttk.Frame(outer)
        body.pack(fill=tk.BOTH, expand=True)

        sidebar = ttk.Frame(body, padding=(0, 0, 10, 0))
        sidebar.pack(side=tk.LEFT, fill=tk.Y)
        sidebar.configure(width=230)
        sidebar.pack_propagate(False)

        sidebar_header = ttk.Label(
            sidebar,
            text=f"Tabelas ({DB_SCHEMA})",
            font=("TkDefaultFont", 11, "bold"),
        )
        sidebar_header.pack(anchor=tk.W)

        self.sidebar_count_label = ttk.Label(
            sidebar,
            textvariable=self.sidebar_count_var,
            foreground="#666666",
        )
        self.sidebar_count_label.pack(anchor=tk.W, pady=(0, 6))

        sidebar_list_frame = ttk.Frame(sidebar)
        sidebar_list_frame.pack(fill=tk.BOTH, expand=True)

        self.tables_listbox = tk.Listbox(
            sidebar_list_frame,
            exportselection=False,
            activestyle="dotbox",
            font=("TkDefaultFont", 10),
            selectbackground="#2563eb",
            selectforeground="#ffffff",
            highlightthickness=1,
            relief=tk.SOLID,
            borderwidth=1,
        )
        sidebar_scroll = ttk.Scrollbar(
            sidebar_list_frame,
            orient=tk.VERTICAL,
            command=self.tables_listbox.yview,
        )
        self.tables_listbox.configure(yscrollcommand=sidebar_scroll.set)
        self.tables_listbox.grid(row=0, column=0, sticky="nsew")
        sidebar_scroll.grid(row=0, column=1, sticky="ns")
        sidebar_list_frame.rowconfigure(0, weight=1)
        sidebar_list_frame.columnconfigure(0, weight=1)
        self.tables_listbox.bind("<<ListboxSelect>>", self._on_table_select)

        sidebar_hint = ttk.Label(
            sidebar,
            text="Novas tabelas aparecem ao atualizar (F5).",
            foreground="#666666",
            wraplength=215,
        )
        sidebar_hint.pack(anchor=tk.W, pady=(6, 0))

        ttk.Checkbutton(
            sidebar,
            text="Atualizar (30s)",
            variable=self.auto_refresh_var,
        ).pack(anchor=tk.W, pady=(8, 0))

        main = ttk.Frame(body)
        main.pack(side=tk.LEFT, fill=tk.BOTH, expand=True)

        self.table_path_label = ttk.Label(
            main,
            textvariable=self.table_path_var,
            font=("TkDefaultFont", 11, "bold"),
            foreground="#1f2937",
        )
        self.table_path_label.pack(anchor=tk.W, pady=(0, 6))

        toolbar = ttk.Frame(main)
        toolbar.pack(fill=tk.X, pady=(0, 8))

        ttk.Label(toolbar, text="Buscar:").pack(side=tk.LEFT)
        self.search_entry = ttk.Entry(toolbar, textvariable=self.search_var, width=28)
        self.search_entry.pack(side=tk.LEFT, padx=(6, 10))
        self.search_var.trace_add("write", lambda *_args: self.render_rows())

        self.refresh_button = ttk.Button(toolbar, text="Atualizar (F5)", command=self.refresh)
        self.refresh_button.pack(side=tk.LEFT)

        self.import_button = ttk.Button(
            toolbar,
            text="Importar arquivo (CSV/XML/XLSX...)",
            command=self.import_file_dialog,
        )
        self.import_button.pack(side=tk.LEFT, padx=(8, 0))
        self.add_cpf_button = ttk.Button(toolbar, text="Adicionar CPF", command=self.add_cpf_dialog)
        self.add_cpf_button.pack(side=tk.LEFT, padx=(6, 0))
        self.remove_cpf_button = ttk.Button(toolbar, text="Remover CPF(s)", command=self.remove_selected)
        self.remove_cpf_button.pack(side=tk.LEFT, padx=(6, 0))
        self.reopen_button = ttk.Button(toolbar, text="Reabrir aceite", command=self.reopen_selected)
        self.reopen_button.pack(side=tk.LEFT, padx=(6, 0))
        self.open_url_button = ttk.Button(toolbar, text="Abrir URL", command=self.open_selected_terms)
        self.open_url_button.pack(side=tk.LEFT, padx=(6, 0))

        self._terms_buttons = (
            self.import_button,
            self.add_cpf_button,
            self.remove_cpf_button,
            self.reopen_button,
            self.open_url_button,
        )
        self._set_terms_actions(False)

        table_frame = ttk.Frame(main)
        table_frame.pack(fill=tk.BOTH, expand=True)

        self.tree = ttk.Treeview(
            table_frame,
            columns=(),
            show="headings",
            selectmode="extended",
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
        self.tree.bind("<ButtonPress-1>", self._on_tree_press)
        self.tree.bind("<B1-Motion>", self._on_tree_drag)
        self.tree.bind("<ButtonRelease-1>", self._on_tree_release)
        self._drag_anchor_iid: str | None = None

        detail = ttk.Label(main, textvariable=self.detail_var, foreground="#444444")
        detail.pack(fill=tk.X, pady=(6, 0))

        status_frame = ttk.Frame(main)
        status_frame.pack(fill=tk.X, pady=(8, 0))
        self.status_label = ttk.Label(status_frame, textvariable=self.status_var)
        self.status_label.pack(side=tk.LEFT)

    def _set_terms_actions(self, enabled: bool) -> None:
        state = tk.NORMAL if enabled else tk.DISABLED
        for button in self._terms_buttons:
            button.configure(state=state)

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
        self.tables = []
        self.current_table = None
        self.rows = []
        self.view_mode = "terms"
        self.current_columns = []
        self.column_defs = []
        self._iid_rows = {}
        self.search_var.set("")
        self._set_terms_actions(False)
        self._render_sidebar()
        self.render_rows()
        self.refresh()

    def _render_sidebar(self) -> None:
        self.tables_listbox.delete(0, tk.END)
        for table_name in self.tables:
            self.tables_listbox.insert(tk.END, table_name)
        self.sidebar_count_var.set(f"{len(self.tables)} tabela(s)")

    def _select_sidebar_table(self) -> None:
        if self.current_table in self.tables:
            index = self.tables.index(self.current_table)
            self.tables_listbox.selection_clear(0, tk.END)
            self.tables_listbox.selection_set(index)
            self.tables_listbox.see(index)
        else:
            self.tables_listbox.selection_clear(0, tk.END)

    def _on_table_select(self, _event=None) -> None:
        if self.refreshing:
            return
        selection = self.tables_listbox.curselection()
        if not selection:
            return
        table_name = self.tables_listbox.get(selection[0])
        if table_name == self.current_table:
            return
        self.current_table = table_name
        self.search_var.set("")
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
            connection = self._get_connection()
            self.tables = fetch_tables(connection)
            if self.current_table not in self.tables:
                if TERMS_TABLE in self.tables:
                    self.current_table = TERMS_TABLE
                elif self.tables:
                    self.current_table = self.tables[0]
                else:
                    self.current_table = None
            self._render_sidebar()
            self._select_sidebar_table()
            self._load_current_table(connection)

            now = time.strftime("%d/%m/%Y %H:%M:%S")
            ambiente = "PRODUÇÃO" if self._is_production() else "LOCAL"
            if self.current_table:
                self._set_status(
                    f"Tabela {self.current_table} · {self._loaded_total} registro(s) · "
                    f"ambiente {ambiente} · atualizado em {now}"
                )
            else:
                self._set_status(
                    f"Nenhuma tabela encontrada no schema {DB_SCHEMA} · "
                    f"ambiente {ambiente} · atualizado em {now}"
                )
        except Exception as exc:
            self._stop_connection()
            message = str(exc)
            self._set_status(f"Erro: {message}", error=True)
            if not silent:
                messagebox.showerror("Erro ao consultar o banco", message, parent=self.root)
        finally:
            self.refreshing = False

    def _build_generic_column_defs(self, columns: list[dict]) -> list[tuple]:
        defs = []
        sample = self.rows[:50]
        for index, column in enumerate(columns):
            name = column["name"]
            max_len = len(name)
            for row in sample:
                value = str(row.get(name, "") or "")
                max_len = max(max_len, min(len(value), 60))
            width = max(90, min(320, max_len * 7 + 24))
            defs.append((f"col_{index}", name, name, width, tk.W))
        return defs

    def _apply_tree_columns(self, defs: list[tuple]) -> None:
        self.column_defs = defs
        keys = tuple(item[0] for item in defs)
        self.tree.configure(columns=keys)
        for key, _row_key, label, width, anchor in defs:
            self.tree.heading(key, text=label)
            self.tree.column(
                key,
                width=width,
                minwidth=60,
                anchor=anchor,
                stretch=False,
            )

    def _load_current_table(self, connection: DatabaseConnection) -> None:
        table_name = self.current_table
        database = self.db_config["database"]
        if not table_name:
            self.view_mode = "terms"
            self.rows = []
            self.current_columns = []
            self.column_defs = []
            self._iid_rows = {}
            self._loaded_total = 0
            self._generic_truncated = False
            self._apply_tree_columns([])
            self._set_terms_actions(False)
            self.table_path_var.set(f"Banco {database} › {DB_SCHEMA} › (nenhuma tabela)")
            self.counts_var.set("")
            self.render_rows()
            return

        self.table_path_var.set(f"Banco {database} › {DB_SCHEMA} › {table_name}")

        if table_name == TERMS_TABLE:
            rows = fetch_acceptances(connection)
            self.view_mode = "terms"
            self.rows = rows
            self.current_columns = []
            self._loaded_total = len(rows)
            self._generic_truncated = False
            self._apply_tree_columns(list(TERMS_COLUMN_DEFS))
            self._set_terms_actions(True)
        else:
            column_info = fetch_table_columns(connection, table_name)
            total = fetch_table_count(connection, table_name)
            rows = fetch_table_rows(connection, table_name, limit=GENERIC_ROW_LIMIT)
            self.view_mode = "generic"
            self.rows = rows
            self.current_columns = [column["name"] for column in column_info]
            self._loaded_total = total
            self._generic_truncated = total > len(rows)
            self._apply_tree_columns(self._build_generic_column_defs(column_info))
            self._set_terms_actions(False)

        self.render_rows()

    def _filtered_rows(self) -> list[dict]:
        query = self.search_var.get().strip().casefold()
        if not query:
            return self.rows

        digits_query = "".join(ch for ch in query if ch.isdigit())
        filtered = []
        for row in self.rows:
            if self.view_mode == "terms":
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
            else:
                haystacks = [str(row.get(column, "") or "") for column in self.current_columns]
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
        selected_rows = self._selected_rows()
        selected_object_ids = {id(row) for row in selected_rows}

        for item_id in self.tree.get_children():
            self.tree.delete(item_id)
        self._iid_rows = {}

        filtered = self._filtered_rows()
        selected_item_ids: list[str] = []
        for index, row in enumerate(filtered):
            item_id = f"row-{index}"
            self._iid_rows[item_id] = row
            if self.view_mode == "terms":
                status = str(row.get("status", ""))
                values = (
                    status_label(status),
                    format_cpf(str(row.get("cpf", ""))),
                    row.get("aceito_em", ""),
                    action_label(str(row.get("action", ""))),
                    row.get("terms_version", ""),
                    row.get("terms_url", ""),
                    row.get("criado_em", ""),
                    row.get("id", ""),
                )
                tags = (status,) if status in ("pending", "accepted") else ()
            else:
                values = tuple(
                    str(row.get(row_key, "") or "")
                    for (_key, row_key, _label, _width, _anchor) in self.column_defs
                )
                tags = ()
            self.tree.insert("", tk.END, iid=item_id, values=values, tags=tags)
            if id(row) in selected_object_ids:
                selected_item_ids.append(item_id)
        self._select_tree_items(selected_item_ids)

        if self.view_mode == "terms":
            pending_count = sum(1 for row in self.rows if row.get("status") == "pending")
            accepted_count = sum(1 for row in self.rows if row.get("status") == "accepted")
            self.counts_var.set(
                f"Pendentes: {pending_count} · Aceitos: {accepted_count} · Total: {len(self.rows)}"
            )
        elif self._generic_truncated:
            self.counts_var.set(
                f"Exibindo {len(self.rows)} de {self._loaded_total} linha(s) (limite {GENERIC_ROW_LIMIT})"
            )
        else:
            self.counts_var.set(f"{len(self.rows)} linha(s)")

        self._update_detail()

    def _selected_rows(self) -> list[dict]:
        selection = set(self.tree.selection())
        if not selection:
            return []
        rows = []
        for item_id in self.tree.get_children():
            if item_id in selection:
                row = self._iid_rows.get(item_id)
                if row is not None:
                    rows.append(row)
        return rows

    def _selected_row(self) -> dict | None:
        rows = self._selected_rows()
        return rows[0] if len(rows) == 1 else None

    def _select_tree_items(self, item_ids: list[str]) -> None:
        for existing in self.tree.selection():
            self.tree.selection_remove(existing)
        if not item_ids:
            return
        self.tree.selection_set(item_ids[0])
        for item_id in item_ids[1:]:
            self.tree.selection_add(item_id)

    def _on_tree_press(self, event) -> None:
        region = self.tree.identify_region(event.x, event.y)
        row_id = self.tree.identify_row(event.y)
        if region in ("cell", "tree") and row_id:
            self._drag_anchor_iid = row_id
        else:
            self._drag_anchor_iid = None

    def _on_tree_drag(self, event) -> str | None:
        if not self._drag_anchor_iid:
            return None
        children = self.tree.get_children()
        if not children or self._drag_anchor_iid not in children:
            return None

        height = max(1, self.tree.winfo_height())
        if event.y < 8:
            self.tree.yview_scroll(-1, "units")
        elif event.y > height - 8:
            self.tree.yview_scroll(1, "units")

        current_iid = self.tree.identify_row(event.y)
        if not current_iid:
            if event.y <= 0:
                current_iid = children[0]
            elif event.y >= height:
                current_iid = children[-1]
            else:
                return "break"
        if current_iid not in children:
            return "break"

        anchor_index = children.index(self._drag_anchor_iid)
        current_index = children.index(current_iid)
        start, end = sorted((anchor_index, current_index))
        self._select_tree_items(list(children[start:end + 1]))
        self._update_detail()
        return "break"

    def _on_tree_release(self, _event=None) -> None:
        self._drag_anchor_iid = None

    def _on_select(self, _event=None) -> None:
        self._update_detail()

    def _update_detail(self) -> None:
        rows = self._selected_rows()
        if self.view_mode == "generic":
            if not rows:
                self.detail_var.set(
                    f"Tabela {self.current_table} · {len(self.current_columns)} coluna(s) · "
                    f"{len(self.rows)} linha(s) carregada(s) · visualize os dados acima."
                )
                return
            if len(rows) > 1:
                self.detail_var.set(
                    f"{len(rows)} linha(s) selecionada(s) na tabela {self.current_table}."
                )
                return
            row = rows[0]
            parts = [
                f"{column}={row.get(column, '') or ''}"
                for column in self.current_columns
            ]
            text = " · ".join(parts)
            if len(text) > 420:
                text = text[:417] + "…"
            self.detail_var.set(text)
            return

        if not rows:
            self.detail_var.set(
                "Selecione um registro para ver os detalhes. Arraste o mouse sobre vários CPFs "
                "para selecionar e depois use 'Remover CPF(s)'."
            )
            return
        if len(rows) > 1:
            pending_count = sum(1 for row in rows if row.get("status") == "pending")
            accepted_count = sum(1 for row in rows if row.get("status") == "accepted")
            self.detail_var.set(
                f"{len(rows)} CPF(s) selecionado(s) · {pending_count} pendente(s) · "
                f"{accepted_count} aceito(s) · use 'Remover CPF(s)' para excluir."
            )
            return
        row = rows[0]
        status = status_label(str(row.get("status", "")))
        self.detail_var.set(
            f"{status} · CPF {format_cpf(str(row.get('cpf', '')))} · "
            f"cadastrado em {row.get('criado_em', '')} · "
            f"URL: {row.get('terms_url', '') or '— (termos ainda não aceitos)'}"
        )

    def import_file_dialog(self) -> None:
        if self.current_table != TERMS_TABLE:
            return

        file_path = filedialog.askopenfilename(
            title="Importar CPFs para os Termos de Uso",
            filetypes=[
                ("Formatos suportados", "*.csv *.tsv *.txt *.xml *.json *.xlsx *.xlsm"),
                ("CSV", "*.csv"),
                ("XML", "*.xml"),
                ("JSON", "*.json"),
                ("Planilha Excel", "*.xlsx *.xlsm"),
                ("Texto/TSV", "*.txt *.tsv"),
                ("Todos os arquivos", "*.*"),
            ],
            parent=self.root,
        )
        if not file_path:
            return

        try:
            parsed = extract_cpfs_from_file(file_path)
        except Exception as exc:
            messagebox.showerror("Erro ao ler arquivo", str(exc), parent=self.root)
            return

        cpfs = parsed["cpfs"]
        if not cpfs:
            messagebox.showwarning(
                "Nenhum CPF encontrado",
                f"O arquivo tem {parsed['total_valores']} valor(es) no campo "
                f"'{IMPORT_FIELD_NAME}', mas nenhum com 11 dígitos (CPF).",
                parent=self.root,
            )
            return

        summary = (
            f"Arquivo: {Path(file_path).name}\n"
            f"Campo '{IMPORT_FIELD_NAME}': {parsed['total_valores']} valor(es) lido(s)\n"
            f"CPFs válidos (únicos): {len(cpfs)}\n"
        )
        if parsed["ignorados"]:
            summary += (
                f"Valores ignorados (não são CPF de 11 dígitos): {parsed['ignorados']}\n"
            )
        summary += (
            "\nImportar esses CPFs como pendentes para exibirem o popup dos Termos de Uso?"
            f"{self._environment_confirm_suffix()}"
        )

        if not messagebox.askyesno("Confirmar importação", summary, parent=self.root):
            return

        try:
            result = import_cpfs(self._get_connection(), cpfs)
        except Exception as exc:
            messagebox.showerror("Erro ao importar CPFs", str(exc), parent=self.root)
            return

        self.refresh(silent=True)
        messagebox.showinfo(
            "Importação concluída",
            f"CPFs únicos no arquivo: {result['total']}\n"
            f"Inseridos como pendentes: {result['inseridos']}\n"
            f"Já cadastrados (ignorados): {result['ja_existentes']}",
            parent=self.root,
        )

    def add_cpf_dialog(self) -> None:
        if self.current_table != TERMS_TABLE:
            return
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
        if self.current_table != TERMS_TABLE:
            return None
        rows = self._selected_rows()
        if not rows:
            messagebox.showinfo(
                "Selecione um registro",
                f"Selecione um CPF na lista para {action_description}.",
                parent=self.root,
            )
            return None
        if len(rows) > 1:
            messagebox.showinfo(
                "Selecione apenas um registro",
                f"Selecione apenas um CPF para {action_description}.",
                parent=self.root,
            )
            return None
        return rows[0]

    def remove_selected(self) -> None:
        if self.current_table != TERMS_TABLE:
            return
        rows = self._selected_rows()
        if not rows:
            messagebox.showinfo(
                "Selecione um registro",
                "Selecione pelo menos um CPF na lista para remover (ou arraste o mouse sobre vários).",
                parent=self.root,
            )
            return

        cpfs = [str(row.get("cpf", "")) for row in rows if row.get("cpf")]
        if not cpfs:
            return

        if len(cpfs) == 1:
            message = (
                f"Remover o CPF {format_cpf(cpfs[0])} do banco?\n\n"
                "Se o aceite ainda não ocorreu, o popup deixará de aparecer para esse CPF."
            )
        else:
            preview = ", ".join(format_cpf(cpf) for cpf in cpfs[:10])
            if len(cpfs) > 10:
                preview += f" ... e mais {len(cpfs) - 10}"
            message = (
                f"Remover {len(cpfs)} CPFs selecionados do banco?\n\n"
                f"{preview}\n\n"
                "Se o aceite ainda não ocorreu, o popup deixará de aparecer para esses CPFs."
            )
        message += self._environment_confirm_suffix()

        if not messagebox.askyesno("Confirmar remoção", message, parent=self.root):
            return

        try:
            removed = remove_cpfs(self._get_connection(), cpfs)
        except Exception as exc:
            messagebox.showerror("Erro ao remover CPF", str(exc), parent=self.root)
            return

        if not removed:
            messagebox.showwarning(
                "Registro não encontrado",
                "Nenhum dos CPFs selecionados foi encontrado no banco.",
                parent=self.root,
            )
        elif len(cpfs) > 1:
            messagebox.showinfo(
                "CPFs removidos",
                f"{removed} CPF(s) removido(s) do banco.",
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
        if self.view_mode != "terms":
            return
        row = self._selected_row()
        url = (row or {}).get("terms_url") or DEFAULT_TERMS_URL
        if url:
            webbrowser.open(url, new=2)

    def open_selected_terms(self) -> None:
        if self.current_table != TERMS_TABLE:
            return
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
        tables = fetch_tables(connection)
        ambiente = "PRODUÇÃO (via SSH)" if production else "LOCAL (.env)"
        print(
            f"Conectado ao banco {db_config['database']} ({ambiente}) · "
            f"tabelas={len(tables)}: {', '.join(tables) if tables else '(nenhuma)'}"
        )
        if TERMS_TABLE not in tables:
            print(f"Tabela {TERMS_TABLE} não encontrada.")
            return 0
        rows = fetch_acceptances(connection)
        pending = sum(1 for row in rows if row.get("status") == "pending")
        accepted = sum(1 for row in rows if row.get("status") == "accepted")
        print(
            f"Tabela {TERMS_TABLE} · {len(rows)} registro(s) · "
            f"pendentes={pending} · aceitos={accepted}"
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
