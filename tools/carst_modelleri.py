# Carst modelleri. Çalıştırma (proje klasöründe):
#   "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup -P tools/carst_modelleri.py
# Çıktı: models/kart.glb ve models/sehir.glb
# Kurallar: +X ileri, +Z yukarı (oyunda +x ileri, +y yukarı, +z sağ). Binaların önü -Y'ye bakar (oyunda +z).
# Malzeme adı işi belirler: t_RRGGBB boya, n_RRGGBB ışıyan, diğerleri js/modeller.js içinde çözülür.
import bpy, bmesh, math, os, random
from mathutils import Vector, Matrix, noise
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.makedirs(os.path.join(ROOT, 'models'), exist_ok=True)
random.seed(7)
pi = math.pi
MATS = {}
def mat(n):
    if n not in MATS: MATS[n] = bpy.data.materials.new(n)
    return MATS[n]
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); MATS.clear()

class Obj:
    """Birçok parçayı tek nesnede toplar; her parçanın kendi malzemesi vardır."""
    def __init__(s, name, sharp=38): s.name, s.bm, s.mats, s.sharp = name, bmesh.new(), [], sharp; s.uv = s.bm.loops.layers.uv.new('UVMap')
    def mi(s, m):
        if m not in s.mats: s.mats.append(m)
        return s.mats.index(m)
    def add(s, bm, m, M=None):
        if M is not None: bm.transform(M)
        me = bpy.data.meshes.new('tmp'); bm.to_mesh(me); bm.free()
        n = len(s.bm.faces); s.bm.from_mesh(me); bpy.data.meshes.remove(me)
        s.bm.faces.ensure_lookup_table(); i = s.mi(m)
        for f in s.bm.faces[n:]: f.material_index = i
        return s
    def quad(s, pts, m, u0=0, flip=False):
        vs = [s.bm.verts.new(p) for p in pts]; f = s.bm.faces.new(vs); f.material_index = s.mi(m)
        for l, c in zip(f.loops, [(0, 0), (1, 0), (1, 1), (0, 1)]): l[s.uv].uv = (u0 + .004 + c[0] * .992, .004 + c[1] * .992)
        return s
    def done(s, pivot=(0, 0, 0)):
        bmesh.ops.recalc_face_normals  # yönler parçalarda ayarlı
        me = bpy.data.meshes.new(s.name); s.bm.to_mesh(me); s.bm.free()
        for m in s.mats: me.materials.append(mat(m))
        for p in me.polygons: p.use_smooth = True
        me.set_sharp_from_angle(angle=math.radians(s.sharp))
        o = bpy.data.objects.new(s.name, me); bpy.context.scene.collection.objects.link(o)
        o['pivot'] = list(pivot); return o

T = lambda x, y, z: Matrix.Translation((x, y, z))
R = lambda a, ax: Matrix.Rotation(math.radians(a), 4, ax)
def rn(bm): bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return bm
def box(sx, sy, sz, b=0, seg=2, cut=0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    if b: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=b, segments=seg, profile=.6, affect='EDGES')
    if cut: bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > .2], cuts=cut, use_grid_fill=True)
    return bm
def cyl(r1, r2, h, n=16, cap=True):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=cap, segments=n, radius1=r1, radius2=r2, depth=h); return bm
def ball(r, u=20, v=14, sc=(1, 1, 1)):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=r); bmesh.ops.scale(bm, vec=sc, verts=bm.verts); return bm
def ico(r, sub=2, jit=0, seed=0, sc=(1, 1, 1)):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    for v in bm.verts:
        if jit: v.co *= 1 + jit * noise.noise(v.co * (1.7 / r) + Vector((seed * 3.1, seed, 0)))
        v.co = Vector((v.co.x * sc[0], v.co.y * sc[1], v.co.z * sc[2]))
    return bm
