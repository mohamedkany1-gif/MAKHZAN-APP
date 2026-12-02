// Data layer: cloud (Supabase) or demo (this phone only). Same API for both.
(function () {
  const C = window.ERP_CONFIG || {};
  const TABLES = ['items', 'item_ids', 'documents', 'document_lines'];
  if (!(C.SUPABASE_URL && C.SUPABASE_ANON_KEY) || C.EQUIPMENT_TABLE) TABLES.push('equipment');
  const now = () => new Date().toISOString();
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));
  const cloud = !!(C.SUPABASE_URL && C.SUPABASE_ANON_KEY);
  const DB = { mode: cloud ? 'cloud' : 'demo', ws: null, user: null, uid, now, TABLES };
  let sb = null;

  // ---------- demo store ----------
  const KEY = 'erp_demo_v1';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } };
  let D = load() || { t: { items: [], item_ids: [], documents: [], document_lines: [] }, settings: {}, backups: [], photos: {} };
  D.t = D.t || {}; ['items', 'item_ids', 'documents', 'document_lines', 'equipment'].forEach(k => { D.t[k] = D.t[k] || []; });
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { alert('مساحة التخزين على الموبايل خلصت. اعمل نسخة احتياطية وامسح صور قديمة.'); } };

  function chk(r) {
    if (r.error) {
      // the technical detail stays in the console; the screen gets a short generic message (no table/policy names)
      console.error('db', r.error.code, r.error.message);
      const c = String(r.error.code || ''), m = String(r.error.message || '');
      if (/no access/i.test(m)) throw new Error('الحساب ده مش مضاف للمخزن. كلم مدير المخزن.');
      if (c === '42501' || /row-level security|permission denied|JWT|not allowed|admins only/i.test(m)) throw new Error('مفيش صلاحية للعملية دي.');
      if (/password too short/i.test(m)) throw new Error('كلمة السر قصيرة (8 حروف على الأقل).');
      if (/user not found/i.test(m)) throw new Error('المستخدم ده مش موجود في المخزن.');
      throw new Error('مشكلة في الاتصال بالسيرفر. جرّب تاني.');
    }
    return r.data;
  }

  DB.init = async function () {
    if (!cloud) { DB.ws = 'demo'; DB.user = { email: 'demo@local' }; return { ok: true }; }
    sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY);
    const s = (await sb.auth.getSession()).data.session;
    if (!s) return { ok: false, needLogin: true };
    DB.user = s.user;
    const b = await sb.rpc('bootstrap_workspace', { p_name: 'Sigma' });
    if (b.error && /no access/i.test(b.error.message || '')) return { ok: false, noAccess: true };
    DB.ws = chk(b);
    try { const m = await sb.from('members').select('role').eq('user_id', s.user.id).limit(1); DB.isAdmin = !!(m.data && m.data[0] && m.data[0].role === 'admin'); } catch (x) { DB.isAdmin = false; }
    return { ok: true };
  };
  // login by NAME: the name maps to an internal email behind the scenes (Arabic names are hex-encoded)
  DB.nameToEmail = function (name) {
    name = String(name || '').trim().toLowerCase(); if (name.includes('@')) return name;
    if (/^[a-z0-9._-]+$/.test(name)) return name + '@sigma-store.app';
    return 'u' + Array.from(new TextEncoder().encode(name)).map(b => b.toString(16).padStart(2, '0')).join('') + '@sigma-store.app';
  };
  DB.login = async function (name, password) {
    if (!cloud) return;
    const r = await sb.auth.signInWithPassword({ email: DB.nameToEmail(name), password });
    if (r.error) throw new Error('الاسم أو كلمة السر غلط');
  };
  DB.changePassword = async function (pw) { if (!cloud) return; const r = await sb.auth.updateUser({ password: pw }); if (r.error) throw new Error('مقدرتش أغيّر كلمة السر. جرّب كلمة أقوى أو سجّل دخول تاني.'); };
  // admin only (the server checks the role again; these are not hidden-button security)
  DB.adminAdd = async function (name) { return chk(await sb.rpc('admin_add_member', { p_email: DB.nameToEmail(name) })); };
  DB.adminReset = async function (name, pw) { return chk(await sb.rpc('admin_reset_password', { p_email: DB.nameToEmail(name), p_new: pw })); };
  DB.logout = async function () { if (cloud) await sb.auth.signOut(); };

  async function cloudAll(t, withDeleted) {
    let out = [], from = 0;
    for (;;) {
      let q = sb.from(t).select('*').eq('workspace_id', DB.ws).order('created_at', { ascending: true }).range(from, from + 999);
      if (!withDeleted) q = q.is('deleted_at', null);
      const d = chk(await q);
      out = out.concat(d);
      if (d.length < 1000) break;
      from += 1000;
    }
    return out;
  }

  DB.list = async function (t) {
    if (!cloud) return D.t[t].filter(r => !r.deleted_at);
    return cloudAll(t, false);
  };
  DB.listDeleted = async function (t) {
    if (!cloud) return D.t[t].filter(r => r.deleted_at);
    const all = await cloudAll(t, true);
    return all.filter(r => r.deleted_at);
  };
  DB.save = async function (t, row) {
    row = Object.assign({}, row);
    row.id = row.id || uid();
    row.workspace_id = DB.ws;
    row.updated_at = now();
    if (!cloud) {
      const i = D.t[t].findIndex(r => r.id === row.id);
      if (i >= 0) D.t[t][i] = Object.assign({}, D.t[t][i], row); else { row.created_at = now(); D.t[t].push(row); }
      persist(); return row;
    }
    return chk(await sb.from(t).upsert(row).select().single());
  };
  DB.saveMany = async function (t, rows) {
    if (!rows.length) return [];
    rows = rows.map(r => Object.assign({}, r, { id: r.id || uid(), workspace_id: DB.ws, updated_at: now() }));
    if (!cloud) { rows.forEach(r => { const i = D.t[t].findIndex(x => x.id === r.id); if (i >= 0) D.t[t][i] = Object.assign({}, D.t[t][i], r); else { r.created_at = now(); D.t[t].push(r); } }); persist(); return rows; }
    for (let i = 0; i < rows.length; i += 400) chk(await sb.from(t).upsert(rows.slice(i, i + 400)));
    return rows;
  };
  DB.setDeleted = async function (t, id, on) {
    const val = on ? now() : null;
    if (!cloud) { const r = D.t[t].find(x => x.id === id); if (r) r.deleted_at = val; persist(); return; }
    chk(await sb.from(t).update({ deleted_at: val }).eq('id', id).eq('workspace_id', DB.ws));
  };
  DB.remove = async function (t, id) { return DB.setDeleted(t, id, true); };
  DB.restore = async function (t, id) { return DB.setDeleted(t, id, false); };
  DB.removeWhere = async function (t, col, val) {
    if (!cloud) { D.t[t].forEach(r => { if (r[col] === val && !r.deleted_at) r.deleted_at = now(); }); persist(); return; }
    chk(await sb.from(t).update({ deleted_at: now() }).eq(col, val).eq('workspace_id', DB.ws).is('deleted_at', null));
  };
  DB.restoreWhere = async function (t, col, val) {
    if (!cloud) { D.t[t].forEach(r => { if (r[col] === val) r.deleted_at = null; }); persist(); return; }
    chk(await sb.from(t).update({ deleted_at: null }).eq(col, val).eq('workspace_id', DB.ws));
  };

  // ---------- settings ----------
  DB.getSettings = async function () {
    if (!cloud) return D.settings || {};
    const d = chk(await sb.from('settings').select('data').eq('workspace_id', DB.ws).maybeSingle());
    return (d && d.data) || {};
  };
  DB.saveSettings = async function (obj) {
    if (!cloud) { D.settings = obj; persist(); return; }
    chk(await sb.from('settings').upsert({ workspace_id: DB.ws, data: obj, updated_at: now() }));
  };

  // ---------- snapshot / backup / restore ----------
  DB.snapshot = async function () {
    const snap = {};
    for (const t of TABLES) snap[t] = cloud ? await cloudAll(t, true) : D.t[t].map(r => Object.assign({}, r));
    snap.settings = await DB.getSettings();
    return snap;
  };
  DB.makeBackup = async function (kind) {
    if (!cloud) {
      const snap = await DB.snapshot();
      const id = uid();
      D.backups.push({ id, created_at: now(), kind: kind || 'manual', row_counts: { items: snap.items.length, documents: snap.documents.length, lines: snap.document_lines.length }, data: snap });
      const auto = D.backups.filter(b => b.kind === 'auto');
      if (auto.length > 14) { const drop = new Set(auto.slice(0, auto.length - 14).map(b => b.id)); D.backups = D.backups.filter(b => !drop.has(b.id)); }
      persist(); return id;
    }
    return chk(await sb.rpc('make_backup', { p_ws: DB.ws, p_kind: kind || 'manual' }));
  };
  DB.listBackups = async function () {
    if (!cloud) return D.backups.map(b => ({ id: b.id, created_at: b.created_at, kind: b.kind, row_counts: b.row_counts })).reverse();
    return chk(await sb.from('backups').select('id,created_at,kind,row_counts').eq('workspace_id', DB.ws).order('created_at', { ascending: false }).limit(60));
  };
  DB.getBackup = async function (id) {
    if (!cloud) return (D.backups.find(b => b.id === id) || {}).data;
    return chk(await sb.from('backups').select('data').eq('id', id).single()).data;
  };
  // Restore = put every row back as it was in the snapshot; rows created after it go to the trash (never hard-deleted).
  DB.applySnapshot = async function (snap) {
    await DB.makeBackup('before_restore');
    for (const t of TABLES) {
      const snapRows = (snap[t] || []).map(r => Object.assign({}, r));
      const ids = new Set(snapRows.map(r => r.id));
      const cur = cloud ? await cloudAll(t, true) : D.t[t].slice();
      const extra = cur.filter(r => !ids.has(r.id) && !r.deleted_at).map(r => Object.assign({}, r, { deleted_at: now() }));
      if (!cloud) { D.t[t] = snapRows.concat(extra.map(r => r)); const keep = new Map(D.t[t].map(r => [r.id, r])); D.t[t] = Array.from(keep.values()); continue; }
      // parents before children
      await DB.saveMany(t, snapRows.map(r => Object.assign({}, r, { workspace_id: DB.ws })));
      await DB.saveMany(t, extra);
    }
    if (snap.settings) await DB.saveSettings(snap.settings);
    if (!cloud) persist();
  };
  DB.lastBackupAt = async function () {
    const l = await DB.listBackups();
    return l.length ? l[0].created_at : null;
  };

  // ---------- photos ----------
  DB.uploadPhoto = async function (blob) {
    const name = DB.ws + '/' + uid() + '.jpg';
    if (!cloud) { const url = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); }); D.photos[name] = url; persist(); return name; }
    const r = await sb.storage.from('photos').upload(name, blob, { contentType: 'image/jpeg' });
    if (r.error) throw new Error(r.error.message);
    return name;
  };
  const urlCache = {};
  DB.photoUrl = async function (path) {
    if (!path) return '';
    if (!cloud) return D.photos[path] || '';
    if (urlCache[path] && urlCache[path].exp > Date.now()) return urlCache[path].url;
    const r = await sb.storage.from('photos').createSignedUrl(path, 3600);
    if (r.error) return '';
    urlCache[path] = { url: r.data.signedUrl, exp: Date.now() + 3000 * 1000 };
    return r.data.signedUrl;
  };

  DB.resetDemo = function () { localStorage.removeItem(KEY); location.reload(); };
  DB._demoData = () => D;
  window.DB = DB;
})();
