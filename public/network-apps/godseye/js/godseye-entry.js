// A missing WebGL context/dependency must not leave a permanent boot overlay.
import('./godseye.js').catch(() => {
  document.getElementById('boot')?.remove();
  const status = document.getElementById('networkStatus');
  if (status) status.textContent = 'The local 3D renderer could not start. WebGL2 and the complete bundle are required. Public feeds remain disconnected; source and network notes are available under ABOUT.';
  const button = document.getElementById('btnNetwork');
  if (button) { button.disabled = true; button.textContent = '3D PREVIEW UNAVAILABLE'; }
});
