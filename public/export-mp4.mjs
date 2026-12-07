// Finalise MediaRecorder's fragmented MP4 as a seekable, ordinary MP4.
// Encoded samples are copied, never decoded/re-encoded. Read only box metadata;
// Blob slices retain the original media without duplicating it in JS memory.
const decoder = new TextDecoder();
const encoder = new TextEncoder();
const fail = message => { throw Error('MP4 finalisation: ' + message); };
const u32 = (b, p) => new DataView(b.buffer, b.byteOffset, b.byteLength).getUint32(p);
const i32 = (b, p) => new DataView(b.buffer, b.byteOffset, b.byteLength).getInt32(p);
function u64(b, p) {
  const n = u32(b, p) * 4294967296 + u32(b, p + 4);
  if (!Number.isSafeInteger(n)) fail('64-bit value exceeds safe range');
  return n;
}
function words(...values) {
  const b = new Uint8Array(values.length * 4), v = new DataView(b.buffer);
  values.forEach((n, i) => v.setUint32(i * 4, n));
  return b;
}
function concat(parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0; for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
function box(type, ...parts) {
  const n = 8 + parts.reduce((n, p) => n + p.length, 0);
  if (n > 0xffffffff) fail('metadata box too large');
  return concat([words(n), encoder.encode(type), ...parts]);
}
const full = (type, version, ...parts) => box(type, words(version << 24), ...parts);
function children(b, start = 0, end = b.length) {
  const out = [];
  while (start < end) {
    if (end - start < 8) fail('truncated box header');
    let size = u32(b, start), header = 8;
    if (size === 1) { if (end - start < 16) fail('truncated large box'); size = u64(b, start + 8); header = 16; }
    if (size === 0) size = end - start;
    if (size < header || start + size > end) fail('invalid box size');
    out.push({type: decoder.decode(b.subarray(start + 4, start + 8)), start, data: start + header, end: start + size});
    start += size;
  }
  return out;
}
const within = (b, parent) => children(b, parent.data, parent.end);
const required = (items, type) => items.find(x => x.type === type) || fail('missing ' + type);
const raw = (b, item) => b.subarray(item.start, item.end);
function durationBox(b, item, kind, duration) {
  const out = raw(b, item).slice(), data = item.data - item.start;
  const version = out[data];
  const at = data + (kind === 'tkhd' ? (version ? 28 : 20) : (version ? 24 : 16));
  if (!Number.isSafeInteger(duration) || duration < 0 || (!version && duration > 0xffffffff)) fail('duration exceeds header range');
  const v = new DataView(out.buffer);
  if (version) { v.setUint32(at, Math.floor(duration / 4294967296)); v.setUint32(at + 4, duration >>> 0); }
  else v.setUint32(at, duration);
  return out;
}
function runs(values) {
  const out = []; for (const value of values) {
    const last = out[out.length - 1];
    if (last && last[1] === value) last[0]++; else out.push([1, value]);
  }
  return out;
}
function table(type, rows, version = 0) { return full(type, version, words(rows.length), concat(rows.map(row => words(...row)))); }

export async function finaliseMp4(blob) {
  const top = [];
  for (let at = 0; at < blob.size;) {
    const b = new Uint8Array(await blob.slice(at, at + 16).arrayBuffer());
    if (b.length < 8) fail('truncated file');
    let size = u32(b, 0), header = 8;
    if (size === 1) { if (b.length < 16) fail('truncated large box'); size = u64(b, 8); header = 16; }
    if (!size) size = blob.size - at;
    if (size < header || at + size > blob.size) fail('truncated media');
    top.push({type: decoder.decode(b.subarray(4, 8)), start: at, data: at + header, end: at + size});
    at += size;
  }
  const moov = required(top, 'moov'), ftyp = required(top, 'ftyp');
  if (!top.some(x => x.type === 'moof')) return blob; // Already a regular file.
  if (moov.end - moov.start > 32 * 1024 * 1024) fail('metadata exceeds safe size');
  const b = new Uint8Array(await blob.slice(moov.start, moov.end).arrayBuffer());
  const root = within(b, children(b)[0]), mvhd = required(root, 'mvhd');
  const movieScale = u32(b, mvhd.data + (b[mvhd.data] ? 20 : 12));
  if (!movieScale) fail('invalid movie timescale');
  const defaults = new Map(), mvex = required(root, 'mvex');
  for (const t of within(b, mvex).filter(x => x.type === 'trex')) defaults.set(u32(b, t.data + 4), {
    description: u32(b, t.data + 8), duration: u32(b, t.data + 12), size: u32(b, t.data + 16), flags: u32(b, t.data + 20)
  });
  const tracks = root.filter(x => x.type === 'trak').map(trak => {
    const kids = within(b, trak), tkhd = required(kids, 'tkhd'), mdia = required(kids, 'mdia');
    const mdhd = required(within(b, mdia), 'mdhd');
    const id = u32(b, tkhd.data + (b[tkhd.data] ? 20 : 12));
    const scale = u32(b, mdhd.data + (b[mdhd.data] ? 20 : 12));
    const stbl = required(within(b, required(within(b, mdia), 'minf')), 'stbl');
    if (!scale || !defaults.has(id)) fail('invalid track defaults');
    if (kids.some(x => x.type === 'edts')) fail('pre-existing fragment edit lists are unsupported');
    const stsd = required(within(b, stbl), 'stsd');
    if (u32(b, stsd.data + 4) !== 1) fail('multiple sample descriptions are unsupported');
    const descriptions = children(b, stsd.data + 8, stsd.end);
    if (descriptions.some(x => ['encv', 'enca'].includes(x.type))) fail('encrypted tracks are unsupported');
    return {id, scale, trak, tkhd, mdia, mdhd, stbl, stsd, samples: [], nextDts: 0};
  });
  const mdats = top.filter(x => x.type === 'mdat');
  let bytes = 0; for (const m of mdats) { m.offset = bytes; bytes += m.end - m.data; }
  for (const moof of top.filter(x => x.type === 'moof')) {
    if (moof.end - moof.start > 32 * 1024 * 1024) fail('fragment metadata exceeds safe size');
    const f = new Uint8Array(await blob.slice(moof.start, moof.end).arrayBuffer());
    let previousEnd = moof.start;
    for (const traf of within(f, children(f)[0]).filter(x => x.type === 'traf')) {
      const items = within(f, traf), tfhd = required(items, 'tfhd');
      const flags = u32(f, tfhd.data) & 0xffffff, id = u32(f, tfhd.data + 4);
      const track = tracks.find(t => t.id === id); if (!track) fail('unknown fragment track');
      if (items.some(x => ['senc', 'saiz', 'saio', 'sbgp', 'sgpd'].includes(x.type))) fail('unsupported auxiliary sample data');
      let p = tfhd.data + 8, base = flags & 0x020000 ? moof.start : previousEnd;
      if (flags & 1) { base = u64(f, p); p += 8; }
      const def = {...defaults.get(id)};
      for (const [flag, key] of [[2, 'description'], [8, 'duration'], [16, 'size'], [32, 'flags']]) if (flags & flag) { def[key] = u32(f, p); p += 4; }
      if (p > tfhd.end || def.description !== 1) fail('invalid fragment defaults');
      const tfdt = items.find(x => x.type === 'tfdt');
      let dts = tfdt ? (f[tfdt.data] ? u64(f, tfdt.data + 4) : u32(f, tfdt.data + 4)) : track.nextDts;
      let dataEnd = base;
      for (const run of items.filter(x => x.type === 'trun')) {
        const flags = u32(f, run.data) & 0xffffff, count = u32(f, run.data + 4);
        if (count > 500000 - track.samples.length) fail('too many samples');
        let p = run.data + 8, offset = dataEnd, firstFlags = def.flags;
        if (flags & 1) { offset = base + i32(f, p); p += 4; }
        if (flags & 4) { firstFlags = u32(f, p); p += 4; }
        for (let i = 0; i < count; i++) {
          const sample = {dts, duration: def.duration, size: def.size, flags: i ? def.flags : firstFlags, cts: 0};
          for (const [flag, key] of [[0x100, 'duration'], [0x200, 'size'], [0x400, 'flags'], [0x800, 'cts']]) if (flags & flag) {
            if (p + 4 > run.end) fail('truncated sample table');
            sample[key] = key === 'cts' && f[run.data] === 1 ? i32(f, p) : u32(f, p); p += 4;
          }
          if (!sample.size || !sample.duration) fail('missing sample size or duration');
          const data = mdats.find(m => offset >= m.data && offset + sample.size <= m.end);
          if (!data) fail('sample points outside media');
          sample.offset = data.offset + offset - data.data;
          track.samples.push(sample); offset += sample.size; dts += sample.duration;
        }
        if (p !== run.end) fail('unexpected sample table length');
        dataEnd = offset;
      }
      previousEnd = dataEnd; track.nextDts = dts;
    }
  }
  for (const t of tracks) {
    if (!t.samples.length) fail('empty track');
    t.delay = Math.round(t.samples[0].dts / t.scale * movieScale);
    for (let i = 0; i < t.samples.length - 1; i++) {
      const delta = t.samples[i + 1].dts - t.samples[i].dts;
      if (!(delta > 0) || delta > 0xffffffff) fail('non-increasing sample timestamps');
      t.samples[i].duration = delta;
    }
    t.duration = t.samples.reduce((sum, s) => sum + s.duration, 0);
    t.presentation = t.samples.reduce((end, s) => Math.max(end, s.dts - t.samples[0].dts + s.cts + s.duration), t.duration);
    t.movieDuration = t.delay + Math.ceil(t.presentation / t.scale * movieScale);
  }
  const movieDuration = Math.max(...tracks.map(t => t.movieDuration));
  function makeMoov(payloadStart) {
    const results = root.filter(x => x.type !== 'mvex').map(item => {
      if (item.type === 'mvhd') return durationBox(b, item, 'mvhd', movieDuration);
      if (item.type !== 'trak') return raw(b, item);
      const t = tracks.find(t => t.trak === item), samples = t.samples;
      const stts = table('stts', runs(samples.map(s => s.duration)));
      const stsz = full('stsz', 0, words(0, samples.length), concat(samples.map(s => words(s.size))));
      const co64 = table('co64', samples.map(s => { const o = payloadStart + s.offset; return [Math.floor(o / 4294967296), o >>> 0]; }));
      const stss = table('stss', samples.flatMap((s, i) => (s.flags & 0x10000) ? [] : [[i + 1]]));
      const ctts = samples.some(s => s.cts) ? [table('ctts', runs(samples.map(s => s.cts)), samples.some(s => s.cts < 0) ? 1 : 0)] : [];
      const stbl = box('stbl', raw(b, t.stsd), stts, table('stsc', [[1, 1, 1]]), stsz, co64, stss, ...ctts);
      const rebuild = (parent, replacements) => box(parent.type, ...within(b, parent).map(c => replacements[c.type] || raw(b, c)));
      const minf = required(within(b, t.mdia), 'minf');
      const mdia = rebuild(t.mdia, {mdhd: durationBox(b, t.mdhd, 'mdhd', t.presentation), minf: rebuild(minf, {stbl})});
      const edit = t.delay ? [box('edts', full('elst', 0, words(2, t.delay, 0xffffffff, 0x10000, t.movieDuration - t.delay, 0, 0x10000)))] : [];
      return box('trak', ...within(b, item).map(c => c.type === 'tkhd' ? durationBox(b, c, 'tkhd', t.movieDuration) : c.type === 'mdia' ? mdia : raw(b, c)), ...edit);
    });
    return box('moov', ...results);
  }
  const ftypBytes = new Uint8Array(await blob.slice(ftyp.start, ftyp.end).arrayBuffer());
  const mdatHeader = concat([words(1), encoder.encode('mdat'), words(Math.floor((bytes + 16) / 4294967296), (bytes + 16) >>> 0)]);
  const metadata = makeMoov(ftypBytes.length + makeMoov(0).length + mdatHeader.length);
  return new Blob([ftypBytes, metadata, mdatHeader, ...mdats.map(m => blob.slice(m.data, m.end))], {type: 'video/mp4'});
}
