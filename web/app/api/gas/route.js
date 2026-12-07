import { gasGet, gasPost } from '../../../lib/gas';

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
  return Response.json(await gasPost(body));
}
