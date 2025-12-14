# Market Arena (Demo)

This is a **static** HTML/CSS/JS site (no build step). Deploy it anywhere that serves static files.

## Run locally
- Python: `python -m http.server 5173`
- Node: `npx serve .`

Open: `http://localhost:5173`

## Hook to real data
Edit `app.js` and replace `fetchSnapshot(tab)` with your REST/SSE/WebSocket calls.
