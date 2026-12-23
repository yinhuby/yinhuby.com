# =============================================================================
# Silverlake Industrial — placeholder image generator
# Renders the site's placeholder art with System.Drawing so every image
# matches the css/style.css design system (ink / brand / volt palette).
# Re-run:  powershell -ExecutionPolicy Bypass -File _tools\make-placeholders.ps1
# =============================================================================
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$OUT = Join-Path (Split-Path $PSScriptRoot -Parent) 'images'
if (-not (Test-Path $OUT)) { New-Item -ItemType Directory -Path $OUT | Out-Null }

# --- palette (mirrors css/style.css) ----------------------------------------
$INK_950 = '#05080C'; $INK_800 = '#111721'; $INK_700 = '#18202C'
$BRAND  = '#F03A1E'; $BRAND_L= '#FF8A3D'; $AMBER = '#FFB43D'
$VOLT   = '#0B62FF'; $CYAN  = '#2FD3E6'; $PAPER = '#FFFFFF'
$PAPER2 = '#F5F7F9'; $PAPER3 = '#E9EDF1'; $INK_2 = '#46525F'

function C([string]$hex, [int]$a = 255) {
  $c = [System.Drawing.ColorTranslator]::FromHtml($hex)
  return [System.Drawing.Color]::FromArgb($a, $c.R, $c.G, $c.B)
}

function New-Canvas([int]$w, [int]$h, [bool]$transparent = $false) {
  if ($transparent) {
    $bmp = New-Object System.Drawing.Bitmap -ArgumentList $w, $h, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  } else {
    $bmp = New-Object System.Drawing.Bitmap -ArgumentList $w, $h
  }
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  $g.Clear([System.Drawing.Color]::Transparent)
  return @($bmp, $g)
}

function Fill-Linear($g, [int]$w, [int]$h, [string]$c1, [string]$c2, [float]$angle) {
  $rect = New-Object System.Drawing.Rectangle 0, 0, $w, $h
  $br = New-Object System.Drawing.Drawing2D.LinearGradientBrush -ArgumentList $rect, ([System.Drawing.ColorTranslator]::FromHtml($c1)), ([System.Drawing.ColorTranslator]::FromHtml($c2)), $angle
  $g.FillRectangle($br, $rect)
  $br.Dispose()
}

function Add-Glow($g, [int]$cx, [int]$cy, [int]$r, [string]$hex, [int]$alpha) {
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $path.AddEllipse(($cx - $r), ($cy - $r), ($r * 2), ($r * 2))
  $pg = New-Object System.Drawing.Drawing2D.PathGradientBrush -ArgumentList $path
  $col = [System.Drawing.ColorTranslator]::FromHtml($hex)
  $pg.CenterColor = [System.Drawing.Color]::FromArgb($alpha, $col.R, $col.G, $col.B)
  $pg.SurroundColors = @([System.Drawing.Color]::FromArgb(0, $col.R, $col.G, $col.B))
  $g.FillEllipse($pg, ($cx - $r), ($cy - $r), ($r * 2), ($r * 2))
  $pg.Dispose(); $path.Dispose()
}

function New-RoundedPath([int]$x, [int]$y, [int]$w, [int]$h, [int]$r) {
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $p.AddArc($x, $y, $d, $d, 180, 90)
  $p.AddArc(($x + $w - $d), $y, $d, $d, 270, 90)
  $p.AddArc(($x + $w - $d), ($y + $h - $d), $d, $d, 0, 90)
  $p.AddArc($x, ($y + $h - $d), $d, $d, 90, 90)
  $p.CloseFigure()
  return $p
}

function Fill-Round($g, [int]$x, [int]$y, [int]$w, [int]$h, [int]$r, $brush) {
  $p = New-RoundedPath $x $y $w $h $r
  $g.FillPath($brush, $p)
  $p.Dispose()
}

function Fill-Solid($g, [int]$x, [int]$y, [int]$w, [int]$h, [string]$hex, [int]$a = 255) {
  $br = New-Object System.Drawing.SolidBrush -ArgumentList (C $hex $a)
  $g.FillRectangle($br, $x, $y, $w, $h)
  $br.Dispose()
}

