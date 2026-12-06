```javascript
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

      msg(textLockEncryptStatus, 'Text erfolgreich verschlüsselt.', true);
    } catch (error) {
      msg(textLockEncryptStatus, error.message || 'Verschlüsselung fehlgeschlagen.');
    }
  });
}


/* TEXT ENTSCHLÜSSELN */

if (textLockDecryptButton) {
  textLockDecryptButton.addEventListener('click', async () => {
    const cipherText = textLockCipherInput.value.trim();
    const password = textLockDecryptPassword.value;

    if (!cipherText || !password) {
      return msg(textLockDecryptStatus, 'Bitte Text und Passwort eingeben.');
    }

    try {
      msg(textLockDecryptStatus, 'Entschlüsselung läuft …');

      const result = await decryptTextLock(cipherText, password);

      textLockDecryptedOutput.value = result;

      msg(textLockDecryptStatus, 'Text erfolgreich entschlüsselt.', true);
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
      return msg(textLockEncryptStatus, 'Kein verschlüsselter Text vorhanden.');
    }

    try {
      await navigator.clipboard.writeText(text);
      msg(textLockEncryptStatus, 'Text wurde kopiert.', true);
    } catch {
      msg(textLockEncryptStatus, 'Kopieren nicht möglich. Bitte manuell kopieren.');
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

    request.onupgradeneeded = () => {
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

      // Preserve older encrypted entries; do not delete user data.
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
    request.onblocked = () => reject(Error('Please close other open VELTRIX tabs.'));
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
      reject(transaction.error || Error('Database operation was aborted.'));
    };
  }));
}

const dbGet = (storeName, key) =>
  dbRequest(storeName, 'readonly', store => store.get(key));

const dbGetAll = storeName =>
  dbRequest(storeName, 'readonly', store => store.getAll());

const dbPut = (storeName, value) =>
  dbRequest(storeName, 'readwrite', store => store.put(value));

const dbDelete = (storeName, key) =>
  dbRequest(storeName, 'readwrite', store => store.delete(key));


/* HTML elements: IDs intentionally match the current index.html. */

const vaultFilesInput = document.getElementById('vault-files');
const vaultSetupPassword = document.getElementById('vault-setup-password');
const vaultSetupConfirm = document.getElementById('vault-setup-confirm');
const vaultUnlockPassword = document.getElementById('vault-unlock-password');

const vaultSetupPanel = document.getElementById('vault-setup-panel');
const vaultUnlockPanel = document.getElementById('vault-unlock-panel');
const vaultOpenPanel = document.getElementById('vault-open-panel');

const vaultFileList = document.getElementById('vault-file-list');
const vaultSetupStatus = document.getElementById('vault-setup-status');
const vaultUnlockStatus = document.getElementById('vault-unlock-status');
const vaultOpenStatus = document.getElementById('vault-open-status');

const vaultSetupButton = document.getElementById('vault-setup-button');
const vaultUnlockButton = document.getElementById('vault-unlock-button');
const vaultAddButton = document.getElementById('vault-add-button');
const vaultLockButton = document.getElementById('vault-lock-button');

let vaultKey = null;
let vaultUnlocked = false;

function vaultMessage(message, ok = false) {
  [vaultSetupStatus, vaultUnlockStatus, vaultOpenStatus].forEach(el => {
    if (el) msg(el, message, ok);
  });
}

function randomBytes(length) {
  return crypto.getRandomValues(new Uint8Array(length));
}

async function createVault(password) {
  if (!crypto.subtle) throw Error('Cryptography is not available in this browser.');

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
      'raw',
      rawVaultKey,
      { name: 'AES-GCM' },
      false,
      ['encrypt', 'decrypt']
    );
  } finally {
    rawVaultKey.fill(0);
  }

  vaultUnlocked = true;
  showUnlockedVault();
}

async function unlockVault(password) {
  const setting = await dbGet(SETTINGS_STORE, VAULT_SETTING_ID);
  if (!setting) throw Error('No vault has been created yet.');

  const wrappingKey = await keyFor(password, unb64(setting.salt));

  const rawVaultKey = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: unb64(setting.iv) },
    wrappingKey,
    unb64(setting.wrappedKey)
  );

  try {
    vaultKey = await crypto.subtle.importKey(
      'raw',
      rawVaultKey,
      { name: 'AES-GCM' },
      false,
      ['encrypt', 'decrypt']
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

  if (vaultSetupPassword) vaultSetupPassword.value = '';
  if (vaultSetupConfirm) vaultSetupConfirm.value = '';
  if (vaultUnlockPassword) vaultUnlockPassword.value = '';
  if (vaultFilesInput) vaultFilesInput.value = '';
  if (vaultFileList) vaultFileList.replaceChildren();

  if (vaultOpenPanel) vaultOpenPanel.hidden = true;
  updateVaultGate().catch(error => {
    console.error(error);
    vaultMessage('The vault could not be locked correctly.');
  });
  vaultMessage('Vault locked.', true);
}

async function updateVaultGate() {
  const setting = await dbGet(SETTINGS_STORE, VAULT_SETTING_ID);
  if (vaultSetupPanel) vaultSetupPanel.hidden = Boolean(setting);
  if (vaultUnlockPanel) vaultUnlockPanel.hidden = !setting;
  if (vaultOpenPanel) vaultOpenPanel.hidden = true;
  if (vaultFileList) vaultFileList.replaceChildren();

  if (vaultSetupPassword) {
    vaultSetupPassword.autocomplete = setting ? 'off' : 'new-password';
  }
}

function showUnlockedVault() {
  if (vaultSetupPanel) vaultSetupPanel.hidden = true;
  if (vaultUnlockPanel) vaultUnlockPanel.hidden = true;
  if (vaultOpenPanel) vaultOpenPanel.hidden = false;

  if (vaultSetupPassword) vaultSetupPassword.value = '';
  if (vaultSetupConfirm) vaultSetupConfirm.value = '';
  if (vaultUnlockPassword) vaultUnlockPassword.value = '';

  vaultMessage('Your personal vault is unlocked.', true);
  renderSafe().catch(error => {
    console.error(error);
    vaultMessage('The files could not be loaded.');
  });
}

async function encryptVaultFile(file) {
  if (file.size > 100 * 1024 * 1024) {
    throw Error('Maximum file size is 100 MB.');
  }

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
  if (!vaultUnlocked || !vaultKey || !vaultFileList) return;

  const allItems = await dbGetAll(STORE);
  const items = allItems.filter(item =>
    (item.vaultId || VAULT_ID) === VAULT_ID
  );

  vaultFileList.replaceChildren();

  if (!items.length) {
    vaultFileList.append(makeElement(
      'div',
      'empty-state',
      'Your vault is empty. Add a file to get started.'
    ));
    return;
  }

  for (const item of items) {
    if (item.version === 2) {
      try {
        const result = await decryptVaultItem(item);
        vaultFileList.append(createVaultFileRow(item, result.metadata));
      } catch {
        vaultFileList.append(makeElement(
          'div',
          'empty-state',
          'An encrypted entry could not be read. Its data has not been changed.'
        ));
      }
    } else {
      vaultFileList.append(createLegacyRow(item));
    }
  }
}

function createVaultFileRow(item, metadata) {
  const row = makeElement('article', 'safe-item');
  const file = makeElement('div', 'safe-file');
  const icon = makeElement('div', 'safe-file-icon', '▤');
  const info = document.createElement('div');
  const name = makeElement('div', 'safe-file-name', metadata.name);
  const details = makeElement(
    'div',
    'safe-file-meta',
    `${formatBytes(metadata.size)} · Encrypted · ${new Date(metadata.created).toLocaleDateString()}`
  );

  info.append(name, details);
  file.append(icon, info);

  const actions = makeElement('div', 'safe-actions');
  const download = makeElement('button', 'button button-secondary', 'Download ↓');

  download.addEventListener('click', async () => {
    if (!vaultUnlocked || !vaultKey) return;

    try {
      const result = await decryptVaultItem(item);
      save(
        new Blob([result.plain], {
          type: result.metadata.type || 'application/octet-stream'
        }),
        result.metadata.name || 'file'
      );
      vaultMessage('File decrypted and downloaded.', true);
    } catch {
      vaultMessage('The file could not be decrypted.');
    }
  });

  const del = makeElement('button', 'button danger', 'Delete');

  del.addEventListener('click', async () => {
    if (!vaultUnlocked || !vaultKey) return;
    if (!confirm(`Delete "${metadata.name}" from this local vault?`)) return;

    try {
      await dbDelete(STORE, item.id);
      vaultMessage('File deleted from the local vault.', true);
      await renderSafe();
    } catch {
      vaultMessage('The file could not be deleted.');
    }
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
    makeElement(
      'div',
      'safe-file-meta',
      'This file is preserved. Enter its former file password to move it into your new vault.'
    )
  );

  const actions = makeElement('div', 'safe-actions');
  const migrate = makeElement('button', 'button button-secondary', 'Migrate');

  migrate.addEventListener('click', async () => {
    if (!vaultUnlocked || !vaultKey) return;

    const oldPassword = prompt('Enter the password previously used for this file:');
    if (!oldPassword) return;

    try {
      vaultMessage('Migrating the older encrypted file …');

      const old = await decryptBytes(
        await item.bytes.arrayBuffer(),
        oldPassword
      );

      const file = new File(
        [old.plain],
        old.header.name || 'restored-file',
        { type: old.header.type || 'application/octet-stream' }
      );

      const fresh = await encryptVaultFile(file);
      fresh.id = item.id;

      await dbPut(STORE, fresh);
      vaultMessage('Older file successfully moved into the new vault.', true);
      await renderSafe();
    } catch {
      vaultMessage(
        'Migration failed. Check the former file password. The original entry was preserved.'
      );
    }
  });

  actions.append(migrate);
  row.append(info, actions);
  return row;
}

if (vaultSetupButton) {
  vaultSetupButton.addEventListener('click', async () => {
    const password = vaultSetupPassword?.value || '';
    const confirmation = vaultSetupConfirm?.value || '';

    if (password.length < 12) {
      return msg(vaultSetupStatus, 'Use a password with at least 12 characters.');
    }

    if (password !== confirmation) {
      return msg(vaultSetupStatus, 'The passwords do not match.');
    }

    try {
      vaultSetupButton.disabled = true;
      msg(vaultSetupStatus, 'Creating your personal vault …');
      await createVault(password);
    } catch (error) {
      console.error(error);
      msg(vaultSetupStatus, error.message || 'The vault could not be created.');
    } finally {
      vaultSetupButton.disabled = false;
    }
  });
}

if (vaultUnlockButton) {
  vaultUnlockButton.addEventListener('click', async () => {
    const password = vaultUnlockPassword?.value || '';
    if (!password) return msg(vaultUnlockStatus, 'Enter your vault password.');

    try {
      vaultUnlockButton.disabled = true;
      msg(vaultUnlockStatus, 'Unlocking vault …');
      await unlockVault(password);
    } catch (error) {
      console.error(error);
      msg(vaultUnlockStatus, 'Unlock failed. The password may be incorrect.');
    } finally {
      vaultUnlockButton.disabled = false;
    }
  });
}

if (vaultAddButton) {
  vaultAddButton.addEventListener('click', async () => {
    if (!vaultUnlocked || !vaultKey) {
      return msg(vaultOpenStatus, 'Unlock your vault first.');
    }

    const files = [...(vaultFilesInput?.files || [])];
    if (!files.length) {
      return msg(vaultOpenStatus, 'Select at least one file.');
    }

    try {
      vaultAddButton.disabled = true;

      for (let i = 0; i < files.length; i++) {
        msg(vaultOpenStatus, `Encrypting file ${i + 1} of ${files.length} …`);
        const encrypted = await encryptVaultFile(files[i]);
        await dbPut(STORE, encrypted);
      }

      if (vaultFilesInput) vaultFilesInput.value = '';
      msg(
        vaultOpenStatus,
        `${files.length} file(s) encrypted and saved to your vault.`,
        true
      );

      await renderSafe();
    } catch (error) {
      console.error(error);
      msg(vaultOpenStatus, error.message || 'Files could not be saved.');
    } finally {
      vaultAddButton.disabled = false;
    }
  });
}

if (vaultLockButton) {
  vaultLockButton.addEventListener('click', lockVault);
}


/* INITIALIZATION */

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
    vaultMessage('The local vault could not be initialized.');
  }
}

initializeVeltrix();
