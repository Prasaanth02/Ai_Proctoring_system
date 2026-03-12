import asyncio
import websockets
import json
import httpx

async def test_ws():
    # 1. Create a session to get a valid ID
    async with httpx.AsyncClient() as client:
        res = await client.post("http://localhost:8000/api/sessions", json={"candidate_name": "Test"})
        session_id = res.json()["session_id"]
        print(f"Created session: {session_id}")

    # 2. Connect to the WebSocket
    uri = f"ws://localhost:8000/ws/candidate/{session_id}"
    print(f"Connecting to {uri}...")
    try:
        async with websockets.connect(uri) as ws:
            print("Connected!")
            # 3. Try to receive a message or just close
            await ws.send(json.dumps({
                "type": "event",
                "event_type": "tab_switch",
                "description": "Test"
            }))
            print("Message sent, waiting for 2 seconds...")
            await asyncio.sleep(2)
            print("Success")
    except Exception as e:
        print(f"WebSocket Error: {e}")

if __name__ == "__main__":
    asyncio.run(test_ws())
