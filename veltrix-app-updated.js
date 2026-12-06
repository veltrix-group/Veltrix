
'use strict';

/* =========================================================
   VELTRIX – LOCAL VAULT
   ========================================================= */

/* NAVIGATION */

const nav = [...document.querySelectorAll('.nav-item')];
const views = [...document.querySelectorAll('.view')];
const title = document.getElementById('page-title');

const titles = {
  home: 'Overview',
  vault: 'Encryption',
  'text-lock': 'TEXT LOCK',
  safe: 'Vault',
  privacy: 'Security & Information',
};

function showView(name) {
  if (!titles[name]) name = 'home';

  views.forEach(v =>
    v.classList.toggle('active', v.id === 'view-' + name)
  );

  nav.forEach(b =>
    b.classList.toggle('active', b.dataset.view === name)
  );

  title.textContent = titles[name] || 'VELTRIX';
  window.location.hash = name;
}

nav.forEach(b =>
  b.addEventListener('click', () => showView(b.dataset.view))
);

document.querySelectorAll('[data-go]').forEach(b =>
  b.addEventListener('click', () => showView(b.dataset.go))
);


/* =========================================================
   GENERAL HELPERS
   ========================================================= */

const te = new TextEncoder();
const td = new TextDecoder();

function msg(el, text, ok = false) {
  if (!el) return;
  el.textContent = text;
  el.style.color = ok ? '#90d9cf' : '#efad9f';
}

function b64(array) {
  let s = '';
  for (const n of array) s += String.fromCharCode(n);
  return btoa(s);
}

function unb64(value) {
  const r = atob(value);
  const a = new Uint8Array(r.length);

  for (let i = 0; i < r.length; i++) {
    a[i] = r.charCodeAt(i);
  }

  return a;
}

function createId() {
  if (crypto.randomUUID) return crypto.randomUUID();

  return (
    Date.now().toString(36) +
    '-' +
    Array.from(crypto.getRandomValues(new Uint8Array(16)))
      .map(n => n.toString(16).padStart(2, '0'))
      .join('')
  );
}

function save(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');

  a.href = url;
  a.download = name;

  document.body.appendChild(a);
  a.click();
  a.remove();

  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

function formatBytes(n) {
  if (n < 1024) return n + ' B';
  if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';

  return (n / 1048576).toFixed(2) + ' MB';
}

function makeElement(tag, className, text) {
  const el = document.createElement(tag);

  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;

  return el;
}


/* =========================================================
   ENCRYPTION
   ========================================================= */

async function keyFor(password, salt) {
  const material = await crypto.subtle.importKey(
    'raw',
    te.encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: 600000,
      hash: 'SHA-256'
    },
    material,
    {
      name: 'AES-GCM',
      length: 256
    },
    false,
    ['encrypt', 'decrypt']
  );
}

async function encryptFile(file, password) {
  if (!crypto.subtle) {
    throw Error('Kryptografie ist in diesem Browser nicht verfügbar.');
  }

  if (file.size > 100 * 1024 * 1024) {
    throw Error('Maximal 100 MB pro Datei.');
  }

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));

  const key = await keyFor(password, salt);

  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    await file.arrayBuffer()
  );

  const header = {
    format: 'VELTRIX1',
    name: file.name,
    type: file.type || 'application/octet-stream',
    salt: b64(salt),
    iv: b64(iv)
  };

  return {
    header,
    bytes: new Blob([
      te.encode(JSON.stringify(header) + '\n'),
      cipher
    ])
  };
}

async function decryptBytes(bytes, password) {
  const array = new Uint8Array(bytes);
  const separator = array.indexOf(10);

  if (separator < 0) {
    throw Error('Ungültiges VELTRIX-Format');
  }

  const header = JSON.parse(td.decode(array.slice(0, separator)));

  if (header.format !== 'VELTRIX1') {
    throw Error('Ungültiges VELTRIX-Format');
  }

  const key = await keyFor(password, unb64(header.salt));

  const plain = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: unb64(header.iv)
    },
    key,
    array.slice(separator + 1)
  );

  return { header, plain };
}