function Fill-RoundSolid($g, [int]$x, [int]$y, [int]$w, [int]$h, [int]$r, [string]$hex, [int]$a = 255) {
  $br = New-Object System.Drawing.SolidBrush -ArgumentList (C $hex $a)
  Fill-Round $g $x $y $w $h $r $br
  $br.Dispose()
}

function Add-Text($g, [string]$text, [int]$x, [int]$y, [float]$size, [string]$hex, [string]$style = 'Regular', [int]$a = 255) {
  $fs = switch ($style) { 'Bold' { [System.Drawing.FontStyle]::Bold } 'Italic' { [System.Drawing.FontStyle]::Italic } default { [System.Drawing.FontStyle]::Regular } }
  $font = New-Object System.Drawing.Font -ArgumentList 'Segoe UI', $size, $fs
  $br = New-Object System.Drawing.SolidBrush -ArgumentList (C $hex $a)
  $g.DrawString($text, $font, $br, $x, $y)
  $font.Dispose(); $br.Dispose()
}

function Add-TextCenter($g, [string]$text, [int]$cx, [int]$y, [float]$size, [string]$hex, [string]$style = 'Regular', [int]$a = 255) {
  $fs = switch ($style) { 'Bold' { [System.Drawing.FontStyle]::Bold } 'Italic' { [System.Drawing.FontStyle]::Italic } default { [System.Drawing.FontStyle]::Regular } }
  $font = New-Object System.Drawing.Font -ArgumentList 'Segoe UI', $size, $fs
  $br = New-Object System.Drawing.SolidBrush -ArgumentList (C $hex $a)
  $fmt = New-Object System.Drawing.StringFormat
  $fmt.Alignment = [System.Drawing.StringAlignment]::Center
  $fmt.LineAlignment = [System.Drawing.StringAlignment]::Center
  $rect = New-Object System.Drawing.RectangleF 0, $y, 20000, ($size * 2)
  $g.DrawString($text, $font, $br, $rect, $fmt)
  $fmt.Dispose(); $font.Dispose(); $br.Dispose()
}

function Save-Bmp($bmp, [string]$name) {
  $path = Join-Path $OUT $name
  $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
  Write-Host ("  wrote {0,-14} {1} x {2}" -f $name, $bmp.Width, $bmp.Height)
}

# =============================================================================
# hero.png — global supply network
# =============================================================================
Write-Host "hero.png"
$w = 1600; $h = 1000
$res = New-Canvas $w $h
$bmp = $res[0]; $g = $res[1]
Fill-Linear $g $w $h $INK_950 $INK_800 35
Add-Glow $g 1290 150 540 $BRAND 150
Add-Glow $g 210 90 460 $VOLT 120
Add-Glow $g 820 980 520 $AMBER 70

# diagonal light streaks
$streak = New-Object System.Drawing.SolidBrush -ArgumentList (C '#FFFFFF' 16)
foreach ($s in @(@(-200, 620, 1900, 640), @(-200, 700, 1900, 716), @(-200, 780, 1900, 790))) {
  $g.FillPolygon($streak, [System.Drawing.Point[]]@(
    (New-Object System.Drawing.Point -ArgumentList $s[0], $s[1]),
    (New-Object System.Drawing.Point -ArgumentList ($s[0] + 1500), ($s[1] - 220)),
    (New-Object System.Drawing.Point -ArgumentList ($s[0] + 1520), ($s[1] - 206)),
    (New-Object System.Drawing.Point -ArgumentList ($s[0] + 20), $s[3])))
}
$streak.Dispose()

