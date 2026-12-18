# Screenshots of a Windows desktop app (e.g. WinDbg) for a video, plus the
# position of the buttons and panes the narration points at - the desktop
# twin of the web capture in scripts/capture.mjs, which calls this script for
# captures.json entries with an "app" key (see docs/screens.md, "Desktop apps").
#
# It uses Windows UI Automation (built in, nothing to install): it starts the
# app, finds ITS window by the process id it started (never by title), drives
# it step by step, and after each shot writes
#   public/screens/<id>/<name>.png   the window, pixel for pixel
#   public/screens/<id>/<name>.json  { url, width, height, marks }
#   out/screens/<id>/<name>.elements.txt  every named control and its rect
# The app is in the foreground while this runs: don't use the mouse or
# keyboard until it finishes. At the end it closes only the process it started.
param([Parameter(Mandatory = $true)][string]$Spec)
$ErrorActionPreference = "Stop"

Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, System.Windows.Forms, System.Drawing
Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class W32 {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int hh, uint flags);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, uint dx, uint dy, uint d, UIntPtr e);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr h, int attr, out RECT r, int size);
  // The visible frame, without the invisible resize border Windows 10/11 adds.
  public static int[] Frame(IntPtr h) { RECT r; DwmGetWindowAttribute(h, 9, out r, 16); return new int[] { r.L, r.T, r.R - r.L, r.B - r.T }; }
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  public static System.Collections.Generic.List<IntPtr> WindowsOf(uint pid) {
    var list = new System.Collections.Generic.List<IntPtr>();
    EnumWindows((h, l) => { uint p; GetWindowThreadProcessId(h, out p); if (p == pid && IsWindowVisible(h)) list.Add(h); return true; }, IntPtr.Zero);
    return list;
  }
}
"@
[void][W32]::SetProcessDPIAware()

$A = [System.Windows.Automation.AutomationElement]
$T = [System.Windows.Automation.TreeScope]
$CT = [System.Windows.Automation.ControlType]
$cfg = Get-Content -Raw -Encoding UTF8 $Spec | ConvertFrom-Json

# ------------------------------------------------------------ start the app

function Resolve-Launch($name) {
  if ($name -eq "windbg") { return Join-Path $env:LOCALAPPDATA "Microsoft\WindowsApps\WinDbgX.exe" }
  return $name
}
# The process that owns the window: WinDbgX.exe is a launcher, the window
# belongs to DbgX.Shell. Remember which of those existed before, so we only
# ever touch the new one.
$owner = if ($cfg.app.owner) { $cfg.app.owner } elseif ($cfg.app.launch -eq "windbg") { "DbgX.Shell" } else { [IO.Path]::GetFileNameWithoutExtension($cfg.app.launch) }
$before = @(Get-Process $owner -ErrorAction SilentlyContinue | ForEach-Object { $_.Id })
$args0 = @($cfg.app.args | ForEach-Object { if ($_ -match '^[\w.-]+[\\/]' -and (Test-Path (Join-Path $cfg.root $_))) { '"' + (Join-Path $cfg.root $_) + '"' } else { $_ } })
if ($args0.Count -gt 0) { Start-Process (Resolve-Launch $cfg.app.launch) -ArgumentList $args0 | Out-Null } else { Start-Process (Resolve-Launch $cfg.app.launch) | Out-Null }

$proc = $null
for ($i = 0; $i -lt 120 -and -not $proc; $i++) {
  Start-Sleep -Milliseconds 500
  $proc = Get-Process $owner -ErrorAction SilentlyContinue | Where-Object { $before -notcontains $_.Id -and $_.MainWindowHandle -ne 0 } | Select-Object -First 1
}
if (-not $proc) { throw "the app did not open a window (looked for a new $owner process)" }
$appPid = $proc.Id

function Get-Win {
  $c = New-Object System.Windows.Automation.PropertyCondition($A::ProcessIdProperty, $appPid)
  return $A::RootElement.FindFirst($T::Children, $c)
}
$win = $null
for ($i = 0; $i -lt 60 -and -not $win; $i++) { Start-Sleep -Milliseconds 500; $win = Get-Win }
if (-not $win) { throw "no window for process $appPid" }
# An app running as administrator (e.g. mmc, which raises itself) can't be
# driven or closed from here: Windows blocks a normal process from it.
$probe = $null
if (-not $win.TryGetCurrentPattern([System.Windows.Automation.WindowPattern]::Pattern, [ref]$probe) -or $win.FindAll($T::Children, [System.Windows.Automation.Condition]::TrueCondition).Count -eq 0) {
  Write-Warning "process $appPid ($owner) shows no controls - if it runs as administrator, run the capture from an administrator terminal, or close its window yourself."
}

