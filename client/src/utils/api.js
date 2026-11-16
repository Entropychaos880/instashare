export async function fetchItems({ search = '', type = 'all', limit = 50, before = null, offset = 0 } = {}) {
  const params = new URLSearchParams();
  if (search) params.append('search', search);
  if (type && type !== 'all') params.append('type', type);
  if (limit) params.append('limit', limit);
  if (before) params.append('before', before);
  if (offset) params.append('offset', offset);

  const res = await fetch(`/api/items?${params.toString()}`);
  if (!res.ok) throw new Error('Failed to fetch items');
  return res.json();
}

export async function sendText(content, senderDevice) {
  const res = await fetch('/api/items/text', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content, senderDevice })
  });
  if (!res.ok) throw new Error('Failed to send text');
  return res.json();
}

export async function uploadFile(file, senderDevice) {
  const formData = new FormData();
  formData.append('senderDevice', senderDevice);
  formData.append('file', file);

  const res = await fetch(`/api/items/upload?senderDevice=${encodeURIComponent(senderDevice)}`, {
    method: 'POST',
    body: formData
  });

  if (!res.ok) throw new Error('Upload failed');
  return res.json();
}

export async function deleteItem(id) {
  const res = await fetch(`/api/items/${id}`, {
    method: 'DELETE'
  });
  if (!res.ok) throw new Error('Failed to delete item');
  return res.json();
}

export async function batchDeleteItems(ids) {
  const res = await fetch('/api/items/batch-delete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids })
  });
  if (!res.ok) throw new Error('Failed to delete items');
  return res.json();
}

export async function fetchNetworkInfo() {
  const res = await fetch('/api/network-info');
  if (!res.ok) throw new Error('Failed to fetch network info');
  return res.json();
}
