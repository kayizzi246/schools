import { API_URL } from './api';

/** Saves a file that only a logged-in person may get (reports, templates). Renews the login once if it has run out. */
export async function downloadFile(path: string, name: string) {
  const get = () => fetch(`${API_URL}${path}`, { credentials: 'include' });
  let res = await get();
  if (
    res.status === 401 &&
    (await fetch(`${API_URL}/auth/refresh`, { method: 'POST', credentials: 'include' })).ok
  )
    res = await get();
  if (!res.ok) throw new Error(`Could not get the file (${res.status}). Try again.`);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(await res.blob());
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}
