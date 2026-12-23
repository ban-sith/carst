# İstanbul Park tesisleri. Çalıştırma (proje klasöründe):
#   "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup -P tools/istanbul_modelleri.py
# Çıktı: models/istanbul.glb. Kurallar carst_modelleri.py ile aynı: önler -Y'ye bakar (oyunda +z), +Z yukarı.
import os
_src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'carst_modelleri.py'), encoding='utf8').read()
exec(compile(_src[:_src.index('def kart():')], 'yardimci', 'exec'))
reset()
WHT, GRY, DRK, RED, BLU = 't_efe9dc', 't_9aa0ad', 't_2b2f3c', 't_d8232f', 't_2456b8'
Q = lambda o, x0, x1, y0, z0, y1, z1, m: o.quad([(x0, y0, z0), (x1, y0, z0), (x1, y1, z1), (x0, y1, z1)], m)

def rows(o, w, y, z, n, tread, rise):
    """basamaklar: her sırada zemin ve önünde oturan seyirci düzlemi"""
    for i in range(n):
        yy, zz = y + i * tread, z + i * rise
        Q(o, -w / 2, w / 2, yy, zz - rise, yy, zz, GRY); Q(o, -w / 2, w / 2, yy, zz, yy + tread, zz, GRY)
        Q(o, -w / 2, w / 2, yy + tread * .55, zz, yy + tread * .62, zz + 1.02, 'koltuk')
    return y + n * tread, z + (n - 1) * rise

# ana tribün: 20 m'lik parça, 33 m derin, kavisli beyaz çatı
o = Obj('tribun_ana'); W = 20
Q(o, -10, 10, -16.4, 0, -16.4, 2.6, BLU); y, z = rows(o, W, -16.4, 2.6, 13, .86, .44)
o.add(box(W, .5, 2.6), WHT, T(0, y + .2, z + 1.2)); o.quad([(-10, y - .08, z + .5), (10, y - .08, z + .5), (10, y - .08, z + 2.1), (-10, y - .08, z + 2.1)], 'cam_')
y, z = rows(o, W, y + .4, z + 2.9, 17, .84, .56)
o.add(box(W, .6, z + 3), WHT, T(0, y + .3, (z + 3) / 2)); [o.quad([(10, y + .62, h), (-10, y + .62, h), (-10, y + .62, h + 2.4), (10, y + .62, h + 2.4)], 'cam_') for h in (3, 7, 11, 15)]
prof = [(y + 2.2, z + 3.2), (y - 3, z + 6.2), (y - 10, z + 7.8), (y - 18, z + 7.9), (y - 26, z + 6.6), (y - 31, z + 5.0)]
for (a, b), (c, d) in zip(prof, prof[1:]):
    Q(o, -10, 10, a, b, c, d, WHT); Q(o, -10, 10, a, b - .45, c, d - .45, 't_c9c2b4')
Q(o, -10, 10, prof[-1][0], prof[-1][1] - .45, prof[-1][0], prof[-1][1], RED)
o.add(tube([(0, a, b - .8) for a, b in prof], .28, 6, 2), GRY); o.add(tube([(0, y - 1, z), (0, y - 6, z + 6.4)], .3, 6, 0), GRY); o.add(tube([(0, y + .4, z + 2), (0, y + 1.6, z + 12), (0, y - 14, z + 7.9)], .12, 5, 0), DRK); o.done()

# açık tribün: 10 m'lik parça, 20 m derin
o = Obj('tribun'); Q(o, -5, 5, -10, 0, -10, 1.7, BLU); y, z = rows(o, 10, -10, 1.7, 20, .95, .50); Q(o, 5, -5, y, 0, y, z + 1.1, GRY)
for s in (-5, 5): o.quad([(s, -10, 0), (s, y, 0), (s, y, z), (s, -10, 1.7)], GRY)
o.add(box(10, .08, .08), DRK, T(0, y, z + 1.4)); o.done()

