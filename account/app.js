/* ==========================================================================
   account/app.js — the Account page's own controls
   --------------------------------------------------------------------------
   Mirrors js/profile.js's own wiring against a second set of ids, and adds
   the identity status this profile system otherwise has no page for. Both
   Account pages load it, /account/ for ruxio-apps and /scheduler/account/
   for ruxio-scheduler; account.js has already picked the page's project.
   ========================================================================== */
(() => {
  'use strict';
  const profile = window.Rux?.profile;
  if (!profile) return;

  const nameInput = document.getElementById('acct-name');
  const themeRadios = [...document.querySelectorAll('input[name="acct-theme"]')];
  const avatar = document.getElementById('acct-avatar');

  const renderProfile = p => {
    if (nameInput && document.activeElement !== nameInput) nameInput.value = p.name ?? '';
    const current = document.documentElement.dataset.theme ?? '';
    for (const r of themeRadios) r.checked = r.value === current;
  };

  nameInput?.addEventListener('input', () => profile.set({ name: nameInput.value }));
  for (const r of themeRadios) r.addEventListener('change', () => {
    if (!r.checked) return;
    document.documentElement.dataset.theme = r.value;
    profile.set({ theme: r.value });
  });
  profile.onChange(renderProfile);
  renderProfile(profile.get());

  // The session: window.Rux.account is account.js's, loaded just before this
  // block, and absent when account.js stopped early (no network, a local
  // preview), in which case the line keeps reading "Checking…".
  const account = window.Rux?.account;
  const status = document.getElementById('acct-status');
  const signOutBtn = document.getElementById('acct-signout');
  if (!account || !status) return;

  // The avatar, and the photo buttons for an account that can set a photo,
  // once the person is known.
  const photo = document.getElementById('acct-photo');
  const photoFile = document.getElementById('acct-photo-file');
  const photoUpload = document.getElementById('acct-photo-upload');
  const photoRemove = document.getElementById('acct-photo-remove');
  const photoHelp = document.getElementById('acct-photo-help');
  const photoHint = photoHelp?.textContent;
  const showPhotoButtons = who => { if (photoRemove) photoRemove.hidden = !who.photoPath; };
  if (avatar) account.showAvatar(avatar, 'lg').then(async shown => {
    const who = shown && await account.person();
    if (!who?.photos || !photo) return;
    photo.hidden = false;
    showPhotoButtons(who);
  }, () => {});
  const savePhoto = async file => {
    photoUpload.disabled = photoRemove.disabled = true;
    photoHelp.textContent = file ? 'Uploading…' : 'Removing…';
    const problem = await account.setPhoto(file).catch(() => "The picture wasn't saved. Try again.");
    photoHelp.textContent = problem ?? photoHint;
    photoUpload.disabled = photoRemove.disabled = false;
    showPhotoButtons(await account.person());
  };
  photoUpload?.addEventListener('click', () => photoFile.click());
  photoFile?.addEventListener('change', () => {
    const file = photoFile.files?.[0];
    photoFile.value = '';
    if (file) savePhoto(file);
  });
  photoRemove?.addEventListener('click', () => savePhoto(null));

  account.getSession().then(session => {
    if (!session || session.user.is_anonymous) {
      status.textContent = 'Not logged in.';
      return;
    }
    status.textContent = `Logged in as ${session.user.email}`;
    if (signOutBtn) signOutBtn.hidden = false;
  }, () => { status.textContent = 'Unknown'; });

  signOutBtn?.addEventListener('click', async () => {
    await account.signOut().catch(() => {});
    location.reload();
  });
})();
