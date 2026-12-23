import { resolveResponse } from '../../steam-resolver.mjs';

export function onRequestGet({ request, env }) {
  return resolveResponse(request, env.STEAM_WEB_API_KEY);
}
