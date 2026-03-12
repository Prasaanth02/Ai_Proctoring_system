import asyncio
import websockets
import json
import httpx

async def test_ws():
    # 1. Create a session on backend directly
    async with httpx.AsyncClient() as client:
        res = await client.post("http://localhost:8000/api/sessions", json={"candidate_name": "Test Proxy"})
        session_id = res.json()["session_id"]
        print(f"Created session: {session_id}")

    # 2. Connect to the WebSocket VIA VITE PROXY (Port 3000)
    uri = f"ws://localhost:3000/ws/candidate/{session_id}"
    print(f"Connecting to {uri}...")
    try:
        async with websockets.connect(uri) as ws:
            print("Connected via Proxy!")
            await ws.send(json.dumps({
                "type": "event",
                "event_type": "tab_switch",
                "description": "Test via Proxy"
            }))
            print("Message sent, waiting for 2 seconds...")
            await asyncio.sleep(2)
            print("Success")
    except Exception as e:
        print(f"WebSocket Error via Proxy: {e}")

if __name__ == "__main__":
    asyncio.run(test_ws())
