# Snapify Multiview

An Electron app for managing multiple Snapchat webviews simultaneously in a single window. Perfect for managing multiple Snapchat accounts with features for friends management, proxy configuration, and automated photo sending.

## Installation

**Prerequisites:** Node.js (version 14 or higher)

1. Install dependencies:
   ```bash
   npm install
   ```

2. Run the app:
   ```bash
   npm start
   ```

## Usage Guide

### Launch Screen
- Use the slider to select how many Snapchat webviews you want (1-10)
- Click **Launch** to create the grid
- Each webview will load Snapchat's web interface

### Main Screen Features

**Top Bar Buttons:**
- **Refresh Status**: Check how many webviews are logged in (displays as "X/Y")
- **Add Friends**: Open window to add friends to selected webviews
- **Auto Photo Send**: Automatically send photos from assets folder to all friends
- **Proxy Settings**: Configure proxy settings for each webview session

**Webview Tiles:**
- **Debug**: Open Chrome DevTools for debugging
- **Fullscreen**: Toggle fullscreen mode for that webview
- **Close**: Remove the webview from the grid

### Adding Friends
1. Click **Add Friends** button
2. Enter friend usernames (one per line)
3. Select which webview(s) to add friends to
4. Click **Add Friends** to execute

### Auto Photo Send
1. Place image files in the `assets` directory (see below)
2. Log into at least one Snapchat webview
3. Click **Auto Photo Send** button
4. The app will automatically send photos to all your friends

### Proxy Settings
1. Click **Proxy Settings** button
2. Enter proxy configuration (proxy rules, username, password if needed)
3. Apply to specific webview sessions

### Assets Directory
Place image files in the `assets` folder that you want to send automatically. Supported formats: `.jpg`, `.jpeg`, `.png`, `.gif`, `.bmp`, `.webp`

When you use Auto Photo Send, the app will randomly select images from this folder and send them to friends. Each friend receives a randomly chosen image.

Example:
```
assets/
  ├── image (1).jpg
  ├── image (3).jpg
  └── image (4).jpg
```

## Troubleshooting

- **Webviews not loading**: Check internet connection
- **Login issues**: Use Debug tool or restart the app
- **Auto Photo Send not working**: Make sure you have images in `assets` folder and are logged in

## Contact

Telegram: [@petrob22](https://t.me/petrob22)
