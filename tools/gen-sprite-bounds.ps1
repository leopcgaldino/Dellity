$ErrorActionPreference = 'Stop'
$root = (Get-Location).Path
Add-Type -AssemblyName System.Drawing
$t = Get-Content index.html -Raw
$entries = @{}
function AddFull($file) {
  $f = $file -replace '\?.*$', ''
  $full = Join-Path $root ($f -replace '/', '\')
  if (-not (Test-Path $full)) { return }
  $i = [System.Drawing.Image]::FromFile($full); $w = $i.Width; $h = $i.Height; $i.Dispose()
  $key = $f -replace '\\', '/'
  if (-not $entries.ContainsKey($key)) { $entries[$key] = @{ cw = $w; ch = $h; cols = 1 } }
}
function AddEntry($file, $cw, $ch, $cols) {
  $f = $file -replace '\?.*$', ''
  if (-not (Test-Path (Join-Path $root $f))) { return }
  $key = $f -replace '\\', '/'
  if ($entries.ContainsKey($key)) { return }
  $entries[$key] = @{ cw = [int]$cw; ch = [int]$ch; cols = [int]$cols }
}
# heroes
foreach ($m in [regex]::Matches($t, "src:\s*'([^']*?\.png[^']*)'[\s\S]{0,400}?fw:\s*(\d+),\s*fh:\s*(\d+),\s*cols:\s*(\d+)")) {
  AddEntry $m.Groups[1].Value $m.Groups[2].Value $m.Groups[3].Value $m.Groups[4].Value
}
# bosses
foreach ($m in [regex]::Matches($t, "src:\s*'([^']*?\.png[^']*)'[\s\S]{0,300}?cols:\s*(\d+),\s*cw:\s*(\d+),\s*ch:\s*(\d+)")) {
  AddEntry $m.Groups[1].Value $m.Groups[3].Value $m.Groups[4].Value $m.Groups[2].Value
}
AddEntry 'boss_demon_attack.png' 176 176 9
# fungal
foreach ($f in Get-ChildItem fungal_*.png) { AddEntry $f.Name 160 160 9 }
# skeleton / demon / forest strips: cols derived from width (pass 0 to derive)
foreach ($f in Get-ChildItem monsters -File -Filter 'skeleton_*.png') { AddEntry ("monsters/" + $f.Name) 96 64 0 }
foreach ($f in Get-ChildItem monsters -File -Filter 'demon_*.png') { if ($f.Name -ne 'demon_projectile.png') { AddEntry ("monsters/" + $f.Name) 81 71 0 } }
$forestCells = @{
  'sacred-forest-boar' = 160; 'corrupted-forest-boar' = 160; 'corrupted-forest-wolf' = 160;
  'sacred-forest-bear' = 146; 'corrupted-forest-bear' = 146;
  'sacred-forest-treant' = 135; 'fungal-tree-horror' = 135
}
foreach ($dir in Get-ChildItem monsters/forest -Directory) {
  $cell = $forestCells[$dir.Name]
  if (-not $cell) { continue }
  foreach ($f in Get-ChildItem $dir.FullName -File -Filter *.png) {
    AddEntry ("monsters/forest/" + $dir.Name + "/" + $f.Name) $cell $cell 0
  }
}
# crypt / cavern (cada pasta tem célula própria)
$cryptCells = @{
  'skeleton-guard' = 146; 'skeleton-sentinel' = 146; 'wandering-zombie' = 146;
  'corpse-walker' = 146; 'goblin-scout' = 160; 'cavern-spider' = 160; 'stonehide-ogre' = 146
}
foreach ($dir in Get-ChildItem monsters/crypt -Directory) {
  $cell = $cryptCells[$dir.Name]
  if (-not $cell) { continue }
  foreach ($f in Get-ChildItem $dir.FullName -File -Filter *.png) {
    AddEntry ("monsters/crypt/" + $dir.Name + "/" + $f.Name) $cell $cell 0
  }
}
# OBS: a Sentinela é .webp e o System.Drawing não lê WebP; ela fica sem bounds.
# void minions
$voidCols = @{ 'idle' = 4; 'flying' = 4; 'attack' = 8; 'death' = 7 }
foreach ($k in $voidCols.Keys) { AddEntry ("monsters/void/void_demon_$k.png") 81 71 $voidCols[$k] }
# vfx defs
AddEntry 'vfx_cyber.png' 156 127 16
AddEntry 'vfx_santuario.png' 181 181 16
AddEntry 'vfx_huntress.png' 256 256 20
AddEntry 'vfx_magister.png' 256 256 24
AddEntry 'vfx_drone.png' 256 256 16
AddEntry 'vfx_crimson.png' 256 256 30
AddEntry 'vfx_hierofante.png' 256 256 35
AddEntry 'vfx_silverveil.png' 256 256 24
AddEntry 'vfx_orc.png' 256 256 24
AddEntry 'vfx_guardian.png' 256 256 24
AddEntry 'vfx_guardian_bolt.png' 96 96 16
AddEntry 'vfx_sanctum_beam.png' 256 96 16
AddEntry 'vfx_void.png' 256 256 6
AddEntry 'dragon_portal.png' 504 284 4
AddEntry 'pe_gigante.png' 336 378 4
AddEntry 'serafim.png' 145 145 16
AddEntry 'goat.png' 30 27 16
foreach ($f in Get-ChildItem vfx/spawn-rift -File -Filter *.png) { AddEntry ("vfx/spawn-rift/" + $f.Name) 256 256 1 }
# frost art
foreach ($n in 'vfx_glacial_stomp.png','vfx_crystal_aegis.png','vfx_winter_command.png','vfx_crown_winter.png','vfx_wolf_oath_shield.png','vfx_frost_wolf.png','vfx_absolute_zero.png') { AddEntry $n 256 256 8 }
# hazards (drawHazardArt uses 8 columns)
$hz = @(
  @('vfx/hazards/meteor-shadow.png',64,44), @('vfx/hazards/meteor-strike.png',96,96),
  @('vfx/hazards/aoe-circle-warn.png',96,64), @('vfx/hazards/lightning-strike.png',96,128),
  @('vfx/hazards/ground-crack-warn.png',84,56), @('vfx/hazards/earth-spike.png',128,64),
  @('vfx/hazards/rune-trap.png',64,48), @('vfx/hazards/fire-pillar.png',64,112),
  @('vfx/hazards/ground-flames.png',64,40)
)
foreach ($a in $hz) { AddEntry $a[0] $a[1] $a[2] 8 }
# obelisk
AddEntry 'obelisk/obelisk.png' 200 400 13
# assets avulsos: tamanho para o contador de payload (bounds nao usados no draw)
foreach ($f in Get-ChildItem sul_*.png) { AddFull $f.Name }
foreach ($f in 'lodge.png','barracks.png','forge_red.png','skull/peek_a.png','skull/peek_b.png','demon/demon_0.png','demon/demon_1.png','demon/demon_2.png','demon/demon_3.png','monsters/demon_projectile.png') { AddFull $f }

Add-Type -AssemblyName System.Drawing
$cs = @'
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
using System.Text;
public static class BBoxScan {
  public static string Scan(string path, int cw, int ch, int cols) {
    using (var bmp = new Bitmap(path)) {
      int w = bmp.Width, h = bmp.Height;
      if (cols <= 0) cols = Math.Max(1, w / cw);
      int rows = Math.Max(1, h / ch);
      var rect = new Rectangle(0, 0, w, h);
      var data = bmp.LockBits(rect, ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
      int stride = data.Stride;
      byte[] buf = new byte[Math.Abs(stride) * h];
      Marshal.Copy(data.Scan0, buf, 0, buf.Length);
      bmp.UnlockBits(data);
      var sb = new StringBuilder();
      sb.Append('[');
      bool first = true;
      for (int r = 0; r < rows; r++) {
        for (int c = 0; c < cols; c++) {
          int x0 = c * cw, y0 = r * ch;
          int x1 = Math.Min(w, x0 + cw), y1 = Math.Min(h, y0 + ch);
          int minx = int.MaxValue, miny = int.MaxValue, maxx = -1, maxy = -1;
          for (int y = y0; y < y1; y++) {
            int row = y * stride;
            for (int x = x0; x < x1; x++) {
              byte a = buf[row + x * 4 + 3];
              if (a > 20) {
                if (x < minx) minx = x;
                if (x > maxx) maxx = x;
                if (y < miny) miny = y;
                if (y > maxy) maxy = y;
              }
            }
          }
          if (!first) sb.Append(',');
          first = false;
          if (maxx < 0) sb.Append("0,0,0,0");
          else sb.Append(minx - x0).Append(',').Append(miny - y0).Append(',')
                  .Append(maxx - minx + 1).Append(',').Append(maxy - miny + 1);
        }
      }
      sb.Append(']');
      return sb.ToString();
    }
  }
}
'@
Add-Type -TypeDefinition $cs -ReferencedAssemblies System.Drawing

$out = New-Object System.Text.StringBuilder
[void]$out.AppendLine('/* Gerado por tools/gen-sprite-bounds.ps1. Bounding boxes de pixels opacos por quadro/celula.')
[void]$out.AppendLine('   Nao editar a mao: rode o gerador quando a arte mudar. */')
[void]$out.AppendLine('const SPRITE_BOUNDS = {')
$keys = $entries.Keys | Sort-Object
$bytes = @{}
foreach ($k in $keys) {
  $full = Join-Path $root ($k -replace '/', '\')
  if (-not (Test-Path $full)) { continue }
  $e = $entries[$k]
  $b = [BBoxScan]::Scan($full, $e.cw, $e.ch, $e.cols)
  $len = (Get-Item $full).Length
  [void]$out.AppendLine(('  "{0}":{{"cw":{1},"ch":{2},"cols":{3},"b":{4}}},' -f $k, $e.cw, $e.ch, $e.cols, $b))
  $bytes[$k] = $len
}
[void]$out.AppendLine('};')
[void]$out.AppendLine('const ASSET_BYTES = {')
foreach ($k in $bytes.Keys | Sort-Object) { [void]$out.AppendLine(('  "{0}":{1},' -f $k, $bytes[$k])) }
[void]$out.AppendLine('};')
[IO.File]::WriteAllText((Join-Path $root 'sprite-bounds.js'), $out.ToString(), (New-Object System.Text.UTF8Encoding($false)))
"entries: $($bytes.Count), bytes: $((Get-Item sprite-bounds.js).Length)"
