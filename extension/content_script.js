// content_script.js - proof of concept for Gmail attachments
(function(){
  function attachButtons() {
    const attachNodes = document.querySelectorAll('div.aQH a[download], div.aQH a[data-tooltip*="Download"]');
    attachNodes.forEach(node => {
      if (node.dataset.isolatedViewerAttached) return;
      node.dataset.isolatedViewerAttached = "1";
      const btn = document.createElement('button');
      btn.innerText = "Open in Isolated Viewer";
      btn.style.marginLeft = "8px";
      btn.style.fontSize = "12px";
      btn.className = "isolated-viewer-btn";
      btn.addEventListener('click', async (e) => {
        e.stopPropagation(); e.preventDefault();
        const href = node.href || node.getAttribute('data-href');
        if (!href) { alert('Could not locate attachment URL'); return; }
        chrome.runtime.sendMessage({ action: 'submitAttachmentUrl', href }, function(response) {
          if (chrome.runtime.lastError) {
            console.error(chrome.runtime.lastError);
            alert('Failed to submit attachment');
            return;
          }
          if (response && response.viewerUrl) {
            window.open(response.viewerUrl, '_blank');
          } else if (response && response.dataUrl) {
            const w = window.open();
            if (w) w.document.write('<img src="'+response.dataUrl+'" style="max-width:100%"/>');
          } else {
            alert('No viewer URL returned');
          }
        });
      });
      node.parentElement.appendChild(btn);
    });
  }
  const observer = new MutationObserver(() => attachButtons());
  observer.observe(document.body, { childList: true, subtree: true });
  attachButtons();
})();