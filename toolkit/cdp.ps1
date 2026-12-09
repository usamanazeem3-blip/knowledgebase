# Minimal Chrome DevTools Protocol client for capturing full-size help-center screenshots.
# Usage:
#   cdp.ps1 -Method Page.navigate -Params '{"url":"https://..."}'
#   cdp.ps1 -JsFile clean.js                      (Runtime.evaluate, awaits promises, prints value)
#   cdp.ps1 -Shot out.png                         (Page.captureScreenshot at the emulated 1902x1080)
#   cdp.ps1 -Setup                                (sets the 1902x1080 viewport on the page target)
#   -UrlMatch app.example.com                     (pick the tab whose URL matches; default: first page tab)
param(
  [string]$Method,
  [string]$Params = '{}',
  [string]$JsFile,
  [string]$Js,
  [string]$Shot,
  [switch]$Setup,
  [string]$Navigate,
  [string]$InitScript,
  [string]$SetFile,
  [string]$FileSelector = 'input[type=file]',
  [int]$WaitSec = 8,
  [int]$Port = 9222,
  [string]$UrlMatch = '',
  [int]$TimeoutSec = 60,
  [string]$Type = 'page'
)
$ErrorActionPreference = 'Stop'

$targets = @((Invoke-RestMethod -Uri "http://127.0.0.1:$Port/json" -TimeoutSec 5)) | ForEach-Object { $_ }
$page = $targets | Where-Object { $_.type -eq $Type -and $_.url -match $UrlMatch } | Select-Object -First 1
if (-not $page) { $page = $targets | Where-Object { $_.type -eq 'page' } | Select-Object -First 1 }
if (-not $page) { throw "No page target on port $Port" }

$ws = New-Object System.Net.WebSockets.ClientWebSocket
$ws.Options.KeepAliveInterval = [TimeSpan]::FromSeconds(20)
$cts = New-Object System.Threading.CancellationTokenSource ([TimeSpan]::FromSeconds($TimeoutSec))
$ws.ConnectAsync([Uri]$page.webSocketDebuggerUrl, $cts.Token).Wait()
$script:nextId = 1

function Send-Cdp([string]$m, $p) {
  $id = $script:nextId; $script:nextId++
  $payload = @{ id = $id; method = $m; params = $p } | ConvertTo-Json -Depth 20 -Compress
  $bytes = [Text.Encoding]::UTF8.GetBytes($payload)
  $ws.SendAsync((New-Object ArraySegment[byte] (,$bytes)), 'Text', $true, $cts.Token).Wait()
  $buf = New-Object byte[] 1048576
  while ($true) {
    $ms = New-Object IO.MemoryStream
    do {
      $r = $ws.ReceiveAsync((New-Object ArraySegment[byte] (,$buf)), $cts.Token).Result
      if ($r.MessageType -eq 'Close' -or $ws.State -ne 'Open') { throw "CDP socket closed while waiting for $m" }
      $ms.Write($buf, 0, $r.Count)
    } while (-not $r.EndOfMessage)
    $text = [Text.Encoding]::UTF8.GetString($ms.ToArray())
    if ($text -match ('^\{"id":' + $id + '[,}]')) {
      Add-Type -AssemblyName System.Web.Extensions
      $ser = New-Object System.Web.Script.Serialization.JavaScriptSerializer
      $ser.MaxJsonLength = [int]::MaxValue
      return $ser.DeserializeObject($text)
    }
  }
}

function Set-Viewport {
  [void](Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 1902; height = 1080; deviceScaleFactor = 1; mobile = $false })
}

try {
  if ($Setup) { Set-Viewport; 'viewport 1902x1080 set on ' + $page.url; return }
  if ($Navigate) {
    Set-Viewport
    [void](Send-Cdp 'Page.enable' @{})
    if ($InitScript) { [void](Send-Cdp 'Page.addScriptToEvaluateOnNewDocument' @{ source = [IO.File]::ReadAllText($InitScript) }) }
    [void](Send-Cdp 'Page.navigate' @{ url = $Navigate })
    Start-Sleep -Seconds $WaitSec
    'navigated ' + $Navigate; return
  }
  if ($SetFile) {
    # Puts a local file into a page <input type=file> (as if picked in the file dialog).
    $ev = Send-Cdp 'Runtime.evaluate' @{ expression = "document.querySelector('$FileSelector')" }
    $oid = $ev.result.result.objectId
    if (-not $oid) { throw "No element for $FileSelector" }
    $r = Send-Cdp 'DOM.setFileInputFiles' @{ objectId = $oid; files = @((Resolve-Path $SetFile).Path) }
    if ($r.error) { throw ($r.error | ConvertTo-Json) }
    "file set: $SetFile"; return
  }
  if ($Shot) {
    Set-Viewport
    [void](Send-Cdp 'Page.bringToFront' @{})
    if ($JsFile -or $Js) {
      $pre = if ($JsFile) { [IO.File]::ReadAllText($JsFile) } else { $Js }
      $pr = Send-Cdp 'Runtime.evaluate' @{ expression = $pre; awaitPromise = $true; returnByValue = $true }
      if ($pr.result.exceptionDetails) { 'JS ERROR: ' + ($pr.result.exceptionDetails | ConvertTo-Json -Depth 6 -Compress) } else { $pr.result.result.value | ConvertTo-Json -Depth 8 -Compress }
    }
    Start-Sleep -Milliseconds 400
    $res = Send-Cdp 'Page.captureScreenshot' @{ format = 'png'; captureBeyondViewport = $false }
    if ($res.error) { throw ($res.error | ConvertTo-Json) }
    [IO.File]::WriteAllBytes($Shot, [Convert]::FromBase64String($res.result.data))
    "saved $Shot"; return
  }
  if ($JsFile -or $Js) {
    Set-Viewport
    $expr = if ($JsFile) { [IO.File]::ReadAllText($JsFile) } else { $Js }
    $res = Send-Cdp 'Runtime.evaluate' @{ expression = $expr; awaitPromise = $true; returnByValue = $true }
    if ($res.result.exceptionDetails) { 'JS ERROR: ' + ($res.result.exceptionDetails | ConvertTo-Json -Depth 6 -Compress) }
    else { $res.result.result.value | ConvertTo-Json -Depth 8 -Compress }
    return
  }
  if ($Method) {
    Set-Viewport
    $p = if ($Params) { $Params | ConvertFrom-Json } else { @{} }
    $h = @{}; if ($p) { $p.PSObject.Properties | ForEach-Object { $h[$_.Name] = $_.Value } }
    (Send-Cdp $Method $h) | ConvertTo-Json -Depth 8 -Compress
  }
} finally {
  if ($ws.State -eq 'Open') { try { $ws.CloseAsync('NormalClosure', '', [Threading.CancellationToken]::None).Wait(2000) | Out-Null } catch {} }
}



