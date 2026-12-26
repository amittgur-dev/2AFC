// Which block a participant starts with (design.blocks.assign names a database
// function, migration 0006): the server gives the group that fewer
// participants have started with, so the two orders stay half and half.
// Resolves to a group name, or null when nothing useful came back in time;
// the caller then flips a coin. Never throws.
export async function assignFirstBlock(session, config, timeoutMs = 4000) {
  const {assign, groups} = config.design.blocks ?? {}, sb = config.storage.supabase;
  if (!assign || config.storage.mode !== 'supabase' || !sb?.url || !sb.anonKey) return null;
  const abort = new AbortController(), timer = setTimeout(() => abort.abort(), timeoutMs);
  try {
    const res = await fetch(sb.url.replace(/\/+$/, '') + '/rest/v1/rpc/' + assign, {method: 'POST', signal: abort.signal, body: JSON.stringify({p_session_id: session.session_id}), headers: {
      apikey: sb.anonKey, ...(/^eyJ/.test(sb.anonKey) ? {Authorization: 'Bearer ' + sb.anonKey} : {}), 'Content-Type': 'application/json',
    }});
    const first = res.ok ? await res.json() : null;
    return groups.includes(first) ? first : null;
  } catch { return null; } finally { clearTimeout(timer); }
}
