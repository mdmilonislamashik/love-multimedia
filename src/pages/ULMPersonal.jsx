import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../supabaseClient';

const BUCKET = 'ulm-drive';
const ROOT = null;

export default function ULMPersonal() {
  const [user, setUser] = useState(null);
  const [items, setItems] = useState([]);
  const [folder, setFolder] = useState(ROOT);
  const [history, setHistory] = useState([]);
  const [section, setSection] = useState('drive');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  const loadItems = useCallback(async (uid) => {
    const { data, error } = await supabase.from('drive_items')
      .select('*').eq('owner_id', uid).order('created_at', { ascending: false });
    if (error) throw error;
    setItems(data || []);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data: { user: currentUser }, error } = await supabase.auth.getUser();
      if (error || !currentUser) {
        window.location.assign('/login');
        return;
      }
      if (!active) return;
      setUser(currentUser);
      try { await loadItems(currentUser.id); }
      catch (e) { setMessage('Drive load failed: ' + e.message); }
      finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [loadItems]);

  const visible = useMemo(() => {
    let list = items;
    if (section === 'starred') list = list.filter(x => x.is_starred && !x.is_archived);
    else if (section === 'archive') list = list.filter(x => x.is_archived);
    else if (section === 'recent') list = list.filter(x => !x.is_archived).slice(0, 20);
    else list = list.filter(x => x.parent_id === folder && !x.is_archived);
    return list.filter(x => x.name.toLowerCase().includes(query.toLowerCase()));
  }, [items, section, folder, query]);

  const usedBytes = items.filter(x => x.item_type === 'file').reduce((sum, x) => sum + Number(x.size_bytes || 0), 0);
  const usedGB = usedBytes / (1024 ** 3);
  const usage = Math.min(100, usedGB / 5 * 100);

  const createFolder = async () => {
    const name = window.prompt('Folder name');
    if (!name?.trim() || !user) return;
    setBusy(true);
    try {
      const { error } = await supabase.from('drive_items').insert({
        owner_id: user.id, name: name.trim(), item_type: 'folder', parent_id: folder
      });
      if (error) throw error;
      await loadItems(user.id);
      setMessage('Folder created.');
    } catch (e) { setMessage(e.message); }
    finally { setBusy(false); }
  };

  const uploadFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !user) return;
    if (usedBytes + file.size > 5 * 1024 ** 3) {
      setMessage('Your 5 GB drive quota would be exceeded.');
      return;
    }
    setBusy(true);
    const randomId = (window.crypto && typeof window.crypto.randomUUID === 'function') ? window.crypto.randomUUID() : (Date.now().toString(36) + '-' + Math.random().toString(36).slice(2));
    const path = user.id + '/' + randomId + '-' + file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    try {
      const { error: storageError } = await supabase.storage.from(BUCKET).upload(path, file, {
        contentType: file.type || 'application/octet-stream', upsert: false
      });
      if (storageError) throw storageError;
      const { error: rowError } = await supabase.from('drive_items').insert({
        owner_id: user.id, name: file.name, item_type: 'file', parent_id: folder,
        storage_path: path, mime_type: file.type || null, size_bytes: file.size
      });
      if (rowError) {
        await supabase.storage.from(BUCKET).remove([path]);
        throw rowError;
      }
      await loadItems(user.id);
      setMessage('File uploaded and synced to your account.');
    } catch (e) { setMessage('Upload failed: ' + e.message); }
    finally { setBusy(false); }
  };

  const updateItem = async (item, patch) => {
    setBusy(true);
    try {
      const { error } = await supabase.from('drive_items').update(patch)
        .eq('id', item.id).eq('owner_id', user.id);
      if (error) throw error;
      await loadItems(user.id);
    } catch (e) { setMessage(e.message); }
    finally { setBusy(false); }
  };

  const deleteItem = async (item) => {
    if (!window.confirm('Delete this item permanently?')) return;
    setBusy(true);
    try {
      const descendants = new Set([item.id]);
      let changed = true;
      while (changed) {
        changed = false;
        items.forEach((entry) => {
          if (entry.parent_id && descendants.has(entry.parent_id) && !descendants.has(entry.id)) {
            descendants.add(entry.id);
            changed = true;
          }
        });
      }
      const deleting = items.filter((entry) => descendants.has(entry.id));
      const paths = deleting.filter((entry) => entry.item_type === 'file' && entry.storage_path).map((entry) => entry.storage_path);
      for (let i = 0; i < paths.length; i += 100) {
        const { error } = await supabase.storage.from(BUCKET).remove(paths.slice(i, i + 100));
        if (error) throw error;
      }
      const { error } = await supabase.from('drive_items').delete()
        .eq('id', item.id).eq('owner_id', user.id);
      if (error) throw error;
      await loadItems(user.id);
      setMessage('Item and all contents deleted.');
    } catch (e) { setMessage('Delete failed: ' + e.message); }
    finally { setBusy(false); }
  };

  const openItem = async (item) => {
    if (item.item_type === 'folder') {
      setHistory(h => [...h, folder]);
      setFolder(item.id);
      setSection('drive');
      return;
    }
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(item.storage_path, 60);
    if (error) { setMessage(error.message); return; }
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  };

  const goBack = () => {
    if (!history.length) { setFolder(ROOT); return; }
    setFolder(history[history.length - 1]);
    setHistory(h => h.slice(0, -1));
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) setMessage(error.message);
    else window.location.assign('/');
  };

  if (loading) return <div style={styles.loading}>Loading your private cloud drive…</div>;

  return (
    <div className="ulm-drive-page" style={styles.page}>
      <style>{`@media (max-width: 720px) {.ulm-drive-page { flex-direction: column !important; }.drive-sidebar { width: auto !important; display: grid !important; grid-template-columns: repeat(2, minmax(0, 1fr)); padding: 14px !important; }.drive-sidebar > :first-child, .drive-sidebar .storage, .drive-sidebar .logout { grid-column: 1 / -1; }.drive-main { padding: 14px !important; }.drive-main header { flex-wrap: wrap; }.drive-main header input { flex-basis: 65%; }.drive-main header span { flex-basis: 100%; max-width: 100% !important; }.drive-main > div[role="status"] { overflow-wrap: anywhere; }}`}</style>
      <aside className="drive-sidebar" style={styles.sidebar}>
        <div style={styles.brand}>ULM <span>CLOUD</span></div>
        <button style={styles.primary} onClick={createFolder} disabled={busy}>＋ New Folder</button>
        <label style={styles.upload}>
          {busy ? 'Please wait…' : '↑ Upload File'}
          <input type="file" onChange={uploadFile} disabled={busy} hidden />
        </label>
        {['drive','recent','starred','archive'].map(x =>
          <button key={x} onClick={() => { setSection(x); setFolder(ROOT); setHistory([]); }}
            style={section === x ? styles.activeNav : styles.nav}>
            {({drive:'☁️ My Drive',recent:'🕒 Recent',starred:'⭐ Starred',archive:'📦 Archive'})[x]}
          </button>
        )}
        <div className="storage" style={styles.storage}>
          <div style={styles.row}><span>Cloud Storage</span><b>{usage.toFixed(1)}%</b></div>
          <div style={styles.track}><div style={{...styles.fill,width:usage+'%'}} /></div>
          <small>{usedGB.toFixed(2)} GB of 5 GB used</small>
        </div>
        <button className="logout" style={styles.logout} onClick={signOut}>Sign out</button>
      </aside>
      <main className="drive-main" style={styles.main}>
        <header style={styles.header}>
          <button style={styles.back} onClick={goBack} disabled={!history.length}>←</button>
          <input style={styles.search} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search your files…" />
          <span style={styles.email}>{user?.email}</span>
        </header>
        {message && <div role="status" style={styles.message}>{message}<button onClick={()=>setMessage('')}>×</button></div>}
        <div style={styles.grid}>
          {visible.map(item => <article key={item.id} style={styles.card}>
            <button style={styles.open} onClick={()=>openItem(item)}>
              <span style={styles.icon}>{item.item_type === 'folder' ? '📁' : '📄'}</span>
              <b>{item.name}</b>
              <small>{item.item_type === 'folder' ? 'Folder' : (Number(item.size_bytes)/1024).toFixed(1)+' KB'}</small>
            </button>
            <div style={styles.actions}>
              <button title="Star" onClick={()=>updateItem(item,{is_starred:!item.is_starred})}>{item.is_starred?'⭐':'☆'}</button>
              <button title="Archive" onClick={()=>updateItem(item,{is_archived:!item.is_archived})}>📦</button>
              <button title="Delete" onClick={()=>deleteItem(item)}>🗑️</button>
            </div>
          </article>)}
          {!visible.length && <p style={styles.empty}>No files or folders here yet.</p>}
        </div>
      </main>
    </div>
  );
}