$width = [int]$cfg.app.width; $height = [int]$cfg.app.height
$hwnd = [IntPtr]$win.Current.NativeWindowHandle
[void][W32]::ShowWindow($hwnd, 9)   # restore if maximized
[void][W32]::SetWindowPos($hwnd, [IntPtr]::Zero, 0, 0, $width, $height, 0x0040)
Start-Sleep -Milliseconds $(if ($cfg.app.settle) { [int]$cfg.app.settle } else { 4000 })

# ------------------------------------------------------------ finding controls

# A selector: "Name", "Type:Name" (Type = Button, TabItem, Edit, Pane, Text, ...),
# "#AutomationId"; chain with " >> " to search inside the previous match
# ("Pane:Disassembly >> Button:AutoHide"), and " >> nth=N" picks one match
# (0-based, -1 = last).
function Cond-For([string]$part) {
  if ($part.StartsWith("#")) { return New-Object System.Windows.Automation.PropertyCondition($A::AutomationIdProperty, $part.Substring(1)) }
  if ($part -match '^(\w+):(.+)$' -and $CT::($Matches[1])) {
    return New-Object System.Windows.Automation.AndCondition(
      (New-Object System.Windows.Automation.PropertyCondition($A::ControlTypeProperty, $CT::($Matches[1]))),
      (New-Object System.Windows.Automation.PropertyCondition($A::NameProperty, $Matches[2])))
  }
  return New-Object System.Windows.Automation.PropertyCondition($A::NameProperty, $part)
}
# All top-level windows of the app (popups such as slide-out panels are separate windows).
function Get-Wins {
  # Every visible top-level window of the process, main window first. Slide-out
  # panels are separate windows that UIA's list of the desktop's children skips.
  $main = Get-Win
  $out = @($main)
  foreach ($h in [W32]::WindowsOf([uint32]$appPid)) {
    if ($h -eq [IntPtr]$main.Current.NativeWindowHandle) { continue }
    try { $e = $A::FromHandle($h); if ($e -and $e.Current.BoundingRectangle.Width -gt 20) { $out += $e } } catch {}
  }
  # Also whatever is on top at points across the window, walked up to its own
  # top-level element (WPF flyouts are not in any list UIA gives).
  $r = $main.Current.BoundingRectangle
  $walker = [System.Windows.Automation.TreeWalker]::RawViewWalker
  $seen = @{}; foreach ($o in $out) { $seen[$o.Current.NativeWindowHandle] = 1 }
  for ($fx = 0.1; $fx -lt 1; $fx += 0.2) { for ($fy = 0.3; $fy -lt 1; $fy += 0.2) {
    try {
      $e = $A::FromPoint((New-Object System.Windows.Point(($r.X + $r.Width * $fx), ($r.Y + $r.Height * $fy))))
      if ($e.Current.ProcessId -ne $appPid) { continue }
      $top = $e
      while ($true) { $p = $walker.GetParent($top); if (-not $p -or $p -eq $A::RootElement -or $p.Current.ControlType -eq $CT::Window -and $p.Current.NativeWindowHandle -eq $main.Current.NativeWindowHandle) { break }; if ($walker.GetParent($p) -eq $null) { break }; $top = $p }
      $key = "$($top.Current.NativeWindowHandle)|$($top.Current.BoundingRectangle)"
      if ($top.Current.NativeWindowHandle -eq $main.Current.NativeWindowHandle -or $seen.ContainsKey($key)) { continue }
      # Only elements that are not already inside the main window's tree.
      $inMain = $false; $q = $top
      while ($q) { if ($q.Current.NativeWindowHandle -eq $main.Current.NativeWindowHandle) { $inMain = $true; break }; $q = $walker.GetParent($q) }
      if (-not $inMain) { $seen[$key] = 1; $out += $top }
    } catch {}
  } }
  return $out
}
function Find-All([string]$sel) {
  $scopes = @(Get-Wins)
  foreach ($part in ($sel -split '\s+>>\s+')) {
    if ($part -match '^nth=(-?\d+)$') {
      $n = [int]$Matches[1]
      $i = if ($n -lt 0) { $scopes.Count + $n } else { $n }
      if ($i -lt 0 -or $i -ge $scopes.Count) { return @() }
      $scopes = @($scopes[$i])
      continue
    }
    $cond = Cond-For $part
    $next = @()
    foreach ($sc in $scopes) { $next += @($sc.FindAll($T::Descendants, $cond) | Where-Object { $_.Current.BoundingRectangle.Width -gt 0 -and -not $_.Current.IsOffscreen }) }
    $scopes = $next
    if ($scopes.Count -eq 0) { return @() }
  }
  return $scopes
}
function Find-One([string]$sel) {
  for ($i = 0; $i -lt 20; $i++) {
    $f = @(Find-All $sel)
    if ($f.Count -gt 0) { return $f[0] }
    Start-Sleep -Milliseconds 250
  }
  throw "nothing visible matches '$sel'"
}