/* =========================================================
   FILE ENCRYPTION PAGE
   ========================================================= */

const encFile = document.getElementById('encrypt-file');
const encPass = document.getElementById('encrypt-password');

const decFile = document.getElementById('decrypt-file');
const decPass = document.getElementById('decrypt-password');

const er = document.getElementById('encrypt-status');
const dr = document.getElementById('decrypt-status');

document.getElementById('encrypt-button').addEventListener(
  'click',
  async () => {
    const file = encFile.files[0];
    const password = encPass.value;

    if (!file || !password) {
      return msg(er, 'Bitte Datei und Passwort angeben.');
    }

    if (password.length < 12) {
      return msg(er, 'Bitte ein Passwort mit mindestens 12 Zeichen verwenden.');
    }

    try {
      msg(er, 'Verschlüsselung läuft …');

      const result = await encryptFile(file, password);

      save(result.bytes, file.name + '.vltx');

      msg(er, 'Fertig. Die verschlüsselte Kopie wurde heruntergeladen.', true);
    } catch (error) {
      msg(er, error.message || 'Fehler bei der Verschlüsselung.');
    }
  }
);

document.getElementById('decrypt-button').addEventListener(
  'click',
  async () => {
    const file = decFile.files[0];
    const password = decPass.value;

    if (!file || !password) {
      return msg(dr, 'Bitte .vltx-Datei und Passwort angeben.');
    }

    try {
      msg(dr, 'Entschlüsselung läuft …');

      const result = await decryptBytes(
        await file.arrayBuffer(),
        password
      );

      save(
        new Blob([result.plain], {
          type: result.header.type || 'application/octet-stream'
        }),
        result.header.name || 'datei'
      );

      msg(dr, 'Fertig. Die entschlüsselte Datei wurde heruntergeladen.', true);
    } catch (error) {
      msg(
        dr,
        'Entschlüsselung fehlgeschlagen: Passwort falsch oder Datei beschädigt.'
      );
    }
  }
);


/* =========================================================
   VELTRIX TEXT LOCK
   ========================================================= */

const textLockInput = document.getElementById('text-lock-input');
const textLockEncryptPassword = document.getElementById('text-lock-encrypt-password');
const textLockEncryptedOutput = document.getElementById('text-lock-encrypted-output');
const textLockEncryptButton = document.getElementById('text-lock-encrypt-button');
const textLockCopyButton = document.getElementById('text-lock-copy-button');
const textLockEncryptStatus = document.getElementById('text-lock-encrypt-status');

const textLockCipherInput = document.getElementById('text-lock-cipher-input');
const textLockDecryptPassword = document.getElementById('text-lock-decrypt-password');
const textLockDecryptedOutput = document.getElementById('text-lock-decrypted-output');
const textLockDecryptButton = document.getElementById('text-lock-decrypt-button');
const textLockDecryptStatus = document.getElementById('text-lock-decrypt-status');

const TEXT_LOCK_PREFIX = 'VELTRIX-TEXT-1:';


async function encryptTextLock(text, password) {
  if (!crypto.subtle) {
    throw Error('Kryptografie ist nicht verfügbar.');
  }

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));

  const key = await keyFor(password, salt);

  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    te.encode(text)
  );

  const payload = {
    format: 'VELTRIX-TEXT-1',
    salt: b64(salt),
    iv: b64(iv),
    data: b64(new Uint8Array(encrypted))
  };

  return TEXT_LOCK_PREFIX + b64(
    te.encode(JSON.stringify(payload))
  );
}


async function decryptTextLock(cipherText, password) {
  if (!crypto.subtle) {
    throw Error('Kryptografie ist nicht verfügbar.');
  }

  if (!cipherText.startsWith(TEXT_LOCK_PREFIX)) {
    throw Error('Ungültiges VELTRIX TEXT LOCK-Format.');
  }

  let payload;

  try {
    payload = JSON.parse(
      td.decode(
        unb64(cipherText.slice(TEXT_LOCK_PREFIX.length).trim())
      )
    );
  } catch {
    throw Error('Der verschlüsselte Text ist beschädigt.');
  }

  if (
    payload.format !== 'VELTRIX-TEXT-1' ||
    typeof payload.salt !== 'string' ||
    typeof payload.iv !== 'string' ||
    typeof payload.data !== 'string'
  ) {
    throw Error('Ungültiges Textformat.');
  }

  const key = await keyFor(password, unb64(payload.salt));

  const decrypted = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: unb64(payload.iv)
    },
    key,
    unb64(payload.data)
  );

  return td.decode(decrypted);
}


