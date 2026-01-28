# Snapify Multiview

Electron app that lets you manage multiple Snapchat accounts in one window. Each account runs in its own webview so you can handle multiple accounts at once. Has features for adding friends, setting up proxies, and automatically sending photos.

## Getting Started

You'll need Node.js installed (version 14 or higher should work).

First, install the dependencies:
```bash
npm install
```

Then run it:
```bash
npm start
```

That's it. The app should launch and you'll see the launch screen.

## How to Use

### Starting Up

When you first open the app, you'll see a slider to pick how many Snapchat windows you want (1-10). Just move the slider and hit Launch. Each window loads Snapchat in its own isolated session, so you can log into different accounts without them interfering with each other.

### Main Window

At the top you'll see a few buttons:

- **Logged Status** - Shows how many accounts are logged in (like "3/5" means 3 out of 5 are logged in)
- **Refresh Status** - Click this to check the login status of all windows
- **Add Friends** - Opens a window where you can add friends to your accounts
- **Auto Photo Send** - Sends photos from your assets folder automatically
- **Proxy Settings** - Configure proxies for each account
- **Stop 24/7** - Only shows up when 24/7 mode is running, click it to stop

Each Snapchat window has three buttons:
- **Debug** - Opens Chrome DevTools for that specific window (useful if something breaks)
- **Fullscreen** - Makes that window fullscreen
- **Close** - Removes that window from the grid

### Adding Friends

Click the "Add Friends" button and a new window opens. You can either:
- Type usernames manually (one per line)
- Click "Load from File" to import a `.txt` or `.csv` file with usernames

Then select which account(s) you want to add friends to using the checkboxes. There's also a delay setting (0-15 seconds) - I'd recommend using at least 1-2 seconds to avoid getting rate limited.

When you click "Add Friends", you'll see real-time progress. It'll show you if each friend was added successfully, if they were already added, or if the username wasn't found.

The app matches usernames exactly, so make sure you spell them right. The friends list saves even if you close the window, so you don't lose your progress.

### Auto Photo Send

This feature automatically sends photos to your friends. Pretty straightforward:

1. Put some images in the `assets` folder (see below for supported formats)
2. Make sure you're logged into at least one account
3. Click "Auto Photo Send"
4. Choose whether to send to all friends or just selected ones
5. Set a delay if you want (again, helps avoid rate limits)
6. Optionally check "Full time (24/7)" if you want it to keep sending continuously
7. Hit Start

**24/7 Mode:** If you enable this, the app will keep sending photos in rounds. After it finishes sending to all selected friends, it automatically starts a new round with different random images. You'll see a "Stop 24/7" button appear - click it whenever you want to stop.

The way it works is it opens the camera in each webview, uploads a random image from your assets folder, then sends it through Snapchat's normal send interface. Each friend gets a random image, and you can have multiple accounts sending at the same time.

### Proxy Settings

If you're managing multiple accounts, you probably want different IPs for each one. That's where proxies come in.

Click "Proxy Settings" and you'll see a panel for each webview (1-10). For each one you can set:
- Proxy type (HTTP, HTTPS, or SOCKS5)
- Host and port
- Username/password if your proxy needs auth

You can also use custom formats like:
- `http://user:pass@host:port`
- `socks5://host:port`
- `host:port:user:pass`
- Or just paste raw proxy rules

There's a "Load from File" button too - it can read `.txt`, `.csv`, or `.json` files and automatically figure out the format.

After you set everything up, click "Apply Proxies" to save. Each webview keeps its own proxy settings until you change them.

### Assets Folder

Put all the images you want to send in the `assets` folder. It supports:
- `.jpg`, `.jpeg`
- `.png`
- `.gif`
- `.bmp`
- `.webp`

When you run Auto Photo Send, it picks random images from this folder. Each friend gets a random one, and the same image can go to multiple friends in the same round. The images get converted to base64 and uploaded through Snapchat's camera interface.

Your folder might look something like:
```
assets/
  ├── phone (1).jpg
  ├── phone (2).jpg
  ├── phone (3).jpg
  └── phone (4).jpg
```

## Some Extra Details

**Delays:** You can set delays between actions (0-15 seconds). This makes things look more natural and helps avoid getting flagged. Works for both adding friends and sending photos.

**Sessions:** Each webview is completely isolated. Your login state and cookies are saved separately for each one, and they persist even after you close the app. If something gets messed up, you can use the Debug tool to clear session data.

**Browser Spoofing:** The app makes itself look like Chrome to Snapchat. It changes the User-Agent and other browser properties so Snapchat doesn't detect it as Electron. This helps avoid getting blocked.

## Troubleshooting

**Webviews won't load?**
- Check your internet connection
- Try opening web.snapchat.com in a regular browser to make sure it's accessible
- Restart the app

**Can't log in?**
- Use the Debug button to see if there are any errors
- If login gets stuck, try clearing the session data (Debug tool)
- Restart the app
- Double-check your username/password

**Auto Photo Send isn't working?**
- Make sure you have images in the `assets` folder
- Check that you're actually logged into at least one account
- You need to have friends added first
- Use Debug to see what errors are happening
- Make sure the camera interface loads properly

**Proxy issues?**
- Verify your proxy credentials are correct
- Test the proxy in a regular browser first
- Check that the format matches one of the supported formats
- Make sure the proxy server is actually online

**Friends not getting added?**
- Usernames need to be exact matches
- Make sure you're logged into the account(s) you selected
- Check Debug for error messages
- Try adding a delay to avoid rate limits

**24/7 mode acting weird?**
- Make sure you have enough images in the assets folder
- Your friends list can't be empty
- Accounts need to stay logged in
- If it gets stuck, stop it and restart

## Tech Stuff

Built with Electron. Needs Node.js 14+. Works on Windows, macOS, and Linux. Each webview uses separate session partitions so accounts don't interfere with each other. Session data (cookies, login info) is stored in Electron's partition storage and persists between app restarts.

## Contact

If you need help or have questions, hit me up on Telegram: [@petrob22](https://t.me/petrob22)
