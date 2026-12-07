# Copy the newest server backups (database dump + uploaded-files archive) to this PC. Free off-server copy.
# Run in PowerShell from the repository folder (asks for the server's root password twice):
#
#   powershell -ExecutionPolicy Bypass -File infra\scripts\download-backups.ps1
#
# Files go to Documents\edu-backups\<today>. Run it weekly (or after important changes) and keep a few copies,
# ideally also on an external disk or Google Drive.
param(
  [string]$Server = "root@161.97.109.77",
  [string]$Dest = (Join-Path ([Environment]::GetFolderPath("MyDocuments")) ("edu-backups\" + (Get-Date -Format "yyyy-MM-dd")))
)

New-Item -ItemType Directory -Force -Path $Dest | Out-Null
Write-Host "1/2 Preparing the newest backups on $Server ..."

# The volume name starts with the Coolify resource id, so look it up; copy the newest files to /root/edu-backup-latest.
$remote = @'
set -e
v=$(docker volume ls -q | grep '_backups$' | head -1)
[ -n "$v" ] || { echo "No backups volume found" >&2; exit 1; }
d=$(docker volume inspect -f '{{.Mountpoint}}' "$v")
rm -rf /root/edu-backup-latest && mkdir -p /root/edu-backup-latest
db=$(ls -1t "$d"/db/*.dmp 2>/dev/null | head -1); [ -n "$db" ] && cp "$db" /root/edu-backup-latest/
f=$(ls -1t "$d"/files/*.tar.gz 2>/dev/null | head -1); [ -n "$f" ] && cp "$f" /root/edu-backup-latest/
ls -la /root/edu-backup-latest
'@ -replace "`r", ""

ssh $Server $remote
if ($LASTEXITCODE -ne 0) { Write-Error "Could not prepare the backups on the server."; exit 1 }

Write-Host "2/2 Downloading to $Dest ..."
scp "${Server}:/root/edu-backup-latest/*" "$Dest"
if ($LASTEXITCODE -ne 0) { Write-Error "Download failed."; exit 1 }

Get-ChildItem -File $Dest | Select-Object Name, @{n = "MB"; e = { [math]::Round($_.Length / 1MB, 2) } } | Format-Table -AutoSize
Write-Host "Done. Keep this folder safe."
