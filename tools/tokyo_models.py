# Carst - Tokyo çevre modelleri (Blender ile üretilir)
#
# Çalıştırma (proje klasöründe):
#   "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup -P tools/tokyo_models.py
# Çıktı: models/tokyo.glb
#
# Kurallar (oyun tarafı bunlara güvenir, bkz. js/scene3d.js "Tokyo"):
#   - Her model bir boş nesnedir; parçaları onun çocuklarıdır.
#   - Malzeme adı "t_RRGGBB" ise cel boya, "n_RRGGBB" ise ışıyan neon, "n_tint" ise rengi oyunda verilen neon.
#   - Adı "_ink" ile biten parçalara oyunda mürekkep çizgisi eklenir.
#   - Ön yüz Blender'da -Y'ye bakar (oyunda +Z olur). Ölçü birimi oyun birimiyle aynıdır (yaklaşık metre).
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix, Euler

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'models', 'tokyo.glb')

bpy.ops.wm.read_factory_settings(use_empty=True)
MATS = {}


def mat(name):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    hexv = name.split('_')[1] if name.split('_')[1] != 'tint' else 'ffffff'
    if len(hexv) != 6:
        hexv = 'ffffff'
    r, g, b = [int(hexv[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    lin = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    if bsdf:
        bsdf.inputs['Base Color'].default_value = (lin(r), lin(g), lin(b), 1)
        bsdf.inputs['Roughness'].default_value = 1.0
    MATS[name] = m
    return m


def cube(size, bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, profile=0.5, affect='EDGES')
    return bm


def cone(r1, r2, depth, seg=10):
    bm = bmesh.new()
    try:
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r1, radius2=r2, depth=depth)
    except TypeError:
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, diameter1=r1, diameter2=r2, depth=depth)
    return bm


def sphere(r, u=10, v=7):
    bm = bmesh.new()
    try:
        bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=r)
    except TypeError:
        bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, diameter=r)
    return bm


