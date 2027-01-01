# Porthold

A sheet of localhost ports on one computer. Ports 3000 through 9999. Each computer keeps its own list. Nothing leaves the machine. There is no account and no database.

Give this GitHub repo to an AI that is running on the Mac or Windows PC you use. That AI downloads Porthold, puts it in the Applications folder on a Mac, and asks which other AIs you use. A chat running on another computer cannot put Porthold on that Mac or PC.

https://github.com/SilverArrowARS3719/Porthold

The website source is https://github.com/SilverArrowARS3719/Porthold-Website

How to use Porthold on this computer: give the GitHub repo to an AI on this Mac or Windows PC, let that AI install it once, then open Porthold. On a Mac, open Porthold from Applications or the Dock. On Windows, open Porthold from the Start menu. After install, each AI logs the projects already running on this computer, including servers started before Porthold was installed. Before an AI starts a local website, it asks Porthold for a free port and uses that port.

How to update: open Porthold first. If a newer version is ready, the sheet says Update available. Please type in your password to update the app. The port list stays on this computer after the update.

The folder stays where you put it. On a Mac that is Applications/Porthold inside the home directory. Setup also puts Porthold.app in that Applications folder. On Windows that is Porthold inside the Programs folder in Local AppData.

Node 18 or newer is required. On a Mac, Porthold is a real app. Open Porthold.app from Applications or the Dock. On Windows, Porthold opens in the browser already on the computer. It does not use Electron.

Porthold shows which ports are in use, which AI holds them, and what the project is. Each AI may hold at most 3 ports. A port logged once stays logged until you clear it in Porthold. When Porthold opens, it logs servers it can already see. Agents also log the projects they are already running, and claim a port only when they start a server. Ask which other AIs are used only while installing.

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
After setup, log every project already running on this computer, including servers started before Porthold was installed.
When you mention a folder, write it with ~. Leave out the account name and any full personal path.
```

Then:

```
What other AIs do you use on this computer? Ask this only while installing. Wait for the answer. Do not guess. Then run node keepr.mjs setup --ai "YOUR NAME" --also "OTHER AGENT" in the Porthold folder. That installs the app, writes rules for those agents, and keeps Porthold on this computer. After setup, log every project already running, including servers started before Porthold was installed. Claim a port before you start any local website. Use whatever free port Porthold returns. Do not ask the user to clear ports. Each AI may hold at most 3 ports. A logged port stays logged until it is cleared in Porthold. On a Mac, open Porthold from Applications or the Dock. On Windows, the sheet is http://127.0.0.1:24767. Install Porthold on the Mac or Windows PC the user is using. If this chat is running on another machine, stop. Do not clone or start Porthold on a remote or cloud computer.
```

## Log a port yourself

Porthold fills in the AI and project when it can see the running server. You can also use the form. Give the AI, the project, what it is for, and the port if you already know it. Each AI may hold at most 3 ports. Clear a port in Porthold when another project should be allowed to use it. Click a column name to sort.

## Another AI on the same computer

On Windows, open http://127.0.0.1:24767. On a Mac, open Porthold from Applications or the Dock. Choose the agents used on this computer, and choose **Install on this computer**. That writes a rule for each agent you pick, on this computer only. Then tell the other AI:

```
Use Porthold for localhost on this computer. Log every project you are already running, including servers started before Porthold was installed. Claim a port before you start a dev server. Use whatever free port Porthold returns. Do not ask the user to clear ports. Each AI may hold at most 3 ports. On a Mac, open Porthold from Applications or the Dock. The folder is Applications/Porthold in the home directory. On Windows, open http://127.0.0.1:24767. The folder is Porthold in the Programs folder inside Local AppData. Install Porthold on the Mac or Windows PC the user is using. If this chat is running on another machine, stop. Do not clone or start Porthold on a remote or cloud computer.
```
