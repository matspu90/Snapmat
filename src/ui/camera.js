// Kameraet i appen. iOS gir tilgangen til den åpne siden, så strømmen holdes klar en stund
// etter siste bilde, og nye bilder i samme økt gir ikke nytt spørsmål.
const KEEP = 6e4;
let stream = null, sleep = 0, asking = null;

const live = () => stream?.getVideoTracks()[0]?.readyState === 'live';
export const stopCamera = () => { clearTimeout(sleep); stream?.getTracks().forEach((t) => t.stop()); stream = null; };
const rest = () => { stream?.getTracks().forEach((t) => { t.enabled = false; }); clearTimeout(sleep); sleep = setTimeout(stopCamera, KEEP); };

/** Ber om kamera, eller vekker det som alt er åpent. */
export const startCamera = () => {
  clearTimeout(sleep);
  if (live()) { stream.getTracks().forEach((t) => { t.enabled = true; }); return Promise.resolve(stream); }
  if (!navigator.mediaDevices?.getUserMedia) return Promise.reject(new DOMException('Mangler kamera', 'NotFoundError'));
  return (asking ??= navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } } })
    .then((s) => (stream = s)).finally(() => { asking = null; }));
};

const reason = (e) => ({
  NotAllowedError: 'Kameraet er ikke tillatt nå. Lukk appen helt og åpne den igjen, eller bruk iPhones eget kamera.',
  NotFoundError: 'Fant ikke noe kamera her. Bruk iPhones eget, eller velg et bilde.',
}[e?.name] ?? 'Kameraet svarer ikke. Bruk iPhones eget kamera, eller prøv igjen.');

/**
 * Åpner kameraet i `root`. `onShot` får et canvas med bildet. `fallback` er HTML med knappen til iPhones eget kamera.
 * Returnerer en funksjon som lukker.
 */
export const openCamera = (root, { onShot, onClose, fallback, icon }) => {
  const e = document.createElement('div');
  e.className = 'camera'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-label', 'Kamera');
  e.innerHTML = `<video playsinline muted autoplay></video><p class="wait">Starter kameraet</p><button class="shut" aria-label="Lukk kameraet">Lukk</button><button class="shoot" disabled aria-label="Ta bilde">${icon}</button>`;
  root.append(e);
  const v = e.querySelector('video'), shoot = e.querySelector('.shoot'), wait = e.querySelector('.wait');
  let open = true, slow = 0, run = 0;
  const close = () => { if (!open) return; open = false; clearTimeout(slow); document.removeEventListener('visibilitychange', vis); v.srcObject = null; rest(); e.remove(); onClose?.(); };
  const fail = (err) => { if (!open) return; clearTimeout(slow); stopCamera(); shoot.hidden = true; wait.innerHTML = `<span>${reason(err)}</span>${fallback}<button class="again">Prøv igjen</button>`; wait.classList.add('bad'); wait.hidden = false; wait.querySelector('.again').onclick = start; };
  const start = async () => {
    const id = ++run; wait.className = 'wait'; wait.textContent = 'Starter kameraet'; wait.hidden = shoot.hidden = false; shoot.disabled = true;
    try {
      const s = await startCamera();
      if (!open) return rest();
      if (id !== run) return;
      v.srcObject = s; s.getVideoTracks()[0].onended = () => fail();
      // Fristen gjelder først når tilgangen er gitt, så et spørsmål som står åpent, ikke blir en feil.
      clearTimeout(slow); slow = setTimeout(() => fail(), 5000);
      const ready = () => { if (!open || id !== run || !v.videoWidth) return; clearTimeout(slow); wait.hidden = true; shoot.disabled = false; };
      if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(ready); else v.onloadeddata = ready;
      await v.play().catch((x) => { if (x.name !== 'AbortError') throw x; });
    } catch (err) { if (id === run) fail(err); }
  };
  // Etter en tur i bakgrunnen er bildet ofte frosset. Da startes strømmen på nytt.
  const vis = () => { if (document.hidden) return; if (!live() || stream.getVideoTracks()[0].muted) { stopCamera(); void start(); } else void v.play().catch(() => {}); };
  document.addEventListener('visibilitychange', vis);
  shoot.onclick = () => {
    if (!v.videoWidth) return;
    const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0);
    const r = shoot.getBoundingClientRect(); close(); onShot(c, r);
  };
  e.querySelector('.shut').onclick = close;
  void start();
  return close;
};