const styles = {
  page:{minHeight:'78vh',display:'flex',background:'linear-gradient(145deg,#0b1732,#211a48,#063c50)',color:'#eef6ff',borderRadius:20,overflow:'hidden',fontFamily:'Inter, sans-serif'},
  sidebar:{width:250,flexShrink:0,padding:22,display:'flex',flexDirection:'column',gap:10,background:'rgba(5,12,30,.72)',borderRight:'1px solid rgba(100,210,255,.25)'},
  brand:{fontSize:20,fontWeight:900,marginBottom:18}, brandSpan:{color:'#55e7ff'},
  primary:{padding:12,border:0,borderRadius:12,color:'#071226',fontWeight:800,background:'linear-gradient(120deg,#55e7ff,#a66bff)',cursor:'pointer'},
  upload:{padding:12,borderRadius:12,textAlign:'center',border:'1px solid #55cfff',cursor:'pointer',fontWeight:700},
  nav:{padding:12,textAlign:'left',border:0,borderRadius:10,color:'#d7e7ff',background:'transparent',cursor:'pointer'},
  activeNav:{padding:12,textAlign:'left',border:0,borderRadius:10,color:'#fff',background:'linear-gradient(100deg,#234e87,#493078)',cursor:'pointer'},
  storage:{marginTop:20,padding:14,borderRadius:14,background:'rgba(255,255,255,.07)'},
  row:{display:'flex',justifyContent:'space-between',fontSize:12,marginBottom:9},
  track:{height:7,borderRadius:10,background:'#162746',overflow:'hidden'},
  fill:{height:'100%',background:'linear-gradient(90deg,#55e7ff,#a66bff)',borderRadius:10},
  logout:{marginTop:'auto',padding:12,borderRadius:10,border:'1px solid #ff7777',color:'#ffaaaa',background:'transparent',cursor:'pointer'},
  main:{flex:1,minWidth:0,padding:22},
  header:{display:'flex',alignItems:'center',gap:12,marginBottom:22},
  back:{padding:'9px 14px',borderRadius:10,border:'1px solid #5476a8',background:'#172b50',color:'#fff'},
  search:{flex:1,minWidth:0,padding:12,borderRadius:12,border:'1px solid #46658e',background:'rgba(4,10,25,.65)',color:'#fff'},
  email:{fontSize:12,color:'#b5c9e7',maxWidth:180,overflow:'hidden',textOverflow:'ellipsis'},
  message:{padding:12,marginBottom:14,borderRadius:10,background:'rgba(30,130,170,.2)',color:'#dffaff'},
  grid:{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(160px,1fr))',gap:14},
  card:{padding:14,borderRadius:15,border:'1px solid rgba(100,210,255,.28)',background:'linear-gradient(145deg,rgba(31,59,105,.9),rgba(46,35,92,.9))',boxShadow:'0 12px 30px rgba(0,0,0,.25)'},
  open:{width:'100%',display:'flex',flexDirection:'column',alignItems:'center',gap:9,border:0,background:'transparent',color:'#fff',cursor:'pointer',overflow:'hidden'},
  icon:{fontSize:36}, actions:{display:'flex',justifyContent:'center',gap:10,marginTop:12},
  empty:{gridColumn:'1/-1',textAlign:'center',color:'#adc1dd',padding:30},
  loading:{padding:50,textAlign:'center',color:'#dffaff'}
};
