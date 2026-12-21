# Porthold

A sheet of localhost ports on one computer. Ports 3000 through 9999. Each computer keeps its own list. Nothing leaves the machine.

Install it on the Mac or Windows PC you use. A chat running on another computer cannot put Porthold on that Mac or PC.

The folder stays where you put it. On a Mac that is Applications/Porthold inside the home directory. On Windows that is Porthold inside the Programs folder in Local AppData.

Node 18 or newer is required. Porthold opens in the browser already on the computer. It does not use Electron.

## Put it on a Mac

On the Mac itself:

```
git clone https://github.com/SilverArrowARS3719/Porthold.git "$HOME/Applications/Porthold"
cd "$HOME/Applications/Porthold"
node keepr.mjs setup
```

Or, from a copy of this repo on that Mac:

```
bash install.sh
```

## Put it on a Windows PC

On the PC itself, in PowerShell:

```
git clone https://github.com/SilverArrowARS3719/Porthold.git "$env:LOCALAPPDATA\Programs\Porthold"
cd "$env:LOCALAPPDATA\Programs\Porthold"
node keepr.mjs setup
```

Or, from a copy of this repo on that PC:

```
powershell -File install.ps1
```

Setup copies Porthold into the permanent folder, starts it, and keeps it there. Then open http://127.0.0.1:24767.

## Ask an AI to install it

Use an AI that is running on that same Mac or Windows PC. Ask it:

```
Install Porthold on the Mac or Windows PC the user is using. If this chat is running on another machine, stop. Do not clone or start Porthold on a remote or cloud computer.
Download this GitHub repo into the Porthold folder and leave it there.
https://github.com/SilverArrowARS3719/Porthold
On a Mac, the folder is Applications/Porthold inside the home directory. It stays there.
On Windows, the folder is Porthold inside the Programs folder in Local AppData. It stays there.
Ask the user which other coding agents they use on this computer.
Then run this in that folder:
node keepr.mjs setup --ai "YOUR NAME" --also "OTHER AGENT, OTHER AGENT"
When you mention a folder, write it with ~. Leave out the account name and any full personal path.
```

Then:

```
Ask which other coding agents are used on this computer. Then run node keepr.mjs setup --ai "YOUR NAME" --also "OTHER AGENT" in the Porthold folder. That installs the app, writes rules for those agents, logs ports already in use, and keeps Porthold on this computer. Claim a port before you start any local website. The sheet is http://127.0.0.1:24767. Install Porthold on the Mac or Windows PC the user is using. If this chat is running on another machine, stop. Do not clone or start Porthold on a remote or cloud computer.
```

## Ports already in use

On a new computer, ask each agent to log the ports it already has.

```
Porthold is now on this computer. You are Grok Build.
Log every localhost port you are already using, from 3000 through 9999.
For each port, claim it with your name, the project name, and the port number.
From the Porthold folder, run:
node keepr.mjs claim --ai "Grok Build" --project "PROJECT NAME" --port PORT
On a Mac, the Porthold folder is Applications/Porthold in the home directory, and it stays there.
On Windows, the Porthold folder is Porthold in the Programs folder inside Local AppData, and it stays there.
When you mention a folder, write it with ~. Leave out the account name and any full personal path.
```

```
Porthold is now on this computer. You are Claude.
Log every localhost port you are already using, from 3000 through 9999.
For each port, claim it with your name, the project name, and the port number.
From the Porthold folder, run:
node keepr.mjs claim --ai "Claude" --project "PROJECT NAME" --port PORT
On a Mac, the Porthold folder is Applications/Porthold in the home directory, and it stays there.
On Windows, the Porthold folder is Porthold in the Programs folder inside Local AppData, and it stays there.
When you mention a folder, write it with ~. Leave out the account name and any full personal path.
```

```
Porthold is now on this computer. You are Codex.
Log every localhost port you are already using, from 3000 through 9999.
For each port, claim it with your name, the project name, and the port number.
From the Porthold folder, run:
node keepr.mjs claim --ai "Codex" --project "PROJECT NAME" --port PORT
On a Mac, the Porthold folder is Applications/Porthold in the home directory, and it stays there.
On Windows, the Porthold folder is Porthold in the Programs folder inside Local AppData, and it stays there.
When you mention a folder, write it with ~. Leave out the account name and any full personal path.
```

## Another AI on the same computer

Open http://127.0.0.1:24767, choose the agents used on this computer, and choose **Install on this computer**. That writes a rule for each agent you pick, on this computer only. Then tell the other AI:

```
Use Porthold for localhost on this computer. Open http://127.0.0.1:24767. Claim a port before you start a dev server. On a Mac the folder is Applications/Porthold in the home directory. On Windows the folder is Porthold in the Programs folder inside Local AppData. Install Porthold on the Mac or Windows PC the user is using. If this chat is running on another machine, stop. Do not clone or start Porthold on a remote or cloud computer.
```
