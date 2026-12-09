<#
  Checks help center article packages against the house format.

  An article package is a folder holding:
    body.html    the article body exactly as it goes into the help desk editor
    README.md    title, help center folder, meta description, status
    images\      the step GIFs the body points to

  The structural rules (required sections, alt text, anchors, title case) live here. Product-specific
  wording rules (banned hosts, placeholders, pronouns, prices, test data) live in house-rules.json.

    ERROR    breaks the article or a house rule (fails the GitHub check)
    WARNING  something a person should look at (never fails the check, unless -Strict)

  Usage:
    powershell -File scripts/check-articles.ps1                                  # every package in the repo
    powershell -File scripts/check-articles.ps1 -Path examples/how-to-invite-a-team-member
    powershell -File scripts/check-articles.ps1 -Strict                          # warnings fail too

  Works in Windows PowerShell 5.1 and PowerShell 7 (the GitHub runner).
#>
param(
  [string[]]$Path = @(),
  [switch]$Strict,
  [string]$Rules = (Join-Path $PSScriptRoot 'house-rules.json')
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$cfg = Get-Content $Rules -Raw | ConvertFrom-Json

if ($Path.Count -eq 0) {
  $folders = Get-ChildItem -Path $root -Recurse -Filter 'body.html' -File |
    Where-Object { $_.FullName -notmatch '[\\/](\.git|node_modules)[\\/]' } |
    ForEach-Object { $_.Directory }
} else {
  $folders = foreach ($p in $Path) {
    $p = $p.Trim().TrimEnd('/', '\')
    if (-not $p) { continue }
    $full = if ([IO.Path]::IsPathRooted($p)) { $p } else { Join-Path $root $p }
    if (Test-Path (Join-Path $full 'body.html')) { Get-Item $full }
  }
}

# Words that stay lowercase in a Title Case title unless they come first.
$small = @('a','an','the','and','or','but','nor','to','in','on','of','for','with','at','by','from','as','vs','via','into','per')

function Test-TitleCase([string]$title) {
  $bad = @()
  $words = $title -split '\s+'
  for ($i = 0; $i -lt $words.Count; $i++) {
    $w = $words[$i] -replace '^[(\x22\x27]+|[)\x22\x27:,.?!]+$', ''
    if (-not $w -or $w -notmatch '^[A-Za-z]') { continue }
    $lower = $w.ToLower()
    if ($i -gt 0 -and $small -contains $lower) {
      if ($w -cne $lower) { $bad += $w }
    } elseif ($w -cmatch '^[a-z]') {
      $bad += $w
    }
  }
  return $bad
}

$totalErrors = 0; $totalWarnings = 0; $results = @()

foreach ($f in $folders) {
  $errors = New-Object System.Collections.Generic.List[string]
  $warnings = New-Object System.Collections.Generic.List[string]
  $body = [IO.File]::ReadAllText((Join-Path $f.FullName 'body.html'))
  $text = [Net.WebUtility]::HtmlDecode([regex]::Replace($body, '<[^>]+>', ' '))

  # 1. Required sections, in the house order.
  $sections = [ordered]@{
    'In this article'  = 'class="fd-toc"'
    'Before you start' = '<h2[^>]*>\s*Before you start\s*</h2>'
    'Common questions' = '<h2[^>]*>\s*Common questions\s*</h2>'
    'Troubleshooting'  = '<h2[^>]*>\s*Troubleshooting\s*</h2>'
    'Next steps'       = '<h2[^>]*>\s*Next steps\s*</h2>'
  }
  # "Why didn't ..." articles are troubleshooting guides themselves, so they skip that section.
  if ($cfg.noTroubleshootingPrefix -and $f.Name -like "$($cfg.noTroubleshootingPrefix)*") { $sections.Remove('Troubleshooting') }
  $lastPos = -1
  foreach ($name in $sections.Keys) {
    $m = [regex]::Match($body, $sections[$name])
    if (-not $m.Success) { $errors.Add("missing section: $name") }
    elseif ($m.Index -lt $lastPos) { $warnings.Add("section out of order: $name") }
    else { $lastPos = $m.Index }
  }
  if ($body -notmatch '<blockquote[^>]*>[\s\S]*?Example:') { $warnings.Add('no Example: blockquote in Before you start') }

  # 2. Images: alt text present and descriptive, local files exist.
  foreach ($img in [regex]::Matches($body, '<img\b[^>]*>')) {
    $tag = $img.Value
    $src = ([regex]::Match($tag, 'src="([^"]*)"')).Groups[1].Value
    $alt = ([regex]::Match($tag, 'alt="([^"]*)"')).Groups[1].Value
    $name = if ($src) { Split-Path $src -Leaf } else { '(no src)' }
    if (-not $alt.Trim()) { $errors.Add("image without alt text: $name") }
    elseif ($alt.Trim().Length -lt [int]$cfg.minAltLength) { $warnings.Add("short alt text on $name`: '$alt'") }
    if ($src -and $src -notmatch '^(https?:|data:)') {
      $local = Join-Path $f.FullName ($src -replace '/', [IO.Path]::DirectorySeparatorChar)
      if (-not (Test-Path $local)) { $errors.Add("image file not found: $src") }
    }
  }

  # 3. In-page links resolve; no TODO placeholders.
  $ids = @{}
  foreach ($m in [regex]::Matches($body, '\sid="([^"]+)"')) { $ids[$m.Groups[1].Value] = 1 }
  foreach ($m in [regex]::Matches($body, 'href="#([^"]*)"')) {
    $a = $m.Groups[1].Value
    if ($a -like 'TODO*') { $errors.Add("placeholder link left in: #$a") }
    elseif ($a -and -not $ids.ContainsKey($a)) { $errors.Add("in-page link to a missing anchor: #$a") }
  }

  # 4. Product-specific rules from house-rules.json.
  foreach ($r in $cfg.errors) {
    $hay = if ($r.in -eq 'text') { $text } else { $body }
    $m = [regex]::Match($hay, $r.pattern)
    if ($m.Success) { $errors.Add("$($r.message) ('$($m.Value)')") }
  }
  foreach ($r in $cfg.warnings) {
    $hay = if ($r.in -eq 'text') { $text } else { $body }
    $m = [regex]::Match($hay, $r.pattern)
    if ($m.Success) { $warnings.Add("$($r.message) ('$($m.Value)')") }
  }

  # 5. README: title in Title Case, meta description present.
  $readme = Join-Path $f.FullName 'README.md'
  if (Test-Path $readme) {
    $r = [IO.File]::ReadAllText($readme)
    $tm = [regex]::Match($r, '\*\*Title:\*\*\s*(.+)')
    $title = if ($tm.Success) { $tm.Groups[1].Value.Trim() } else { ([regex]::Match($r, '^#\s*(.+?)(:|$)', 'Multiline')).Groups[1].Value.Trim() }
    if ($title) {
      $bad = Test-TitleCase $title
      if ($bad.Count) { $warnings.Add("title not in Title Case ('$title'): check $($bad -join ', ')") }
    }
    if ($r -notmatch '(?i)meta description') { $warnings.Add('README has no meta description') }
  } else {
    $warnings.Add('no README.md (title, folder, meta description, status)')
  }

  $totalErrors += $errors.Count; $totalWarnings += $warnings.Count
  $rel = $f.FullName.Substring($root.Length).TrimStart('\', '/') -replace '\\', '/'
  $results += [pscustomobject]@{ Article = $rel; Errors = $errors; Warnings = $warnings }
}

foreach ($r in $results | Sort-Object Article) {
  if ($r.Errors.Count -eq 0 -and $r.Warnings.Count -eq 0) { continue }
  Write-Output "`n$($r.Article)"
  foreach ($e in $r.Errors)   { Write-Output "  ERROR    $e" }
  foreach ($w in $r.Warnings) { Write-Output "  WARNING  $w" }
}
$clean = @($results | Where-Object { $_.Errors.Count -eq 0 -and $_.Warnings.Count -eq 0 }).Count
Write-Output "`nChecked $($results.Count) article(s): $totalErrors error(s), $totalWarnings warning(s), $clean clean."

if ($env:GITHUB_STEP_SUMMARY) {
  $sum = @('## Help center article check', '', "Checked **$($results.Count)** article(s): **$totalErrors** error(s), **$totalWarnings** warning(s).", '')
  foreach ($r in $results | Where-Object { $_.Errors.Count -or $_.Warnings.Count } | Sort-Object Article) {
    $sum += "### $($r.Article)"
    foreach ($e in $r.Errors)   { $sum += "- :x: $e" }
    foreach ($w in $r.Warnings) { $sum += "- :warning: $w" }
    $sum += ''
  }
  Add-Content -Path $env:GITHUB_STEP_SUMMARY -Value ($sum -join "`n") -Encoding utf8
}

if ($totalErrors -gt 0 -or ($Strict -and $totalWarnings -gt 0)) { exit 1 }
exit 0
