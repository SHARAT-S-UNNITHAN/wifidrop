"""WiFiDrop backend.

Provides:
- /ws          WebSocket hub: presence + signalling + binary relay between peers
- /api/discover LAN scan for other WiFiDrop backends
- /health      Status

The server forwards bytes between peers in memory. It never writes them to disk.
"""

from __future__ import annotations

import asyncio
import ipaddress
import json
import os
import socket
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="WiFiDrop Backend", version="0.2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

DOWNLOADS_DIR = Path(os.getenv("WIFI_DROP_DOWNLOADS", "./downloads"))
DOWNLOADS_DIR.mkdir(exist_ok=True)

DISCOVERY_PORT = int(os.getenv("WIFI_DROP_PORT", "8000"))
SCAN_TIMEOUT = 0.35


class Client:
    def __init__(self, websocket: WebSocket, peer_id: str, name: str):
        self.ws = websocket
        self.peer_id = peer_id
        self.name = name or f"Device-{peer_id[:4]}"
        self.lock = asyncio.Lock()
        self.stream_to: str | None = None
        self.stream_transfer: str | None = None
        self.stream_bytes = 0

    def summary(self) -> dict:
        return {"id": self.peer_id, "name": self.name}

    async def send_json(self, payload: dict) -> None:
        async with self.lock:
            await self.ws.send_text(json.dumps(payload))

    async def send_bytes(self, data: bytes) -> None:
        async with self.lock:
            await self.ws.send_bytes(data)


clients: dict[str, Client] = {}

# PIN rendezvous: a 6-digit PIN maps to an in-memory offer/answer pair so two
# devices can pair by typing only the short code (no long token copying).
pin_rooms: dict[str, dict] = {}


async def broadcast(payload: dict, exclude: str | None = None) -> None:
    for client in list(clients.values()):
        if client.peer_id == exclude:
            continue
        try:
            await client.send_json(payload)
        except Exception:
            pass


async def handle_control(client: Client, data: dict) -> None:
    msg_type = data.get("type")

    if msg_type == "pin_offer":
        pin = str(data.get("pin", ""))
        code = data.get("code", "")
        if pin and code:
            pin_rooms[pin] = {"offer": code, "answer": None}
            await client.send_json({"type": "pin_offer_ok", "pin": pin})
        else:
            await client.send_json({"type": "pin_error", "message": "Missing PIN or code"})
        return

    if msg_type == "pin_join":
        pin = str(data.get("pin", ""))
        room = pin_rooms.get(pin)
        if room:
            await client.send_json({"type": "pin_offer_code", "pin": pin, "code": room["offer"]})
        else:
            await client.send_json({"type": "pin_error", "message": "No open invite for that PIN"})
        return

    if msg_type == "pin_answer":
        pin = str(data.get("pin", ""))
        room = pin_rooms.get(pin)
        if room:
            room["answer"] = data.get("code", "")
            await client.send_json({"type": "pin_answer_ok", "pin": pin})
        else:
            await client.send_json({"type": "pin_error", "message": "No invite for that PIN"})
        return

    if msg_type == "pin_get_answer":
        pin = str(data.get("pin", ""))
        room = pin_rooms.get(pin)
        if room and room.get("answer"):
            await client.send_json({"type": "pin_answer_code", "pin": pin, "code": room["answer"]})
        else:
            await client.send_json({"type": "pin_waiting", "pin": pin})
        return

    if msg_type == "stream_start":
        target = clients.get(data.get("to", ""))
        if target is None:
            await client.send_json({
                "type": "peer_offline",
                "peer_id": data.get("to"),
                "transfer_id": data.get("transfer_id"),
            })
            return
        client.stream_to = target.peer_id
        client.stream_transfer = data.get("transfer_id")
        client.stream_bytes = 0
        await target.send_json({
            **data,
            "from": client.peer_id,
            "from_name": client.name,
        })
        return

    if msg_type == "stream_end":
        target_id, client.stream_to = client.stream_to, None
        client.stream_transfer = None
        if target_id and target_id in clients:
            await clients[target_id].send_json({
                **data,
                "from": client.peer_id,
                "from_name": client.name,
            })
        return

    target_id = data.get("to")
    if not target_id:
        return
    target = clients.get(target_id)
    if target is None:
        await client.send_json({
            "type": "peer_offline",
            "peer_id": target_id,
            "transfer_id": data.get("transfer_id"),
        })
        return

    forwarded = {k: v for k, v in data.items() if k != "to"}
    forwarded["from"] = client.peer_id
    forwarded["from_name"] = client.name
    await target.send_json(forwarded)