# network nodes + links
$rnd = New-Object System.Random 42
$nodes = @()
for ($i = 0; $i -lt 26; $i++) {
  $nodes += , @([int](120 + $rnd.Next(0, 1360)), [int](120 + $rnd.Next(0, 760)))
}
$linkPen = New-Object System.Drawing.Pen -ArgumentList (C '#FFFFFF' 46), 1.6
foreach ($n in $nodes) {
  foreach ($m in $nodes) {
    $d = [math]::Sqrt([math]::Pow($n[0] - $m[0], 2) + [math]::Pow($n[1] - $m[1], 2))
    if ($d -gt 260 -and $d -lt 420) { $g.DrawLine($linkPen, $n[0], $n[1], $m[0], $m[1]) }
  }
}
$linkPen.Dispose()
foreach ($n in $nodes) {
  $r = 3 + $rnd.Next(0, 4)
  $br = New-Object System.Drawing.SolidBrush -ArgumentList (C '#FFFFFF' 210)
  $g.FillEllipse($br, ($n[0] - $r), ($n[1] - $r), ($r * 2), ($r * 2))
  $br.Dispose()
}
foreach ($n in @(@(1290,150), @(210,90), @(760,640))) {
  $br = New-Object System.Drawing.SolidBrush -ArgumentList (C $BRAND 255)
  $g.FillEllipse($br, ($n[0] - 9), ($n[1] - 9), 18, 18)
  $br.Dispose()
  $ring = New-Object System.Drawing.Pen -ArgumentList (C $BRAND 110), 3
  $g.DrawEllipse($ring, ($n[0] - 20), ($n[1] - 20), 40, 40)
  $ring.Dispose()
}

# caption
Add-Text $g 'GLOBAL SUPPLY NETWORK' 88 92 20 '#FFFFFF' 'Bold' 210
Add-Text $g 'Industrial investment  /  Trade  /  Distribution' 88 128 15 '#FFFFFF' 'Regular' 120
Save-Bmp $bmp 'hero.png'

