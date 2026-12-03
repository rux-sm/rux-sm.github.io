/* ==========================================================================
   Rux Apps — FUNNEL, the site's page lock
   --------------------------------------------------------------------------
   Every full page loads this first in its <head>, followed by a style that
   keeps the page hidden until this script sets `data-rux-unlocked` on <html>,
   so a browser with scripts off draws nothing. The attribute is the lock's
   own: Design's modal, menu and date picker read `data-rux-open` on whatever
   was clicked and its ancestors, and on <html> it matched every click. It reads the login supabase-js keeps in this
   browser, with no network, before the page draws:
   - no login, or an account with no access: to the project's log-in page,
     with ?next=<this address>;
   - a page of an app the account lacks: to Home, or to its one app;
   - otherwise the page opens.
   Both log-in pages and /scheduler/share/ open without a login. So do Pixels' list, a
   category's page and a puzzle, for a guest its link invites: with no login, or a login that
   lacks Pixels, they open with `data-rux-guest` on <html>, which tells the
   page it has no account to draw a header for. Pixels' other pages stay
   locked. A local preview has no lock, except the cloud preview on port
   8641, as account.js behaves.

   TWO DATABASE PROJECTS. The Scheduler's pages, scheduler/ and oauth/, use
   ruxio-scheduler; every other page uses ruxio-apps. window.Rux.project is
   the page's project: its address, its publishable key, the key its login
   is kept under in this browser, its log-in page, /scheduler/login/ or
   /login/, and its Account page, /scheduler/account/ or /account/. A login to one project is not a login to the other.

   ACCESS, SHARED. window.Rux.access holds these rules for the log-in page too.
   Access is the owner switch and the ticked apps in the account's
   app_metadata, counted only for the apps the page's project holds. An app
   is a page's first path segment; the root, account/ and login/ are Home,
   and oauth/ is the Scheduler's own, which every account with access opens.
   An app in the other project is listed and opened only for the owner, who
   logs in to it there.

   A CURTAIN, NOT A LOCK. Anyone with a file's address can still fetch it; the
   database rules decide what data anyone can reach. */
(() => {
  'use strict';
  const PROJECTS = {
    scheduler: {
      name: 'scheduler',
      url: 'https://udnmqhayzhrbltxzzhjw.supabase.co',
      key: 'sb_publishable_w3h8Mtwam0ULemVKGKyBfw_DTbTaJIS',
      storageKey: 'sb-udnmqhayzhrbltxzzhjw-auth-token',
      login: '/scheduler/login/',
      account: '/scheduler/account/',
      holds: app => app === 'scheduler',
    },
    apps: {
      name: 'apps',
      url: 'https://ulhnzeebufqkeldmdxty.supabase.co',
      key: 'sb_publishable_mCo2hHQVjCfkFcgzvZsfSA_cT_RRB55',
      storageKey: 'sb-ulhnzeebufqkeldmdxty-auth-token',
      login: '/login/',
      account: '/account/',
      holds: app => app !== 'scheduler',
    },
  };
  const HOME = new Set(['', 'account', 'login', 'oauth']);
  const firstOf = path => String(path).split(/[?#]/)[0].split('/')[1] ?? '';
  const projectOf = path => (['scheduler', 'oauth'].includes(firstOf(path)) ? PROJECTS.scheduler : PROJECTS.apps);
  const project = projectOf(location.pathname);
  const accessOf = user => ({
    owner: user?.app_metadata?.owner === true,
    apps: Array.isArray(user?.app_metadata?.apps) ? user.app_metadata.apps.filter(a => typeof a === 'string') : [],
  });
  const appOf = path => {
    const first = firstOf(path);
    return HOME.has(first) || first.includes('.') ? '' : first;
  };
  // The ticked apps this page's project holds.
  const ownApps = granted => granted.apps.filter(project.holds);
  const canEnter = granted => granted.owner || ownApps(granted).length > 0;
  const allows = (granted, path) => {
    if (!canEnter(granted)) return false;
    if (granted.owner) return true;
    if (projectOf(path) !== project) return false;
    return appOf(path) === '' || ownApps(granted).includes(appOf(path));
  };
  const landing = granted => {
    if (project === PROJECTS.scheduler) return '/scheduler/';
    const apps = ownApps(granted);
    return !granted.owner && apps.length === 1 ? `/${apps[0]}/` : '/';
  };
  const loginAddress = path => `${project.login}?next=${encodeURIComponent(path)}`;
  // The user of the login this browser keeps for this project, or null.
  const storedUser = () => {
    try { return JSON.parse(localStorage.getItem(project.storageKey) || 'null')?.user ?? null; }
    catch { return null; }
  };
  const guestPage = path => /^\/pixels\/(index\.html|category\.html|play\.html|me\.html|friends\.html|make\.html)?$/.test(String(path).split(/[?#]/)[0]);
  // A page that opens with no login: either log-in page, and the link pages.
  const openPage = path => path.startsWith('/login/') || path.startsWith('/scheduler/login/')
    || path.startsWith('/scheduler/share/');
  window.Rux = window.Rux || {};
  window.Rux.project = project;
  window.Rux.access = { accessOf, appOf, canEnter, allows, landing, loginAddress, storedUser, guestPage, openPage };

  const open = () => document.documentElement.setAttribute('data-rux-unlocked', '');
  const openAsGuest = () => {
    document.documentElement.setAttribute('data-rux-guest', '');
    open();
  };
  const path = location.pathname;
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)
    && location.port !== '8641';
  if (local || openPage(path)) {
    open();
    return;
  }

  const user = storedUser();
  const granted = accessOf(user);
  if (!user || user.is_anonymous || !canEnter(granted)) {
    if (guestPage(path)) { openAsGuest(); return; }
    location.replace(loginAddress(path + location.search + location.hash));
    return;
  }
  if (!allows(granted, path)) {
    if (guestPage(path)) { openAsGuest(); return; }
    location.replace(landing(granted));
    return;
  }
  open();
})();
