#!/usr/bin/env python3
"""Smoke-tests the headless MCP entry over stdio.

Usage: mcp-smoke.py <project-path> -- <command> [args...]

The command is started with ELECTRON_RUN_AS_NODE=1 and piped stdio. The
project path is expected to be part of the command arguments.
"""

import json
import os
import select
import subprocess
import sys
import time

if len(sys.argv) < 4 or sys.argv[2] != "--":
    print(__doc__, file=sys.stderr)
    sys.exit(2)

project = sys.argv[1]
command = sys.argv[3:]

env = os.environ.copy()
env["ELECTRON_RUN_AS_NODE"] = "1"
proc = subprocess.Popen(
    command,
    stdin=subprocess.PIPE,
    stdout=subprocess.PIPE,
    stderr=subprocess.PIPE,
    env=env,
)
buffer = b""


def send(message):
    proc.stdin.write((json.dumps(message) + "\n").encode("utf-8"))
    proc.stdin.flush()


def fail(message):
    try:
        proc.kill()
    except OSError:
        pass
    # communicate() flushes stdin; after the normal shutdown path closed it,
    # clearing the handle keeps the original failure and stderr visible.
    if proc.stdin is not None and proc.stdin.closed:
        proc.stdin = None
    _, stderr = proc.communicate(timeout=5)
    details = stderr.decode("utf-8", errors="replace").strip()
    print(f"::error::{message}" + (f"\n{details}" if details else ""))
    sys.exit(1)


def read_line(timeout=30):
    global buffer
    deadline = time.time() + timeout
    while time.time() < deadline:
        newline = buffer.find(b"\n")
        if newline != -1:
            line = buffer[:newline]
            buffer = buffer[newline + 1 :]
            return line.decode("utf-8", errors="replace")
        ready, _, _ = select.select([proc.stdout], [], [], max(0.0, deadline - time.time()))
        if ready:
            chunk = os.read(proc.stdout.fileno(), 4096)
            if not chunk:
                code = proc.wait(timeout=5)
                fail(f"MCP server exited with code {code} before answering")
            buffer += chunk
        elif proc.poll() is not None:
            fail(f"MCP server exited with code {proc.returncode} before answering")
    fail("timed out waiting for an MCP response")


def read_response(request_id):
    while True:
        line = read_line()
        if line.strip() == "":
            fail("empty line on stdout")
        try:
            message = json.loads(line)
        except json.JSONDecodeError as error:
            fail(f"invalid JSON on stdout ({error}): {line}")
        if message.get("id") == request_id:
            return message


send(
    {
        "jsonrpc": "2.0",
        "id": 1,
        "method": "initialize",
        "params": {
            "protocolVersion": "2025-06-18",
            "capabilities": {},
            "clientInfo": {"name": "dist-test", "version": "1.0"},
        },
    }
)
initialize = read_response(1)
info = initialize.get("result", {}).get("serverInfo", {})
if info.get("name") != "doru":
    fail(f"initialize returned unexpected serverInfo: {initialize}")

send({"jsonrpc": "2.0", "method": "notifications/initialized"})
send({"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {}})
tools = [tool.get("name") for tool in read_response(2).get("result", {}).get("tools", [])]
if "tree_stats" not in tools:
    fail(f"tools/list does not include tree_stats: {tools}")

send(
    {
        "jsonrpc": "2.0",
        "id": 3,
        "method": "tools/call",
        "params": {"name": "tree_stats", "arguments": {}},
    }
)
stats = read_response(3)
content = stats.get("result", {}).get("content", [])
text = next((item.get("text") for item in content if item.get("type") == "text"), "")
try:
    parsed = json.loads(text)
except json.JSONDecodeError as error:
    fail(f"tree_stats returned invalid text ({error}): {text}")
if parsed != {"persons": 0, "families": 0}:
    fail(f"tree_stats returned unexpected stats: {parsed}")

proc.stdin.close()
try:
    code = proc.wait(timeout=15)
except subprocess.TimeoutExpired:
    fail("MCP server did not exit after stdin closed")
if code != 0:
    fail(f"MCP server exited with code {code} after stdin closed")
print(f"MCP stdio smoke passed for {project} ({len(tools)} tools)")