async def handle_binary(client: Client, payload: bytes) -> None:
    if not client.stream_to:
        return
    target = clients.get(client.stream_to)
    if target is None:
        return
    client.stream_bytes += len(payload)
    await target.send_bytes(payload)


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket) -> None:
    await websocket.accept()

    peer_id = websocket.query_params.get("peer") or uuid.uuid4().hex[:12]
    name = websocket.query_params.get("name") or f"Device-{peer_id[:4]}"

    previous = clients.get(peer_id)
    if previous is not None:
        try:
            await previous.ws.close()
        except Exception:
            pass

    client = Client(websocket, peer_id, name)
    clients[peer_id] = client

    await client.send_json({
        "type": "welcome",
        "peer_id": peer_id,
        "name": client.name,
        "peers": [c.summary() for c in clients.values() if c.peer_id != peer_id],
    })
    await broadcast({"type": "peer_joined", "peer": client.summary()}, exclude=peer_id)

    try:
        while True:
            message = await websocket.receive()
            if message.get("type") == "websocket.disconnect":
                break
            text = message.get("text")
            data = message.get("bytes")
            if text is not None:
                try:
                    await handle_control(client, json.loads(text))
                except json.JSONDecodeError:
                    await client.send_json({"type": "error", "message": "Invalid JSON"})
            elif data is not None:
                await handle_binary(client, data)
    except WebSocketDisconnect:
        pass
    except Exception:
        pass
    finally:
        current = clients.get(peer_id)
        if current is client:
            clients.pop(peer_id, None)
        await broadcast({"type": "peer_left", "peer_id": peer_id})


def _local_ip() -> str:
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("8.8.8.8", 80))
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


def _probe(ip: str) -> str | None:
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    s.settimeout(SCAN_TIMEOUT)
    try:
        return ip if s.connect_ex((ip, DISCOVERY_PORT)) == 0 else None
    finally:
        s.close()


def _scan_lan() -> dict:
    local = _local_ip()
    try:
        ipaddress.ip_address(local)
    except ValueError:
        return {"self": local, "port": DISCOVERY_PORT, "devices": []}

    base = local.rsplit(".", 1)[0]
    candidates = [f"{base}.{i}" for i in range(1, 255) if f"{base}.{i}" != local]

    found: list[str] = []
    with ThreadPoolExecutor(max_workers=128) as pool:
        for result in pool.map(_probe, candidates):
            if result:
                found.append(result)

    devices = [
        {"ip": local, "port": DISCOVERY_PORT, "self": True},
        *[
            {"ip": ip, "port": DISCOVERY_PORT, "self": False}
            for ip in sorted(found, key=lambda a: tuple(int(p) for p in a.split(".")))
        ],
    ]
    return {"self": local, "port": DISCOVERY_PORT, "devices": devices}


@app.get("/")
async def root() -> dict:
    return {"message": "WiFiDrop Backend", "version": "0.2.0"}


@app.get("/health")
async def health() -> dict:
    return {
        "status": "ok",
        "clients": len(clients),
        "peers": [c.summary() for c in clients.values()],
        "downloads_dir": str(DOWNLOADS_DIR.resolve()),
    }


@app.get("/api/discover")
async def discover() -> dict:
    return await asyncio.to_thread(_scan_lan)


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
