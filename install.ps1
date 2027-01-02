$ErrorActionPreference = "Stop"

if ($env:OS -ne "Windows_NT") {
  Write-Error "Run this on the Windows PC itself. Porthold does not install from another computer."
}

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Error "Porthold needs Node 18 or newer."
}

$dest = Join-Path $env:LOCALAPPDATA "Programs\Porthold"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path

if ((Test-Path (Join-Path $here "server.js")) -and (Test-Path (Join-Path $here "keepr.mjs"))) {
  Set-Location $here
} else {
  if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    Write-Error "Git is needed to download Porthold."
  }
  if (Test-Path (Join-Path $dest ".git")) {
    git -C $dest pull --ff-only
  } elseif (-not (Test-Path (Join-Path $dest "server.js"))) {
    New-Item -ItemType Directory -Force -Path (Split-Path $dest) | Out-Null
    git clone https://github.com/SilverArrowARS3719/Porthold.git $dest
  }
  Set-Location $dest
}

node keepr.mjs setup @args