def tube(points, radius, sides=5, closed=False):
    """XZ düzlemindeki (y sabit) bir yol boyunca ince boru."""
    pts = [Vector(p) for p in points]
    n = len(pts)
    bm = bmesh.new()
    rings = []
    yax = Vector((0, 1, 0))
    for i, p in enumerate(pts):
        a = pts[(i - 1) % n] if (closed or i > 0) else p
        b = pts[(i + 1) % n] if (closed or i < n - 1) else p
        t = (b - a)
        if t.length < 1e-9:
            t = Vector((1, 0, 0))
        t.normalize()
        side = t.cross(yax)
        # köşelerde kalınlık korunsun
        k = 1.0
        if (closed or 0 < i < n - 1):
            t1 = (p - a).normalized() if (p - a).length > 1e-9 else t
            t2 = (b - p).normalized() if (b - p).length > 1e-9 else t
            k = 1.0 / max(0.55, math.sqrt(max(0.0, (1 + t1.dot(t2)) / 2)))
        ring = []
        for s in range(sides):
            ang = 2 * math.pi * s / sides
            ring.append(bm.verts.new(p + yax * (math.cos(ang) * radius) + side * (math.sin(ang) * radius * k)))
        rings.append(ring)
    last = n if closed else n - 1
    for i in range(last):
        r0, r1 = rings[i], rings[(i + 1) % n]
        for s in range(sides):
            s2 = (s + 1) % sides
            bm.faces.new((r0[s], r0[s2], r1[s2], r1[s]))
    if not closed:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def strip(points, width, closed=True, cx=0.0, cz=0.0):
    """XZ düzleminde, öne (-Y) bakan düz şerit: yolun içe doğru 'width' kadar daraltılmış kopyasıyla arası doldurulur."""
    pts = [Vector(p) for p in points]
    n = len(pts)
    c = Vector((cx, pts[0].y, cz))
    bm = bmesh.new()
    outer = [bm.verts.new(p) for p in pts]
    inner = [bm.verts.new(p + (c - p).normalized() * width) for p in pts]
    for i in range(n if closed else n - 1):
        j = (i + 1) % n
        bm.faces.new((outer[i], outer[j], inner[j], inner[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def arc(cx, cz, rx, rz, a0, a1, seg, y=0.0):
    return [(cx + math.cos(math.radians(a0 + (a1 - a0) * i / seg)) * rx, y, cz + math.sin(math.radians(a0 + (a1 - a0) * i / seg)) * rz) for i in range(seg + 1)]


def rrect(w, h, r, y=0.0, seg=3, cx=0.0, cz=0.0):
    """Köşeleri yuvarlak dikdörtgen (kapalı yol)."""
    p = []
    for (sx, sz, a0) in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        p += arc(cx + sx * (w / 2 - r), cz + sz * (h / 2 - r), r, r, a0, a0 + 90, seg, y)
    return p


def line(pts, y=0.0):
    return [(x, y, z) for (x, z) in pts]


class Model:
    def __init__(self, name):
        self.name = name
        self.parts = []          # (bmesh, malzeme, mürekkep, yumuşak)
        self.bulk = {}           # (malzeme, yumuşak) -> bmesh: çizgisiz küçük parçalar tek nesnede toplanır

    def add(self, bm, material, loc=(0, 0, 0), rot=(0, 0, 0), ink=False, smooth=False, scale=None, two_sided=False):
        if two_sided:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        M = Matrix.Translation(Vector(loc)) @ Euler(rot).to_matrix().to_4x4()
        if scale:
            M = M @ Matrix.Diagonal(Vector((*scale, 1)))
        bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
        if ink:
            self.parts.append((bm, material, True, smooth))
            return
        key = (material, smooth)
        if key not in self.bulk:
            self.bulk[key] = bmesh.new()
        tmp = bpy.data.meshes.new('tmp')
        bm.to_mesh(tmp)
        bm.free()
        self.bulk[key].from_mesh(tmp)
        bpy.data.meshes.remove(tmp)

    def beam(self, a, b, th, material, ink=False):
        """İki nokta arasında kare kesitli çubuk."""
        a, b = Vector(a), Vector(b)
        d = b - a
        bm = cube((th, th, d.length))
        rot = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4()
        bmesh.ops.transform(bm, matrix=Matrix.Translation((a + b) / 2) @ rot, verts=bm.verts)
        self.add(bm, material, ink=ink)

    def build(self):
        root = bpy.data.objects.new(self.name, None)
        bpy.context.scene.collection.objects.link(root)
        items = self.parts + [(bm, m, False, s) for (m, s), bm in self.bulk.items()]
        tris = 0
        for i, (bm, material, ink, smooth) in enumerate(items):
            bmesh.ops.triangulate(bm, faces=bm.faces)
            me = bpy.data.meshes.new('%s.%d' % (self.name, i))
            bm.to_mesh(me)
            bm.free()
            me.materials.append(mat(material))
            for poly in me.polygons:
                poly.use_smooth = smooth
            tris += len(me.polygons)
            ob = bpy.data.objects.new('%s.%d%s' % (self.name, i, '_ink' if ink else ''), me)
            ob.parent = root
            bpy.context.scene.collection.objects.link(ob)
        print('  %-12s %2d parça %5d üçgen' % (self.name, len(items), tris))
        return tris


FRAME = 't_221a3a'      # tabela gövdesi (koyu)
METAL = 't_8a8fb5'
TINT = 'n_tint'
TOTAL = 0

# ---------------------------------------------------------------- tabela gövdeleri
T = 0.36                # tabela kalınlığı


def blade(name, w, h):
    """Duvardan dışarı uzanan dikey tabela. Köken: duvardaki bağlantı, alt kenar. Tabela +X'e uzanır, iki yüzü de yazılıdır."""
    m = Model(name)
    m.add(cube((w, T, h), 0.06), FRAME, (0.45 + w / 2, 0, h / 2), ink=True)
    for z in (h * 0.14, h * 0.86):
        m.add(cube((0.5, 0.1, 0.1)), METAL, (0.22, 0, z))
    m.add(cube((0.06, 0.5, h * 0.84)), METAL, (0.03, 0, h / 2))
    for y in (-(T / 2 + 0.02), T / 2 + 0.02):
        m.add(strip(rrect(w - 0.12, h - 0.12, 0.2, y, 2, 0.45 + w / 2, h / 2), 0.09, True, 0.45 + w / 2, h / 2), TINT, two_sided=(y > 0))
    return m.build()


def board(name, w, h):
    """Yatay ışıklı kutu. Köken: arka yüzün ortası (duvar ya da direk). Ön yüz -Y'ye bakar."""
    m = Model(name)
    yc = -(0.15 + T / 2)
    m.add(cube((w, T, h), 0.06), FRAME, (0, yc, 0), ink=True)
    for x in (-w * 0.3, w * 0.3):
        m.add(cube((0.1, 0.2, 0.1)), METAL, (x, -0.08, 0))
    m.add(strip(rrect(w - 0.12, h - 0.12, 0.2, yc - T / 2 - 0.02, 2), 0.09), TINT)
    return m.build()


def round_sign(name, r):
    """Yuvarlak ışıklı tabela. Köken: arka yüzün ortası."""
    m = Model(name)
    yc = -(0.15 + T / 2)
    m.add(cone(r, r, T, 20), FRAME, (0, yc, 0), (math.pi / 2, 0, 0), ink=True, smooth=False)
    m.add(cube((0.12, 0.2, 0.12)), METAL, (0, -0.08, 0))
    m.add(strip(arc(0, 0, r - 0.05, r - 0.05, 0, 360, 20, yc - T / 2 - 0.02)[:-1], 0.1), TINT)
    return m.build()


def billboard(name, w, h):
    """Çatı reklam panosu. Köken: çatıya değdiği yerin ortası."""
    m = Model(name)
    z0 = 2.2
    m.add(cube((w, 0.4, h), 0.08), FRAME, (0, 0, z0 + h / 2), ink=True)
    for x in (-w / 3, 0, w / 3):
        m.beam((x, 0.35, 0), (x, 0.35, z0 + h * 0.8), 0.22, METAL)
        m.beam((x, 1.7, 0), (x, 0.35, z0 + h * 0.45), 0.16, METAL)
    m.beam((-w / 3, 0.35, z0 * 0.5), (w / 3, 0.35, z0 * 0.5), 0.14, METAL)
    m.add(cube((w, 0.7, 0.08)), METAL, (0, -0.5, z0 - 0.06))
    for i in range(4):
        x = -w / 2 + w * (i + 0.5) / 4
        m.beam((x, -0.2, z0 + h + 0.05), (x, -1.0, z0 + h + 0.3), 0.07, METAL)
        m.add(cube((0.34, 0.2, 0.14)), 'n_fff2c0', (x, -1.05, z0 + h + 0.28))
    return m.build()


# ---------------------------------------------------------------- neon şekiller
def picto(name, w, h, strokes, strokes2=()):
    """Koyu bir levha üstünde neon borudan şekil. Köken: levhanın arka yüzünün ortası."""
    m = Model(name)
    m.add(cube((w, 0.14, h), 0.05), FRAME, (0, -0.22, 0), ink=True)
    for x in (-w * 0.3, w * 0.3):
        m.add(cube((0.1, 0.16, 0.1)), METAL, (x, -0.08, 0))
    y = -0.38
    for (pts, closed) in strokes:
        m.add(tube([(p[0], y, p[1]) for p in pts], 0.06, 3, closed), TINT, smooth=True)
    for (pts, closed) in strokes2:
        m.add(tube([(p[0], y, p[1]) for p in pts], 0.06, 3, closed), 'n_tint2', smooth=True)
    return m.build()


def A(cx, cz, rx, rz, a0, a1, seg=10):
    return [(p[0], p[2]) for p in arc(cx, cz, rx, rz, a0, a1, seg)]


def wave(x, z0, z1, amp, n=10):
    return [(x + math.sin(i / n * math.pi * 2) * amp, z0 + (z1 - z0) * i / n) for i in range(n + 1)]


def pictos():
    t = 0
    # ramen kasesi: kase, ağız çizgisi, buhar, çubuklar
    t += picto('p_ramen', 3.0, 3.0,
               [(A(0, -0.1, 1.05, 0.95, 180, 360, 12), False), ([(-1.15, -0.1), (1.15, -0.1)], False), ([(-0.4, -1.05), (0.4, -1.05)], False)],
               [(wave(-0.45, 0.2, 1.1, 0.12), False), (wave(0.05, 0.3, 1.2, 0.12), False), (wave(0.55, 0.2, 1.1, 0.12), False), ([(0.5, -0.1), (1.25, 0.95)], False), ([(0.72, -0.1), (1.38, 0.82)], False)])
    # şans kedisi (maneki-neko): kafa, kulaklar, gözler, bıyık, kalkık pati
    head = A(0, 0.1, 0.95, 0.85, 200, 340, 8)
    t += picto('p_neko', 3.0, 3.2,
               [([(-0.9, -0.2), (-1.0, 0.75), (-0.92, 1.25), (-0.4, 0.88)] + A(0, 0.55, 0.42, 0.34, 150, 30, 5) + [(0.4, 0.88), (0.92, 1.25), (1.0, 0.75), (0.9, -0.2)] + list(reversed(head)), True),
                (A(0, -0.95, 0.75, 0.5, 200, 340, 8), False), ([(-0.72, -0.75), (-0.72, -0.4)], False)],
               [(A(-0.38, 0.28, 0.17, 0.14, 20, 160, 5), False), (A(0.38, 0.28, 0.17, 0.14, 20, 160, 5), False), ([(-0.1, -0.02), (0, -0.12), (0.1, -0.02)], False),
                ([(0.72, -0.75), (0.9, -0.35), (1.15, -0.3), (1.2, -0.02), (0.98, 0.02)], False)])
    # balık (taiyaki): gövde, kuyruk, göz, solungaç
    t += picto('p_fish', 3.6, 2.2,
               [(A(-0.25, 0, 1.15, 0.68, 25, 335, 16) + [(1.55, 0.6), (1.4, 0), (1.55, -0.6)], True)],
               [(A(-0.85, 0.15, 0.1, 0.1, 0, 360, 6)[:-1], True), (A(-0.2, 0, 0.3, 0.42, -70, 70, 5), False), (A(0.2, 0, 0.3, 0.4, -70, 70, 5), False)])
    # bira bardağı: bardak, kulp, köpük
    foam = A(-0.62, 0.72, 0.24, 0.2, 180, 20, 4) + A(-0.2, 0.8, 0.24, 0.22, 170, 10, 4) + A(0.22, 0.78, 0.24, 0.22, 170, 10, 4) + A(0.58, 0.72, 0.22, 0.2, 160, 0, 4)
    t += picto('p_mug', 2.6, 3.0,
               [([(-0.82, 0.62), (-0.74, -1.05), (0.74, -1.05), (0.8, 0.62)], False), (A(0.8, -0.2, 0.5, 0.52, 80, -80, 8), False), ([(-0.3, 0.3), (-0.3, -0.7)], False), ([(0.2, 0.3), (0.2, -0.7)], False)],
               [(foam, False)])
    # ok: aşağıyı gösteren kıvrık ok
    t += picto('p_arrow', 2.4, 3.2,
               [([(-0.7, 1.25), (0.35, 1.25), (0.35, -0.2), (0.85, -0.2), (0, -1.3), (-0.85, -0.2), (-0.35, -0.2), (-0.35, 0.55), (-0.7, 0.55)], True)],
               [([(-0.95, 1.5), (0.6, 1.5)], False)])
    # sakura çiçeği: beş yaprak ve ortası
    petals = []
    for k in range(5):
        a = 90 + k * 72
        for j in range(7):
            aa = math.radians(a - 30 + j * 10)
            rr = 1.05 if j != 3 else 0.86           # yaprağın ucundaki çentik
            petals.append((math.cos(aa) * rr, math.sin(aa) * rr))
        petals.append((math.cos(math.radians(a + 36)) * 0.4, math.sin(math.radians(a + 36)) * 0.4))
    t += picto('p_sakura', 2.8, 2.8, [(petals, True)], [(A(0, 0, 0.2, 0.2, 0, 360, 8)[:-1], True)])
    # Fuji dağı ve güneş
    t += picto('p_fuji', 3.8, 2.6,
               [([(-1.65, -0.95), (-0.5, 0.55), (-0.28, 0.7), (0.28, 0.7), (0.5, 0.55), (1.65, -0.95)], False), ([(-0.62, 0.38), (-0.3, 0.12), (0, 0.4), (0.3, 0.12), (0.62, 0.38)], False), ([(-1.75, -1.0), (1.75, -1.0)], False)],
               [(A(1.15, 0.72, 0.34, 0.34, 0, 360, 10)[:-1], True)])
    # yıldız
    star = [(math.cos(math.radians(90 + k * 36)) * (1.1 if k % 2 == 0 else 0.46), math.sin(math.radians(90 + k * 36)) * (1.1 if k % 2 == 0 else 0.46)) for k in range(10)]
    t += picto('p_star', 2.7, 2.7, [(star, True)], [(A(0, 0, 0.16, 0.16, 0, 360, 6)[:-1], True)])
    return t


# ---------------------------------------------------------------- torii kapısı
def torii(name, span):
    m = Model(name)
    RED, BLK, GOLD = 't_ff3b1f', 't_1a1428', 't_ffd23f'
    hx = span / 2
    for sx in (-1, 1):
        m.add(cone(0.5, 0.42, 8.2, 10), RED, (sx * hx, 0, 4.1), ink=True, smooth=True)
        m.add(cone(0.66, 0.6, 0.7, 10), BLK, (sx * hx, 0, 0.35), smooth=True)
        m.add(cone(0.5, 0.5, 0.25, 10), BLK, (sx * hx, 0, 8.05), smooth=True)
        m.add(cube((0.5, 0.95, 0.22)), RED, (sx * (hx - 0.05), 0, 6.75))
        # yukarı kıvrılan uçlar
        m.add(cube((2.3, 0.84, 0.5)), BLK, (sx * (hx + 1.9), 0, 9.06), (0, -sx * 0.16, 0), ink=True)
        m.add(cube((2.0, 0.62, 0.5)), RED, (sx * (hx + 1.55), 0, 8.5), (0, -sx * 0.12, 0))
    m.add(cube((span + 2.4, 0.45, 0.6)), RED, (0, 0, 6.4), ink=True)
    m.add(cube((span + 1.4, 0.6, 0.55)), RED, (0, 0, 8.36), ink=True)
    m.add(cube((span + 1.8, 0.82, 0.5)), BLK, (0, 0, 8.9), ink=True)
    m.add(cube((1.3, 0.3, 1.5)), BLK, (0, 0, 7.4), ink=True)
    m.add(cube((1.0, 0.36, 1.2)), GOLD, (0, 0, 7.4))
    return m.build()


# ---------------------------------------------------------------- sokak tezgâhı (yatai)
def stall(name):
    m = Model(name)
    WOOD, WOOD2, TOP, WALL, ROOF, CLOTH = 't_7a4a2e', 't_9a6238', 't_c98a4e', 't_3a2a4a', 't_2e4a5a', 't_2b3a8f'
    m.add(cube((4.6, 3.0, 0.15)), 't_5a3a2a', (0, 0, 0.075))
    for sx in (-1, 1):
        for sy in (-1, 1):
            m.add(cube((0.18, 0.18, 2.9)), WOOD, (sx * 2.2, sy * 1.4, 1.45))
        m.add(cube((0.1, 2.8, 2.7)), WALL, (sx * 2.24, 0, 1.5))
    m.add(cube((4.5, 0.1, 2.75)), WALL, (0, 1.44, 1.5))
    m.add(cube((4.2, 0.6, 1.0)), WOOD2, (0, -0.9, 0.65), ink=True)
    m.add(cube((4.4, 0.78, 0.08)), TOP, (0, -0.9, 1.19))
    m.add(cube((5.5, 4.0, 0.18), 0.04), ROOF, (0, -0.15, 3.12), (0.16, 0, 0), ink=True)
    m.add(cube((5.5, 0.12, 0.3)), 't_d9a441', (0, -2.13, 2.78))
    for i in range(5):                                                     # noren perdesi
        x = -1.7 + i * 0.85
        m.add(cube((0.78, 0.03, 0.8)), CLOTH if i % 2 == 0 else 't_8f2b3a', (x, -1.46, 2.42))
        m.add(cube((0.34, 0.04, 0.34)), 't_f4f4ff', (x, -1.47, 2.5))
    m.add(cube((4.1, 0.05, 1.2)), 'n_ffb866', (0, 1.36, 2.0))               # içerideki sıcak ışık
    for i in range(4):                                                     # menü levhaları
        m.add(cube((0.32, 0.04, 0.95)), 't_e8d9b0', (-1.35 + i * 0.9, 1.3, 2.0))
    for sx in (-1, 1):                                                     # kâğıt fenerler
        m.add(sphere(0.34, 10, 7), 'n_ff4a2a', (sx * 2.45, -1.6, 2.25), scale=(1, 1, 1.25), smooth=True)
        for dz in (-0.44, 0.44):
            m.add(cone(0.16, 0.16, 0.1, 8), 't_1a1428', (sx * 2.45, -1.6, 2.25 + dz), smooth=True)
        m.beam((sx * 2.45, -1.6, 2.7), (sx * 2.45, -1.6, 3.0), 0.03, 't_1a1428')
    for i in range(3):                                                     # tabureler
        m.add(cone(0.22, 0.22, 0.12, 10), 't_c94a4a', (-1.3 + i * 1.3, -1.75, 0.66), smooth=True)
        m.add(cone(0.05, 0.05, 0.6, 6), METAL, (-1.3 + i * 1.3, -1.75, 0.3), smooth=True)
    return m.build()


# ---------------------------------------------------------------- pagoda (uzaktan görünen siluet)
def pagoda(name):
    m = Model(name)
    m.add(cube((11, 11, 1.0)), 't_6a6a8a', (0, 0, 0.5))
    z = 1.0
    for i in range(5):
        w = 9.0 - i * 1.05
        m.add(cube((w * 0.62, w * 0.62, 2.6)), 't_c8322c', (0, 0, z + 1.3))
        m.add(cube((w * 0.64, w * 0.64, 0.75)), 'n_ffcf7a', (0, 0, z + 1.35))
        m.add(cone(w * 0.98, w * 0.42, 1.35, 4), 't_1f3340', (0, 0, z + 2.6 + 0.67), (0, 0, math.pi / 4))
        m.add(cube((w * 1.4, w * 1.4, 0.14)), 't_d9a441', (0, 0, z + 2.6))
        z += 4.0
    m.add(cone(0.16, 0.08, 5.5, 6), 't_d9a441', (0, 0, z + 2.6), smooth=True)
    for k in range(5):
        m.add(cone(0.5 - k * 0.07, 0.5 - k * 0.07, 0.12, 8), 't_d9a441', (0, 0, z + 0.9 + k * 0.7), smooth=True)
    return m.build()


# ---------------------------------------------------------------- kafes kule (uzaktaki simge yapı)
def tower(name, H=100.0):
    m = Model(name)
    ORANGE, WHITE = 'n_ff6a2a', 'n_fff1e0'
    levels = 11
    zs = [70.0 * (i / (levels - 1)) ** 0.82 for i in range(levels)]
    hw = lambda z: 1.3 + 10.0 * (1 - z / 70.0) ** 2.1
    for i in range(levels - 1):
        z0, z1, a, b = zs[i], zs[i + 1], hw(zs[i]), hw(zs[i + 1])
        col = ORANGE if i % 2 == 0 else WHITE
        th = 0.7 - 0.035 * i
        c0 = [(a, a, z0), (-a, a, z0), (-a, -a, z0), (a, -a, z0)]
        c1 = [(b, b, z1), (-b, b, z1), (-b, -b, z1), (b, -b, z1)]
        for k in range(4):
            k2 = (k + 1) % 4
            m.beam(c0[k], c1[k], th, col)                 # ayaklar
            m.beam(c1[k], c1[k2], th * 0.7, col)          # yataylar
            m.beam(c0[k], c1[k2], th * 0.55, col)         # çaprazlar
            m.beam(c0[k2], c1[k], th * 0.55, col)
    m.add(cube((9.5, 9.5, 3.4)), WHITE, (0, 0, 37))
    m.add(cube((10.3, 10.3, 0.5)), ORANGE, (0, 0, 35.2))
    m.add(cube((4.6, 4.6, 2.2)), WHITE, (0, 0, 66))
    m.add(cone(0.9, 0.5, 14, 6), ORANGE, (0, 0, 77), smooth=True)
    m.add(cone(0.5, 0.2, H - 84, 6), WHITE, (0, 0, 84 + (H - 84) / 2), smooth=True)
    m.add(sphere(0.9, 8, 6), 'n_ff2030', (0, 0, H + 0.6), smooth=True)
    return m.build()


print('Tokyo modelleri:')
TOTAL += blade('blade_s', 1.3, 4.2)
TOTAL += blade('blade_m', 1.5, 6.0)
TOTAL += blade('blade_l', 1.8, 8.0)
TOTAL += board('board_s', 3.6, 1.3)
TOTAL += board('board_l', 6.0, 1.7)
TOTAL += round_sign('round_s', 1.25)
TOTAL += billboard('bill', 10.0, 5.0)
TOTAL += pictos()
TOTAL += torii('torii', 14.6)
TOTAL += stall('stall')
TOTAL += pagoda('pagoda')
TOTAL += tower('tower')
print('Toplam üçgen:', TOTAL)

os.makedirs(os.path.dirname(OUT), exist_ok=True)
kw = dict(filepath=OUT, export_format='GLB', export_apply=True, export_yup=True, export_animations=False, export_cameras=False, export_lights=False, export_texcoords=False)
try:
    bpy.ops.export_scene.gltf(**kw)
except TypeError:
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB')
print('Yazıldı:', OUT, os.path.getsize(OUT), 'bayt')
