# Put the schools read from the old site on the live site. Run in PowerShell from the repository folder
# (asks for the server's root password twice):
#
#   powershell -ExecutionPolicy Bypass -File infra\scripts\import-old-site.ps1
#
# It makes a backup, shows what it would add, and adds only after you type "yes". It can be run again later with
# more schools: the ones that are there already are not added twice.
param(
  [string]$File = "imports\iwat\schools.jsonl",
  [string]$Server = "root@161.97.109.77"
)

$root = Split-Path (Split-Path $PSScriptRoot)
if (-not [IO.Path]::IsPathRooted($File)) { $File = Join-Path $root $File }
if (-not (Test-Path $File)) { Write-Error "Not found: $File"; exit 1 }

# A copy, because the old site may still be being read into the file; the script with Linux line ends.
$tmp = Join-Path ([IO.Path]::GetTempPath()) "edu-old-site"
New-Item -ItemType Directory -Force -Path $tmp | Out-Null
$data = Join-Path $tmp "edu-old-site.jsonl"
$run = Join-Path $tmp "edu-old-site.sh"
Copy-Item $File $data -Force
$text = [IO.File]::ReadAllText((Join-Path $PSScriptRoot "import-old-site.sh")) -replace "`r", ""
[IO.File]::WriteAllText($run, $text)

Write-Host "Sending the schools to the server ..."
scp $data $run "${Server}:/root/"
if ($LASTEXITCODE -ne 0) { Write-Error "Could not send the file. Nothing was changed."; exit 1 }

ssh -t $Server "bash /root/edu-old-site.sh /root/edu-old-site.jsonl"
if ($LASTEXITCODE -ne 0) { Write-Error "It stopped before the end. Read the lines above."; exit 1 }
