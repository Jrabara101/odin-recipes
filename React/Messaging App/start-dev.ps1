$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "Starting Relay Rails API (port 3000) and Vite React Client (port 5173)..." -ForegroundColor Cyan

$rails = Start-Process -FilePath "ruby" -ArgumentList "bin/rails", "server", "-p", "3000" -WorkingDirectory (Join-Path $root "server") -PassThru
$vite  = Start-Process -FilePath "npm.cmd" -ArgumentList "run", "dev" -WorkingDirectory (Join-Path $root "client") -PassThru

Write-Host "Rails PID: $($rails.Id) | Vite PID: $($vite.Id)" -ForegroundColor Green
Write-Host "Open http://localhost:5173 in your browser. Press Ctrl+C to stop both servers." -ForegroundColor Yellow

try {
  Wait-Process -Id $rails.Id, $vite.Id
} finally {
  if (-not $rails.HasExited) { Stop-Process -Id $rails.Id -Force -ErrorAction SilentlyContinue }
  if (-not $vite.HasExited) { Stop-Process -Id $vite.Id -Force -ErrorAction SilentlyContinue }
}
