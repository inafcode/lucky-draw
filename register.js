let currentUser = null;

function show(el) {
  document.getElementById('cardLoading').hidden = true;
  document.getElementById('cardForm').hidden = true;
  document.getElementById('cardDone').hidden = true;
  document.getElementById('cardClosed').hidden = true;
  el.hidden = false;
}

auth.onAuthStateChanged(async (user) => {
  if (!user) {
    try { await auth.signInAnonymously(); } catch(e) { toast('Gagal konek.'); }
    return;
  }
  currentUser = user;

  const setSnap = await db.collection('events').doc(EVENT_ID).collection('settings').doc('registration').get();
  const isOpen = setSnap.exists ? setSnap.data().isOpen : true;
  const regSnap = await db.collection('events').doc(EVENT_ID).collection('registrations').doc(user.uid).get();

  if (regSnap.exists) {
    document.getElementById('doneGrowId').textContent = regSnap.data().growId;
    show(document.getElementById('cardDone'));
  } else if (!isOpen) {
    show(document.getElementById('cardClosed'));
  } else {
    show(document.getElementById('cardForm'));
  }
});

document.getElementById('registerBtn').addEventListener('click', async () => {
  const gid = document.getElementById('growIdInput').value.trim();
  if (!gid) return toast('GrowID tidak boleh kosong');
  const btn = document.getElementById('registerBtn');
  btn.disabled = true; btn.textContent = 'Memproses...';

  try {
    await db.runTransaction(async (tx) => {
      const gidRef = db.collection('growids').doc(gid.toLowerCase());
      const regRef = db.collection('events').doc(EVENT_ID).collection('registrations').doc(currentUser.uid);

      const gidDoc = await tx.get(gidRef);
      if (gidDoc.exists) throw new Error('Dipakai user lain');

      const regDoc = await tx.get(regRef);
      if (regDoc.exists) throw new Error('Kamu sudah daftar');

      tx.set(gidRef, { uid: currentUser.uid, growId: gid, registeredAt: firebase.firestore.FieldValue.serverTimestamp() });
      tx.set(regRef, { growId: gid, registeredAt: firebase.firestore.FieldValue.serverTimestamp() });
    });

    document.getElementById('doneGrowId').textContent = gid;
    show(document.getElementById('cardDone'));
    toast('Berhasil daftar!');
  } catch (e) {
    toast(e.message);
    btn.disabled = false; btn.textContent = 'Daftar Sekarang';
  }
});

function toast(msg) {
  const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2500);
}