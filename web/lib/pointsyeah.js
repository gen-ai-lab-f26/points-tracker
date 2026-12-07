// Instant award search through PointsYeah's free, no-login MCP preview (https://www.pointsyeah.com/mcp).
// It returns up to 3 cached prices (not live seats) with a link that opens the full search on PointsYeah.
const MCP = 'https://www.pointsyeah.com/api/mcp';
const CABINS = { economy: 'Economy', 'premium economy': 'Premium Economy', business: 'Business', first: 'First' };

export async function searchAwards({ origin, destination, date, cabin }) {
  const args = { origin, destination, cabin: CABINS[String(cabin || '').toLowerCase()] || 'Economy' };
  if (date) args.target_date = date; // YYYY-MM-DD
  const res = await fetch(MCP, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method: 'tools/call', params: { name: 'search_award_flights', arguments: args } }),
    cache: 'no-store',
    signal: AbortSignal.timeout(12000),
  });
  let raw = await res.text();
  // Streamable HTTP may answer as an SSE frame: take the JSON after "data:"
  if (raw.trimStart().startsWith('event:') || raw.includes('\ndata:')) raw = (raw.match(/data:\s*(\{[\s\S]*\})/) || [])[1] || '{}';
  const j = JSON.parse(raw || '{}');
  const text = ((j.result && j.result.content) || []).map(c => c.text || '').join('\n');
  return parsePreview(text);
}

export function parsePreview(text) {
  const busy = /temporarily busy|status 429|rate limit/i.test(text);
  const lines = text.split(/\r?\n/);
  const options = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^\s*\d+\.\s+\*\*([A-Z]{3})\s*->\s*([A-Z]{3})\*\*\s*\((.+?),\s*(.+?)\)\s*[—-]+\s*\*\*([\d,.]+k?)\s*pts\*\*\s*\+\s*\$?([\d,.]+)\s*taxes\s+via\s+(.+?)\s*\(([^)]*)\)(?:\s*\|\s*Transfer from:\s*(.+))?\s*$/);
    if (!m) continue;
    const link = ((lines[i + 1] || '').match(/https?:\/\/\S+/) || [''])[0];
    options.push({
      from: m[1], to: m[2], cabin: m[3].trim(), stops: m[4].trim(), points: m[5], taxes: '$' + m[6],
      program: m[7].trim(), when: m[8].trim(), banks: (m[9] || '').trim(), link,
    });
  }
  const found = (text.match(/Found\s+([\d,]+)\s+cached/i) || [])[1] || '';
  return { status: options.length ? 'found' : (busy ? 'busy' : 'none'), found, options };
}
