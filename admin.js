const $ = id => document.getElementById(id);
let isAppInit = false;
let players = [];
let winnerCount = 5;
let winners = [];
let history = JSON.parse(localStorage.getItem('ld_history') || '[]');
let isDrawing = false;
let isRegOpen = true;

// --- LOGIN ---
auth.onAuthStateChanged((user) => {
  if (user) {
    $('loginScreen').style.display = 'none';
    $('appContent').style.display = 'block';
    if (!isAppInit) { initApp(); isAppInit = true; }
  } else {
    $('loginScreen').style.display = 'grid';
    $('appContent').style.display = 'none';
  }
});

$('loginBtn').addEventListener('click', () => {
  const email = $('adminEmail').value, pass = $('adminPass').value;
  $('loginBtn').disabled = true; $('loginMsg').textContent = '';
  auth.signInWithEmailAndPassword(email, pass)
    .catch(() => { $('loginMsg').textContent = 'Login gagal. Cek email/password.'; })
    .finally(() => { $('loginBtn').disabled = false; });
});

$('logoutBtn').addEventListener('click', () => auth.signOut());

// --- APP LOGIC ---
function initApp() {
  // Live Listener Pendaftar
  db.collection('events').doc(EVENT_ID).collection('registrations').orderBy('registeredAt', 'asc')
    .onSnapshot((snap) => {
      players = [];
      snap.forEach(d => players.push({ uid: d.id, growId: d.data().growId }));
      $('playerCount').textContent = players.length;
      $('liveText').textContent = `Live • ${players.length} pendaftar`;
      if (winnerCount > players.length) winnerCount = Math.max(1, players.length);
      renderPlayers(); renderCount();
    });

    // Live Listener Status Buka/Tutup
  db.collection('events').doc(EVENT_ID).collection('settings').doc('registration')
    .onSnapshot((snap) => {
      isRegOpen = snap.exists ? snap.data().isOpen : true;
      document.getElementById('toggleRegCheck').checked = isRegOpen;
    });

  document.getElementById('toggleRegCheck').addEventListener('change', (e) => {
    if (isDrawing) { e.target.checked = isRegOpen; return; }
    db.collection('events').doc(EVENT_ID).collection('settings').doc('registration')
      .set({ isOpen: e.target.checked }, { merge: true });
  });

  $('copyLinkBtn').addEventListener('click', () => {
    const url = location.origin + location.pathname.replace(/[^/]*$/, '') + 'register.html';
    navigator.clipboard.writeText(url).then(() => toast('Link disalin!'));
  });

  $('resetEventBtn').addEventListener('click', async () => {
    if (!confirm('Hapus SEMUA data pendaftar secara permanen?')) return;
    const btn = $('resetEventBtn');
    btn.textContent = 'Menghapus...';
    try {
      const batch = db.batch();
      const regSnap = await db.collection('events').doc(EVENT_ID).collection('registrations').get();
      regSnap.forEach(d => batch.delete(d.ref));
      const gidSnap = await db.collection('growids').get();
      gidSnap.forEach(d => batch.delete(d.ref));
      await batch.commit();
      toast('Data dihapus');
    } catch(e) { toast('Gagal menghapus'); }
    btn.textContent = 'Reset Semua Pendaftar';
  });

    // --- FITUR HAPUS PEMAIN SATU PER SATU (KICK) ---
  $('playerList').addEventListener('click', async (e) => {
    const btn = e.target.closest('.delete-player-btn');
    if (!btn || isDrawing) return; // Jangan bisa hapus kalau sedang mengundi

    const uid = btn.dataset.uid;
    const growId = btn.dataset.growid;
    const playerName = btn.closest('.player-item').querySelector('.player-name').textContent;

    if (!confirm(`Keluarkan "${playerName}" dari daftar undian?`)) return;

    btn.textContent = '...';
    btn.disabled = true;

    try {
      const batch = db.batch();
      // Hapus dari daftar pendaftar
      const regRef = db.collection('events').doc(EVENT_ID).collection('registrations').doc(uid);
      batch.delete(regRef);
      // Hapus kunci GrowID (agar bisa daftar lagi jika salah ketik)
      const gidRef = db.collection('growids').doc(growId.toLowerCase());
      batch.delete(gidRef);
      
      await batch.commit();
      toast(`"${playerName}" telah dikeluarkan.`);
    } catch (err) {
      console.error(err);
      toast('Gagal menghapus pemain.');
      btn.textContent = '✕';
      btn.disabled = false;
    }
  });

  $('minusBtn').addEventListener('click', () => { if (winnerCount > 1) { winnerCount--; renderCount(); } });
  $('plusBtn').addEventListener('click', () => { if (winnerCount < players.length) { winnerCount++; renderCount(); } });
  $('drawBtn').addEventListener('click', startDraw);
  $('clearHistBtn').addEventListener('click', () => { if(confirm('Hapus riwayat?')) { history = []; localStorage.setItem('ld_history', '[]'); renderHistory(); } });

  renderHistory();
}

