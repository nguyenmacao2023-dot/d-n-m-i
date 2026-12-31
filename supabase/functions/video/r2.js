// Ký sẵn đường dẫn vào kho video theo chuẩn S3 (AWS Signature V4). Dùng chung cho Edge Function "video" và bài thử.
const text = new TextEncoder();
const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha256 = async (s) => hex(await crypto.subtle.digest('SHA-256', text.encode(s)));
const hmac = async (key, s) => crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), text.encode(s));
const enc = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

/** headers: những tiêu đề người dùng đường dẫn phải gửi đúng y như vậy (host luôn có sẵn). */
export async function presign({ method, host, path, region = 'auto', keyId, secret, expires, headers = {}, now = new Date() }) {
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, ''); // 20130524T000000Z
  const day = stamp.slice(0, 8);
  const scope = `${day}/${region}/s3/aws4_request`;
  const all = Object.entries({ ...headers, host }).map(([k, v]) => [k.toLowerCase(), String(v).trim()]).sort(([a], [b]) => (a < b ? -1 : 1));
  const signed = all.map(([k]) => k).join(';');
  const uri = path.split('/').map(enc).join('/');
  const query = Object.entries({ 'X-Amz-Algorithm': 'AWS4-HMAC-SHA256', 'X-Amz-Credential': `${keyId}/${scope}`, 'X-Amz-Date': stamp, 'X-Amz-Expires': String(expires), 'X-Amz-SignedHeaders': signed })
    .map(([k, v]) => `${enc(k)}=${enc(v)}`).sort().join('&');
  const request = [method, uri, query, all.map(([k, v]) => `${k}:${v}\n`).join(''), signed, 'UNSIGNED-PAYLOAD'].join('\n');
  let key = text.encode(`AWS4${secret}`);
  for (const part of [day, region, 's3', 'aws4_request']) key = await hmac(key, part);
  const signature = hex(await hmac(key, ['AWS4-HMAC-SHA256', stamp, scope, await sha256(request)].join('\n')));
  return `https://${host}${uri}?${query}&X-Amz-Signature=${signature}`;
}
