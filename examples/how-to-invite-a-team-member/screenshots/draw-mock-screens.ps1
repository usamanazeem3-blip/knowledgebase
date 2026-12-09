<#
  Draws the mock screens for the sample article. The app is made up, so the sample shows the
  toolkit's output without any real product UI. In real use these PNGs come from toolkit\cdp.ps1 -Shot.
#>
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$W = 1902; $H = 1080
$ink = [Drawing.Color]::FromArgb(33, 37, 41); $muted = [Drawing.Color]::FromArgb(108, 117, 125)
$line = [Drawing.Color]::FromArgb(222, 226, 230); $accent = [Drawing.Color]::FromArgb(52, 92, 196)
$side = [Drawing.Color]::FromArgb(245, 247, 250)
$f = @{ logo = New-Object Drawing.Font('Segoe UI', 20, [Drawing.FontStyle]::Bold)
        h1 = New-Object Drawing.Font('Segoe UI', 24, [Drawing.FontStyle]::Bold)
        body = New-Object Drawing.Font('Segoe UI', 14); bold = New-Object Drawing.Font('Segoe UI', 14, [Drawing.FontStyle]::Bold) }

function New-Screen([string]$active) {
  $bmp = New-Object Drawing.Bitmap $W, $H
  $g = [Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'; $g.TextRenderingHint = 'ClearTypeGridFit'
  $g.Clear([Drawing.Color]::White)
  $g.FillRectangle((New-Object Drawing.SolidBrush $side), 0, 0, 260, $H)
  $g.DrawLine((New-Object Drawing.Pen $line), 260, 0, 260, $H)
  $g.DrawString('Your App', $f.logo, (New-Object Drawing.SolidBrush $accent), 32, 28)
  $y = 120
  foreach ($item in 'Home', 'Calendar', 'Contacts', 'Reports', 'Settings') {
    if ($item -eq $active) { $g.FillRectangle((New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb(228, 234, 250))), 16, $y - 10, 228, 46) }
    $g.DrawString($item, $(if ($item -eq $active) { $f.bold } else { $f.body }), (New-Object Drawing.SolidBrush $ink), 40, $y)
    $y += 60
  }
  $g.DrawLine((New-Object Drawing.Pen $line), 260, 80, $W, 80)
  $g.DrawString('Maya Chen', $f.body, (New-Object Drawing.SolidBrush $muted), $W - 180, 28)
  return @($bmp, $g)
}
function Save-Screen($s, [string]$name) { $s[1].Dispose(); $s[0].Save((Join-Path $here $name), [Drawing.Imaging.ImageFormat]::Png); $s[0].Dispose(); "drew $name" }
function Draw-Button($g, [string]$label, [int]$x, [int]$y, [int]$w) {
  $g.FillRectangle((New-Object Drawing.SolidBrush $accent), $x, $y, $w, 48)
  $g.DrawString($label, $f.bold, [Drawing.Brushes]::White, $x + 22, $y + 12)
}

# 01: home page.
$s = New-Screen 'Home'; $g = $s[1]
$g.DrawString('Good morning, Maya', $f.h1, (New-Object Drawing.SolidBrush $ink), 320, 130)
foreach ($i in 0..2) { $g.DrawRectangle((New-Object Drawing.Pen $line), 320 + $i * 500, 220, 460, 220) }
Save-Screen $s '01-home.png'

# 02: settings, General tab open.
$s = New-Screen 'Settings'; $g = $s[1]
$g.DrawString('Settings', $f.h1, (New-Object Drawing.SolidBrush $ink), 320, 130)
$x = 320
foreach ($tab in 'General', 'Team', 'Billing') { $g.DrawString($tab, $(if ($tab -eq 'General') { $f.bold } else { $f.body }), (New-Object Drawing.SolidBrush $ink), $x, 210); $x += 150 }
$g.DrawLine((New-Object Drawing.Pen $line), 320, 250, $W - 60, 250)
$g.DrawString('Workspace name', $f.body, (New-Object Drawing.SolidBrush $muted), 320, 290)
$g.DrawRectangle((New-Object Drawing.Pen $line), 320, 320, 600, 48)
Save-Screen $s '02-settings.png'

# 03: Team tab with the member list and Invite button.
$s = New-Screen 'Settings'; $g = $s[1]
$g.DrawString('Settings', $f.h1, (New-Object Drawing.SolidBrush $ink), 320, 130)
$x = 320
foreach ($tab in 'General', 'Team', 'Billing') { $g.DrawString($tab, $(if ($tab -eq 'Team') { $f.bold } else { $f.body }), (New-Object Drawing.SolidBrush $ink), $x, 210); $x += 150 }
$g.DrawLine((New-Object Drawing.Pen $line), 320, 250, $W - 60, 250)
Draw-Button $g 'Invite' ($W - 240) 280 160
$y = 370
foreach ($row in @(@('Name', 'Role', 'Status'), @('Maya Chen', 'Owner', 'Active'), @('Sam Patel', 'Manager', 'Active'), @('Leo Garcia', 'Staff', 'Invited'))) {
  $font = if ($y -eq 370) { $f.bold } else { $f.body }
  $g.DrawString($row[0], $font, (New-Object Drawing.SolidBrush $ink), 320, $y)
  $g.DrawString($row[1], $font, (New-Object Drawing.SolidBrush $ink), 820, $y)
  $g.DrawString($row[2], $font, (New-Object Drawing.SolidBrush $ink), 1220, $y)
  $g.DrawLine((New-Object Drawing.Pen $line), 320, $y + 44, $W - 60, $y + 44)
  $y += 64
}
Save-Screen $s '03-team.png'

# 04: invite dialog.
$s = New-Screen 'Settings'; $g = $s[1]
$g.FillRectangle((New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb(120, 0, 0, 0))), 0, 0, $W, $H)
$g.FillRectangle([Drawing.Brushes]::White, 651, 240, 600, 520)
$g.DrawString('Invite a team member', $f.h1, (New-Object Drawing.SolidBrush $ink), 691, 270)
$g.DrawString('Email', $f.body, (New-Object Drawing.SolidBrush $muted), 691, 350)
$g.DrawRectangle((New-Object Drawing.Pen $line), 691, 380, 520, 48)
$g.DrawString('Role', $f.body, (New-Object Drawing.SolidBrush $muted), 691, 460)
$g.DrawRectangle((New-Object Drawing.Pen $line), 691, 490, 520, 48)
$g.DrawString('Staff', $f.body, (New-Object Drawing.SolidBrush $ink), 705, 502)
Draw-Button $g 'Send invite' 1031 660 180
Save-Screen $s '04-invite-dialog.png'
