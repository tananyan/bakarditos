export async function resolveSteam(vanity, apiKey, fetcher = fetch) {
  if (!/^[a-zA-Z0-9_-]{2,64}$/.test(vanity || '')) {
    return { status: 400, error: 'invalid_vanity' };
  }
  try {
    let steamId;
    if (apiKey) {
      const url = new URL('https://api.steampowered.com/ISteamUser/ResolveVanityURL/v1/');
      url.searchParams.set('key', apiKey);
      url.searchParams.set('vanityurl', vanity);
      const response = await fetcher(url, { signal: AbortSignal.timeout(12000) });
      if (!response.ok) return { status: 502, error: 'steam_unavailable' };
      const data = await response.json();
      steamId = data.response?.success === 1 ? data.response.steamid : null;
    } else {
      // Steam exposes the public profile ID in its XML profile response.
      const response = await fetcher('https://steamcommunity.com/id/' + encodeURIComponent(vanity) + '/?xml=1', {
        signal: AbortSignal.timeout(12000)
      });
      if (!response.ok) return { status: response.status === 404 ? 404 : 502, error: 'steam_unavailable' };
      const xml = await response.text();
      steamId = xml.match(/<steamID64>\s*(\d{17})\s*<\/steamID64>/i)?.[1];
    }
    if (!/^\d{17}$/.test(steamId || '')) return { status: 404, error: 'profile_not_found' };
    return { status: 200, steamId };
  } catch {
    return { status: 502, error: 'steam_unavailable' };
  }
}

export async function resolveResponse(request, apiKey) {
  const vanity = new URL(request.url).searchParams.get('vanity');
  const result = await resolveSteam(vanity, apiKey);
  return Response.json(result.status === 200 ? { steamId: result.steamId } : { error: result.error }, {
    status: result.status,
    headers: { 'Cache-Control': result.status === 200 ? 'public, max-age=3600' : 'no-store' }
  });
}