def lathe(prof, n=24, axis='Y'):
    """prof: [(yarıçap, eksen boyunca konum)]"""
    bm = bmesh.new(); rings = []
    for r, h in prof:
        rings.append([bm.verts.new((r * math.cos(2 * pi * i / n), h, r * math.sin(2 * pi * i / n)) if axis == 'Y' else (r * math.cos(2 * pi * i / n), r * math.sin(2 * pi * i / n), h)) for i in range(n)])
    for a, b in zip(rings, rings[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    for ring in (rings[0], rings[-1]): bm.faces.new(ring)
    return rn(bm)
def loft(secs, axis='X', n=20, cuts=1):
    """Süper elips kesitlerden gövde: (eksen konumu, merkez1, merkez2, yarı en, yarı boy, köşelilik)"""
    if cuts > 1:
        out = []
        for a, b in zip(secs, secs[1:]):
            for k in range(cuts): t = k / cuts; out.append(tuple(p + (q - p) * t for p, q in zip(a, b)))
        secs = out + [secs[-1]]
    bm = bmesh.new(); rings = []
    for h, c1, c2, w, d, e in secs:
        ring = []
        for i in range(n):
            t = 2 * pi * i / n; c, s = math.cos(t), math.sin(t)
            p = c1 + w * math.copysign(abs(c) ** (2 / e), c); q = c2 + d * math.copysign(abs(s) ** (2 / e), s)
            ring.append(bm.verts.new((h, p, q) if axis == 'X' else (p, h, q) if axis == 'Y' else (p, q, h)))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bm.faces.new(rings[0]); bm.faces.new(rings[-1]); return rn(bm)
def tube(pts, r, n=8, smooth=3, closed=False):
    P = [Vector(p) for p in pts]
    for _ in range(smooth):
        Q = [] if closed else [P[0]]
        for i in range(len(P) if closed else len(P) - 1): a, b = P[i], P[(i + 1) % len(P)]; Q += [a.lerp(b, .25), a.lerp(b, .75)]
        if not closed: Q.append(P[-1])
        P = Q
        if len(P) > 40: break
    bm = bmesh.new(); rings = []; m = len(P); up = Vector((0, 0, 1))
    for i, p in enumerate(P):
        d = (P[(i + 1) % m] - P[i - 1]) if closed or 0 < i < m - 1 else (P[1] - P[0] if i == 0 else P[-1] - P[-2])
        d.normalize(); s = d.cross(up)
        if s.length < .05: s = d.cross(Vector((0, 1, 0)))
        s.normalize(); u = s.cross(d)
        rr = r(i / (m - 1)) if callable(r) else r
        rings.append([bm.verts.new(p + (s * math.cos(2 * pi * k / n) + u * math.sin(2 * pi * k / n)) * rr) for k in range(n)])
    for i in range(m if closed else m - 1):
        a, b = rings[i], rings[(i + 1) % m]
        for k in range(n): bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    if not closed: bm.faces.new(rings[0]); bm.faces.new(rings[-1])
    return rn(bm)

def export(fn):
    bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT, 'models', fn), export_format='GLB', export_apply=True, export_yup=True, export_animations=False, export_extras=True, export_materials='EXPORT')
    n = sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == 'MESH' for p in o.data.polygons)
    print('YAZILDI', fn, os.path.getsize(os.path.join(ROOT, 'models', fn)) // 1024, 'KB', n, 'ucgen', len(bpy.data.objects), 'nesne')

# =====================================================================  KART
def kart():
    reset()
    K, ME, CR, RB = 't_15171f', 't_7d8596', 'chrome', 't_1b1c22'
    FX, RX, FY, RY, FR, RR = .70, -.62, .61, .64, .185, .205
    # 0 şasi: gerçek kart gibi açıkta boru iskelet, taban sacı, arka aks, pedallar
    o = Obj('p00_sasi')
    for s in (1, -1):
        o.add(tube([(.98, .16 * s, .13), (.72, .30 * s, .13), (.25, .34 * s, .12), (-.3, .36 * s, .12), (-.86, .33 * s, .16)], .026), ME)
        o.add(tube([(.70, .30 * s, .13), (.70, .50 * s, .19)], .03, smooth=0), ME)
        o.add(tube([(.34, .34 * s, .12), (.34, .58 * s, .14), (-.26, .58 * s, .14), (-.26, .36 * s, .12)], .018, smooth=2), ME)
        o.add(cyl(.05, .05, .05, 14), 't_c9a227', T(-.62, .40 * s, .205) @ R(90, 'X'))
    for x in (.94, .42, -.40, -.82): o.add(tube([(x, -.33 if x < .9 else -.18, .13), (x, .33 if x < .9 else .18, .13)], .022, smooth=0), ME)
    o.add(box(1.0, .60, .018, .006, 1, 2), 't_2a2e3a', T(.45, 0, .105))
    o.add(cyl(.026, .026, 1.22, 12), CR, T(RX, 0, .205) @ R(90, 'X'))
    o.add(cyl(.10, .10, .014, 20), CR, T(RX, .22, .205) @ R(90, 'X'))
    o.add(cyl(.115, .115, .016, 22), 't_c9a227', T(RX, -.30, .205) @ R(90, 'X'))
    for s in (1, -1): o.add(box(.03, .08, .16, .01), 't_c23a2c' if s > 0 else 't_3fae5a', T(.84, .15 * s, .22) @ R(-18, 'Y'))
    o.add(tube([(.45, 0, .13), (.30, 0, .40)], .018, smooth=0), ME)
    o.add(loft([(.10, .30, .24, .05, .04, 3), (.30, .30, .24, .10, .09, 4), (.5, .30, .24, .07, .05, 3)], n=12), 't_d8d4c8')
    o.done()
    # 1 burun (alçak, geniş CIK burnu)
    o = Obj('p01_burun', 50)
    o.add(loft([(.80, 0, .215, .30, .085, 3), (.90, 0, .21, .40, .10, 3.2), (1.02, 0, .195, .47, .095, 3.4), (1.13, 0, .175, .46, .075, 3.2), (1.20, 0, .165, .38, .05, 2.6), (1.225, 0, .16, .25, .025, 2)], n=32, cuts=2), 'paint')
    o.add(loft([(.93, 0, .312, .10, .012, 3), (1.02, 0, .292, .12, .012, 3), (1.13, 0, .25, .11, .012, 3), (1.19, 0, .212, .08, .01, 3)], n=14), 'acc')
    for s in (1, -1): o.add(loft([(.95, .36 * s, .275, .035, .03, 3), (1.08, .37 * s, .255, .045, .03, 3), (1.16, .36 * s, .22, .03, .02, 3)], n=10), K)
    o.done((1.0, 0, .2))
    # 2-3 yan kasalar
    for i, s in ((2, 1), (3, -1)):
        o = Obj(f'p0{i}_yan', 50)
        o.add(loft([(-.36, .66 * s, .20, .055, .07, 3), (-.30, .66 * s, .215, .10, .10, 3.6), (-.05, .665 * s, .215, .115, .105, 4), (.24, .66 * s, .205, .11, .095, 3.8), (.38, .64 * s, .19, .085, .07, 3), (.43, .62 * s, .18, .04, .035, 2.4)], n=24, cuts=3), 'paint')
        o.add(box(.50, .012, .055, .005, 1, 2), 'acc', T(0, .782 * s, .225))
        o.done((.02, .66 * s, .2))
    # 4 ön tampon borusu  5 arka plastik tampon
    o = Obj('p04_ontampon'); o.add(tube([(.92, -.42, .13), (1.12, -.36, .12), (1.24, -.2, .11), (1.24, .2, .11), (1.12, .36, .12), (.92, .42, .13)], .026), K); o.done((1.1, 0, .13))
    o = Obj('p05_arkatampon', 50)
    o.add(loft([(-.70, -.93, .21, .05, .07, 3), (-.62, -.95, .21, .075, .10, 4), (-.2, -.97, .22, .075, .10, 4), (.2, -.97, .22, .075, .10, 4), (.62, -.95, .21, .075, .10, 4), (.70, -.93, .21, .05, .07, 3)], axis='Y', n=20, cuts=3), K)
    for s in (1, -1): o.add(box(.02, .20, .05, .008), 'brake', T(-1.045, .42 * s, .24))
    o.add(box(.012, .30, .10, .01), 'acc', T(-1.047, 0, .235))
    o.done((-.95, 0, .22))
    # 6 ön numara paneli (direksiyonun önünde dik duran plaka)
    o = Obj('p06_panel', 50)
    M = T(.56, 0, .43) @ R(-32, 'Y')
    o.add(loft([(-.20, 0, 0, .10, .012, 3), (-.12, 0, 0, .155, .02, 4), (.06, 0, 0, .165, .022, 4), (.17, 0, 0, .13, .018, 3.5), (.21, 0, 0, .06, .01, 2.6)], axis='Z', n=20, cuts=2) if False else box(.035, .33, .40, .016, 2, 2), 'paint', M)
    q = [M @ Vector(p) for p in ((.0195, -.13, -.14), (.0195, .13, -.14), (.0195, .13, .14), (.0195, -.13, .14))]
    o.quad(q, 'plate')
    o.add(tube([(.66, 0, .14), (.60, 0, .30)], .014, smooth=0), ME); o.done((.56, 0, .4))
    # 7 motor: yanda, kanatçıklı silindir, hava filtresi
    o = Obj('p07_motor')
    o.add(box(.26, .20, .17, .03), 't_4a505f', T(-.34, -.42, .27))
    for k in range(6): o.add(box(.19, .17, .013, .004, 1), 't_9aa3b5', T(-.36, -.42, .375 + k * .026))
    o.add(cyl(.05, .04, .06, 12), 't_4a505f', T(-.36, -.42, .55)); o.add(tube([(-.36, -.42, .58), (-.30, -.42, .62), (-.24, -.38, .5)], .010, smooth=2), 't_e8452c')
    o.add(cyl(.065, .065, .15, 16), 't_e0b23a', T(-.14, -.42, .37) @ R(90, 'Y')); o.add(cyl(.075, .075, .06, 18), 't_2a2e3a', T(-.42, -.54, .26) @ R(90, 'X'))
    o.done((-.34, -.42, .33))
    # 8 egzoz: genişleme odası ve susturucu
    o = Obj('p08_egzoz')
    o.add(tube([(-.46, -.42, .40), (-.56, -.44, .42), (-.68, -.36, .40), (-.80, -.18, .40), (-.84, .02, .40)], lambda t: .028 + .042 * math.sin(pi * min(1, t * 1.15)) , 12), CR)
    o.add(cyl(.05, .05, .24, 16), 't_c4cad6', T(-.85, .16, .40) @ R(90, 'X')); o.add(cyl(.022, .026, .10, 12), 't_3a3f4c', T(-.90, .28, .40) @ R(70, 'Y'))
    o.done((-.78, 0, .4))
    # 9 koltuk
    # Oturan sürücünün çevresinden geçen kabuk: her satır (x, z, yarı genişlik, yan duvar yüksekliği). Gövde ve bacaklara değmez.
    o = Obj('p09_koltuk', 60); bm = bmesh.new(); rows = []
    P = [(.10, .134, .228, .03), (.01, .126, .236, .055), (-.09, .124, .240, .085), (-.19, .134, .240, .11), (-.265, .175, .238, .13), (-.312, .25, .236, .14), (-.338, .33, .236, .14), (-.356, .41, .238, .13), (-.370, .49, .238, .10), (-.380, .56, .220, .05)]
    for i, (px, pz, w, h) in enumerate(P):
        q, r = P[max(0, i - 1)], P[min(len(P) - 1, i + 1)]; tx, tz = r[0] - q[0], r[1] - q[1]; L = math.hypot(tx, tz); nx, nz = tz / L, -tx / L
        rows.append([bm.verts.new((px + nx * h * abs(u) ** 3.2, u * w, pz + nz * h * abs(u) ** 3.2)) for u in [k / 6 - 1 for k in range(13)]])
    for a, b in zip(rows, rows[1:]):
        for j in range(12): bm.faces.new((a[j], a[j + 1], b[j + 1], b[j]))
    rn(bm); bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=.022); o.add(bm, 't_23262f'); o.done((-.15, 0, .3))
    # 10 direksiyon
    o = Obj('p10_direksiyon'); M = T(.27, 0, .47) @ R(-52, 'Y')
    o.add(tube([(.14 * math.cos(a), .15 * math.sin(a), 0) for a in [2 * pi * k / 12 for k in range(12)]], .019, 8, 1, True), K, M)
    for a in (0, 120, 240): o.add(box(.13, .028, .012, .004, 1), ME, M @ R(a + 180, 'Z') @ T(.065, 0, 0))
    o.add(cyl(.036, .036, .02, 12), 'acc', M); o.done((.27, 0, .47))
    # 11-14 tekerlekler: geniş, yanakları yuvarlak kart lastiği ve jant
    for i, (nm, x, y, r, w) in enumerate((('onsol', FX, FY, FR, .155), ('onsag', FX, -FY, FR, .155), ('arkasol', RX, RY, RR, .235), ('arkasag', RX, -RY, RR, .235))):
        o = Obj(f'p{11 + i}_{nm}', 32); s = 1 if y > 0 else -1; h = w / 2; ri = r * .56
        o.add(lathe([(ri, -h * .8), (r * .80, -h), (r * .95, -h * .86), (r, -h * .55), (r, 0), (r, h * .55), (r * .95, h * .86), (r * .80, h), (ri, h * .8)], 28), RB, T(x, y, r))
        o.add(lathe([(ri * 1.02, -h * .78), (ri * .9, -h * .3), (ri * .9, h * .3), (ri * 1.02, h * .78)], 20), 't_c9cfdb', T(x, y, r))
        for k in range(5): o.add(box(ri * .95, .028, .05, .008, 1), 'acc', T(x, y + s * h * .66, r) @ R(k * 72, 'Y') @ T(ri * .5, 0, 0))
        o.add(cyl(.042, .034, .05, 12), CR, T(x, y + s * h * .8, r) @ R(-90 * s, 'X'))
        # yanakta sarı lastik çizgisi: dönüşü belli eder
        for k in range(3): o.add(box(.075, .006, .022, .002, 1), 't_e8c53a', T(x, y + s * h * .985, r) @ R(k * 120 + 20, 'Y') @ T(0, 0, r * .74))
        o.done((x, y, r))
    # 15 gövde ve bacaklar
    o = Obj('p15_govde', 60)
    o.add(loft([(.205, -.10, 0, .105, .125, 2.2), (.34, -.14, 0, .125, .155, 2.6), (.50, -.17, 0, .13, .185, 2.6), (.62, -.17, 0, .12, .20, 2.6), (.69, -.17, 0, .09, .15, 2.4), (.74, -.16, 0, .06, .07, 2)], axis='Z', n=20, cuts=2), 'suit')
    o.add(loft([(.44, -.16, 0, .137, .180, 2.6), (.49, -.17, 0, .138, .192, 2.6)], axis='Z', n=20), 'acc')
    for s in (1, -1):
        o.add(tube([(-.06, .09 * s, .24), (.26, .17 * s, .40), (.60, .14 * s, .24), (.78, .14 * s, .20)], lambda t: .082 - .028 * t, 12, 2), 'suit')
        o.add(box(.16, .085, .085, .03, 2), 't_f2efe6', T(.80, .145 * s, .20) @ R(-25, 'Y'))
    o.done((-.12, 0, .35))
    # 16 kask: iri ve komik
    o = Obj('p16_kask', 60); C = T(-.14, 0, .93)
    bm = ball(.215, 32, 22, (1.08, .96, 1.0))
    for v in bm.verts:
        if v.co.x > .02 and v.co.z < -.02: v.co.x += .035 * min(1, (-v.co.z) / .1)
        if v.co.z < -.15: v.co.z = -.15 - (v.co.z + .15) * -.35
    uvl = bm.loops.layers.uv.new('UVMap')
    for f in bm.faces:
        for l in f.loops: c = l.vert.co; l[uvl].uv = (.5 + math.atan2(c.y, c.x) / (2 * pi), .5 + max(-.5, min(.5, c.z / .43)))
    o.add(bm, 'helmet', C)
    bm = ball(.222, 28, 16, (1.09, .97, 1.0)); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.x < .075 or v.co.z < -.035 or v.co.z > .095], context='VERTS'); o.add(bm, 'visor', C @ T(.004, 0, 0))
    o.add(box(.16, .05, .022, .008), 'acc', C @ T(-.02, 0, .212)); o.add(cyl(.10, .09, .07, 14), 't_23262f', T(-.15, 0, .745)); o.done((-.15, 0, .73))
    # 17-18 kollar
    for i, s in ((17, 1), (18, -1)):
        o = Obj(f'p{i}_kol', 60)
        o.add(tube([(-.16, .19 * s, .64), (-.02, .27 * s, .52), (.16, .20 * s, .50), (.235, .14 * s, .505)], lambda t: .062 - .018 * t, 10, 2), 'suit')
        o.add(ball(.056, 12, 8, (1.1, .9, 1)), 't_f2efe6', T(.255, .135 * s, .51)); o.done((-.16, .19 * s, .64))
    # saçılan hurda
    o = Obj('j_civata'); o.add(cyl(.05, .05, .035, 6), 't_aab2c2', T(0, 0, .06)); o.add(cyl(.024, .024, .14, 8), 't_7d8596', T(0, 0, -.02)); o.done()
    o = Obj('j_somun'); o.add(lathe([(.028, -.022), (.062, -.022), (.062, .022), (.028, .022)], 6), 't_c9a227'); o.done()
    o = Obj('j_yay'); o.add(tube([(.05 * math.cos(k * .8), .05 * math.sin(k * .8), -.12 + k * .0075) for k in range(33)], .011, 5, 0), 't_e8452c'); o.done()
    o = Obj('j_disli'); o.add(cyl(.07, .07, .03, 18), 't_8c95a8'); [o.add(box(.03, .03, .03), 't_8c95a8', R(k * 45, 'Z') @ T(.08, 0, 0)) for k in range(8)]; o.done()
    o = Obj('j_sac'); bm = box(.22, .15, .012, 0, 1, 3)
    for v in bm.verts: v.co.z += .03 * math.sin(v.co.x * 20) + .02 * math.cos(v.co.y * 24)
    o.add(bm, 'ni'); o.done()
    export('kart.glb')