# =============================================================================
# app-1.png — orders dashboard on a phone
# =============================================================================
function New-Phone([int]$w, [int]$h) {
  $res = New-Canvas $w $h $true
  $bmp = $res[0]; $g = $res[1]
  $body = New-Object System.Drawing.Drawing2D.LinearGradientBrush -ArgumentList `
    (New-Object System.Drawing.Rectangle 0, 0, $w, $h), (C '#2A3340'), (C '#0B1017'), 30
  Fill-Round $g 0 0 $w $h 56 $body
  $body.Dispose()
  # screen
  Fill-RoundSolid $g 14 14 ($w - 28) ($h - 28) 46 $INK_950
  # notch
  Fill-RoundSolid $g ([int]($w/2 - 44)) 24 88 24 12 '#05080C'
  return @($bmp, $g)
}

Write-Host "app-1.png"
$w = 900; $h = 1600
$res = New-Phone $w $h
$bmp = $res[0]; $g = $res[1]
$sc = 14
Fill-Linear $g ($w - 28) 420 $INK_800 $INK_950 90
Add-Glow $g 700 300 300 $BRAND 90

Add-Text $g '9:41' 44 44 20 '#FFFFFF' 'Bold'
Add-Text $g 'SILVERLAKE' 44 84 20 '#FFFFFF' 'Bold' 235
Add-Text $g 'Orders' 44 120 15 '#FFFFFF' 'Regular' 130

# KPI tiles
$tiles = @(
  @('128', 'OPEN ORDERS', $BRAND),
  @('42', 'IN TRANSIT', $VOLT),
  @('97%', 'ON TIME', $CYAN)
)
for ($i = 0; $i -lt 3; $i++) {
  $x = 44 + ($i * 272)
  Fill-RoundSolid $g $x 190 250 150 26 '#18202C'
  Fill-RoundSolid $g $x 190 250 6 3 $tiles[$i][2]
  Add-Text $g $tiles[$i][0] ($x + 24) 226 52 '#FFFFFF' 'Bold'
  Add-Text $g $tiles[$i][1] ($x + 24) 298 15 '#FFFFFF' 'Regular' 120
}

# chart card
Fill-RoundSolid $g 44 370 812 420 28 '#141B25'
Add-Text $g 'FULFILMENT / 30 DAYS' 74 400 16 '#FFFFFF' 'Bold' 150
$heights = @(120, 168, 96, 210, 146, 240, 190, 132, 214, 258, 176, 224)
for ($i = 0; $i -lt $heights.Count; $i++) {
  $x = 84 + ($i * 62)
  $col = if ($i % 4 -eq 3) { $BRAND_L } else { $BRAND }
  Fill-RoundSolid $g $x (740 - $heights[$i]) 34 $heights[$i] 8 $col
}
Fill-Solid $g 74 740 760 2 '#FFFFFF' 30

# order rows
$rows = @(
  @('#SL-88214', 'Rotterdam DC', 'On schedule', $CYAN),
  @('#SL-88201', 'Singapore Hub', 'Customs', $AMBER),
  @('#SL-88190', 'Shenzhen Hub', 'Delivered', $CYAN),
  @('#SL-88176', 'Hamburg Bonded', 'Delayed', $BRAND)
)
for ($i = 0; $i -lt $rows.Count; $i++) {
  $y = 820 + ($i * 128)
  Fill-RoundSolid $g 44 $y 812 108 22 '#141B25'
  Fill-RoundSolid $g 68 ($y + 30) 48 48 24 $rows[$i][3]
  Add-Text $g $rows[$i][0] 136 ($y + 24) 22 '#FFFFFF' 'Bold'
  Add-Text $g $rows[$i][1] 136 ($y + 58) 17 '#FFFFFF' 'Regular' 130
  Add-Text $g $rows[$i][2] 660 ($y + 40) 18 $rows[$i][3] 'Bold'
}

# bottom tab bar
Fill-RoundSolid $g 44 1370 812 120 28 '#141B25'
$tabs = @('Orders', 'Stock', 'Track', 'Plan')
for ($i = 0; $i -lt 4; $i++) {
  $x = 80 + ($i * 190)
  Fill-RoundSolid $g $x 1396 44 44 22 $(if ($i -eq 0) { $BRAND } else { '#2A3340' })
  Add-Text $g $tabs[$i] ($x - 18) 1448 15 '#FFFFFF' 'Regular' $(if ($i -eq 0) { 235 } else { 120 })
}
Save-Bmp $bmp 'app-1.png'

# =============================================================================
# app-2.png — supply chain tracking
# =============================================================================
Write-Host "app-2.png"
$w = 900; $h = 1600
$res = New-Phone $w $h
$bmp = $res[0]; $g = $res[1]
Fill-Linear $g ($w - 28) 760 $INK_800 $INK_950 90
Add-Glow $g 200 520 320 $VOLT 80
Add-Glow $g 740 300 300 $BRAND 70

Add-Text $g '9:41' 44 44 20 '#FFFFFF' 'Bold'
Add-Text $g 'TRACKING' 44 84 20 '#FFFFFF' 'Bold' 235
Add-Text $g 'Shipment #SL-88214' 44 122 15 '#FFFFFF' 'Regular' 130

# map area
Fill-RoundSolid $g 44 190 812 700 28 '#111821'
$gridPen = New-Object System.Drawing.Pen -ArgumentList (C '#FFFFFF' 22), 1
for ($x = 80; $x -lt 840; $x += 72) { $g.DrawLine($gridPen, $x, 220, $x, 860) }
for ($y = 230; $y -lt 870; $y += 72) { $g.DrawLine($gridPen, 70, $y, 830, $y) }
$gridPen.Dispose()
$routePen = New-Object System.Drawing.Pen -ArgumentList (C $BRAND 235), 7
$routePen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
$routePen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
$g.DrawLines($routePen, [System.Drawing.Point[]]@(
  (New-Object System.Drawing.Point -ArgumentList 120, 800),
  (New-Object System.Drawing.Point -ArgumentList 330, 660),
  (New-Object System.Drawing.Point -ArgumentList 470, 470),
  (New-Object System.Drawing.Point -ArgumentList 700, 330),
  (New-Object System.Drawing.Point -ArgumentList 790, 250)))
$routePen.Dispose()
$stops = @(@(120,800,'HK'), @(330,660,'SG'), @(470,470,'AE'), @(700,330,'NL'), @(790,250,'DE'))
foreach ($s in $stops) {
  $br = New-Object System.Drawing.SolidBrush -ArgumentList (C '#0B1017')
  $g.FillEllipse($br, ($s[0] - 20), ($s[1] - 20), 40, 40)
  $br.Dispose()
  $br2 = New-Object System.Drawing.SolidBrush -ArgumentList (C $BRAND)
  $g.FillEllipse($br2, ($s[0] - 12), ($s[1] - 12), 24, 24)
  $br2.Dispose()
  Add-TextCenter $g $s[2] $s[0] ($s[1] - 12) 13 '#FFFFFF' 'Bold'
}
Add-Text $g 'SHA TIN' 84 828 15 '#FFFFFF' 'Regular' 150
Add-Text $g 'ROTTERDAM' 640 268 15 '#FFFFFF' 'Regular' 150

# detail card
Fill-RoundSolid $g 44 920 812 430 28 '#141B25'
Add-Text $g 'MILESTONES' 74 950 16 '#FFFFFF' 'Bold' 150
$ms = @(
  @('Container sealed', 'Kwun Tong', '04 Nov', $CYAN),
  @('Vessel departed', 'Singapore', '07 Nov', $CYAN),
  @('Transhipment', 'Rotterdam', '18 Nov', $AMBER),
  @('Customs clearance', 'Rotterdam', 'Pending', $PAPER3)
)
for ($i = 0; $i -lt $ms.Count; $i++) {
  $y = 1000 + ($i * 86)
  $br = New-Object System.Drawing.SolidBrush -ArgumentList (C $ms[$i][3])
  $g.FillEllipse($br, 74, ($y + 8), 16, 16)
  $br.Dispose()
  Add-Text $g $ms[$i][0] 110 $y 21 '#FFFFFF' 'Bold'
  Add-Text $g $ms[$i][1] 110 ($y + 32) 16 '#FFFFFF' 'Regular' 125
  Add-Text $g $ms[$i][2] 660 ($y + 4) 19 $ms[$i][3] 'Bold'
}
Save-Bmp $bmp 'app-2.png'

# =============================================================================
# map.png — Kwun Tong location placeholder
# =============================================================================
Write-Host "map.png"
$w = 1200; $h = 800
$res = New-Canvas $w $h
$bmp = $res[0]; $g = $res[1]
Fill-Solid $g 0 0 $w $h $PAPER2

# blocks
$rnd2 = New-Object System.Random 7
for ($i = 0; $i -lt 90; $i++) {
  $bx = $rnd2.Next(-40, $w - 60)
  $by = $rnd2.Next(-40, $h - 60)
  $bw = $rnd2.Next(60, 220)
  $bh = $rnd2.Next(50, 170)
  $tone = if ($rnd2.Next(0, 3) -eq 0) { '#E3E9EF' } else { '#EAF0F5' }
  Fill-RoundSolid $g $bx $by $bw $bh 10 $tone
}
# park + water
Fill-RoundSolid $g 120 520 300 190 26 '#DCEBDC'
Fill-RoundSolid $g 780 90 340 130 30 '#D6E6F2'
# roads
$roadPen = New-Object System.Drawing.Pen -ArgumentList (C '#FFFFFF' 255), 16
$roadPen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
foreach ($r in @(@(0,300,$w,300), @(0,470,$w,470), @(260,0,260,$h), @(620,0,620,$h), @(900,0,900,$h))) {
  $g.DrawLine($roadPen, $r[0], $r[1], $r[2], $r[3])
}
$roadPen.Dispose()
$minor = New-Object System.Drawing.Pen -ArgumentList (C '#FFFFFF' 255), 8
foreach ($r in @(@(0,150,$w,150), @(0,650,$w,650), @(440,0,440,$h), @(760,0,760,$h))) {
  $g.DrawLine($minor, $r[0], $r[1], $r[2], $r[3])
}
$minor.Dispose()

# marker
$mx = 620; $my = 300
Add-Glow $g $mx $my 150 $BRAND 70
$shadow = New-Object System.Drawing.SolidBrush -ArgumentList (C '#05080C' 40)
$g.FillEllipse($shadow, ($mx - 16), ($my - 6), 32, 14)
$shadow.Dispose()
$pin = New-Object System.Drawing.Drawing2D.GraphicsPath
$pin.AddEllipse(($mx - 30), ($my - 92), 60, 60)
$pin.AddPolygon([System.Drawing.Point[]]@(
  (New-Object System.Drawing.Point -ArgumentList ($mx - 17), ($my - 44)),
  (New-Object System.Drawing.Point -ArgumentList ($mx + 17), ($my - 44)),
  (New-Object System.Drawing.Point -ArgumentList ($mx), ($my - 2))))
$pinBrush = New-Object System.Drawing.SolidBrush -ArgumentList (C $BRAND)
$g.FillPath($pinBrush, $pin)
$pinBrush.Dispose()
$inner = New-Object System.Drawing.SolidBrush -ArgumentList (C '#FFFFFF')
$g.FillEllipse($inner, ($mx - 13), ($my - 75), 26, 26)
$inner.Dispose()

# labels
Fill-RoundSolid $g ($mx + 44) ($my - 96) 336 84 16 '#FFFFFF' 245
Add-Text $g 'SILVERLAKE INDUSTRIAL' ($mx + 64) ($my - 78) 17 '#0A0E14' 'Bold'
Add-Text $g 'Rm 316 3/F 143 WAI YIP ST' ($mx + 64) ($my - 50) 15 $INK_2 'Regular'
Add-Text $g 'Kwun Tong, Hong Kong' 40 730 20 $INK_2 'Bold' 190
Save-Bmp $bmp 'map.png'

# =============================================================================
# news-1..8.png — editorial thumbnails
# =============================================================================
Write-Host "news-1..8.png"
$newsDefs = @(
  @('news-1.png', $BRAND, 'International Trade', 'CORRIDOR'),
  @('news-2.png', $VOLT,  'Supply Chain', 'LOGISTICS'),
  @('news-3.png', $AMBER, 'Product R&D', 'ENGINEERING'),
  @('news-4.png', $BRAND_L, 'Investment', 'CAPITAL'),
  @('news-5.png', $CYAN,  'Technology', 'PLATFORM'),
  @('news-6.png', $INK_700, 'Company', 'PEOPLE'),
  @('news-7.png', '#17B978', 'ESG', 'IMPACT'),
  @('news-8.png', '#7A5CFF', 'Partnership', 'NETWORK')
)
$idx = 0
foreach ($d in $newsDefs) {
  $w = 800; $h = 500
  $res = New-Canvas $w $h
  $bmp = $res[0]; $g = $res[1]
  Fill-Linear $g $w $h $INK_900 $INK_700 40
  Add-Glow $g (500 + ($idx * 17)) 120 300 $d[1] 120
  Add-Glow $g 120 460 240 $d[1] 70

  # diagonal accent bands
  for ($b = 0; $b -lt 5; $b++) {
    $off = 120 + ($b * 110)
    $br = New-Object System.Drawing.SolidBrush -ArgumentList (C $d[1] (18 + ($b * 6)))
    $g.FillPolygon($br, [System.Drawing.Point[]]@(
      (New-Object System.Drawing.Point -ArgumentList $off, $h),
      (New-Object System.Drawing.Point -ArgumentList ($off + 70), $h),
      (New-Object System.Drawing.Point -ArgumentList ($off + 250), 0),
      (New-Object System.Drawing.Point -ArgumentList ($off + 180), 0)))
    $br.Dispose()
  }

  # big translucent mark
  $ringPen = New-Object System.Drawing.Pen -ArgumentList (C '#FFFFFF' 46), 3
  $g.DrawEllipse($ringPen, 470, 90, 280, 280)
  $g.DrawEllipse($ringPen, 520, 140, 180, 180)
  $ringPen.Dispose()

  # label
  Add-Text $g $d[3] 52 52 17 '#FFFFFF' 'Bold' 225
  Add-Text $g $d[2] 52 88 26 '#FFFFFF' 'Bold'
  Fill-RoundSolid $g 52 ($h - 96) 210 8 4 $d[1]
  Add-Text $g ('0' + ($idx + 1)) 52 ($h - 78) 22 '#FFFFFF' 'Bold' 150
  Save-Bmp $bmp $d[0]
  $idx++
}

Write-Host "`nAll placeholder images generated."