# pit binası: 12 m'lik parça, 24 m derin. Garajlar, cam kat, teras
o = Obj('pit'); o.add(box(12, 22, 4.6), WHT, T(0, 1, 2.3))
for x in (-3, 3):
    o.add(box(4.9, .12, 3.4), DRK, T(x, -10.05, 1.75)); [o.add(box(4.7, .06, .07), GRY, T(x, -10.13, h)) for h in (.6, 1.3, 2.0, 2.7)]
    o.add(box(4.9, .1, .3), RED, T(x, -10.12, 3.75))
o.add(box(12, 24, .5), WHT, T(0, 0, 4.85)); o.add(box(12, 19, 3.4), GRY, T(0, 2, 6.8)); o.quad([(-6, -7.55, 5.3), (6, -7.55, 5.3), (6, -7.55, 8.4), (-6, -7.55, 8.4)], 'cam_'); o.quad([(6, 11.55, .5), (-6, 11.55, .5), (-6, 11.55, 8.4), (6, 11.55, 8.4)], 'cam_')
o.add(box(12, 25, .45), WHT, T(0, -.5, 8.75)); [o.add(cyl(.12, .12, 3.6, 6), GRY, T(x, -11, 6.9)) for x in (-6, 0, 6)]; o.add(box(12, .06, .5), 'cam_', T(0, -11.9, 5.5))
o.add(box(12, 15, 3), WHT, T(0, 3, 10.4)); o.quad([(-6, -4.55, 9.2), (6, -4.55, 9.2), (6, -4.55, 11.6), (-6, -4.55, 11.6)], 'cam_'); o.add(box(12, 18, .4), RED, T(0, 1.8, 12.1)); o.done()

# pistin iki ucundaki yuvarlak VIP kulesi
o = Obj('kule_vip'); o.add(cyl(3.2, 3.2, 30, 16), WHT, T(0, 0, 15))
for k, (h, r) in enumerate(((6, 7), (10, 8), (14, 9), (18, 9.6), (22, 9.6))):
    o.add(lathe([(r - .5, h), (r - .5, h + 3.2)], 28, 'Z'), 'cam_'); o.add(lathe([(r - .7, h - .5), (r, h - .45), (r, h - .05), (r - .7, h)], 28, 'Z'), WHT)
o.add(lathe([(9.2, 25.2), (10.6, 25.5), (10.6, 26), (3, 27.2)], 28, 'Z'), WHT); o.add(lathe([(10.62, 25.55), (10.62, 25.95)], 28, 'Z'), RED); o.add(cyl(.15, .05, 9, 6), GRY, T(0, 0, 33)); o.done()

# ağaçlar: fıstık çamı, meşe, selvi, çalı
def tree(name, trunk, blobs):
    o = Obj(name, 180); o.add(tube(trunk, lambda t: .26 - .12 * t, 5, 1), 't_6b4630')
    for i, (x, y, z, r, sc, m) in enumerate(blobs): o.add(ico(r, 1, .28, i + len(name), sc), m, T(x, y, z))
    o.done()
tree('cam', [(0, 0, -.5), (.2, .1, 3), (0, .2, 6)], [(0, .1, 6.7, 3.1, (1, 1, .42), 't_3f7a35'), (1.3, -.6, 6.2, 2.0, (1, 1, .42), 't_2f6632'), (-1.4, .9, 6.3, 1.9, (1, 1, .42), 't_4c8a3c')])
tree('mese', [(0, 0, -.5), (0, .1, 1.5), (.1, 0, 3)], [(0, 0, 3.9, 2.2, (1, 1, .92), 't_4f8f37'), (1.3, .5, 3.2, 1.5, (1, 1, .9), 't_3f7a35'), (-1.1, -.7, 3.3, 1.6, (1, 1, .9), 't_6aa33f')])
tree('selvi', [(0, 0, -.5), (0, 0, .5), (0, 0, 1)], [(0, 0, 4.4, 1.15, (1, 1, 3.7), 't_2b5a34')])
tree('cali', [(0, 0, -.3), (0, 0, 0), (0, 0, .2)], [(0, 0, .5, 1.0, (1.3, 1, .75), 't_5f9440')])