# =====================================================================  ŞEHİR
def sign(o, x, y, z, w, h, kind, idx, back='t_12131c', d=.3, face='F', frame=None):
    """Işıklı tabela. face: F ön yüz (-Y), S iki yana bakan dikey tabela"""
    if face == 'F':
        o.add(box(w + .16, d, h + .16, .04, 1), back, T(x, y + d / 2, z)); yy = y - .02
        o.quad([(x - w / 2, yy, z - h / 2), (x + w / 2, yy, z - h / 2), (x + w / 2, yy, z + h / 2), (x - w / 2, yy, z + h / 2)], kind, idx)
    else:
        o.add(box(d, w + .16, h + .16, .04, 1), back, T(x, y - w / 2, z)); a, b = y - w, y
        for s in (1, -1):
            xx = x + s * (d / 2 + .02); p = [(xx, a, z - h / 2), (xx, b, z - h / 2), (xx, b, z + h / 2), (xx, a, z + h / 2)]
            if s < 0: p = [p[1], p[0], p[3], p[2]]
            o.quad(p, kind, idx)
        o.add(box(.06, w + .2, .06), frame or 'ni', T(x, y - w / 2, z + h / 2 + .1)); o.add(box(.06, w + .2, .06), frame or 'ni', T(x, y - w / 2, z - h / 2 - .1))
