'use strict';

/* =========================================================
   VELTRIX – LOCAL VAULT
   ========================================================= */

/* NAVIGATION */
const nav = [...document.querySelectorAll('.nav-item')];
const views = [...document.querySelectorAll('.view')];
const pageTitle = document.getElementById('page-title');

const titles = {
  home: 'Overview',
  vault: 'Encryption',
  'text-lock': 'TEXT LOCK',
  safe: 'Vault',
  privacy: 'Security & Information'
};

function showView(name) {
  if (!titles[name]) name = 'home';
  views.forEach(view => view.classList.toggle('active', view.id === 'view-' + name));
  nav.forEach(button => button.classList.toggle('active', button.dataset.view === name));
  if (pageTitle) pageTitle.textContent = titles[name] || 'VELTRIX';
  if (location.hash !== '#' + name) history.replaceState(null, '', '#' + name);
}

nav.forEach(button => button.addEventListener('click', () => showView(button.dataset.view)));
document.querySelectorAll('[data-go]').forEach(button =>
  button.addEventListener('click', () => showView(button.dataset.go))
);

/* GENERAL HELPERS */
const te = new TextEncoder();
const td = new TextDecoder();

function msg(element, text, ok = false) {
  if (!element) return;
  element.textContent = text;
  element.style.color = ok ? '#90d9cf' : '#efad9f';
}

function b64(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function unb64(value) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function createId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return [...crypto.getRandomValues(new Uint8Array(16))]
    .map(byte => byte.toString(16).padStart(2, '0')).join('');
}

function save(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

function formatBytes(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / 1048576).toFixed(2) + ' MB';
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

/* CRYPTOGRAPHY */
async function keyFor(password, salt) {
  const material = await crypto.subtle.importKey(
    'raw', te.encode(password), 'PBKDF2', false, ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function encryptFile(file, password) {
  if (!crypto.subtle) throw Error('Cryptography is unavailable in this browser.');
  if (file.size > 100 * 1024 * 1024) throw Error('Maximum file size: 100 MB.');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await keyFor(password, salt);
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv }, key, await file.arrayBuffer()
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
    bytes: new Blob([te.encode(JSON.stringify(header) + '\n'), cipher])
  };
}

async function decryptBytes(bytes, password) {
  const array = new Uint8Array(bytes);
  const separator = array.indexOf(10);
  if (separator < 0) throw Error('Invalid VELTRIX file.');
  const header = JSON.parse(td.decode(array.slice(0, separator)));
  if (header.format !== 'VELTRIX1') throw Error('Invalid VELTRIX file.');
  const key = await keyFor(password, unb64(header.salt));
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: unb64(header.iv) },
    key,
    array.slice(separator + 1)
  );
  return { header, plain };
}

/* FILE ENCRYPTION PAGE */
const encFile = document.getElementById('encrypt-file');
const encPass = document.getElementById('encrypt-password');
const decFile = document.getElementById('decrypt-file');
const decPass = document.getElementById('decrypt-password');
const encryptStatus = document.getElementById('encrypt-status');
const decryptStatus = document.getElementById('decrypt-status');
const encryptButton = document.getElementById('encrypt-button');
const decryptButton = document.getElementById('decrypt-button');

if (encryptButton) encryptButton.addEventListener('click', async () => {
  const file = encFile?.files?.[0];
  const password = encPass?.value || '';
  if (!file || !password) return msg(encryptStatus, 'Please select a file and enter a password.');
  if (password.length < 12) return msg(encryptStatus, 'Use a password with at least 12 characters.');
  try {
    encryptButton.disabled = true;
    msg(encryptStatus, 'Encrypting …');
    const result = await encryptFile(file, password);
    save(result.bytes, file.name + '.vltx');
    msg(encryptStatus, 'Done. The encrypted copy has been downloaded.', true);
  } catch (error) {
    msg(encryptStatus, error.message || 'Encryption failed.');
  } finally {
    encryptButton.disabled = false;
  }
});

