<#
  Replaces {{GROUP:slug}} placeholders in <Dir>\body.html with real help center URLs.

  Articles are written before their neighbours exist, so cross-links start as placeholders such as
  {{TEAM:how-to-invite-a-team-member}}. link-map.json (repo root, not committed for a real help center)
  maps each placeholder to an article id once it is published; anything still unknown points to its
  category page for now, which the link audit flags later.

  link-map.json:
    { "baseUrl": "https://support.example.com",
      "articles":   { "TEAM:how-to-invite-a-team-member": "3001" },
      "categories": { "TEAM": "1001" } }
#>
param([Parameter(Mandatory)][string]$Dir, [string]$Map = (Join-Path (Split-Path -Parent $PSScriptRoot) 'link-map.json'))
$ErrorActionPreference = 'Stop'
$m = Get-Content $Map -Raw | ConvertFrom-Json
$ids = @{}; $m.articles.PSObject.Properties | ForEach-Object { $ids[$_.Name] = $_.Value }
$cat = @{}; $m.categories.PSObject.Properties | ForEach-Object { $cat[$_.Name] = $_.Value }
$f = Join-Path $Dir 'body.html'
$b = [IO.File]::ReadAllText($f, [Text.Encoding]::UTF8)
$script:miss = 0
$b = [regex]::Replace($b, '\{\{(\w+):([\w-]+)\}\}', {
  param($x)
  $k = $x.Groups[1].Value + ':' + $x.Groups[2].Value
  if ($ids.ContainsKey($k)) { "$($m.baseUrl)/support/solutions/articles/$($ids[$k])" }
  else { $script:miss++; "$($m.baseUrl)/support/solutions/$($cat[$x.Groups[1].Value])" }
})
[IO.File]::WriteAllText($f, $b, (New-Object Text.UTF8Encoding $false))
"resolved $Dir, still unresolved: $script:miss"