def wall_win(o, x0, x1, y, z0, z1, side=0):
    """Pencereli cephe; pencereleri oyun çizer. side 0: ön, 1: sağ, -1: sol"""
    if side == 0: o.quad([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], 'win')
    else:
        a, b = (x0, x1) if side > 0 else (x1, x0); o.quad([(y, a, z0), (y, b, z0), (y, b, z1), (y, a, z1)], 'win')
def body(o, w, d, h, m, z0=0, y0=0):
    o.add(box(w, d, h), m, T(0, y0 + d / 2, z0 + h / 2)); e = .03
    wall_win(o, -w / 2 + .3, w / 2 - .3, y0 - e, z0 + .3, z0 + h - .4); wall_win(o, y0 + .4, y0 + d - .4, w / 2 + e, z0 + .3, z0 + h - .4, 1); wall_win(o, y0 + .4, y0 + d - .4, -w / 2 - e, z0 + .3, z0 + h - .4, -1)
def ac(o, x, y, z): o.add(box(.8, .35, .6, .04, 1), 't_b9bfc9', T(x, y - .2, z)); o.add(cyl(.22, .22, .03, 12), 't_3a3f4c', T(x, y - .39, z) @ R(90, 'X'))
def tank(o, x, y, z):
    for a in (-.6, .6):
        for b in (-.6, .6): o.add(box(.1, .1, 1), 't_3a3f4c', T(x + a, y + b, z + .5))
    o.add(cyl(1, 1, 1.6, 14), 't_7f8fa5', T(x, y, z + 1.8)); o.add(cyl(1.05, .2, .4, 14), 't_65738a', T(x, y, z + 2.8))
