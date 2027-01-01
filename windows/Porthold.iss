; Porthold installer for Windows. Built by scripts/make-setup.mjs.
#define AppVersion "1.0.1"

[Setup]
AppId={{7D3C2A51-4B8E-4F0A-9C61-5E2B7A9D1F40}
AppName=Porthold
AppVersion={#AppVersion}
AppVerName=Porthold
AppPublisher=Porthold
AppCopyright=Porthold™ 2027
DefaultDirName={localappdata}\Programs\Porthold
DisableDirPage=yes
DisableProgramGroupPage=yes
DisableWelcomePage=no
PrivilegesRequired=lowest
OutputDir=..\site\downloads
OutputBaseFilename=Porthold-Setup
SetupIconFile=..\public\porthold.ico
UninstallDisplayIcon={app}\porthold.ico
UninstallDisplayName=Porthold
WizardStyle=modern
Compression=lzma2/max
SolidCompression=yes
CloseApplications=no
RestartApplications=no
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Messages]
WelcomeLabel2=This will install Porthold on this computer.%n%nPorthold keeps a list of the localhost ports your AIs use, and connects Claude, Grok Build, ChatGPT, and your other coding tools to it.%n%nClick Install to continue.

[Files]
Source: "..\dist\win\stage\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\Porthold"; Filename: "{sys}\wscript.exe"; Parameters: """{app}\open.vbs"""; WorkingDir: "{app}"; IconFilename: "{app}\porthold.ico"

[Run]
Filename: "{app}\node.exe"; Parameters: "keepr.mjs setup --no-open"; WorkingDir: "{app}"; Flags: runhidden waituntilterminated
Filename: "{sys}\wscript.exe"; Parameters: """{app}\open.vbs"""; WorkingDir: "{app}"; Description: "Open Porthold"; Flags: nowait postinstall skipifsilent

[Code]
procedure StopPorthold;
var
  Code: Integer;
begin
  Exec(ExpandConstant('{sys}\WindowsPowerShell\v1.0\powershell.exe'),
    '-NoProfile -Command "Get-NetTCPConnection -LocalPort 24767 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }"',
    '', SW_HIDE, ewWaitUntilTerminated, Code);
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
  StopPorthold;
  Result := '';
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
var
  Startup: String;
begin
  if CurUninstallStep = usUninstall then
  begin
    StopPorthold;
    Startup := ExpandConstant('{userstartup}\Porthold.lnk');
    if FileExists(Startup) then DeleteFile(Startup);
  end;
end;