/* TEXT VERSCHLÜSSELN */

if (textLockEncryptButton) {
  textLockEncryptButton.addEventListener('click', async () => {
    const text = textLockInput.value;
    const password = textLockEncryptPassword.value;

    if (!text.trim()) {
      return msg(textLockEncryptStatus, 'Bitte einen Text eingeben.');
    }

    if (password.length < 12) {
      return msg(
        textLockEncryptStatus,
        'Das Passwort muss mindestens 12 Zeichen lang sein.'
      );
    }

    try {
      msg(textLockEncryptStatus, 'Verschlüsselung läuft …');

      const result = await encryptTextLock(text, password);

      textLockEncryptedOutput.value = result;

      msg(
        textLockEncryptStatus,
        'Text erfolgreich verschlüsselt.',
        true
      );

    } catch (error) {
      msg(
        textLockEncryptStatus,
        error.message || 'Verschlüsselung fehlgeschlagen.'
      );
    }
  });
}


/* TEXT ENTSCHLÜSSELN */

if (textLockDecryptButton) {
  textLockDecryptButton.addEventListener('click', async () => {
    const cipherText = textLockCipherInput.value.trim();
    const password = textLockDecryptPassword.value;

    if (!cipherText || !password) {
      return msg(
        textLockDecryptStatus,
        'Bitte Text und Passwort eingeben.'
      );
    }

    try {
      msg(textLockDecryptStatus, 'Entschlüsselung läuft …');

      const result = await decryptTextLock(cipherText, password);

      textLockDecryptedOutput.value = result;

      msg(
        textLockDecryptStatus,
        'Text erfolgreich entschlüsselt.',
        true
      );

    } catch {
      textLockDecryptedOutput.value = '';

      msg(
        textLockDecryptStatus,
        'Entschlüsselung fehlgeschlagen: Passwort falsch oder Text beschädigt.'
      );
    }
  });
}


/* VERSCHLÜSSELTEN TEXT KOPIEREN */

if (textLockCopyButton) {
  textLockCopyButton.addEventListener('click', async () => {
    const text = textLockEncryptedOutput.value;

    if (!text) {
      return msg(
        textLockEncryptStatus,
        'Kein verschlüsselter Text vorhanden.'
      );
    }

    try {
      await navigator.clipboard.writeText(text);

      msg(
        textLockEncryptStatus,
        'Text wurde kopiert.',
        true
      );

    } catch {
      msg(
        textLockEncryptStatus,
        'Kopieren nicht möglich. Bitte manuell kopieren.'
      );
    }
  });
}


/* =========================================================
   DATABASE + SINGLE PERSONAL VAULT
   ========================================================= */

const DB_NAME = 'veltrix-local-vault-v1';
const DB_VERSION = 3;
const STORE = 'items';
const SETTINGS_STORE = 'settings';
const VAULT_ID = 'personal-vault';
const VAULT_SETTING_ID = 'primary-vault';

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = event => {
      const db = request.result;
      const transaction = request.transaction;

      let itemStore;
      if (!db.objectStoreNames.contains(STORE)) {
        itemStore = db.createObjectStore(STORE, { keyPath: 'id' });
      } else {
        itemStore = transaction.objectStore(STORE);
      }

      if (!db.objectStoreNames.contains(SETTINGS_STORE)) {
        db.createObjectStore(SETTINGS_STORE, { keyPath: 'id' });
      }

      // Keep every existing encrypted item. Do not rewrite or delete legacy data.
      const cursorRequest = itemStore.openCursor();
      cursorRequest.onsuccess = () => {
        const cursor = cursorRequest.result;
        if (!cursor) return;
        const item = cursor.value;
        if (!item.vaultId) {
          item.vaultId = VAULT_ID;
          cursor.update(item);
        }
        cursor.continue();
      };
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(Error('Bitte schließe andere geöffnete VELTRIX-Tabs.'));
  });
}

