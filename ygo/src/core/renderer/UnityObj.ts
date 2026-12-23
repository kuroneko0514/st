/** UnityPy may emit v/vt/vn indices for absent streams. Validate the streams
 * OBJLoader actually reads, using counts at each face for relative indices. */
export function normalizeUnityObjFaces(source: string): string {
  const counts = { v: 0, vt: 0, vn: 0 };
  const decimal = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;
  function index(value: string, stream: keyof typeof counts) {
    const n = Number(value);
    if (!/^[+-]?\d+$/.test(value) || !n || Math.abs(n) > counts[stream])
      throw new Error('Invalid Unity OBJ ' + stream + ' index: ' + value);
    return value;
  }
  return source.replace(/^[ \t]*(?:v[nt]?|f)\b[^\r\n]*/gm, line => {
    const clean = line.split('#', 1)[0].trim();
    const [kind, ...fields] = clean.split(/\s+/);
    if (kind === 'v' || kind === 'vt' || kind === 'vn') {
      if (fields.length < (kind === 'vt' ? 2 : 3) ||
          fields.some(value => !decimal.test(value) || !Number.isFinite(Math.fround(Number(value)))))
        throw new Error('Invalid Unity OBJ ' + kind + ' coordinates');
      counts[kind]++;
      return line.includes('#') ? clean : line;
    }
    if (fields.length < 3) throw new Error('Invalid Unity OBJ face');
    let layout: string | undefined;
    const vertices = fields.map(vertex => {
      const [position, uv, normal, extra] = vertex.split('/');
      if (extra !== undefined) throw new Error('Invalid Unity OBJ vertex');
      const p = index(position, 'v');
      const t = counts.vt && uv ? index(uv, 'vt') : '';
      const n = counts.vn && normal ? index(normal, 'vn') : '';
      const attributes = (t ? 't' : '') + (n ? 'n' : '');
      layout ??= attributes;
      if (layout !== attributes) throw new Error('Inconsistent Unity OBJ face attributes');
      return n ? p + '/' + t + '/' + n : t ? p + '/' + t : p;
    });
    if (!line.includes('#') && vertices.every((v, i) => v === fields[i])) return line;
    return 'f ' + vertices.join(' ');
  });
}