if (decryptButton) decryptButton.addEventListener('click', async () => {
  const file = decFile?.files?.[0];
  const password = decPass?.value || '';
  if (!file || !password) return msg(decryptStatus, 'Please select a .vltx file and enter its password.');
  try {
    decryptButton.disabled = true;
    msg(decryptStatus, 'Decrypting …');
    const result = await decryptBytes(await file.arrayBuffer(), password);
    save(new Blob([result.plain], {
      type: result.header.type || 'application/octet-stream'
    }), result.header.name || 'file');
    msg(decryptStatus, 'Done. The decrypted file has been downloaded.', true);
  } catch {
    msg(decryptStatus, 'Decryption failed: wrong password or damaged file.');
  } finally {
    decryptButton.disabled = false;
  }
});
/* TEXT LOCK */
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
  if (!crypto.subtle) throw Error('Cryptography is unavailable.');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await keyFor(password, salt);
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv }, key, te.encode(text)
  );
  const payload = {
    format: 'VELTRIX-TEXT-1',
    salt: b64(salt),
    iv: b64(iv),
    data: b64(new Uint8Array(encrypted))
  };
  return TEXT_LOCK_PREFIX + b64(te.encode(JSON.stringify(payload)));
}

async function decryptTextLock(cipherText, password) {
  if (!crypto.subtle) throw Error('Cryptography is unavailable.');
  if (!cipherText.startsWith(TEXT_LOCK_PREFIX)) throw Error('Invalid TEXT LOCK format.');
  let payload;
  try {
    payload = JSON.parse(td.decode(unb64(cipherText.slice(TEXT_LOCK_PREFIX.length).trim())));
  } catch {
    throw Error('The encrypted text is damaged.');
  }
  if (payload.format !== 'VELTRIX-TEXT-1' ||
      typeof payload.salt !== 'string' ||
      typeof payload.iv !== 'string' ||
      typeof payload.data !== 'string') {
    throw Error('Invalid text format.');
  }
  const key = await keyFor(password, unb64(payload.salt));
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: unb64(payload.iv) }, key, unb64(payload.data)
  );
  return td.decode(plain);
}

if (textLockEncryptButton) textLockEncryptButton.addEventListener('click', async () => {
  const text = textLockInput?.value || '';
  const password = textLockEncryptPassword?.value || '';
  if (!text.trim()) return msg(textLockEncryptStatus, 'Please enter some text.');
  if (password.length < 12) return msg(textLockEncryptStatus, 'Use a password with at least 12 characters.');
  try {
    textLockEncryptButton.disabled = true;
    msg(textLockEncryptStatus, 'Encrypting …');
    textLockEncryptedOutput.value = await encryptTextLock(text, password);
    msg(textLockEncryptStatus, 'Text encrypted successfully.', true);
  } catch (error) {
    msg(textLockEncryptStatus, error.message || 'Encryption failed.');
  } finally {
    textLockEncryptButton.disabled = false;
  }
});

if (textLockDecryptButton) textLockDecryptButton.addEventListener('click', async () => {
  const cipherText = textLockCipherInput?.value?.trim() || '';
  const password = textLockDecryptPassword?.value || '';
  if (!cipherText || !password) return msg(textLockDecryptStatus, 'Please enter the encrypted text and password.');
  try {
    textLockDecryptButton.disabled = true;
    msg(textLockDecryptStatus, 'Decrypting …');
    textLockDecryptedOutput.value = await decryptTextLock(cipherText, password);
    msg(textLockDecryptStatus, 'Text decrypted successfully.', true);
  } catch {
    if (textLockDecryptedOutput) textLockDecryptedOutput.value = '';
    msg(textLockDecryptStatus, 'Decryption failed: wrong password or damaged text.');
  } finally {
    textLockDecryptButton.disabled = false;
  }
});

