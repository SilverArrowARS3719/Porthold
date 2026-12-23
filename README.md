# Porthold

A sheet of localhost ports on one computer. Ports 3000 through 9999. Each computer keeps its own list. Nothing leaves the machine.

Install it on the Mac or Windows PC you use. A chat running on another computer cannot put Porthold on that Mac or PC.

The folder stays where you put it. On a Mac that is Applications/Porthold inside the home directory. Setup also puts Porthold.app in that Applications folder. On Windows that is Porthold inside the Programs folder in Local AppData.

Node 18 or newer is required. On a Mac, Porthold is a real app. Open Porthold.app from Applications or the Dock. On Windows, Porthold opens in the browser already on the computer. It does not use Electron.

Log ports yourself in Porthold. Agents claim a port only when they start a server. They do not scan localhost or fill in the list.

## Put it on a Mac

On the Mac itself. Xcode Command Line Tools are required so setup can build Porthold.app.

```
git clone https://github.com/SilverArrowARS3719/Porthold.git "$HOME/Applications/Porthold"
cd "$HOME/Applications/Porthold"
node keepr.mjs setup
```

Or, from a copy of this repo on that Mac:

```
bash install.sh
```

Setup builds Porthold.app with `mac/build.sh`, puts it in Applications, and starts the local port list. Open Porthold from Applications or the Dock. The window shows port, status, AI, project, and purpose.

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
On a Mac, the folder is Applications/Porthold inside the home directory. It stays there. Setup also puts Porthold.app in that Applications folder.
On Windows, the folder is Porthold inside the Programs folder in Local AppData. It stays there.
What other AIs do you use on this computer?
Wait for the answer. Do not guess.
Then run this in that folder:
node keepr.mjs setup --ai "YOUR NAME" --also "OTHER AGENT, OTHER AGENT"
When you mention a folder, write it with ~. Leave out the account name and any full personal path.
```

Then:

```
What other AIs do you use on this computer? Wait for the answer. Do not guess. Then run node keepr.mjs setup --ai "YOUR NAME" --also "OTHER AGENT" in the Porthold folder. That installs the app, writes rules for those agents, and keeps Porthold on this computer. Claim a port before you start any local website. On a Mac, open Porthold from Applications or the Dock. On Windows, the sheet is http://127.0.0.1:24767. Install Porthold on the Mac or Windows PC the user is using. If this chat is running on another machine, stop. Do not clone or start Porthold on a remote or cloud computer.
```

## Log a port yourself

Use the form in Porthold. Give the AI, the project, what it is for, and the port if you already know it.

## Another AI on the same computer

On Windows, open http://127.0.0.1:24767. On a Mac, open Porthold from Applications or the Dock. Choose the agents used on this computer, and choose **Install on this computer**. That writes a rule for each agent you pick, on this computer only. Then tell the other AI:

```
Use Porthold for localhost on this computer. Claim a port before you start a dev server. On a Mac, open Porthold from Applications or the Dock. The folder is Applications/Porthold in the home directory. On Windows, open http://127.0.0.1:24767. The folder is Porthold in the Programs folder inside Local AppData. Install Porthold on the Mac or Windows PC the user is using. If this chat is running on another machine, stop. Do not clone or start Porthold on a remote or cloud computer.
```
