export function esc(s) {
  return String(s ?? "").replace(
    /[<>"'&]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
}
export const userURL = (n) => "/tworcy/?profil=" + encodeURIComponent(n);
export const shotURL = (s) => "/galeria/?shot=" + encodeURIComponent(s);
export const twitch = (s) => "https://clips.twitch.tv/" + encodeURIComponent(s);
export async function studio(client, op, rest = {}) {
  const { data, error } = await client.rpc("dacrew_studio", { p: { op, ...rest } });
  if (error) throw error;
  return data;
}
export function explain(error) {
  if (error?.code === "23505") return "Ten klip został już zgłoszony.";
  return (
    {
      ACCESS: "Do tej czynności potrzebujesz aktywnego dostępu do Connect.",
      DENIED: "Sprawdź połączenie z Connect i zaloguj się ponownie.",
      LIMIT: "Maksymalnie 4 oczekujące i 24 klipy łącznie. Wycofaj zbędne zgłoszenia.",
      CLIP: "Nie możesz polubić własnego lub wycofanego klipu.",
      PROFILE: "Najpierw zapisz publiczną wizytówkę.",
      STALE: "Zgłoszenie uległo zmianie. Odśwież listę.",
    }[error?.message] || "Nie udało się połączyć z Connect. Odśwież stronę i sprawdź stan przed ponowną próbą."
  );
}
