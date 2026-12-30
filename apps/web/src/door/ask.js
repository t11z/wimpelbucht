/* What the page asks the server of the household outside of the game: who lives here, codes, devices. */

/** An answer that says no. code: a word for the reason, or "offline" if there was no answer at all. */
export class Refused extends Error {
  constructor(code, status, message) {
    super(message);
    Object.assign(this, { code, status });
  }
}

export async function ask(path, { method = 'GET', body } = {}) {
  let response;
  try {
    response = await fetch(new URL(`api/${path}`, document.baseURI), {
      method,
      ...(body ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new Refused('offline', 0, 'The server does not answer.');
  }
  const answer = await response.json().catch(() => null);
  // Whatever stands in front of the server answers for it when it is not there.
  if (!answer || response.status >= 502) throw new Refused('offline', response.status, 'The server does not answer.');
  if (!response.ok) throw new Refused(answer.error, response.status, answer.message);
  return answer;
}