if (textLockCopyButton) textLockCopyButton.addEventListener('click', async () => {
  const text = textLockEncryptedOutput?.value || '';
  if (!text) return msg(textLockEncryptStatus, 'There is no encrypted text to copy.');
  try {
    await navigator.clipboard.writeText(text);
    msg(textLockEncryptStatus, 'Encrypted text copied.', true);
  } catch {
    msg(textLockEncryptStatus, 'Copy unavailable. Please copy the text manually.');
  }
});
/* INDEXEDDB + ONE PERSONAL VAULT */
const DB_NAME = 'veltrix-local-vault-v1';
const DB_VERSION = 1;
const VAULT_ID = 'free-default';
const VAULT_SETTINGS_KEY = 'personal-vault-settings';
const VAULT_FILE_LIMIT = 100 * 1024 * 1024;

let db = null;
let activeVaultKey = null;
let vaultItems = [];

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const database = request.result;

      if (!database.objectStoreNames.contains('items')) {
        database.createObjectStore('items', { keyPath: 'id' });
      }

      if (!database.objectStoreNames.contains('settings')) {
        database.createObjectStore('settings', { keyPath: 'key' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || Error('Could not open local storage.'));
  });
}

function dbRequest(storeName, mode, action) {
  return new Promise((resolve, reject) => {
    if (!db) return reject(Error('Local database is not available.'));

    const transaction = db.transaction(storeName, mode);
    const store = transaction.objectStore(storeName);
    let request;

    try {
      request = action(store);
    } catch (error) {
      reject(error);
      return;
    }

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || Error('Database operation failed.'));
    transaction.onabort = () => reject(transaction.error || Error('Database transaction aborted.'));
  });
}

function getAllItems() {
  return dbRequest('items', 'readonly', store => store.getAll());
}

function getSetting(key) {
  return dbRequest('settings', 'readonly', store => store.get(key));
}

function saveSetting(value) {
  return dbRequest('settings', 'readwrite', store => store.put(value));
}

function saveItem(value) {
  return dbRequest('items', 'readwrite', store => store.put(value));
}

function deleteItem(id) {
  return dbRequest('items', 'readwrite', store => store.delete(id));
}