# Where a mark is on screen. Besides the selectors above:
#   "text:<words>"  those words inside a text pane (e.g. the debugger's output;
#                   the last place they appear), via UIA TextPattern
#   "@x,y"          the element at that point of the window (x,y in window px),
#                   e.g. a slide-out panel that has no accessible name
function Mark-Rect([string]$sel, $wr) {
  if ($sel -match '^@(\d+),(\d+)$') {
    $e = $A::FromPoint((New-Object System.Windows.Point(($wr.X + [int]$Matches[1]), ($wr.Y + [int]$Matches[2]))))
    if ($e.Current.ProcessId -ne $appPid) { throw "nothing of the app at $sel" }
    return $e.Current.BoundingRectangle
  }
  if ($sel.StartsWith("text:")) {
    $want = $sel.Substring(5)
    $tp = $null
    foreach ($e in (Get-Win).FindAll($T::Descendants, [System.Windows.Automation.Condition]::TrueCondition)) {
      if ($e.Current.IsOffscreen -or -not $e.TryGetCurrentPattern([System.Windows.Automation.TextPattern]::Pattern, [ref]$tp)) { continue }
      $found = $tp.DocumentRange.FindText($want, $true, $false)
      if (-not $found) { continue }
      $rects = $found.GetBoundingRectangles()
      if ($rects.Count -eq 0) { continue }
      $x0 = ($rects | Measure-Object -Property X -Minimum).Minimum; $y0 = ($rects | Measure-Object -Property Y -Minimum).Minimum
      $x1 = ($rects | ForEach-Object { $_.X + $_.Width } | Measure-Object -Maximum).Maximum; $y1 = ($rects | ForEach-Object { $_.Y + $_.Height } | Measure-Object -Maximum).Maximum
      return New-Object System.Windows.Rect($x0, $y0, ($x1 - $x0), ($y1 - $y0))
    }
    throw "no visible text pane shows '$want'"
  }
  return (Find-One $sel).Current.BoundingRectangle
}

function Focus-App { [void][W32]::SetForegroundWindow([IntPtr](Get-Win).Current.NativeWindowHandle); Start-Sleep -Milliseconds 200 }

function Mouse-Click($el) {
  Focus-App
  $r = $el.Current.BoundingRectangle
  [void][W32]::SetCursorPos([int]($r.X + $r.Width / 2), [int]($r.Y + $r.Height / 2))
  Start-Sleep -Milliseconds 150
  [W32]::mouse_event(0x0002, 0, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 60; [W32]::mouse_event(0x0004, 0, 0, 0, [UIntPtr]::Zero)
}

function Click-El($el, [bool]$mouse = $false) {
  if ($mouse) { Mouse-Click $el; return }
  $p = $null
  if ($el.TryGetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern, [ref]$p)) { $p.Select(); return }
  if ($el.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern, [ref]$p)) { $p.Invoke(); return }
  if ($el.TryGetCurrentPattern([System.Windows.Automation.TogglePattern]::Pattern, [ref]$p)) { $p.Toggle(); return }
  # Last resort: a real click in the middle of it.
  Focus-App
  $r = $el.Current.BoundingRectangle
  [void][W32]::SetCursorPos([int]($r.X + $r.Width / 2), [int]($r.Y + $r.Height / 2))
  [W32]::mouse_event(0x0002, 0, 0, 0, [UIntPtr]::Zero); [W32]::mouse_event(0x0004, 0, 0, 0, [UIntPtr]::Zero)
}

