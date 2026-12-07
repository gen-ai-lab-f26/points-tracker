// Server-side helper: talks to the Apps Script API. Token never reaches the browser.
const URL_ = process.env.GAS_URL;
const TOKEN = process.env.GAS_TOKEN;

export async function gasGet(params) {
  const qs = new URLSearchParams({ ...params, token: TOKEN });
  const res = await fetch(`${URL_}?${qs}`, { cache: 'no-store', redirect: 'follow' });
  return res.json();
}

export async function gasPost(body) {
  const res = await fetch(URL_, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify({ ...body, token: TOKEN }),
    redirect: 'follow',
    cache: 'no-store',
  });
  return res.json();
}
