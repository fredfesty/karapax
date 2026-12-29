import { Model, M, tint, loft, box, cbox, cyl, cap, torus, sphere, ellipsoid, extrude, mirY, mirZ, union, sunion, sub, inter, move, rot, at, rep, polar, lathe, tube, hose, groove, shell, grow, curve, field, poly2, plane, clamp } from './_kit.mjs';

// wing with aerofoil thickness, built from a planform outline
const wing = (pts, zc, th) => { const f = poly2(pts); const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); const b = [Math.min(...xs), Math.min(...ys), -0.4, Math.max(...xs), Math.max(...ys), 0.6]; return { d: (x, y, z) => { const d = f(x, y), t = th(x, y, d), q = Math.abs(z - zc(x, y)) - t; return Math.max(d, q * 0.93); }, b }; };

export const models = {
  // player ship "Lancet": nose +x, dorsal +z, about 2.7 long
  ship: () => {
    const m = new Model('ship', { res: 0.0112, ao: 0.45, err: 0.22, maxLen: 14, wear: 0.25, dirt: 0.7 });
    const hull = loft(-1.02, 1.42,
      [[-1.02, .17], [-.7, .235], [-.3, .25], [.1, .235], [.5, .175], [.9, .10], [1.2, .05], [1.42, .012]],
      [[-1.02, .15], [-.7, .235], [-.3, .255], [.05, .225], [.45, .13], [.9, .065], [1.2, .03], [1.42, .004]],
      [[-1.02, -.13], [-.6, -.16], [0, -.16], [.5, -.115], [.9, -.07], [1.2, -.035], [1.42, -.012]], 2.6);
    m.add(hull, M.white);
    // chin and keel
    m.add(loft(-.95, .95, [[-.95, .10], [-.2, .13], [.5, .08], [.95, .03]], [[-.95, -.05], [.95, -.03]], [[-.95, -.20], [-.3, -.235], [.4, -.17], [.95, -.075]], 3), M.gun);
    // engine nacelles
    const nac = mirY(move(loft(-.98, .36, [[-.98, .105], [-.5, .125], [.1, .11], [.36, .092]], [[-.98, .09], [-.5, .13], [.1, .115], [.36, .085]], [[-.98, -.09], [-.4, -.12], [.36, -.075]], 4.2), 0, .335, -.015));
    m.add(nac, M.white, .03);
    m.cut(mirY(box(.36, .335, -.01, .16, .068, .056, .02)), M.dark);
    m.add(mirY(box(.24, .335, -.01, .012, .066, .054, .004)), M.gun);
    m.add(mirY(union(...[0, 1, 2].map(i => box(.30, .335, -.043 + i * .033, .05, .066, .005)))), M.steel);
    // main wings: swept with cranked trailing edge
    const W = [[.12, .36], [-.18, .60], [-.62, 1.06], [-.93, 1.10], [-.86, .92], [-.80, .60], [-.86, .36]];
    const wz = (x, y) => -.02 - (y - .36) * .11, wt = (x, y, d) => clamp(-d * .32, 0, 1) * (1 - (y - .36) * .85) * .30 + .009;
    const wg = wing(W, wz, (x, y, d) => Math.min(wt(x, y, d), .042 - (y - .36) * .030));
    m.add(mirY(wg), M.white, .02);
    m.paint(mirY(extrude([[-.42, .855], [-.60, 1.045], [-.95, 1.12], [-.95, .96], [-.7, .855]], -.4, .4)), M.red);
    m.paint(mirY(extrude([[.02, .44], [-.02, .47], [-.85, .47], [-.85, .44]], -.4, .02)), M.red);
    // control surfaces and wing grooves
    const gy = [.56, .74]; m.cut(mirY(groove(wg, union(...gy.map(y => box(-.45, y, 0, .6, .006, .2)), rot(box(0, 0, 0, .006, .9, .3), 0, 0, 0)), .009)), M.dark);
    m.cut(mirY(groove(wg, move(rot(box(0, 0, 0, .006, .5, .3), 0, 0, -8), -.69, .7, 0), .012)), M.dark);
    // wing-tip cannons
    m.add(mirY(union(cyl(-.66, 1.08, -.10, 'x', .043, .30, .015), cyl(-.24, 1.08, -.10, 'x', .021, .17))), M.gun);
    m.add(mirY(union(cyl(-.44, 1.08, -.10, 'x', .050, .03, .008), cyl(-.84, 1.08, -.10, 'x', .050, .03, .008))), M.red);
    m.add(mirY(union(torus(-.10, 1.08, -.10, 'x', .021, .008), torus(-.16, 1.08, -.10, 'x', .021, .007))), M.steel);
    m.cut(mirY(cyl(-.08, 1.08, -.10, 'x', .012, .05)), M.dark);
    // canards
    m.add(mirY(wing([[.86, .07], [.70, .26], [.60, .30], [.56, .27], [.58, .08]], () => -.02, (x, y, d) => Math.min(.02, -d * .4 + .006))), M.white);
    m.paint(mirY(extrude([[.75, .21], [.70, .32], [.5, .32], [.5, .21]], -.1, .1)), M.red);
    // tail fins, slanted outward
    const fin = at(extrude([[.02, 0], [-.34, .30], [-.50, .31], [-.44, 0]], -.016, .016, { bevel: .012 }), -.50, .335, .07, 66, 0, 0);
    m.add(mirY(fin), M.white, .012);
    m.paint(mirY(at(extrude([[.1, .2], [-.6, .2], [-.6, .4], [.1, .4]], -.1, .1), -.50, .335, .07, 66, 0, 0)), M.red);
    // dorsal spine: machinery hump behind the canopy
    m.add(loft(-1.0, .02, [[-1, .06], [-.6, .085], [.02, .07]], [[-1, .19], [-.6, .29], [-.2, .30], [.02, .25]], [[-1, 0], [.02, 0]], 3.4), M.gun, .01);
    m.add(rep(move(box(0, 0, 0, .018, .098, .02, .006), -.52, 0, .285), 'x', .075, -3, 3), M.steel);
    m.add(mirY(tube([[-.10, .10, .21, .017], [-.35, .125, .235, .017], [-.65, .12, .225, .017], [-.9, .09, .17, .017]], 6)), M.brass);
    // canopy
    const can = ellipsoid(.27, 0, .125, .36, .125, .15);
    m.cut(grow(can, .016), M.gun);
    m.add(can, M.glassAmber);
    m.add(inter(shell(grow(can, .004), .012), union(box(.27, 0, .2, .012, .3, .3), box(.06, 0, .2, .010, .3, .3), box(.47, 0, .2, .010, .3, .3))), M.gun);
    // hull grooves
    m.cut(groove(hull, union(box(.72, 0, 0, .006, .4, .4), box(-.16, 0, 0, .006, .4, .4), box(-.62, 0, 0, .006, .4, .4), box(1.13, 0, 0, .006, .4, .4)), .010), M.dark);
    m.cut(groove(nac, union(box(.02, 0, 0, .006, .6, .4), box(-.36, 0, 0, .006, .6, .4), box(-.74, 0, 0, .006, .6, .4)), .010), M.dark);
    m.cut(groove(hull, mirY(rot(box(.55, .06, 0, .55, .005, .4), 0, 0, -4)), .009), M.dark);
    m.paint(box(1.35, 0, 0, .16, .3, .3), M.red);
    m.paint(mirY(extrude([[.60, .0], [.44, .20], [.38, .20], [.54, .0]], .0, .3)), M.red);
    // nacelle vents
    m.cut(mirY(rep(move(rot(box(0, 0, 0, .011, .062, .03), 0, -28, 0), -.19, .335, .115), 'x', .043, -2, 2)), M.dark);
    // engines
    const noz = (R, L) => lathe([[R * .62, 0], [R * .80, 0], [R * .84, -L * .25], [R, -L * .55], [R * .86, -L], [R * .76, -L], [R * .84, -L * .55], [R * .62, -L * .2]], 'x');
    m.add(at(cyl(0, 0, 0, 'x', .165, .06, .01), -1.05, 0, .01), M.gun); m.add(at(noz(.20, .25), -1.06, 0, .01), M.steel); m.add(at(cyl(0, 0, 0, 'x', .135, .012), -1.12, 0, .01), M.glowBlue);
    m.add(mirY(at(cyl(0, 0, 0, 'x', .085, .05, .01), -1.0, .335, -.01)), M.gun); m.add(mirY(at(noz(.105, .17), -1.02, .335, -.01)), M.steel); m.add(mirY(at(cyl(0, 0, 0, 'x', .070, .01), -1.06, .335, -.01)), M.glowBlue);
    m.add(at(polar(box(0, .172, 0, .07, .012, .012, .003), 10, 'x'), -1.17, 0, .01), M.gun);
    // running lights
    m.add(mirY(sphere(-.90, 1.10, -.06, .018)), M.glowRed); m.add(mirY(box(.05, .447, -.01, .10, .006, .010)), M.glowCyan);
    return m;
  },
};
