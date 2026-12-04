// =====================================================================
//  Fysikken til en motvekts-trebuchet, regnet i trebuchet-ens eget
//  loddrette plan (z = bakover, y = opp, origo i bakken under akselen).
//  Ingen Three.js her – ren matematikk, så den også kan testes i Node.
//
//  Tre frihetsgrader (generaliserte koordinater, absolutte vinkler):
//    th = armens vinkel          (0 = langarmen peker bakover, π/2 = rett opp)
//    ps = motvektens hengselvinkel (−π/2 = henger rett ned)
//    al = slyngens vinkel        (retningen fra armtuppen til steinen)
//
//  Punktmassene (motvekt og stein/pung) har posisjoner p(q). Med
//  Jacobi-matrisen J = ∂p/∂q blir Lagrange-ligningene
//      M(q)·q̈ = Q        der  M = I_arm + Σ m·JᵀJ
//                              Q = tyngde − Σ m·Jᵀ(J̇q̇) + friksjon
//  Når steinen ligger i rennen, legges betingelsen «steinen kan ikke gå
//  gjennom bunnen» til med en normalkraft λ (og glidefriksjon μ·λ).
//  Blir λ negativ, letter steinen. Integreres med semi-implisitt Euler
//  med små, faste tidssteg.
// =====================================================================
import { CONFIG } from '../config.js';

const K_POS = 400; // Baumgarte-stabilisering: trekker steinen tilbake til rennen
const K_VEL = 40;

/** Løs A·x = b (n×n) med Gauss-eliminasjon og delvis pivotering. Endrer A og b. */
function solve(A, b) {
  const n = b.length;
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]];
    [b[c], b[p]] = [b[p], b[c]];
    for (let r = c + 1; r < n; r++) {
      const f = A[r][c] / A[c][c];
      for (let k = c; k < n; k++) A[r][k] -= f * A[c][k];
      b[r] -= f * b[c];
    }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = b[r];
    for (let k = r + 1; k < n; k++) s -= A[r][k] * x[k];
    x[r] = s / A[r][r];
  }
  return x;
}

export class TrebuchetSim {
  constructor() {
    const c = CONFIG.trebuchet;
    this.H = c.pivotHeight;
    this.L = c.armLength;
    this.S = c.armShortLength;
    this.Ls = c.slingLength;
    this.Lc = c.counterweightHangLength;
    this.mArm = c.armMass;
    this.mCw = c.counterweightMass;
    // Armen som jevn bjelke fra −S til L: treghetsmoment om akselen og tyngdepunkt.
    this.Ip = (this.mArm * (this.L ** 3 + this.S ** 3)) / (3 * (this.L + this.S));
    this.dArm = (this.L - this.S) / 2;
    this.q = [0, 0, 0];
    this.v = [0, 0, 0];
    this.cock();
  }

  /** Spent stilling: langarmen nede bak, motvekten oppe, steinen i rennen. */
  static cockedPose() {
    const c = CONFIG.trebuchet;
    const th = -Math.asin((c.pivotHeight - c.tipClearance) / c.armLength);
    const s = (c.tipClearance - CONFIG.stone.radius) / c.slingLength;
    const al = Math.atan2(-s, -Math.sqrt(1 - s * s)); // slyngen ligger fremover langs rennen
    return [th, -Math.PI / 2, al];
  }

  cock() {
    this.q = TrebuchetSim.cockedPose();
    this.v = [0, 0, 0];
    this.loaded = true;   // steinen ligger i slyngen
    this.contact = true;  // steinen/pungen ligger mot rennen/bakken
    this.time = 0;        // sekunder siden utløsning
  }

  get endMass() {
    const c = CONFIG.trebuchet;
    return this.loaded ? CONFIG.stone.mass + c.pouchMass : c.pouchMass;
  }

  get endRadius() {
    return this.loaded ? CONFIG.stone.radius : CONFIG.trebuchet.pouchRadius;
  }

  // ------------------------------------------------------------ Geometri (z, y)

  tipPos() {
    const [th] = this.q;
    return [this.L * Math.cos(th), this.H + this.L * Math.sin(th)];
  }

  shortEndPos() {
    const [th] = this.q;
    return [-this.S * Math.cos(th), this.H - this.S * Math.sin(th)];
  }

  counterweightPos() {
    const [, ps] = this.q;
    const [z, y] = this.shortEndPos();
    return [z + this.Lc * Math.cos(ps), y + this.Lc * Math.sin(ps)];
  }

  /** Steinens (eller den tomme pungens) posisjon. */
  endPos() {
    const [, , al] = this.q;
    const [z, y] = this.tipPos();
    return [z + this.Ls * Math.cos(al), y + this.Ls * Math.sin(al)];
  }

  /** Steinens fart [vz, vy] = J·q̇. */
  endVel() {
    const [th, , al] = this.q;
    const [w1, , w3] = this.v;
    return [
      -this.L * Math.sin(th) * w1 - this.Ls * Math.sin(al) * w3,
      this.L * Math.cos(th) * w1 + this.Ls * Math.cos(al) * w3,
    ];
  }

