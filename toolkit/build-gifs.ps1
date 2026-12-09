<#
  Builds every step GIF for one article folder.
  Reads <Dir>\screenshots\gifs.json (an array of make-gif specs) and writes the GIFs to <Dir>\images\.

  Usage:
    .\toolkit\build-gifs.ps1 -Dir examples\how-to-invite-a-team-member
    .\toolkit\build-gifs.ps1 -Dir examples\how-to-invite-a-team-member -Only 01-   # only specs whose output matches
    .\toolkit\build-gifs.ps1 -Dir ... -Preview $env:TEMP\gif-preview             # also save each frame as PNG
#>
param([Parameter(Mandatory)][string]$Dir, [string]$Only = '', [string]$Preview = '')
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$shots = Join-Path $Dir 'screenshots'
New-Item -ItemType Directory -Force (Join-Path $Dir 'images') | Out-Null
$specs = Get-Content (Join-Path $shots 'gifs.json') -Raw | ConvertFrom-Json
$i = 0
foreach ($s in $specs) {
  $i++
  if ($Only -and ($s.out -notlike "*$Only*")) { continue }
  $name = [IO.Path]::GetFileNameWithoutExtension($s.out)
  $prev = if ($Preview) { Join-Path $Preview $name } else { '' }
  $s | Add-Member -NotePropertyName preview -NotePropertyValue $prev -Force
  $p = Join-Path $shots "_spec-$i.json"
  [IO.File]::WriteAllText($p, ($s | ConvertTo-Json -Depth 8), (New-Object System.Text.UTF8Encoding $false))
  try { & (Join-Path $here 'make-gif.ps1') -Spec $p } finally { Remove-Item $p -ErrorAction SilentlyContinue }
}