# başlangıç takı: kafes kiriş
o = Obj('tak')
for s in (-1, 1):
    for dx, dy in ((-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5)): o.add(cyl(.09, .09, 7.4, 6), WHT, T(dx, s * 11 + dy, 3.7))
    for k in range(6): o.add(tube([(-.5, s * 11 - .5, k * 1.2), (-.5, s * 11 + .5, k * 1.2 + 1.2)], .045, 4, 0), GRY); o.add(tube([(.5, s * 11 + .5, k * 1.2), (.5, s * 11 - .5, k * 1.2 + 1.2)], .045, 4, 0), GRY)
    o.add(box(1.6, 1.6, .4), GRY, T(0, s * 11, .1))
for dx, dz in ((-.5, 7), (.5, 7), (.5, 8.9), (-.5, 8.9)): o.add(box(.16, 23, .16), WHT, T(dx, 0, dz))
for k in range(12):
    a, b = -11 + k * 1.9, -11 + (k + 1) * 1.9
    for dx in (-.5, .5): o.add(tube([(dx, a, 7 if k % 2 else 8.9), (dx, b, 8.9 if k % 2 else 7)], .06, 4, 0), GRY)
o.done()

# hakem kulübesi, dev ekran, otopark arabası, takım tırı
o = Obj('hakem'); o.add(box(2.4, 2, 2.1), 't_e8701c', T(0, 0, 1.75)); o.add(box(2.45, .1, .9), DRK, T(0, -1, 2.0)); o.add(box(3, 2.7, .16), WHT, T(0, -.1, 2.9)); [o.add(box(.14, .14, .9), GRY, T(x, y, .3)) for x in (-1, 1) for y in (-.8, .8)]; o.done()
o = Obj('ekran'); o.add(box(11, .7, 6.4), DRK, T(0, .4, 7.4)); o.quad([(-5.2, .02, 4.5), (5.2, .02, 4.5), (5.2, .02, 10.3), (-5.2, .02, 10.3)], 'screen'); [o.add(box(.4, .4, 5), GRY, T(x, .5, 2)) for x in (-4, 4)]; o.done()
o = Obj('araba'); o.add(box(4.2, 1.75, .72, .16, 1), 'ni2', T(0, 0, .66)); o.add(box(2.1, 1.5, .55, .16, 1), DRK, T(-.15, 0, 1.2)); o.add(box(1.9, 1.42, .1), 'ni2', T(-.15, 0, 1.47)); [o.add(cyl(.32, .32, .2, 8), 't_15171f', T(x, y, .32) @ R(90, 'X')) for x in (-1.3, 1.3) for y in (-.8, .8)]; o.done()
o = Obj('tir'); o.add(box(11, 2.5, 2.9, .06, 1), 'ni2', T(-1.2, 0, 2.35)); o.add(box(2.3, 2.4, 2.7, .3, 1), WHT, T(5.7, 0, 1.9)); o.add(box(.1, 2, .9), DRK, T(6.83, 0, 2.4)); [o.add(cyl(.5, .5, .35, 10), 't_15171f', T(x, y, .5) @ R(90, 'X')) for x in (-5.4, -4.2, 4, 5.8) for y in (-1.05, 1.05)]; o.done()
o = Obj('bayrak'); o.add(cyl(.09, .05, 12, 6), WHT, T(0, 0, 6))
for k in range(8): o.quad([(k * .5, 0, 9.2), (k * .5 + .5, 0, 9.2), (k * .5 + .5, 0, 11.87), (k * .5, 0, 11.87)], 'bez')
o.done()
export('istanbul.glb')