def shopfront(o, w, h, y=0): o.quad([(-w / 2, y - .05, .1), (w / 2, y - .05, .1), (w / 2, y - .05, h), (-w / 2, y - .05, h)], 'shop')
def awning(o, w, y, z, m='ni2', d=1.1):
    n = 8
    for i in range(n): o.add(box(w / n, d, .07), m if i % 2 else 't_f2efe6', T(-w / 2 + (i + .5) * w / n, y - d / 2, z) @ R(18, 'X'))
def city():
    reset(); W = ('t_3d4260', 't_4a3f5e', 't_35506a', 't_57475a', 't_2f3f5c')
    # b0: dar bar apartmanı, yanında üst üste dikey tabelalar
    o = Obj('b0'); body(o, 9, 9, 20, W[0], 3.4); o.add(box(9.2, 9.2, 3.4), 't_23263a', T(0, 4.6, 1.7)); shopfront(o, 7.6, 2.8, -.02)
    for k in range(5): o.add(box(9.1, .7, .14), 't_555c80', T(0, -.3, 3.5 + k * 4)); o.add(box(9.1, .05, .7), 't_2a2e48', T(0, -.63, 3.9 + k * 4)); ac(o, -3 + (k * 2.3) % 5, -.1, 5.7 + k * 4)
    sign(o, 0, -.7, 3.25, 7.8, 1.0, 'sh', 0); sign(o, 4.35, -.25, 13.5, 1.5, 8, 'sv', 0, face='S'); sign(o, -4.35, -.25, 8.6, 1.3, 5, 'sv', 1, face='S')
    awning(o, 8, -.1, 2.75); tank(o, -2, 5, 23.4); o.add(box(9.4, 9.4, .5), 't_2a2e48', T(0, 4.5, 23.5)); o.done()
    # b1: oyun salonu, köşeleri neon çizgili, dev ekranlı
    o = Obj('b1'); body(o, 14, 11, 12, W[1], 4); o.add(box(14.3, 11.3, 4), 't_1d1f33', T(0, 5.5, 2)); shopfront(o, 12.6, 3.3, -.16)
    sign(o, 0, -.6, 4.3, 12.5, 1.5, 'sh', 1, d=.5)
    o.add(box(9.4, .5, 5.6, .06, 1), 't_12131c', T(0, -.25, 10.2)); o.quad([(-4.5, -.53, 7.6), (4.5, -.53, 7.6), (4.5, -.53, 12.8), (-4.5, -.53, 12.8)], 'screen')
    for s in (1, -1): o.add(box(.16, .16, 11.6), 'ni', T(7.02 * s, -.05, 10)); sign(o, 6.1 * s, -.05, 10.2, 1.6, 6.4, 'sv', 2, d=.25)
    o.add(box(14.4, .18, .18), 'ni', T(0, -.1, 16)); o.add(box(14.4, 11.4, .5), 't_2a2e48', T(0, 5.5, 16.2))
    for x in (-4, 0, 4): o.add(box(2, 2, 1.4), 't_4a505f', T(x, 6, 17.1))
    o.done()
    # b2: cam ofis kulesi
    o = Obj('b2'); body(o, 13, 13, 38, W[4], 4.5); o.add(box(13.4, 13.4, 4.5), 't_1b1e30', T(0, 6.5, 2.25)); shopfront(o, 11.5, 3.9, -.22)
    for x in (-6.5, -3.25, 0, 3.25, 6.5): o.add(box(.28, .45, 38), 't_5b6b8f', T(x, -.12, 23.5))
    o.add(box(9, 9, 3.4), 't_2a2e48', T(0, 6.5, 44)); o.add(cyl(.12, .05, 7, 6), 't_c23a2c', T(2, 6, 49)); o.add(ball(.28, 8, 6), 'n_ff3040', T(2, 6, 52.6))
    sign(o, 0, -.5, 40, 9, 2.2, 'sh', 2); o.done()
    # b3: ahşap izakaya, kiremit çatı ve fenerler
    o = Obj('b3'); o.add(box(8, 7, 5.6), 't_5a3b2e', T(0, 3.5, 2.8)); shopfront(o, 6.8, 2.5, -.02)
    for x in (-3.9, -1.3, 1.3, 3.9): o.add(box(.2, .2, 5.6), 't_33201a', T(x, -.05, 2.8))
    wall_win(o, -3.3, 3.3, -.04, 3.5, 5.1)
    for z, w, d in ((2.95, 9, 1.5), (5.9, 9.4, 8.8)):
        bm = loft([(-w / 2, (3.5 if d > 5 else -.5), z, d / 2, .16, 6), (w / 2, (3.5 if d > 5 else -.5), z, d / 2, .16, 6)], n=12); o.add(bm, 't_26314a')
    bm = bmesh.new(); v = [bm.verts.new(p) for p in ((-4.9, -1, 6), (4.9, -1, 6), (4.9, 8, 6), (-4.9, 8, 6), (-4, 3.5, 8.4), (4, 3.5, 8.4))]
    for f in ((0, 1, 5, 4), (2, 3, 4, 5), (3, 0, 4), (1, 2, 5), (3, 2, 1, 0)): bm.faces.new([v[i] for i in f])
    o.add(rn(bm), 't_2c3a58'); o.add(tube([(-4.2, 3.5, 8.45), (4.2, 3.5, 8.45)], .16, 6, 0), 't_1c263c')
    for k in range(6): o.add(ball(.3, 12, 8, (1, 1, 1.3)), 'n_ff5a30', T(-3.25 + k * 1.3, -1.1, 2.35)); o.add(cyl(.17, .17, .08, 10), 't_15171f', T(-3.25 + k * 1.3, -1.1, 2.76))
    sign(o, 0, -.6, 4.1, 4.6, .9, 'sh', 3, 't_33201a'); sign(o, 4.0, -.1, 4.6, .9, 3.2, 'sv', 3, face='S'); o.done()
    # b4: market
    o = Obj('b4'); o.add(box(11, 9, 4.6), 't_cfd4dc', T(0, 4.5, 2.3)); shopfront(o, 10.2, 3.1); sign(o, 0, -.35, 3.95, 10.6, 1.0, 'sh', 4, d=.35)
    for i, c in enumerate(('n_ff8a1e', 'n_20c878', 'n_ff3048')): o.add(box(11.1, .06, .1), c, T(0, -.4, 3.28 - i * .11))
    ac(o, -3, 4, 5); ac(o, 2, 5, 5); o.add(box(11.2, 9.2, .3), 't_8a92a2', T(0, 4.5, 4.7)); body(o, 9, 7, 9, W[3], 4.8, 1.6); sign(o, -4.55, 1.4, 10, 1.4, 6, 'sv', 4, face='S'); o.done()
    # b5: silindir köşe kulesi
    o = Obj('b5'); o.add(lathe([(6, 0), (6, 26)], 32, 'Z'), W[2], T(0, 6, 0)); o.add(box(12, 6, 26), W[2], T(0, 9, 13)); n = 14
    for i in range(n):
        a, b = [pi + pi * (i + k) / n for k in (0, 1)]; p = lambda t, z, r=6.05: (r * math.cos(t), 6 + r * math.sin(t), z)
        o.quad([p(a, 5), p(b, 5), p(b, 11), p(a, 11)], 'win'); o.quad([p(a, 20), p(b, 20), p(b, 25.4), p(a, 25.4)], 'win'); o.quad([p(a, .1), p(b, .1), p(b, 3.6), p(a, 3.6)], 'shop')
        f = o.bm.faces.new([o.bm.verts.new(p(t, z, 6.2)) for t, z in ((a, 11.6), (b, 11.6), (b, 19.4), (a, 19.4))]); f.material_index = o.mi('screen')
        for l, (u, w) in zip(f.loops, ((i / n, 0), ((i + 1) / n, 0), ((i + 1) / n, 1), (i / n, 1))): l[o.uv].uv = (.002 + u * .996, .002 + w * .996)
    for z in (4.2, 11.4, 19.6, 26): o.add(lathe([(6.3, z), (6.3, z + .22)], 32, 'Z'), 'ni', T(0, 6, 0))
    sign(o, 0, -.6, 28.4, 8, 2.6, 'sh', 5, d=.6); o.add(box(11, 5, 1), 't_2a2e48', T(0, 8, 26.6)); o.done()
    # sokak eşyaları
    o = Obj('lamba'); o.add(tube([(0, 0, 0), (0, 0, 5.4), (0, -.5, 6.2), (0, -1.9, 6.35)], lambda t: .09 - .04 * t, 8), 't_3a4056'); o.add(cyl(.2, .14, .5, 10), 't_2a2e3a', T(0, 0, .25)); o.add(box(.34, 1.1, .12, .04, 1), 't_2a2e3a', T(0, -2.0, 6.36)); o.add(box(.26, .95, .04), 'n_ffe2b0', T(0, -2.0, 6.28)); o.add(box(.7, .08, 1.3, .02, 1), 'ni', T(.5, 0, 3.9)); o.done()
    o = Obj('otomat'); o.add(box(1.05, .8, 1.95, .05, 2), 'ni2', T(0, .4, .98)); o.quad([(-.42, -.02, .85), (.42, -.02, .85), (.42, -.02, 1.8), (-.42, -.02, 1.8)], 'vend'); o.add(box(.62, .05, .18, .02), 't_15171f', T(-.08, 0, .32)); o.add(box(.1, .05, .22, .01), 't_c4cad6', T(.4, 0, .62)); o.done((0, .4, .9))
    o = Obj('koni'); o.add(box(.46, .46, .05, .015, 1), 't_e8501e', T(0, 0, .025)); o.add(lathe([(.17, .05), (.125, .24)], 16, 'Z'), 't_ff6a22'); o.add(lathe([(.125, .24), (.085, .42)], 16, 'Z'), 'n_f4f0e0'); o.add(lathe([(.085, .42), (.03, .66)], 16, 'Z'), 't_ff6a22'); o.done((0, 0, .3))
    o = Obj('cop'); o.add(lathe([(.24, 0), (.29, .72)], 16, 'Z'), 't_4f7fb8'); o.add(lathe([(.31, .72), (.30, .78), (.2, .86), (.05, .9)], 16, 'Z'), 't_3a6296'); o.add(box(.3, .02, .16), 't_f2efe6', T(0, -.28, .45)); o.done((0, 0, .4))
    o = Obj('koli'); o.add(box(.62, .62, .5, .02, 1), 't_c79a5e', T(0, 0, .25)); o.add(box(.63, .14, .51), 't_e2c48c', T(0, 0, .25)); o.done((0, 0, .25))
    o = Obj('ayaklitabela'); o.add(box(.66, .34, 1.15, .03, 1), 't_15171f', T(0, 0, .6))
    for s in (1, -1): p = [(-.27, -.18, .12), (.27, -.18, .12), (.27, -.18, 1.1), (-.27, -.18, 1.1)]; o.quad(p if s > 0 else [(-a, -b, c) for a, b, c in p], 'sq', 0)
    o.done((0, 0, .55))
    o = Obj('fener'); o.add(ball(.34, 16, 10, (1, 1, 1.25)), 'n_ff4a28', T(0, 0, 0)); [o.add(cyl(.2, .2, .07, 12), 't_15171f', T(0, 0, z)) for z in (.42, -.42)]; o.add(cyl(.02, .02, .3, 6), 't_c9a227', T(0, 0, -.6)); o.done()
    o = Obj('torii'); RED = 't_d8402a'
    for s in (1, -1): o.add(lathe([(.46, 0), (.40, .5), (.36, 8.2)], 16, 'Z'), RED, T(7.9 * s, 0, 0)); o.add(lathe([(.54, 0), (.54, .8)], 16, 'Z'), 't_15171f', T(7.9 * s, 0, 0))
    o.add(box(17.6, .4, .55, .03, 1), RED, T(0, 0, 6.9))
    o.add(tube([(-10.2, 0, 9.05), (-6, 0, 8.5), (0, 0, 8.35), (6, 0, 8.5), (10.2, 0, 9.05)], .36, 8), RED); o.add(tube([(-10.5, 0, 9.5), (-6, 0, 8.95), (0, 0, 8.8), (6, 0, 8.95), (10.5, 0, 9.5)], .28, 6), 't_1a1c28')
    o.add(box(1.4, .5, 1.5, .04, 1), 't_1a1c28', T(0, 0, 7.6)); o.quad([(-.5, -.27, 7.0), (.5, -.27, 7.0), (.5, -.27, 8.2), (-.5, -.27, 8.2)], 'sq', 1); o.quad([(.5, .27, 7.0), (-.5, .27, 7.0), (-.5, .27, 8.2), (.5, .27, 8.2)], 'sq', 1); o.done()
    for j in range(2):
        o = Obj(f'sakura{j}', 60); o.add(tube([(0, 0, 0), (.15, .1, 1.4), (-.2, 0, 2.6), (.1, .2, 3.8)], lambda t: .3 - .17 * t, 9), 't_4a2f33')
        for k in range(4): a = k * 1.7 + j; o.add(tube([(-.15, 0, 2.3 + k * .25), (.9 * math.cos(a), .9 * math.sin(a), 3.2 + k * .2), (1.9 * math.cos(a), 1.9 * math.sin(a), 3.9 + k * .2)], lambda t: .13 - .08 * t, 6, 2), 't_4a2f33')
        for k in range(8): a = k * 2.4 + j * .7; q = .4 + 1.6 * ((k * 37 % 10) / 10); o.add(ico(1.15 + .35 * ((k * 53 % 10) / 10), 2, .55, k + j * 9, (1.1, 1.1, .78)), ('t_ffb3cf', 't_ff9cc0', 't_ffc9dd')[k % 3], T(q * math.cos(a), q * math.sin(a), 4.1 + (k % 4) * .42))
        o.done()
    o = Obj('direk'); o.add(cyl(.17, .12, 9, 10), 't_6b6f7d', T(0, 0, 4.5)); [o.add(box(2.2 - i * .3, .12, .12), 't_55596a', T(0, 0, 8.4 - i * .7)) for i in range(2)]; o.add(cyl(.32, .32, .9, 12), 't_8a92a2', T(.4, 0, 6.7)); [o.add(cyl(.05, .07, .2, 8), 't_e8e4d8', T(x, 0, 8.55)) for x in (-.95, -.4, .4, .95)]; o.done()
    o = Obj('kisi', 60); o.add(loft([(.0, 0, 0, .13, .11, 2.4), (.7, 0, 0, .17, .12, 2.4), (1.25, 0, 0, .21, .13, 2.4), (1.38, 0, 0, .08, .07, 2)], axis='Z', n=10), 'ni2'); o.add(ball(.15, 12, 8), 't_e8b894', T(0, 0, 1.55)); o.add(ball(.16, 12, 8, (1, 1, .8)), 't_1c1820', T(0, .03, 1.61)); o.add(cyl(.012, .012, 1.0, 5), 't_c4cad6', T(.2, -.05, 1.6)); o.add(lathe([(.78, 1.95), (.55, 2.12), (.25, 2.22), (.02, 2.26)], 10, 'Z'), 'ni', T(.2, -.05, 0)); o.done()
    # tren
    o = Obj('tren'); o.add(loft([(-9, 0, 2.1, 1.35, 1.5, 7), (8, 0, 2.1, 1.35, 1.5, 7), (9, 0, 2.05, 1.28, 1.4, 6)], n=28), 't_c9d0da')
    o.add(box(18, 2.74, .34), 'n_38d060', T(-.1, 0, 1.35)); o.add(box(18, 2.74, .1), 'n_38d060', T(-.1, 0, 3.3)); o.add(box(17.6, 2.3, .6), 't_23262f', T(0, 0, .45))
    for s in (1, -1):
        for k in range(6): x = -7.3 + k * 2.8; o.quad([(x - .95 * s, -1.375 * s, 1.75), (x + .95 * s, -1.375 * s, 1.75), (x + .95 * s, -1.375 * s, 2.95), (x - .95 * s, -1.375 * s, 2.95)], 'n_ffe9b8')
    o.quad([(9.02, -1.0, 1.9), (9.02, 1.0, 1.9), (9.02, .9, 3.0), (9.02, -.9, 3.0)], 't_101420'); [o.add(cyl(.16, .16, .08, 12), 'n_fffbe8', T(9.05, .85 * s, 1.35) @ R(90, 'Y')) for s in (1, -1)]
    [o.add(cyl(.42, .42, 2.0, 14), 't_3a3f4c', T(x, 0, .42) @ R(90, 'X')) for x in (-7, -5.4, 5.4, 7)]; [o.add(box(3, 1.8, .35, .06, 1), 't_8a92a2', T(x, 0, 3.75)) for x in (-5, 1)]; o.done()
    o = Obj('gecit'); o.add(cyl(.09, .09, 4, 10), 't_e8c53a', T(0, 0, 2)); [o.add(cyl(.095, .095, .4, 10), 't_15171f', T(0, 0, z)) for z in (.6, 1.4, 2.2)]
    [o.add(box(1.7, .06, .2), 't_e8c53a', T(0, -.1, 3.7) @ R(a, 'Y')) for a in (35, -35)]; o.add(box(1.2, .14, .42, .04, 1), 't_15171f', T(0, -.05, 2.85)); [o.add(cyl(.16, .16, .06, 14), m, T(.36 * s, -.14, 2.85) @ R(90, 'X')) for s, m in ((1, 'blinkA'), (-1, 'blinkB'))]; o.done()
    # pervane: tehlike şeritli göbek ve rotor (rotor 1 m boyunda, oyunda büyütülür)
    o = Obj('pervane_ayak'); o.add(lathe([(.95, 0), (.8, .12), (.5, .2), (.42, .34)], 24, 'Z'), 't_2a2e3a'); [o.add(box(.3, .1, .06), 'n_ffc21e', R(k * 45, 'Z') @ T(.74, 0, .16)) for k in range(8)]; o.add(cyl(.2, .2, .5, 14), 'chrome', T(0, 0, .5)); o.done()
    o = Obj('pervane_gobek', 50); o.add(lathe([(.5, .42), (.55, .55), (.52, .78), (.34, .98), (.06, 1.06)], 24, 'Z'), 't_e8392c'); o.add(lathe([(.57, .56), (.57, .66)], 24, 'Z'), 'n_ffe04a'); o.done()
    o = Obj('pervane_kanat', 50); bm = bmesh.new(); rows = []; N = 12   # 1 birim boy, gerçek boya x ekseninde ölçeklenir
    for i in range(N + 1):
        t = i / N; wd = (.20 + .20 * math.sin(pi * min(1, t * 1.05) ** .8)) * (1 if t < .93 else 1 - (t - .93) * 6); tw = math.radians(30 - 16 * t)
        rows.append([bm.verts.new((t, u * wd * math.cos(tw), .66 + u * wd * math.sin(tw) + th)) for u, th in ((-1, 0), (0, .045), (1, 0), (0, -.045))])
    for i, (a, b) in enumerate(zip(rows, rows[1:])):
        for k in range(4): bm.faces.new((a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]))
    bm.faces.new(rows[0]); bm.faces.new(rows[-1]); rn(bm)
    lo, hi = bm.copy(), bm; sel = lambda f, a, b: a <= f.calc_center_median().x < b
    for a, b, m in ((0, .25, 't_d5dbe6'), (.25, .42, 't_e8392c'), (.42, .67, 't_d5dbe6'), (.67, .84, 't_e8392c'), (.84, 2, 'n_ffd23a')):
        c = lo.copy(); bmesh.ops.delete(c, geom=[f for f in c.faces if not sel(f, a, b)], context='FACES'); o.add(c, m)
    lo.free(); hi.free(); o.done()
    # simgeler: kule, pagoda, dev kedi, daruma
    o = Obj('kule'); OR, WH = 't_e8562a', 't_f4efe4'
    lv = [(0, 13), (14, 8), (30, 4.6), (48, 2.7), (66, 1.5), (82, .7), (100, .2)]
    for (z0, a), (z1, b) in zip(lv, lv[1:]):
        c = OR if lv.index((z0, a)) % 2 == 0 else WH
        q = [(1, 1), (1, -1), (-1, -1), (-1, 1)]
        for i in range(4):
            (x, y), (x2, y2) = q[i], q[(i + 1) % 4]; r = .1 + a * .055; o.add(tube([(x * a, y * a, z0), (x * b, y * b, z1)], r, 5, 0), c)
            m, k = 3, 0
            for k in range(m):
                t0, t1 = k / m, (k + 1) / m; w0, w1 = a + (b - a) * t0, a + (b - a) * t1; h0, h1 = z0 + (z1 - z0) * t0, z0 + (z1 - z0) * t1
                if z0 == 0 and k == 0: continue
                o.add(tube([(x * w0, y * w0, h0), (x2 * w1, y2 * w1, h1)], r * .5, 4, 0), c); o.add(tube([(x2 * w0, y2 * w0, h0), (x * w1, y * w1, h1)], r * .5, 4, 0), c); o.add(tube([(x * w1, y * w1, h1), (x2 * w1, y2 * w1, h1)], r * .55, 4, 0), c)
    o.add(box(12, 12, 3.4, .3, 1), WH, T(0, 0, 32)); o.add(box(12.2, 12.2, .9), 'n_ffd890', T(0, 0, 32)); o.add(box(5, 5, 2.4, .2, 1), WH, T(0, 0, 67)); o.add(box(5.1, 5.1, .7), 'n_ffd890', T(0, 0, 67)); o.add(ball(.6, 8, 6), 'n_ff3040', T(0, 0, 100.5)); o.done()
    o = Obj('pagoda')
    for k in range(5):
        w = 8 - k * 1.05; z = k * 4.4; o.add(box(w * .7, w * .7, 3), 't_c9402c', T(0, 0, z + 1.6)); o.add(box(w * .72, w * .72, .7), 'n_ffb050', T(0, 0, z + 1.9)); bm = bmesh.new(); r0 = []; r1 = []
        for i in range(8): a = i * pi / 4 + pi / 4; m = 1.42 if i % 2 == 0 else 1; r0.append(bm.verts.new((w * .72 * m * math.cos(a), w * .72 * m * math.sin(a), z + 3.1 + (.55 if i % 2 == 0 else 0)))); r1.append(bm.verts.new((w * .3 * m * math.cos(a), w * .3 * m * math.sin(a), z + 4.5)))
        [bm.faces.new((r0[i], r0[(i + 1) % 8], r1[(i + 1) % 8], r1[i])) for i in range(8)]; bm.faces.new(r0); bm.faces.new(r1); o.add(rn(bm), 't_26304a')
    o.add(cyl(.25, .06, 6, 8), 't_c9a227', T(0, 0, 24.5)); o.done()
    o = Obj('kedi', 60); CW = 't_f6f0e4'
    o.add(ball(2.2, 24, 16, (1, .9, 1.1)), CW, T(0, 0, 2.2)); o.add(ball(1.75, 24, 16, (1.1, .95, .92)), CW, T(0, -.1, 5.3))
    for s in (1, -1): o.add(cyl(.62, .05, 1.1, 10), CW, T(1.15 * s, 0, 6.8) @ R(18 * s, 'Y')); o.add(cyl(.36, .03, .7, 8), 't_e8392c', T(1.15 * s, -.22, 6.75) @ R(18 * s, 'Y')); o.add(ball(.24, 12, 8, (1, .5, 1.2)), 't_15171f', T(.62 * s, -1.68, 5.5)); o.add(ball(.62, 14, 10, (1, 1, .7)), CW, T(1.1 * s, -1.4, .45))
    o.add(ball(.16, 10, 8), 't_e8392c', T(0, -1.8, 5.1)); o.add(lathe([(1.5, 3.75), (1.62, 3.95), (1.5, 4.15)], 24, 'Z'), 't_e8392c'); o.add(ball(.36, 14, 10), 'n_ffc83a', T(0, -1.65, 3.7)); o.add(ball(1.15, 20, 12, (.8, .25, 1.2)), 'n_ffc83a', T(-.7, -2.0, 1.9)); o.done()
    o = Obj('kedikol', 60); o.add(tube([(0, 0, 0), (.25, -.35, 1.3), (.2, -.6, 2.6)], lambda t: .5 + .12 * t, 12, 2), CW); o.add(ball(.68, 14, 10), CW, T(.2, -.65, 2.8)); o.done()
    o = Obj('daruma', 60); o.add(ball(1, 24, 16, (1, .95, 1)), 't_e0352a', T(0, 0, 1)); o.add(ball(.72, 20, 12, (1, .5, .72)), CW, T(0, -.62, 1.2)); [o.add(ball(.2, 12, 8, (1, .4, 1)), 't_15171f', T(.27 * s, -.97, 1.3)) for s in (1, -1)]; [o.add(tube([(.1 * s, -.98, 1.62), (.35 * s, -.93, 1.7), (.6 * s, -.78, 1.55)], .06, 6), 't_15171f') for s in (1, -1)]; o.add(tube([(-.2, -.97, .92), (0, -1, .86), (.2, -.97, .92)], .035, 6), 't_15171f'); o.add(box(.7, .05, .16, .02), 't_e8c53a', T(0, -.93, .5)); o.done((0, 0, 1))
    export('sehir.glb')
kart(); city()