function Send-Keys([string]$keys) { Focus-App; [System.Windows.Forms.SendKeys]::SendWait($keys) }

# ------------------------------------------------------------ steps
#   { "click": "<selector>" }           select a tab / press a button
#   { "click": "<selector>", "mouse": true }   a real mouse click, for controls that ignore automation
#   { "type": "<text>", "into": "<selector>" }   set a text box's text, then Enter
#   { "keys": "{ESC}" }                 SendKeys syntax
#   { "wait": 1500 }                    milliseconds (also allowed on any step)
#   { "waitFor": "<selector>" }         until it is visible
# A shot with "keepCursor": true leaves the mouse where the last step put it
# (slide-out panels close when the mouse leaves them).

function Run-Step($s) {
  if ($s.click) { Click-El (Find-One $s.click) ([bool]$s.mouse) }
  elseif ($null -ne $s.type) {
    $box = Find-One ($(if ($s.into) { $s.into } else { "#CommandInputTextBox" }))
    $box.SetFocus()
    $vp = $null
    if ($box.TryGetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern, [ref]$vp)) { $vp.SetValue($s.type) }
    else { Send-Keys ($s.type -replace '([+^%~(){}\[\]])', '{$1}') }
    Start-Sleep -Milliseconds 150
    $box.SetFocus()
    Send-Keys "{ENTER}"
  }
  elseif ($s.keys) { Send-Keys $s.keys }
  elseif ($s.waitFor) { [void](Find-One $s.waitFor) }
  if ($s.wait) { Start-Sleep -Milliseconds ([int]$s.wait) } else { Start-Sleep -Milliseconds 400 }
}

# ------------------------------------------------------------ shots

function Write-Elements($w, $origin, [string]$file, [string]$name) {
  $rows = New-Object System.Collections.Generic.List[string]
  $rows.Add("# $name - desktop app (process $owner)")
  $rows.Add("# positions are x,y,w,h in window px; selectors: ""Name"", ""Type:Name"", ""#AutomationId"" (+ "" >> nth=N"")")
  $rows.Add("# type`tname`tautomationId`tx,y,w,h")
  $n = 0
  foreach ($e in $w.FindAll($T::Descendants, [System.Windows.Automation.Condition]::TrueCondition)) {
    $c = $e.Current
    $r = $c.BoundingRectangle
    if (-not $c.Name -or $r.Width -lt 2 -or $c.IsOffscreen) { continue }
    if ($c.Name -match '^M[\d.,\s-]+L' ) { continue }   # drawing paths used as button names
    $nm = ($c.Name -replace '\s+', ' ')
    if ($nm.Length -gt 70) { $nm = $nm.Substring(0, 70) }
    $rows.Add(("{0}`t""{1}""`t{2}`t{3},{4},{5},{6}" -f $c.ControlType.ProgrammaticName.Replace("ControlType.", ""), $nm, $c.AutomationId, [int]($r.X - $origin.X), [int]($r.Y - $origin.Y), [int]$r.Width, [int]$r.Height))
    if (++$n -ge 500) { $rows.Add("# ... more not listed"); break }
  }
  # The text inside text boxes and output panes (last lines), to check a command ran.
  $tp = $null
  foreach ($e in $w.FindAll($T::Descendants, (New-Object System.Windows.Automation.PropertyCondition($A::ControlTypeProperty, $CT::Edit)))) {
    if ($e.Current.IsOffscreen -or -not $e.TryGetCurrentPattern([System.Windows.Automation.TextPattern]::Pattern, [ref]$tp)) { continue }
    $txt = $tp.DocumentRange.GetText(200000)
    if (-not $txt.Trim()) { continue }
    $lines = @($txt -split "`r?`n" | Where-Object { $_.Trim() })
    $rows.Add("# text of ""$($e.Current.Name)"" ($($e.Current.AutomationId)), last $([Math]::Min(25, $lines.Count)) of $($lines.Count) lines:")
    foreach ($l in $lines[([Math]::Max(0, $lines.Count - 25))..($lines.Count - 1)]) { $rows.Add("#   $l") }
  }
  [IO.File]::WriteAllLines($file, $rows)
}

