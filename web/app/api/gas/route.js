import { gasGet, gasPost } from '../../../lib/gas';
import { searchAwards } from '../../../lib/pointsyeah';

const GET_ACTIONS = ['getProfile', 'getDeals', 'getRouteRequests'];
const POST_ACTIONS = ['saveProfile', 'createRouteRequest'];

export async function GET(req) {
  const params = Object.fromEntries(new URL(req.url).searchParams);
  if (!GET_ACTIONS.includes(params.action)) return Response.json({ error: 'bad action' }, { status: 400 });
  return Response.json(await gasGet(params));
}

export async function POST(req) {
  const body = await req.json();
  if (!POST_ACTIONS.includes(body.action)) return Response.json({ error: 'bad action' }, { status: 400 });
  if (body.action !== 'createRouteRequest') return Response.json(await gasPost(body));

  const r = body.request || {};
  // 1. a result from the last 24 hours
  const cached = await gasPost({ action: 'findCachedRoute', request: r });
  if (cached.request) return Response.json({ cached: true, request: cached.request });
  // 2. instant search (PointsYeah preview, under a second)
  const t0 = Date.now();
  try {
    const result = await searchAwards(r);
    if (result.status === 'found') {
      const saved = await gasPost({ action: 'saveRouteResult', request: r, result });
      return Response.json({ instant: true, ms: Date.now() - t0, options: result.options, request: saved.request });
    }
  } catch (e) { /* busy or unreachable: fall through to the agent */ }
  // 3. the agent (Muse) searches AwardTool and emails the result back
  return Response.json(await gasPost(body));
}