function renderPlayers() {
  const list = $('playerList');
  list.innerHTML = players.length ? '' : '<div class="empty" style="text-align:center; color:var(--text-dim); padding:20px;">Belum ada pendaftar</div>';
  
  players.forEach((p) => {
    const el = document.createElement('div');
    el.className = 'player-item';
    // Membuat layout flex agar tombol hapus ada di ujung kanan
    el.style.display = 'flex';
    el.style.justifyContent = 'space-between';
    el.style.alignItems = 'center';
    
    el.innerHTML = `
      <div style="display:flex; align-items:center; gap:15px;">
        <span class="avatar" style="background:linear-gradient(135deg, var(--accent), var(--cyan))">${p.growId.charAt(0).toUpperCase()}</span>
        <span class="player-name">${p.growId}</span>
      </div>
      <button class="delete-player-btn" data-uid="${p.uid}" data-growid="${p.growId}" title="Keluarkan Pemain">✕</button>
    `;
    list.appendChild(el);
  });
}

function renderCount() {
  $('countVal').textContent = winnerCount;
  $('drawBtn').disabled = players.length === 0 || isDrawing;
  $('drawBtn').textContent = isDrawing ? 'MENGUNDI...' : 'MULAI UNDIAN';
}

function renderWinners() {
  $('winners').innerHTML = winners.map((w, i) => `<div class="win-chip">${i+1}. ${w}</div>`).join('');
}

function renderHistory() {
  $('histList').innerHTML = history.length ? '' : '<div class="empty" style="padding:18px;">Belum ada riwayat</div>';
  history.forEach(h => {
    const el = document.createElement('div');
    el.className = 'hist-item';
    el.innerHTML = `<div class="hist-time">${new Date(h.time).toLocaleString('id-ID')}</div>
                    <div class="hist-names">${h.names.join(' · ')}</div>`;
    $('histList').appendChild(el);
  });
}

// --- FUNGSI ANIMASI BERPUTAR (SLOT MACHINE) ---
function spinTo(targetName, duration) {
  return new Promise((resolve) => {
    const display = document.getElementById('display');
    display.classList.remove('winner');
    display.classList.add('spinning');
    
    const start = performance.now();
    let lastTick = 0;

    function frame(now) {
      const t = Math.min(1, (now - start) / duration);
      // Rumus agar putaran awalnya cepat, lalu melambat di akhir
      const interval = 30 + 250 * Math.pow(t, 5);

      if (now - lastTick >= interval) {
        lastTick = now;
        // Tampilkan nama acak dari daftar pemain
        const randomPlayer = players[Math.floor(Math.random() * players.length)].growId;
        display.innerHTML = `<span>${randomPlayer}</span>`;
      }

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        // Putaran selesai, kunci di nama pemenang
        display.innerHTML = `<span>${targetName}</span>`;
        display.classList.remove('spinning');
        display.classList.add('winner');
        resolve();
      }
    }
    requestAnimationFrame(frame);
  });
}

// --- FUNGSI UTAMA MULAI UNDIAN ---
async function startDraw() {
  if (isDrawing || players.length === 0) return;
  isDrawing = true; 
  winners = []; 
  renderWinners(); 
  renderCount();
  
  const picked = [...players].sort(() => Math.random() - 0.5).slice(0, winnerCount);
  
  // Looping untuk setiap pemenang
  for (let i = 0; i < picked.length; i++) {
    // Durasi putaran: 2 detik untuk pemenang pertama, 1.5 detik untuk selanjutnya
    const duration = i === 0 ? 2000 : 1500;
    await spinTo(picked[i].growId, duration);
    
    // Simpan pemenang ke daftar
    winners.push(picked[i].growId);
    renderWinners();
    
    // Jeda sebentar sebelum lanjut ke pemenang berikutnya (jika ada)
    if (i < picked.length - 1) {
      await new Promise(r => setTimeout(r, 1000));
    }
  }

  // Tampilan Akhir setelah semua pemenang keluar
  document.getElementById('display').innerHTML = `<span>🎉 Selesai!</span>`;
  
  // Confetti meledak
  var duration = 3 * 1000;
  var end = Date.now() + duration;
  (function frame() {
    confetti({ particleCount: 5, angle: 60, spread: 55, origin: { x: 0 }, colors: ['#8b5cf6', '#06b6d4', '#fbbf24'] });
    confetti({ particleCount: 5, angle: 120, spread: 55, origin: { x: 1 }, colors: ['#8b5cf6', '#06b6d4', '#fbbf24'] });
    if (Date.now() < end) requestAnimationFrame(frame);
  }());

  // Simpan riwayat
  history.unshift({ names: winners, time: Date.now() });
  localStorage.setItem('ld_history', JSON.stringify(history.slice(0, 30)));
  renderHistory();
  toast('Undian selesai!');
  
  isDrawing = false; 
  renderCount();
}

function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2500);
}