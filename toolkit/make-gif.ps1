# Build an annotated step GIF from a JSON spec.
# Spec: { "out": "x.gif", "preview": "dir-or-empty", "frames": [ { "image": "a.png", "num": 1,
#         "caption": "Click ...", "boxes": [[x,y,w,h]], "cursor": [x,y], "delayMs": 2800 } ] }
param([Parameter(Mandatory)][string]$Spec)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not ('GifMaker' -as [type])) {
  Add-Type -Path (Join-Path $here 'GifMaker.cs') -ReferencedAssemblies System.Drawing, System.Core
}
$s = Get-Content $Spec -Raw | ConvertFrom-Json
$base = Split-Path -Parent (Resolve-Path $Spec)
$frames = foreach ($f in $s.frames) {
  $o = New-Object GifFrameSpec
  $img = if ([IO.Path]::IsPathRooted($f.image)) { $f.image } else { Join-Path $base $f.image }
  $o.Image = $img; $o.Num = [int]$f.num; $o.Caption = $f.caption
  if ($f.boxes) { $o.Boxes = [int[][]]@($f.boxes | ForEach-Object { ,([int[]]$_) }) }
  if ($f.cursor) { $o.Cursor = [int[]]$f.cursor }
  if ($f.delayMs) { $o.DelayMs = [int]$f.delayMs }
  $o
}
$out = if ([IO.Path]::IsPathRooted($s.out)) { $s.out } else { Join-Path $base $s.out }
$prev = if ($s.preview) { if ([IO.Path]::IsPathRooted($s.preview)) { $s.preview } else { Join-Path $base $s.preview } } else { '' }
if ($prev) { New-Item -ItemType Directory -Force $prev | Out-Null }
[GifMaker]::Build($out, [GifFrameSpec[]]$frames, $prev)
"built $out ($([math]::Round((Get-Item $out).Length/1KB)) KB)"