  // ------------------------------------------------------------ Dynamikk

  _massMatrix() {
    const [th, ps, al] = this.q;
    const { L, S, Ls, Lc } = this;
    const st = Math.sin(th), ct = Math.cos(th);
    const sp = Math.sin(ps), cp = Math.cos(ps);
    const sa = Math.sin(al), ca = Math.cos(al);
    // Jacobi-matriser: rad 0 = z, rad 1 = y; kolonner = (th, ps, al)
    const Jc = [[S * st, -Lc * sp, 0], [-S * ct, Lc * cp, 0]];
    const Js = [[-L * st, 0, -Ls * sa], [L * ct, 0, Ls * ca]];
    const M = [[this.Ip, 0, 0], [0, 0, 0], [0, 0, 0]];
    const add = (m, J) => {
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 3; j++) M[i][j] += m * (J[0][i] * J[0][j] + J[1][i] * J[1][j]);
    };
    add(this.mCw, Jc);
    add(this.endMass, Js);
    return { M, Jc, Js, st, ct, sp, cp, sa, ca };
  }

  /** Regner ut q̈ (og oppdaterer kontakt-flagget hvis steinen letter). */
  _accelerations() {
    const c = CONFIG.trebuchet;
    const g = CONFIG.physics.gravity;
    const { L, S, Ls, Lc } = this;
    const [w1, w2, w3] = this.v;
    const { M, Jc, Js, st, ct, sp, cp, sa, ca } = this._massMatrix();
    const mS = this.endMass;

    // J̇·q̇ (sentripetalledd) for motvekt og stein
    const aC = [S * w1 * w1 * ct - Lc * w2 * w2 * cp, S * w1 * w1 * st - Lc * w2 * w2 * sp];
    const aS = [-L * w1 * w1 * ct - Ls * w3 * w3 * ca, -L * w1 * w1 * st - Ls * w3 * w3 * sa];

    const Q = [-this.mArm * g * this.dArm * ct, 0, 0];
    for (let i = 0; i < 3; i++) {
      Q[i] += this.mCw * (Jc[0][i] * -aC[0] + Jc[1][i] * (-g - aC[1]));
      Q[i] += mS * (Js[0][i] * -aS[0] + Js[1][i] * (-g - aS[1]));
    }
    // Friksjon i akselen og de to hengslene
    Q[0] -= c.pivotFriction * w1;
    const rc = w2 - w1;
    Q[1] -= c.counterweightFriction * rc;
    Q[0] += c.counterweightFriction * rc;
    const rs = w3 - w1;
    Q[2] -= c.slingFriction * rs;
    Q[0] += c.slingFriction * rs;

    if (this.contact) {
      const Jy = Js[1];
      const Jt = Js[0];
      const vt = Jt[0] * w1 + Jt[2] * w3;
      const vy = Jy[0] * w1 + Jy[2] * w3;
      const f = -c.troughFriction * Math.tanh(vt / 0.05); // glidefriksjon mot fartsretningen
      const y = this.endPos()[1] - this.endRadius;
      const A = [
        [M[0][0], M[0][1], M[0][2], -(Jy[0] + f * Jt[0])],
        [M[1][0], M[1][1], M[1][2], -(Jy[1] + f * Jt[1])],
        [M[2][0], M[2][1], M[2][2], -(Jy[2] + f * Jt[2])],
        [Jy[0], Jy[1], Jy[2], 0],
      ];
      const b = [Q[0], Q[1], Q[2], -aS[1] - K_VEL * vy - K_POS * y];
      const x = solve(A, b);
      if (x[3] >= 0) return [x[0], x[1], x[2]];
      this.contact = false; // normalkraften ville trukket steinen ned: den letter
    }
    return solve(M, Q);
  }

  /** Ett tidssteg (semi-implisitt Euler). */
  step(dt) {
    const acc = this._accelerations();
    for (let i = 0; i < 3; i++) {
      this.v[i] += acc[i] * dt;
      this.q[i] += this.v[i] * dt;
    }
    this.time += dt;

    // Treffer steinen/pungen bakken igjen: uelastisk støt og kontakt på.
    if (!this.contact) {
      const y = this.endPos()[1] - this.endRadius;
      const { M, Js } = this._massMatrix();
      const Jy = Js[1];
      const vy = Jy[0] * this.v[0] + Jy[2] * this.v[2];
      if (y < 0 && vy < 0) {
        const x = solve(M.map((r) => r.slice()), Jy.slice());
        const k = -vy / (Jy[0] * x[0] + Jy[1] * x[1] + Jy[2] * x[2]);
        for (let i = 0; i < 3; i++) this.v[i] += k * x[i];
        this.contact = true;
      }
    }
  }

  /** Slipp steinen fra kroken. Returnerer steinens posisjon og fart i planet. */
  release() {
    const pos = this.endPos();
    const vel = this.endVel();
    this.loaded = false;
    return { pos, vel };
  }
}
