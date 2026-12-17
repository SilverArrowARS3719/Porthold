# Porthold

A sheet of localhost ports on one computer. Ports 3000 through 9999. Each computer keeps its own list. Nothing leaves the machine.

## Put it on a computer

Ask the AI you already use:

```
Download this GitHub repo.
https://github.com/SilverArrowARS3719/Porthold
On a Mac, put it in the Applications folder in the home directory. Name the folder Porthold.
On Windows, put it in the Programs folder inside Local AppData. Name the folder Porthold.
```

Then:

```
Start Porthold from that folder with node server.js. Use Porthold before you start any local website. Claim a port, then start the server on that port. The sheet is http://127.0.0.1:24767.
```

Node 18 or newer is required. There is no installer.

## Another AI on the same computer

Open http://127.0.0.1:24767 and choose **Install on this computer**. That teaches Grok Build, Claude, and Codex on this computer only. Then tell the other AI:

```
Use Porthold for localhost on this computer. Open http://127.0.0.1:24767. Claim a port before you start a dev server. On a Mac the folder is Applications/Porthold in the home directory. On Windows the folder is Porthold in the Programs folder inside Local AppData.
```
