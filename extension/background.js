const BACKEND_BASE = 'https://your-backend.example.com';

async function fetchBinary(url) {
  try {
    const resp = await fetch(url, { credentials: 'include' });
    if (!resp.ok) throw new Error('fetch failed ' + resp.status);
    const blob = await resp.blob();
    return blob;
  } catch (err) {
    console.error('fetchBinary error', err);
    throw err;
  }
}

async function uploadFile(blob, filename) {
  const fd = new FormData();
  fd.append('file', blob, filename || 'attachment.bin');
  fd.append('source', 'extension');
  const resp = await fetch(`${BACKEND_BASE}/submit`, { method: 'POST', body: fd });
  if (!resp.ok) {
    const text = await resp.text();
    throw new Error('upload failed: ' + resp.status + ' ' + text);
  }
  return resp.json();
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === 'submitAttachmentUrl') {
    (async () => {
      try {
        const blob = await fetchBinary(msg.href);
        const parts = (msg.href || '').split('/');
        const filename = parts[parts.length-1].split('?')[0] || 'attachment';
        const result = await uploadFile(blob, filename);
        sendResponse(result);
      } catch (err) {
        sendResponse({ error: err.message });
      }
    })();
    return true;
  }
});