try {
  foreach ($shot in $cfg.shots) {
    foreach ($s in @($shot.steps)) { if ($s) { Run-Step $s } }
    Start-Sleep -Milliseconds 600
    $w = Get-Win
    $f = [W32]::Frame([IntPtr]$w.Current.NativeWindowHandle)
    $wr = New-Object System.Windows.Rect($f[0], $f[1], $f[2], $f[3])
    $marks = [ordered]@{}
    if ($shot.marks) {
      foreach ($p in $shot.marks.PSObject.Properties) {
        $r = Mark-Rect $p.Value $wr
        # Clip to the window: a pane can report its full scroll size.
        $x0 = [Math]::Max($r.X, $wr.X); $y0 = [Math]::Max($r.Y, $wr.Y)
        $x1 = [Math]::Min($r.X + $r.Width, $wr.X + $wr.Width); $y1 = [Math]::Min($r.Y + $r.Height, $wr.Y + $wr.Height)
        $marks[$p.Name] = [ordered]@{ x = [int]($x0 - $wr.X); y = [int]($y0 - $wr.Y); w = [int]($x1 - $x0); h = [int]($y1 - $y0) }
      }
    }
    Write-Elements $w $wr (Join-Path $cfg.listDir "$($shot.name).elements.txt") $shot.name
    $wins = @(Get-Wins)
    foreach ($pw in ($wins | Select-Object -Skip 1)) {
      $extra = Join-Path $cfg.listDir "$($shot.name).popup.txt"
      Write-Elements $pw $wr $extra "$($shot.name) popup"
      Add-Content -Path (Join-Path $cfg.listDir "$($shot.name).elements.txt") -Value (Get-Content $extra)
      Remove-Item $extra
    }
    # Move the mouse out of the way (unless the shot needs it to stay, e.g. over a
    # slide-out panel), bring the window up, copy it from the screen.
    if (-not $shot.keepCursor) {
      [void][W32]::SetCursorPos([int]($wr.X + $wr.Width + 200), [int]($wr.Y + $wr.Height - 5))
      Focus-App
    }
    Start-Sleep -Milliseconds 300
    $bmp = New-Object System.Drawing.Bitmap ([int]$wr.Width), ([int]$wr.Height)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.CopyFromScreen([int]$wr.X, [int]$wr.Y, 0, 0, $bmp.Size)
    $bmp.Save((Join-Path $cfg.outDir "$($shot.name).png"), [System.Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose(); $bmp.Dispose()
    $meta = [ordered]@{ url = "app:$($cfg.app.launch)"; width = [int]$wr.Width; height = [int]$wr.Height; marks = $marks }
    [IO.File]::WriteAllText((Join-Path $cfg.outDir "$($shot.name).json"), ($meta | ConvertTo-Json -Depth 5) + "`n")
    Write-Output ("public/screens/{0}/{1}.png  {2}x{3}  marks: {4}`n  elements: out/screens/{0}/{1}.elements.txt" -f $cfg.id, $shot.name, [int]$wr.Width, [int]$wr.Height, (($marks.Keys) -join ", "))
  }
} finally {
  # Close only what we started: the app process and everything below it
  # (WinDbg runs its engine as a child, and the program being debugged under that).
  $all = @(Get-CimInstance Win32_Process -ErrorAction SilentlyContinue)
  $tree = New-Object System.Collections.Generic.List[int]
  $tree.Add($appPid)
  for ($i = 0; $i -lt $tree.Count; $i++) { foreach ($p in $all) { if ($p.ParentProcessId -eq $tree[$i] -and -not $tree.Contains([int]$p.ProcessId)) { $tree.Add([int]$p.ProcessId) } } }
  for ($i = $tree.Count - 1; $i -ge 0; $i--) { Stop-Process -Id $tree[$i] -ErrorAction SilentlyContinue }
  Start-Sleep -Milliseconds 500
  foreach ($id in $tree) {
    if (Get-Process -Id $id -ErrorAction SilentlyContinue) {
      Write-Warning "could not close process $id ($((Get-Process -Id $id).ProcessName)) - it probably runs as administrator. Close its window yourself."
    }
  }
}