function dbRequest(storeName, mode, action) {
  return openDB().then(db => new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, mode);
    const store = transaction.objectStore(storeName);
    let request;
    try {
      request = action(store);
    } catch (error) {
      db.close();
      reject(error);
      return;
    }
    transaction.oncomplete = () => {
      db.close();
      resolve(request ? request.result : undefined);
    };
    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };
    transaction.onabort = () => {
      db.close();
      reject(transaction.error || Error('Datenbankvorgang abgebrochen.'));
    };
  }));
}

async function dbGet(storeName, key) {
  return dbRequest(storeName, 'readonly', store => store.get(key));
}
async function dbGetAll(storeName) {
  return dbRequest(storeName, 'readonly', store => store.getAll());
}
async function dbPut(storeName, value) {
  return dbRequest(storeName, 'readwrite', store => store.put(value));
}
async function dbDelete(storeName, key) {
  return dbRequest(storeName, 'readwrite', store => store.delete(key));
}

const safeFiles = document.getElementById('safe-files');
const safePass = document.getElementById('safe-password');
const safeConfirm = document.getElementById('safe-password-confirm');
const safeStatus = document.getElementById('safe-status');
const safeList = document.getElementById('safe-list');
const safeGate = document.getElementById('safe-gate');
const safeManager = document.getElementById('safe-manager');
const safeSetupButton = document.getElementById('safe-setup');
const safeUnlockButton = document.getElementById('safe-unlock');
const safeAddButton = document.getElementById('safe-add');
const safeLockButton = document.getElementById('safe-lock');
const safeRefreshButton = document.getElementById('safe-refresh');

let vaultKey = null;
let vaultUnlocked = false;

function randomBytes(length) {
  return crypto.getRandomValues(new Uint8Array(length));
}

async function createVault(password) {
  if (!crypto.subtle) throw Error('Kryptografie ist in diesem Browser nicht verfügbar.');
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const rawVaultKey = randomBytes(32);
  const wrappingKey = await keyFor(password, salt);
  try {
    const wrappedKey = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      wrappingKey,
      rawVaultKey
    );
    await dbPut(SETTINGS_STORE, {
      id: VAULT_SETTING_ID,
      version: 1,
      salt: b64(salt),
      iv: b64(iv),
      wrappedKey: b64(new Uint8Array(wrappedKey))
    });
    vaultKey = await crypto.subtle.importKey(
      'raw', rawVaultKey, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']
    );
  } finally {
    rawVaultKey.fill(0);
  }
  vaultUnlocked = true;
  showUnlockedVault();
}

async function unlockVault(password) {
  const setting = await dbGet(SETTINGS_STORE, VAULT_SETTING_ID);
  if (!setting) throw Error('Es wurde noch kein Tresor eingerichtet.');
  const wrappingKey = await keyFor(password, unb64(setting.salt));
  const rawVaultKey = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: unb64(setting.iv) },
    wrappingKey,
    unb64(setting.wrappedKey)
  );
  try {
    vaultKey = await crypto.subtle.importKey(
      'raw', rawVaultKey, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']
    );
  } finally {
    new Uint8Array(rawVaultKey).fill(0);
  }
  vaultUnlocked = true;
  showUnlockedVault();
}

function lockVault() {
  vaultKey = null;
  vaultUnlocked = false;
  safePass.value = '';
  if (safeConfirm) safeConfirm.value = '';
  if (safeFiles) safeFiles.value = '';
  safeList.replaceChildren();
  safeManager.hidden = true;
  safeGate.hidden = false;
  msg(safeStatus, 'Tresor gesperrt.', true);
  updateVaultGate();
}