function randomId() {
  return crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Array.from(crypto.getRandomValues(new Uint8Array(16))).map(x => x.toString(16).padStart(2, '0')).join('')}`;
}

async function deriveVaultWrappingKey(password, salt) {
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
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function createVaultKey() {
  return crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

async function wrapVaultKey(vaultKey, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const wrappingKey = await deriveVaultWrappingKey(password, salt);
  const rawVaultKey = await crypto.subtle.exportKey('raw', vaultKey);

  const wrapped = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    wrappingKey,
    rawVaultKey
  );

  return {
    key: VAULT_SETTINGS_KEY,
    version: 1,
    salt: b64(salt),
    iv: b64(iv),
    wrappedKey: b64(new Uint8Array(wrapped)),
    created: new Date().toISOString()
  };
}

async function unwrapVaultKey(settings, password) {
  const wrappingKey = await deriveVaultWrappingKey(
    password,
    unb64(settings.salt)
  );

  const rawKey = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: unb64(settings.iv) },
    wrappingKey,
    unb64(settings.wrappedKey)
  );

  return crypto.subtle.importKey(
    'raw',
    rawKey,
    { name: 'AES-GCM' },
    false,
    ['encrypt', 'decrypt']
  );
}

async function encryptVaultData(value, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = te.encode(JSON.stringify(value));

  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    plain
  );

  return {
    iv: b64(iv),
    data: b64(new Uint8Array(encrypted))
  };
}

async function decryptVaultData(record, key) {
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: unb64(record.iv) },
    key,
    unb64(record.data)
  );

  return JSON.parse(td.decode(plain));
}

async function encryptVaultFile(file, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const bytes = await file.arrayBuffer();

  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    bytes
  );

  return {
    iv: b64(iv),
    data: b64(new Uint8Array(encrypted))
  };
}

async function decryptVaultFile(record, key) {
  return crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: unb64(record.iv) },
    key,
    unb64(record.data)
  );
}

const vaultSetupPanel = document.getElementById('vault-setup-panel');
const vaultUnlockPanel = document.getElementById('vault-unlock-panel');
const vaultOpenPanel = document.getElementById('vault-open-panel');

const vaultSetupPassword = document.getElementById('vault-setup-password');
const vaultSetupConfirm = document.getElementById('vault-setup-confirm');
const vaultUnlockPassword = document.getElementById('vault-unlock-password');

const vaultSetupButton = document.getElementById('vault-setup-button');
const vaultUnlockButton = document.getElementById('vault-unlock-button');
const vaultAddButton = document.getElementById('vault-add-button');
const vaultLockButton = document.getElementById('vault-lock-button');

const vaultFilesInput = document.getElementById('vault-files');
const vaultFileList = document.getElementById('vault-file-list');

const vaultSetupStatus = document.getElementById('vault-setup-status');
const vaultUnlockStatus = document.getElementById('vault-unlock-status');
const vaultOpenStatus = document.getElementById('vault-open-status');

function showVaultPanel(panel) {
  if (vaultSetupPanel) vaultSetupPanel.hidden = panel !== 'setup';
  if (vaultUnlockPanel) vaultUnlockPanel.hidden = panel !== 'unlock';
  if (vaultOpenPanel) vaultOpenPanel.hidden = panel !== 'open';
}

async function updateVaultGate() {
  const settings = await getSetting(VAULT_SETTINGS_KEY);

  if (activeVaultKey) {
    showVaultPanel('open');
    return;
  }

  if (settings) {
    showVaultPanel('unlock');
  } else {
    showVaultPanel('setup');
  }
}

async function createVault() {
  const password = vaultSetupPassword?.value || '';
  const confirmation = vaultSetupConfirm?.value || '';

  if (password.length < 12) {
    msg(vaultSetupStatus, 'Use a password with at least 12 characters.');
    return;
  }

  if (password !== confirmation) {
    msg(vaultSetupStatus, 'The passwords do not match.');
    return;
  }

  try {
    vaultSetupButton.disabled = true;
    msg(vaultSetupStatus, 'Creating your personal vault …');

    const vaultKey = await createVaultKey();
    const settings = await wrapVaultKey(vaultKey, password);

    await saveSetting(settings);

    activeVaultKey = vaultKey;
    vaultSetupPassword.value = '';
    vaultSetupConfirm.value = '';

    msg(vaultSetupStatus, 'Your personal vault is ready.', true);
    await renderVault();
    showVaultPanel('open');
  } catch (error) {
    msg(vaultSetupStatus, error.message || 'Could not create the vault.');
  } finally {
    if (vaultSetupButton) vaultSetupButton.disabled = false;
  }
}

async function unlockVault() {
  const password = vaultUnlockPassword?.value || '';

  if (!password) {
    msg(vaultUnlockStatus, 'Enter your vault password.');
    return;
  }

  try {
    vaultUnlockButton.disabled = true;
    msg(vaultUnlockStatus, 'Unlocking your vault …');

    const settings = await getSetting(VAULT_SETTINGS_KEY);
    if (!settings) throw Error('No personal vault has been created yet.');

    activeVaultKey = await unwrapVaultKey(settings, password);
    vaultUnlockPassword.value = '';

    await renderVault();
    showVaultPanel('open');
    msg(vaultOpenStatus, 'Vault unlocked.', true);
  } catch {
    activeVaultKey = null;
    msg(vaultUnlockStatus, 'Unlock failed. Check your password.');
  } finally {
    if (vaultUnlockButton) vaultUnlockButton.disabled = false;
  }
}

function lockVault() {
  activeVaultKey = null;
  vaultItems = [];

  if (vaultFilesInput) vaultFilesInput.value = '';
  if (vaultUnlockPassword) vaultUnlockPassword.value = '';
  if (vaultSetupPassword) vaultSetupPassword.value = '';
  if (vaultSetupConfirm) vaultSetupConfirm.value = '';

  if (vaultFileList) vaultFileList.replaceChildren();

  showVaultPanel('unlock');
  updateVaultGate().catch(() => {
    msg(vaultUnlockStatus, 'Could not check the vault status.');
  });
}

async function addVaultFiles() {
  if (!activeVaultKey) {
    msg(vaultOpenStatus, 'Unlock your vault first.');
    return;
  }

  const files = Array.from(vaultFilesInput?.files || []);
  if (!files.length) {
    msg(vaultOpenStatus, 'Choose at least one file.');
    return;
  }

  try {
    vaultAddButton.disabled = true;

    for (const file of files) {
      if (file.size > VAULT_FILE_LIMIT) {
        throw Error(`${file.name} is larger than the 100 MB limit.`);
      }

      const encryptedFile = await encryptVaultFile(file, activeVaultKey);
      const encryptedMetadata = await encryptVaultData({
        name: file.name,
        size: file.size,
        type: file.type || 'application/octet-stream',
        created: new Date().toISOString()
      }, activeVaultKey);

      await saveItem({
        id: randomId(),
        vaultId: VAULT_ID,
        version: 2,
        encryptedFile,
        encryptedMetadata
      });
    }

    vaultFilesInput.value = '';
    msg(vaultOpenStatus, 'Files encrypted and saved in your vault.', true);
    await renderVault();
  } catch (error) {
    msg(vaultOpenStatus, error.message || 'Could not add the files.');
  } finally {
    if (vaultAddButton) vaultAddButton.disabled = false;
  }
}

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes)) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function downloadVaultItem(item) {
  if (!activeVaultKey) throw Error('Unlock your vault first.');

  const metadata = await decryptVaultData(item.encryptedMetadata, activeVaultKey);
  const bytes = await decryptVaultFile(item.encryptedFile, activeVaultKey);

  const blob = new Blob([bytes], {
    type: metadata.type || 'application/octet-stream'
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = metadata.name || 'veltrix-file';
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function removeVaultItem(id) {
  if (!activeVaultKey) return;

  const confirmed = window.confirm('Delete this encrypted file permanently from this vault?');
  if (!confirmed) return;

  await deleteItem(id);
  await renderVault();
  msg(vaultOpenStatus, 'File deleted.', true);
}

async function renderVault() {
  if (!activeVaultKey || !vaultFileList) return;

  vaultFileList.replaceChildren();
  const allItems = await getAllItems();

  vaultItems = allItems.filter(item =>
    item.vaultId === VAULT_ID && item.version === 2
  );

  for (const item of vaultItems) {
    const row = document.createElement('div');
    row.className = 'vault-file-row';

    const details = document.createElement('div');
    details.className = 'vault-file-details';

    const name = document.createElement('strong');
    const size = document.createElement('span');

    try {
      const metadata = await decryptVaultData(item.encryptedMetadata, activeVaultKey);
      name.textContent = metadata.name || 'Unnamed file';
      size.textContent = formatFileSize(metadata.size);
    } catch {
      name.textContent = 'File could not be read';
      size.textContent = 'Encrypted data';
    }

    details.append(name, size);

    const actions = document.createElement('div');
    actions.className = 'vault-file-actions';

    const downloadButton = document.createElement('button');
    downloadButton.type = 'button';
    downloadButton.textContent = 'Download';
    downloadButton.addEventListener('click', async () => {
      try {
        downloadButton.disabled = true;
        await downloadVaultItem(item);
      } catch {
        msg(vaultOpenStatus, 'Could not download this file.');
      } finally {
        downloadButton.disabled = false;
      }
    });

    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.textContent = 'Delete';
    deleteButton.addEventListener('click', async () => {
      try {
        await removeVaultItem(item.id);
      } catch {
        msg(vaultOpenStatus, 'Could not delete this file.');
      }
    });

    actions.append(downloadButton, deleteButton);
    row.append(details, actions);
    vaultFileList.appendChild(row);
  }

  if (!vaultItems.length) {
    const empty = document.createElement('p');
    empty.textContent = 'Your vault is empty. Add files to get started.';
    vaultFileList.appendChild(empty);
  }

  await renderLegacyItems(allItems);
}

async function renderLegacyItems(allItems) {
  const legacyItems = allItems.filter(item =>
    item.vaultId === VAULT_ID && item.version !== 2
  );

  for (const item of legacyItems) {
    const row = document.createElement('div');
    row.className = 'vault-file-row legacy-file-row';

    const details = document.createElement('div');
    details.className = 'vault-file-details';

    const name = document.createElement('strong');
    name.textContent = 'Older encrypted file';

    const note = document.createElement('span');
    note.textContent = 'Enter its previous file password to migrate it.';

    details.append(name, note);

    const password = document.createElement('input');
    password.type = 'password';
    password.placeholder = 'Previous file password';
    password.autocomplete = 'current-password';

    const migrateButton = document.createElement('button');
    migrateButton.type = 'button';
    migrateButton.textContent = 'Migrate';

    migrateButton.addEventListener('click', async () => {
      const oldPassword = password.value;

      if (!oldPassword) {
        msg(vaultOpenStatus, 'Enter the previous file password.');
        return;
      }

      try {
        migrateButton.disabled = true;
        await migrateLegacyItem(item, oldPassword);
        msg(vaultOpenStatus, 'File migrated into your personal vault.', true);
        await renderVault();
      } catch {
        msg(vaultOpenStatus, 'Migration failed. Check the old password or file.');
      } finally {
        migrateButton.disabled = false;
        password.value = '';
      }
    });

    row.append(details, password, migrateButton);
    vaultFileList.appendChild(row);
  }
}

async function migrateLegacyItem(item, oldPassword) {
  if (!activeVaultKey) throw Error('Unlock your vault first.');

  const bytes = await decryptLegacyBytes(item, oldPassword);
  const oldName = item.name || 'Migrated file';
  const oldSize = item.size || bytes.byteLength;

  const encryptedFile = await encryptVaultFile(
    new File([bytes], oldName),
    activeVaultKey
  );

  const encryptedMetadata = await encryptVaultData({
    name: oldName,
    size: oldSize,
    type: 'application/octet-stream',
    created: item.created || new Date().toISOString()
  }, activeVaultKey);

  const migrated = {
    id: item.id,
    vaultId: VAULT_ID,
    version: 2,
    encryptedFile,
    encryptedMetadata
  };

  await saveItem(migrated);
}

async function decryptLegacyBytes(item, password) {
  if (!item.bytes) throw Error('Legacy file data is missing.');

  const bytes = item.bytes instanceof Blob
    ? await item.bytes.arrayBuffer()
    : item.bytes instanceof ArrayBuffer
      ? item.bytes
      : item.bytes.buffer.slice(
          item.bytes.byteOffset,
          item.bytes.byteOffset + item.bytes.byteLength
        );

  const view = new Uint8Array(bytes);
  const header = td.decode(view.slice(0, 8));

  if (header !== 'VELTRIX1') {
    throw Error('Unsupported legacy file format.');
  }

  const salt = view.slice(8, 24);
  const iv = view.slice(24, 36);
  const encrypted = view.slice(36);

  const key = await keyFor(password, salt);

  return crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    key,
    encrypted
  );
}

if (vaultSetupButton) {
  vaultSetupButton.addEventListener('click', createVault);
}

if (vaultUnlockButton) {
  vaultUnlockButton.addEventListener('click', unlockVault);
}

if (vaultAddButton) {
  vaultAddButton.addEventListener('click', addVaultFiles);
}

if (vaultLockButton) {
  vaultLockButton.addEventListener('click', lockVault);
}

async function initializeVeltrix() {
  try {
    if (!window.crypto?.subtle) {
      showVaultPanel('setup');
      msg(vaultSetupStatus, 'This browser does not support the required secure encryption.');
      return;
    }

    db = await openDatabase();
    await updateVaultGate();
  } catch (error) {
    showVaultPanel('setup');
    msg(vaultSetupStatus, error.message || 'Could not initialize local storage.');
  }
}

initializeVeltrix();
