# VPS Setup Guide - Keep App Running After Disconnect

## Quick Setup (2 Steps)

### 1. Install RDP Wrapper (Recommended)
**Download and Install:**
- Go to: https://github.com/stascorp/rdpwrap/releases
- Download: **RDPWInst-v1.6.2.msi** (the installer file)
- Run the installer and follow the setup wizard
- **IMPORTANT:** Restart your VPS after installation

**What it does:**
- Enables multiple RDP sessions
- Prevents session lock when disconnecting
- Keeps your apps running after RDP disconnect


### 2. Prevent Windows Session Lock
Run PowerShell as Administrator:
```powershell
# Disable RDP session timeout
Set-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Control\Terminal Server" -Name "fSingleSessionPerUser" -Value 0
Set-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Control\Terminal Server\WinStations\RDP-Tcp" -Name "MaxDisconnectionTime" -Value 0
Set-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Control\Terminal Server\WinStations\RDP-Tcp" -Name "MaxConnectionTime" -Value 0
Set-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Control\Terminal Server\WinStations\RDP-Tcp" -Name "MaxIdleTime" -Value 0

# Disable screen lock and screen saver
powercfg /change standby-timeout-ac 0
powercfg /change monitor-timeout-ac 0
Set-ItemProperty -Path "HKCU:\Control Panel\Desktop" -Name "ScreenSaveActive" -Value "0"
Set-ItemProperty -Path "HKCU:\Control Panel\Desktop" -Name "ScreenSaveTimeOut" -Value "0"
```

## Test After Installation
1. **Restart your VPS** (required after RDP Wrapper installation)
2. Start your Electron app
3. Disconnect RDP
4. Wait 5 minutes
5. Reconnect to RDP
6. **Result:** App should still be running

## Troubleshooting
- If app stops after disconnect, also run Step 2 (disable session timeouts)
- For best results, combine RDP Wrapper + Step 2