async function updateVaultGate() {
  const setting = await dbGet(SETTINGS_STORE, VAULT_SETTING_ID);
  safeSetupButton.hidden = Boolean(setting);
  safeUnlockButton.hidden = !setting;
  if (safeConfirm) safeConfirm.closest('.vault-password-confirm').hidden = Boolean(setting);
  safePass.autocomplete = setting ? 'current-password' : 'new-password';
  safePass.placeholder = setting ? 'Enter your vault password' : 'At least 12 characters';
  safeGate.hidden = false;
  safeManager.hidden = true;
  safeList.replaceChildren();
}

function showUnlockedVault() {
  safeGate.hidden = true;
  safeManager.hidden = false;
  safePass.value = '';
  if (safeConfirm) safeConfirm.value = '';
  msg(safeStatus, 'Tresor erfolgreich entsperrt.', true);
  renderSafe().catch(error => {
    console.error(error);
    msg(safeStatus, 'Die Dateien konnten nicht geladen werden.');
  });
}

async function encryptVaultFile(file) {
  if (file.size > 100 * 1024 * 1024) throw Error('Maximal 100 MB pro Datei.');
  const dataIv = randomBytes(12);
  const metaIv = randomBytes(12);
  const plain = await file.arrayBuffer();
  const encryptedData = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: dataIv }, vaultKey, plain
  );
  const metadata = te.encode(JSON.stringify({
    name: file.name,
    type: file.type || 'application/octet-stream',
    size: file.size,
    created: Date.now()
  }));
  const encryptedMetadata = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: metaIv }, vaultKey, metadata
  );
  return {
    id: createId(),
    vaultId: VAULT_ID,
    version: 2,
    dataIv: b64(dataIv),
    data: new Blob([encryptedData]),
    metaIv: b64(metaIv),
    meta: b64(new Uint8Array(encryptedMetadata))
  };
}

async function decryptVaultItem(item) {
  const metadataBytes = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: unb64(item.metaIv) },
    vaultKey,
    unb64(item.meta)
  );
  const metadata = JSON.parse(td.decode(metadataBytes));
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: unb64(item.dataIv) },
    vaultKey,
    await item.data.arrayBuffer()
  );
  return { metadata, plain };
}

async function renderSafe() {
  if (!vaultUnlocked || !vaultKey) return;
  const allItems = await dbGetAll(STORE);
  const items = allItems.filter(item =>
    (item.vaultId || VAULT_ID) === VAULT_ID
  );
  safeList.replaceChildren();

  if (!items.length) {
    safeList.append(makeElement('div', 'empty-state',
      'Your vault is empty. Add a file above to get started.'));
    return;
  }

  for (const item of items) {
    if (item.version === 2) {
      try {
        const result = await decryptVaultItem(item);
        safeList.append(createVaultFileRow(item, result.metadata));
      } catch {
        safeList.append(makeElement('div', 'empty-state',
          'An encrypted entry could not be read. Its data has not been changed.'));
      }
    } else {
      safeList.append(createLegacyRow(item));
    }
  }
}

function createVaultFileRow(item, metadata) {
  const row = makeElement('article', 'safe-item');
  const file = makeElement('div', 'safe-file');
  const icon = makeElement('div', 'safe-file-icon', '▤');
  const info = document.createElement('div');
  const name = makeElement('div', 'safe-file-name', metadata.name);
  const meta = makeElement('div', 'safe-file-meta',
    `${formatBytes(metadata.size)} · Encrypted · ${new Date(metadata.created).toLocaleDateString()}`);
  info.append(name, meta);
  file.append(icon, info);

  const actions = makeElement('div', 'safe-actions');
  const download = makeElement('button', 'button button-secondary', 'Download ↓');
  download.addEventListener('click', async () => {
    try {
      const result = await decryptVaultItem(item);
      save(new Blob([result.plain], {
        type: result.metadata.type || 'application/octet-stream'
      }), result.metadata.name || 'file');
      msg(safeStatus, 'File decrypted and downloaded.', true);
    } catch {
      msg(safeStatus, 'The file could not be decrypted.');
    }
  });

  const del = makeElement('button', 'button danger', 'Delete');
  del.addEventListener('click', async () => {
    if (!confirm(`Delete "${metadata.name}" from this local vault?`)) return;
    await dbDelete(STORE, item.id);
    msg(safeStatus, 'File deleted from the local vault.', true);
    await renderSafe();
  });
  actions.append(download, del);
  row.append(file, actions);
  return row;
}

