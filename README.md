Hi I am Petro.
This is my telegam address @petrob22
Please contact me.

# Snapify Multiview (Fresh Electron App)

## What this is
A clean Electron app that:
- Launch screen: slider **1–10** + Launch
- Main screen: **black/red only** (no rainbow/gray)
- Top buttons: **Friends / Proxy / Scores / Delay**
- Grid: **1–10 webviews** loading **https://web.snapchat.com/**
- Each tile has **Debug /  / Exit**
- Uses **non-persistent partitions** and clears storage/cache to avoid saving cookies/data.

## Run
```bash
npm install
npm start
```

## Notes
- Some sites may still detect embedded webviews. We spoof a modern Chrome user-agent to reduce “browser not supported” checks.
