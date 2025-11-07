document.getElementById('openBtn').addEventListener('click', () => {
  const url = document.getElementById('viewerUrl').value;
  if (!url) return alert('Paste viewer URL from backend');
  const container = document.getElementById('preview');
  container.innerHTML = '';
  if (url.startsWith('data:')) {
    const img = document.createElement('img');
    img.src = url;
    img.style.maxWidth = '100%';
    container.appendChild(img);
  } else {
    const iframe = document.createElement('iframe');
    iframe.src = url;
    iframe.style.width = '100%'; iframe.style.height = '500px';
    container.appendChild(iframe);
  }
});