function createLegacyRow(item) {
  const row = makeElement('article', 'safe-item');
  const info = document.createElement('div');
  info.append(
    makeElement('div', 'safe-file-name', 'Older encrypted file'),
    makeElement('div', 'safe-file-meta',
      'This file is preserved. Enter its former file password to move it into your new vault.')
  );
  const actions = makeElement('div', 'safe-actions');
  const migrate = makeElement('button', 'button button-secondary', 'Migrate');
  migrate.addEventListener('click', async () => {
    const oldPassword = prompt('Enter the password previously used for this file:');
    if (!oldPassword) return;
    try {
      msg(safeStatus, 'Migrating the older encrypted file …');
      const old = await decryptBytes(await item.bytes.arrayBuffer(), oldPassword);
      const file = new File([old.plain], old.header.name || 'restored-file', {
        type: old.header.type || 'application/octet-stream'
      });
      const fresh = await encryptVaultFile(file);
      fresh.id = item.id;
      await dbPut(STORE, fresh);
      msg(safeStatus, 'Older file successfully moved into the new vault.', true);
      await renderSafe();
    } catch {
      msg(safeStatus, 'Migration failed. Check the former file password. The original entry was preserved.');
    }
  });
  actions.append(migrate);
  row.append(info, actions);
  return row;
}

if (safeSetupButton) {
  safeSetupButton.addEventListener('click', async () => {
    const password = safePass.value;
    const confirmation = safeConfirm.value;
    if (password.length < 12) return msg(safeStatus, 'Use a password with at least 12 characters.');
    if (password !== confirmation) return msg(safeStatus, 'The passwords do not match.');
    try {
      safeSetupButton.disabled = true;
      msg(safeStatus, 'Creating your personal vault …');
      await createVault(password);
    } catch (error) {
      msg(safeStatus, error.message || 'The vault could not be created.');
    } finally {
      safeSetupButton.disabled = false;
    }
  });
}

if (safeUnlockButton) {
  safeUnlockButton.addEventListener('click', async () => {
    if (!safePass.value) return msg(safeStatus, 'Enter your vault password.');
    try {
      safeUnlockButton.disabled = true;
      msg(safeStatus, 'Unlocking vault …');
      await unlockVault(safePass.value);
    } catch {
      msg(safeStatus, 'Unlock failed. The password may be incorrect.');
    } finally {
      safeUnlockButton.disabled = false;
    }
  });
}

if (safeAddButton) {
  safeAddButton.addEventListener('click', async () => {
    if (!vaultUnlocked || !vaultKey) return msg(safeStatus, 'Unlock your vault first.');
    const files = [...safeFiles.files];
    if (!files.length) return msg(safeStatus, 'Select at least one file.');
    try {
      safeAddButton.disabled = true;
      for (let i = 0; i < files.length; i++) {
        msg(safeStatus, `Encrypting file ${i + 1} of ${files.length} …`);
        const encrypted = await encryptVaultFile(files[i]);
        await dbPut(STORE, encrypted);
      }
      safeFiles.value = '';
      msg(safeStatus, `${files.length} file(s) encrypted and saved to your vault.`, true);
      await renderSafe();
    } catch (error) {
      msg(safeStatus, error.message || 'Files could not be saved.');
    } finally {
      safeAddButton.disabled = false;
    }
  });
}

if (safeLockButton) safeLockButton.addEventListener('click', lockVault);
if (safeRefreshButton) safeRefreshButton.addEventListener('click', renderSafe);

/* =========================================================
   INITIALIZATION
   ========================================================= */

async function initializeVeltrix() {
  try {
    const db = await openDB();
    db.close();
    await updateVaultGate();

    if (location.hash && titles[location.hash.slice(1)]) {
      showView(location.hash.slice(1));
    }
  } catch (error) {
    console.error('VELTRIX initialization error:', error);
    msg(safeStatus, 'The local vault could not be initialized.');
  }
}

initializeVeltrix();
