param([Parameter(Mandatory)][string]$Dir)
# Turns <Dir>\body-src.html (plain tags, easy to write and diff) into <Dir>\body.html with the
# house inline spacing the help desk editor keeps.
$src = [IO.File]::ReadAllText((Join-Path $Dir 'body-src.html'))
$t = $src -replace '\r?\n\s*', ''
$t = $t.Replace('<p class="fd-toc">', '<p class="fd-toc" style="margin: 22px 0 4px;">')
$t = $t.Replace('<ul class="toc">', '<ul style="margin: 4px 0 8px;">').Replace('<li class="t">', '<li style="margin: 0;">')
$t = $t.Replace('<p class="img">', '<p style="margin: 14px 0 24px;">')
$t = $t.Replace('<p>', '<p style="margin: 0 0 12px;">')
$t = [regex]::Replace($t, '<h2 id="([^"]+)">', '<h2 id="$1" style="margin: 36px 0 12px;">')
$t = $t.Replace('<h3>', '<h3 style="margin: 22px 0 6px;">')
$t = $t.Replace('<ol>', '<ol style="margin: 8px 0 18px;">').Replace('<ul>', '<ul style="margin: 8px 0 18px;">')
$t = $t.Replace('<li>', '<li style="margin: 0 0 6px;">')
$t = $t.Replace('<table>', '<table style="margin: 10px 0 26px;">')
$t = $t.Replace('<blockquote>', '<blockquote style="margin: 18px 0 24px;">')
$t = [regex]::Replace($t, '<pre class="(fd-callout fd-callout--\w+)">', '<pre class="$1" style="margin: 18px 0 26px;">')
$t = $t.Replace('<img src=', '<img class="fr-fil fr-dib lightbox-image" src=')
[IO.File]::WriteAllText((Join-Path $Dir 'body.html'), $t + "`n", (New-Object System.Text.UTF8Encoding $false))
"styled $Dir ($($t.Length) chars)"
