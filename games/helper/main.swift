// Rux Emu Helper — the Mac's sidekick for the Rux Emu site.
//
// A menu bar app with no window. It answers the site on 127.0.0.1 only,
// and only requests whose Origin is the site's:
//
//   GET    /status         this Mac's library folder, and each system whose
//                          emulator is installed
//   POST   /play           { "system": "n64", "file": "<file in roms/n64/>",
//                          "full": true, "choices": { key: value } }, that
//                          one game opened from this Mac's library in its
//                          system's emulator, full screen or, where full is
//                          false, in a window, with the choices written first
//                          and the app in front as it was asked in front
//                          again once the game quits
//   GET    /playing        the emulator playing now, and the system and file
//                          of the game Emu opened in it, else {}
//   POST   /quit           { "emulator" }, that emulator asked to quit, as
//                          the controllers' quit does
//   GET    /mac            how this Mac stands, read now: each app and its
//                          version, and each place an emulator saves to
//   POST   /update         { "url", "name", "size", "sha1", "version" }, a
//                          newer helper fetched from Supabase by the link
//                          the site signed, put in this one's place and
//                          started, once it proves signed as this one is
//   POST   /install        { "emulator", "url", "name", "size", "sha1",
//                          "version" }, that emulator's installer fetched
//                          from Supabase by the link the site signed, and its
//                          app put in Applications with a receipt
//   GET    /mac/remove     ?emulator=, what Remove would move to the Trash:
//                          the app and each folder it keeps, how many files
//                          they hold, and how many of them Supabase does not
//   POST   /mac/remove     { "emulator" }, the app and its folders moved to
//                          the Trash, once its saves and settings are kept
//   GET    /mac/settings   ?emulator=, each settings file that emulator
//                          keeps on this Mac, with its SHA-1 as it is stored
//   GET    /mac/setting    ?emulator=&rel=, one of those, as it is stored
//   POST   /mac/setting    ?emulator=&rel=, the body written as that file
//   POST   /mac/manage     { "emulator" }, the settings Emu manages written
//                          into its settings file
//   GET    /mac/carry      ?emulator=, each save that emulator keeps in the
//                          folders Emu carries, with its SHA-1 now and at
//                          its last carry, and whether the emulator runs
//   GET    /mac/carried    ?path=<its path in Supabase>, one of those
//   PUT    /mac/carried    ?path=&saved=, the body written as that save, at
//                          the moment it was saved, and noted as carried
//   POST   /mac/carried/mark  ?path=&sha1=, that save noted as carried, when
//                          it still has that SHA-1
//   POST   /mac/carried/remove  ?path=&sha1=, that save moved to the Trash
//                          when it still has that SHA-1 and its emulator is
//                          closed, and no longer noted as carried
//   GET    /mac/given      ?emulator=, each BIOS, key or firmware file that
//                          emulator holds in the folders Supabase fills
//   PUT    /mac/given      ?emulator=&path=<its path in Supabase>, the body
//                          written as that file
//   GET    /mac/saves      each save this Mac keeps itself, not carried to
//                          Supabase
//   GET    /mac/save       ?stored=<emulator>/<place>/<file>, one of those
//   POST   /download       { "system", "files": [{ "name", "size", "sha1" }],
//                          "token" }, a game's files fetched from the home
//                          server into this Mac's library, one after another
//   GET    /downloads      each download asked for since the helper started,
//                          with how far it has come
//   GET    /library        each game file this Mac's library holds
//   GET    /library/space  how many bytes this Mac has free for games
//   DELETE /library/file   ?path=<system>/<name>, that one file out of this
//                          Mac's library, its download stopped
//   GET    /controllers    each connected controller as the emulators' SDL
//                          sees it: its name, maker, product, SDL 2 and
//                          SDL 3 GUIDs, its place in each SDL's count, its
//                          SDL 3 path, serial and battery, read in a process of its
//                          own run as `--controllers`; 409 with why where
//                          this Mac has none of the emulators it reads
//                          them through
//   POST   /mac/open       { "emulator" }, that emulator opened with no game,
//                          to change its buttons
//   GET    /server         whether the home server answers at its home
//                          address and at its public name, each true, false,
//                          or null where this helper was built without it
//
// A download comes from the home server's address inside the home when it
// answers, since the router loops the public name back slowly, and from the
// public name otherwise; both are `server.json`, which build-helper.mjs puts
// inside the app from beside the games, so neither is in the public
// repository. It carries the signed-in account's access token, which the
// helper keeps only until that download ends. A file arrives beside its place
// as a hidden part, resumes from where it stopped, is checked against the
// SHA-1 the site sends, and only then takes its name. The library is
// `~/Emulation/roms/<system>/`, laid out as the server's roms folder. A game
// plays only from the library, so a dropped connection never stops one, and
// the helper reads no drive or share.
//
// What the helper knows of each emulator, how it opens a game and where it
// keeps saves on a Mac, is the site's `emulators.json`, which
// build-helper.mjs puts inside the app. A game must
// sit inside `roms/<system>/`, and a Mac's save must be one /mac/saves
// lists, so nothing the site sends can open or read anything else. The one
// thing it asks of the internet is each project's feed, at the addresses
// inside the app, and it sends them nothing but the question.
//
// An emulator's settings are the files emulators.json gives the class `own`,
// inside its folder on this Mac, less any a more exact entry gives another
// class, as a log-in's file is. One is stored with this Mac's home folder
// written as `~`, so it opens on another Mac, and without a line whose key
// names a token, password or secret; one over a megabyte is left where it is.
// A file is written only at a place those entries name, with `~` made this
// Mac's home again, and never while its emulator runs, which writes its
// settings as it quits. Writing one for an emulator never opened on this Mac
// makes its folder first.
//
// A carried save sits in a folder inside its emulator's own, which
// emulators.json names beside that folder's path in Supabase, and the
// settings Emu manages point the emulator there. The helper keeps each one's
// SHA-1 at its last carry in ~/Library/Application Support/Rux Emu
// Helper/carried.json, so the site can tell which side changed, and never
// writes one while its emulator runs. Its menu bar icon is filled while a
// save differs from its last carry.
//
// A given file is a BIOS, key or firmware file Supabase holds for every Mac.
// It sits in a folder inside its emulator's own, which emulators.json names
// beside that folder's path in Supabase, and the settings Emu manages point
// the emulator there, so it starts with everything it needs.
//
// An installer comes only from the collection's bucket in Supabase, is
// checked against the size and SHA-1 the site sends, and puts in Applications
// only an app emulators.json names for that emulator. The receipt it leaves,
// in ~/Library/Application Support/Rux Emu Helper/receipts/, names the
// installer's version, since some apps do not say their own; it holds only
// while the app is the one it was written for.

import AppKit
import CryptoKit
import GameController
import Network
import OSLog
import Security
import ServiceManagement
import SystemConfiguration
import zlib

let version = "63"
let port: NWEndpoint.Port = 47647
let site = URL(string: "https://ruxio.net/games/")!
let allowedOrigins: Set<String> = ["https://ruxio.net", "https://rux-sm.github.io", "http://localhost:8641"]
// Where a signed link to a file of the collection starts; the project's address is not a secret.
let collectionLinks = "https://ulhnzeebufqkeldmdxty.supabase.co/storage/v1/object/sign/emu-collection/"

// MARK: Emulators

// How a system's emulator starts a game: its app and arguments, or, for an
// emulator in Apple's sandbox, by opening the game with the app as the
// Finder does, since the sandbox refuses a game handed to it as an argument.
// How a system's emulator opens a game: its arguments, the ones it starts
// full screen or in a window with where it has them, or opened as the Finder
// opens a file.
struct Launch { let app: String; let args: [String]; let full: [String]; let window: [String]; let open: Bool }

// The site's emulators.json, inside the app.
let rules: [String: Any] = {
  guard let url = Bundle.main.url(forResource: "emulators", withExtension: "json"),
        let data = try? Data(contentsOf: url),
        let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return [:] }
  return json
}()

let launches: [String: Launch] = {
  var out: [String: Launch] = [:]
  for (system, value) in rules["systems"] as? [String: Any] ?? [:] {
    guard let s = value as? [String: Any], let l = s["launch"] as? [String: Any],
          let app = l["app"] as? String else { continue }
    out[system] = Launch(app: app, args: l["args"] as? [String] ?? [], full: l["full"] as? [String] ?? [],
                         window: l["window"] as? [String] ?? [], open: l["open"] as? Bool ?? false)
  }
  return out
}()

// The app's own program, from its Info.plist, or nil where it is not installed.
func program(_ app: String) -> URL? {
  for dir in ["/Applications", NSHomeDirectory() + "/Applications"] {
    let bundle = URL(fileURLWithPath: dir).appendingPathComponent(app)
    if let b = Bundle(url: bundle), let exe = b.executableURL, FileManager.default.isExecutableFile(atPath: exe.path) { return exe }
  }
  return nil
}

// MARK: Answers

func status() -> [String: Any] {
  let playable = launches.filter { program($0.value.app) != nil }.keys.sorted()
  return ["app": "Rux Emu Helper", "version": version, "library": tilde(library), "systems": playable]
}

// A game's file inside a roms folder, links followed, or nil where it is not there.
func gameFile(_ roms: URL, _ system: String, _ file: String) -> URL? {
  let base = roms.appendingPathComponent(system).resolvingSymlinksInPath().standardizedFileURL
  let target = base.appendingPathComponent(file).resolvingSymlinksInPath().standardizedFileURL
  var dir: ObjCBool = false
  guard target.path.hasPrefix(base.path + "/"),
        FileManager.default.fileExists(atPath: target.path, isDirectory: &dir), !dir.boolValue else { return nil }
  return target
}

// The last game Play opened, by its system, file and emulator, so the site
// can name it while that emulator plays.
var opened: (system: String, file: String, emulator: String)?
// The emulator emulators.json gives an app.
func emulatorOf(_ app: String) -> String? { savers().first { appsOf($0.rule).contains(app) }?.name }

// WHO ASKED: the app in front when Play was pressed, the browser with Games
// in it, and when. Once that game quits while it was the one in front, the
// asker is in front again, so its controller moves Games with no click.
// macOS puts the app used before in front by itself; the asker is brought
// there where it did not, as where Gopher64's window stays open after its
// game. A game quit while another app was in front leaves that app there.
var asked: (from: NSRunningApplication, at: Date)?
// When the app now in front came there.
var cameFront = Date.distantPast
// Whether an app is an emulator's, or the process that runs its game.
func ofAnEmulator(_ app: NSRunningApplication) -> Bool {
  (rules["macSaves"] as? [String: Any] ?? [:]).values.compactMap { $0 as? [String: Any] }.contains { rule in
    if appsOf(rule).contains(app.bundleURL?.lastPathComponent ?? "") { return true }
    guard let game = rule["gameProcess"] as? String else { return false }
    return app.executableURL?.lastPathComponent == game
  }
}
// Called on the main queue as an emulator's app or game process quits. The
// front is looked at a moment later, once macOS has chosen the next app; a
// quit from before Play was pressed, as of a window Play closed first, and
// one that leaves a game playing, bring nothing back.
func backToAsker() {
  let ended = Date()
  DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) {
    guard let a = asked, ended > a.at, nowPlaying().isEmpty else { return }
    asked = nil
    let front = NSWorkspace.shared.frontmostApplication
    guard !a.from.isTerminated, front != a.from else { return }
    // The emulator was in front as it quit where its own window is there
    // still, or the app there now came as it quit.
    if front.map(ofAnEmulator) ?? true || cameFront > ended.addingTimeInterval(-1) { a.from.activate() }
  }
}

// The emulator playing now, the game Play opened where it is that one's.
func nowPlaying() -> [String: Any] {
  guard let e = savers().first(where: { playing($0.rule) }) else { return [:] }
  let mine = opened?.emulator == e.name ? opened : nil
  return ["emulator": e.name, "system": orNull(mine?.system), "file": orNull(mine?.file)]
}

// Whether nothing of an emulator runs, once a window it left open with no
// game is quit and waited for, up to five seconds: Gopher64's window stays
// open after a game and writes its own values back when it starts the next
// one or quits. An emulator that names no game process cannot be told idle,
// so a running one is left alone.
func closedIfIdle(_ rule: [String: Any]) -> Bool {
  let apps = appsOf(rule)
  let open = NSWorkspace.shared.runningApplications.filter { apps.contains($0.bundleURL?.lastPathComponent ?? "") }
  if open.isEmpty { return true }
  guard rule["gameProcess"] is String, !playing(rule) else { return false }
  for app in open { app.terminate() }
  let ids = open.map(\.processIdentifier)
  for _ in 0..<50 {
    if ids.allSatisfy({ kill($0, 0) != 0 }) { return true }
    usleep(100_000)
  }
  return false
}

// A setting as the pairs to write: the setting, and beside it, for an
// emulator that names a default mark as Azahar names `\default`, that mark
// turned off, since Azahar reads a setting only with its mark off.
func withMark(_ rule: [String: Any], _ key: String, _ value: String) -> [(key: String, value: String)] {
  guard let mark = rule["defaultMark"] as? String else { return [(key, value)] }
  return [(key, value), (key + mark, "false")]
}

// An emulator's own settings set before Play, in the files and keys
// emulators.json names: its start-full-screen setting where the site says
// which, each of its choices the site sends with a value that choice lists,
// and the game's patches the site sends, each on or off, with the settings
// the emulator's entry says an enabled patch needs written last, so they win
// over its choices for this Play. Each file is read and written once, and
// never while it runs.
func setBeforePlay(_ name: String, full: Bool?, choices: [String: String], patches: (game: PatchGame, chosen: [String: Bool], presets: [String: [String: String]])? = nil) {
  guard let e = saver(name) else { return }
  var pairs: [(file: String, format: String, key: String, value: String)] = []
  if let full, let fs = e.rule["fullScreen"] as? [String: String], let file = fs["file"], let format = fs["format"],
     let key = fs["key"], let value = full ? fs["on"] : fs["off"] {
    pairs += withMark(e.rule, key, value).map { (file, format, $0.key, $0.value) }
  }
  for c in e.rule["choices"] as? [[String: Any]] ?? [] {
    guard let file = c["file"] as? String, let format = c["format"] as? String, let key = c["key"] as? String,
          let value = choices[key], (c["values"] as? [[String]] ?? []).contains(where: { $0.first == value }) else { continue }
    pairs += withMark(e.rule, key, value).map { (file, format, $0.key, $0.value) }
  }
  var patchFiles: [(rel: String, edit: (String) -> String)] = []
  if let patches, let rule = e.rule["patches"] as? [String: Any], let kind = rule["kind"] as? String {
    let listed = patchList(e, kind, patches.game)
    let chosen = patches.chosen.filter { c in listed.contains { $0.name == c.key } }
    patchFiles = patchWrites(e, kind, patches.game, listed, chosen, patches.presets)
    let on = chosen.filter(\.value).map(\.key)
    for need in rule["needs"] as? [[String: String]] ?? [] {
      guard let match = need["match"], let file = need["file"], let format = need["format"], let key = need["key"], let value = need["value"],
            on.contains(where: { $0.range(of: match, options: [.regularExpression, .caseInsensitive]) != nil }) else { continue }
      pairs += withMark(e.rule, key, value).map { (file, format, $0.key, $0.value) }
    }
  }
  guard !pairs.isEmpty || !patchFiles.isEmpty, closedIfIdle(e.rule) else { return }
  for file in Set(pairs.map(\.file)) {
    guard let data = settingBytes(name, file), let before = String(data: data, encoding: .utf8) else { continue }
    let after = pairs.filter { $0.file == file }.reduce(before) { text, p in withSetting(text, p.format, p.key, p.value) ?? text }
    if after != before { _ = writeSetting(name, file, Data(after.utf8)) }
  }
  // A game's patch file may not exist yet, as a game's own settings file
  // does not until something is set for it.
  for f in patchFiles {
    let before = settingBytes(name, f.rel).flatMap { String(data: $0, encoding: .utf8) } ?? ""
    let after = f.edit(before)
    if after != before { _ = writeSetting(name, f.rel, Data(after.utf8)) }
  }
}

// MARK: Patches

// A game's patches are the ones its emulator lists for it: Gopher64's cheats
// built into its program, Dolphin's GameSettings inside its app, the
// patches.zip inside PCSX2 and DuckStation, and Cemu's community graphic
// packs, which the helper fetches as Cemu would. The site chooses which to show
// and which are on; the helper reads the list and writes the choice where
// the emulator reads it, never adding a patch of its own.

// A game as its patches name it: its system and file, and the IDs the scan
// read, the disc ID and revision Dolphin names a game by, the serials PCSX2
// and DuckStation do, and the version the Library names, as "v1.40", which
// tells apart PCSX2's files for one serial, and the title ID Cemu's graphic
// packs name a Wii U game by. Gopher64's cart key is read from the file.
struct PatchGame { let system: String; let file: String; let discId: String?; let revision: Int; let serials: [String]; let version: String?; let titleId: String? }

func patchGame(system: String?, file: String?, discId: String?, revision: String?, serials: [String], version: String?, titleId: String?) -> PatchGame? {
  guard let system, let file, plainSystem(system) else { return nil }
  let disc = discId.flatMap { $0.range(of: "^[A-Z0-9]{6}$", options: .regularExpression) != nil ? $0 : nil }
  return PatchGame(system: system, file: file, discId: disc, revision: revision.flatMap { Int($0) } ?? 0,
                   serials: Array(Set(serials.compactMap { first("^([A-Z]{4}-[0-9]{5})", $0) })).sorted(),
                   version: version.flatMap { $0.isEmpty ? nil : $0 },
                   titleId: titleId.flatMap { $0.range(of: "^[0-9A-Fa-f]{16}$", options: .regularExpression) != nil ? $0.uppercased() : nil })
}

// One patch as its emulator lists it, with the part of the list it sits in:
// the section Dolphin enables it by, the cart key Gopher64 keys it by, or the
// rules file Cemu names a graphic pack by.
struct GamePatch { let name: String; let section: String }

// The app's Contents folder, where an emulator keeps the patches it ships.
func contentsOf(_ e: Saver) -> URL? {
  appsOf(e.rule).compactMap(program).first?.deletingLastPathComponent().deletingLastPathComponent()
}

// Each `[name]` heading of a patch file, as a PCSX2 pnach and a DuckStation
// cht name their patches.
func headings(_ text: String) -> [String] {
  text.components(separatedBy: .newlines).compactMap { l in
    let t = l.trimmingCharacters(in: .whitespaces)
    return t.hasPrefix("[") && t.hasSuffix("]") && t.count > 2 ? String(t.dropFirst().dropLast()) : nil
  }
}

// A zip's file names, and one file's text, read with macOS's own unzip.
func unzip(_ args: [String]) -> Data? {
  let p = Process()
  p.executableURL = URL(fileURLWithPath: "/usr/bin/unzip")
  p.arguments = args
  let out = Pipe()
  p.standardOutput = out
  p.standardError = FileHandle.nullDevice
  guard (try? p.run()) != nil else { return nil }
  let data = out.fileHandleForReading.readDataToEndOfFile()
  p.waitUntilExit()
  return p.terminationStatus == 0 ? data : nil
}
func zipNames(_ zip: URL) -> [String] {
  unzip(["-Z1", zip.path]).map { String(decoding: $0, as: UTF8.self).components(separatedBy: "\n").filter { !$0.isEmpty } } ?? []
}
func zipText(_ zip: URL, _ name: String) -> String? { unzip(["-p", zip.path, name]).map { String(decoding: $0, as: UTF8.self) } }

// Gopher64's key for a cart, `CRC1-CRC2-C:country` from its header, read in
// whichever byte order the file holds it.
func cartKey(_ path: String) -> String? {
  guard let raw = bytes(path, at: 0, n: 0x40), raw.count == 0x40 else { return nil }
  var b = [UInt8](raw)
  switch (b[0], b[1], b[2], b[3]) {
  case (0x80, 0x37, 0x12, 0x40): break
  case (0x37, 0x80, 0x40, 0x12): for i in stride(from: 0, to: b.count, by: 2) { b.swapAt(i, i + 1) }
  case (0x40, 0x12, 0x37, 0x80): for i in stride(from: 0, to: b.count, by: 4) { b.swapAt(i, i + 3); b.swapAt(i + 1, i + 2) }
  default: return nil
  }
  let word = { (at: Int) in b[at..<at + 4].reduce(UInt32(0)) { $0 << 8 | UInt32($1) } }
  return String(format: "%08X-%08X-C:%02X", word(0x10), word(0x14), b[0x3E])
}

// One game's cheats from the list built into Gopher64's program, found by
// its key and read to its closing brace; a cheat that asks for a value is
// left out, since the site has no way to pick one.
func gopherCheats(_ program: URL, _ key: String) -> [String] {
  guard let data = try? Data(contentsOf: program, options: .alwaysMapped),
        let at = data.range(of: Data("\"\(key)\":{".utf8)) else { return [] }
  var depth = 0, inString = false, escaped = false, i = at.upperBound - 1
  while i < data.count {
    let c = data[i]
    if inString { if escaped { escaped = false } else if c == 0x5C { escaped = true } else if c == 0x22 { inString = false } }
    else if c == 0x22 { inString = true }
    else if c == 0x7B { depth += 1 }
    else if c == 0x7D { depth -= 1; if depth == 0 { break } }
    i += 1
  }
  guard depth == 0, let cheats = try? JSONSerialization.jsonObject(with: data[(at.upperBound - 1)...i]) as? [String: Any] else { return [] }
  return cheats.filter { (($0.value as? [String: Any])?["options"] ?? NSNull()) is NSNull }.keys.sorted()
}

// An INI line kept in a section's list, as Dolphin lists its enabled codes
// and PCSX2 and DuckStation repeat `Enable = name`: added where `on`, taken
// out where not, matched with any spacing around its `=`.
func iniListed(_ text: String, _ section: String, _ line: String, on: Bool) -> String {
  func norm(_ l: String) -> String {
    let t = l.trimmingCharacters(in: .whitespaces)
    guard let eq = t.firstIndex(of: "=") else { return t }
    return t[..<eq].trimmingCharacters(in: .whitespaces) + "=" + t[t.index(after: eq)...].trimmingCharacters(in: .whitespaces)
  }
  var lines = text.isEmpty ? [] : text.components(separatedBy: "\n")
  var inSection = false, end: Int? = nil, found: [Int] = []
  for (i, l) in lines.enumerated() {
    let t = l.trimmingCharacters(in: .whitespaces)
    if t.hasPrefix("["), t.hasSuffix("]") { inSection = t == "[\(section)]"; if inSection { end = i }; continue }
    guard inSection else { continue }
    if !t.isEmpty { end = i }
    if norm(l) == norm(line) { found.append(i) }
  }
  if on {
    guard found.isEmpty else { return text }
    if let end { lines.insert(line, at: end + 1) }
    else {
      while lines.last == "" { lines.removeLast() }
      lines += (lines.isEmpty ? [] : [""]) + ["[\(section)]", line, ""]
    }
  } else {
    for i in found.reversed() { lines.remove(at: i) }
  }
  return lines.joined(separator: "\n")
}

// The INI sections of a text, each with its lines, for reading lists.
func iniSections(_ text: String) -> [String: [String]] {
  var out: [String: [String]] = [:], section = ""
  for l in text.components(separatedBy: .newlines) {
    let t = l.trimmingCharacters(in: .whitespaces)
    if t.hasPrefix("["), t.hasSuffix("]"), t.count > 2 { section = String(t.dropFirst().dropLast()); continue }
    if !t.isEmpty { out[section, default: []].append(t) }
  }
  return out
}

let dolphinSections = ["OnFrame", "Gecko", "ActionReplay"]

// A PCSX2 game's patch files in its patches.zip, by serial: each version of
// the game PCSX2 tells apart by its CRC has its own, and its first line names
// the version, so a serial with several is narrowed to the Library's, or
// kept whole where none names it.
func pcsx2Files(_ zip: URL, _ g: PatchGame) -> [String] {
  let all = zipNames(zip).filter { n in g.serials.contains { n.range(of: "^\($0)_[0-9A-F]{8}\\.pnach$", options: .regularExpression) != nil } }
  guard all.count > 1, let v = g.version else { return all }
  let named = all.filter { (zipText(zip, $0) ?? "").components(separatedBy: .newlines).first?.contains("(\(v))") == true }
  return named.isEmpty ? all : named
}

// Cemu's community graphic packs, fetched as Cemu's own Download fetches
// them where a Mac has none: the newest release of cemu_graphic_packs,
// unpacked into graphicPacks/downloadedGraphicPacks with the release's name
// in version.txt, which is how Cemu knows them as current.
let packsLock = NSLock()
let packsFolder = "graphicPacks/downloadedGraphicPacks"
func cemuPacks(_ e: Saver) -> URL? {
  guard let home = e.home else { return nil }
  let dir = URL(fileURLWithPath: home).appendingPathComponent(packsFolder)
  packsLock.lock()
  defer { packsLock.unlock() }
  if exists(dir.appendingPathComponent("version.txt").path) { return dir }
  guard let api = URL(string: "https://api.github.com/repos/cemu-project/cemu_graphic_packs/releases/latest"),
        let data = fetchedData(api), let release = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
        let name = release["name"] as? String,
        let link = ((release["assets"] as? [[String: Any]])?.first?["browser_download_url"] as? String).flatMap(URL.init(string:)),
        link.host == "github.com" else { return nil }
  let part = dir.deletingLastPathComponent().appendingPathComponent(".downloadedGraphicPacks.part")
  let zip = part.path + ".zip"
  try? files.removeItem(at: part)
  try? files.removeItem(atPath: zip)
  defer { try? files.removeItem(atPath: zip); try? files.removeItem(at: part) }
  guard (try? files.createDirectory(at: part, withIntermediateDirectories: true)) != nil, fetched(link, to: zip),
        unzip(["-q", "-o", zip, "-d", part.path]) != nil,
        (try? Data(name.utf8).write(to: part.appendingPathComponent("version.txt"))) != nil else { return nil }
  try? files.removeItem(at: dir)
  return (try? files.moveItem(at: part, to: dir)) != nil ? dir : nil
}

// A link's bytes, or nil where they do not come within half a minute.
func fetchedData(_ url: URL) -> Data? {
  let done = DispatchSemaphore(value: 0)
  var out: Data? = nil
  var req = URLRequest(url: url, timeoutInterval: 30)
  req.setValue("application/vnd.github+json", forHTTPHeaderField: "Accept")
  URLSession.shared.dataTask(with: req) { data, response, _ in
    if (response as? HTTPURLResponse)?.statusCode == 200 { out = data }
    done.signal()
  }.resume()
  done.wait()
  return out
}

// A graphic pack's `[Definition]`: its path in Cemu's list past the game's
// own name, as "Graphics/Resolution", since two packs for one game may share
// a name, and the title IDs it is for.
func packDefinition(_ rules: String) -> (name: String, titleIds: [String])? {
  var inDefinition = false, name: String? = nil, ids: [String] = []
  for l in rules.components(separatedBy: .newlines) {
    let t = l.trimmingCharacters(in: .whitespaces)
    if t.hasPrefix("[") { inDefinition = t.lowercased() == "[definition]"; continue }
    guard inDefinition, let eq = t.firstIndex(of: "=") else { continue }
    let key = t[..<eq].trimmingCharacters(in: .whitespaces).lowercased()
    // A value in quotes ends at its closing quote; one without ends at a `#` comment.
    let raw = t[t.index(after: eq)...].trimmingCharacters(in: .whitespaces)
    let value = raw.hasPrefix("\"") ? String(raw.dropFirst().prefix { $0 != "\"" })
      : String(raw.prefix { $0 != "#" }).trimmingCharacters(in: .whitespaces)
    if key == "path" { name = value.components(separatedBy: "/").dropFirst().joined(separator: "/") }
    if key == "titleids" { ids = value.components(separatedBy: ",").map { $0.trimmingCharacters(in: .whitespaces).uppercased() } }
  }
  return name.flatMap { $0.isEmpty ? nil : ($0, ids) }
}

// Cemu's settings.xml with one graphic pack's entry taken out, and put back
// where `on`, with the preset named for each of its categories: an entry
// Cemu finds is a pack turned on, and a category named "" is a pack's only one.
func xmlEscaped(_ s: String) -> String {
  s.replacingOccurrences(of: "&", with: "&amp;").replacingOccurrences(of: "<", with: "&lt;")
    .replacingOccurrences(of: ">", with: "&gt;").replacingOccurrences(of: "\"", with: "&quot;")
}
func withPack(_ text: String, _ rules: String, on: Bool, presets: [String: String]) -> String {
  var t = text.replacingOccurrences(of: "<GraphicPack/>", with: "<GraphicPack>\n    </GraphicPack>")
  guard let open = t.range(of: "<GraphicPack>"), let close = t.range(of: "</GraphicPack>", range: open.upperBound..<t.endIndex),
        let entry = try? NSRegularExpression(pattern: "\\s*<Entry filename=\"\(NSRegularExpression.escapedPattern(for: xmlEscaped(rules)))\"[^>]*?(/>|>[\\s\\S]*?</Entry>)") else { return text }
  var inner = String(t[open.upperBound..<close.lowerBound])
  inner = entry.stringByReplacingMatches(in: inner, range: NSRange(inner.startIndex..., in: inner), withTemplate: "")
  while inner.last?.isWhitespace == true { inner.removeLast() }
  if on {
    inner += "\n        <Entry filename=\"\(xmlEscaped(rules))\">"
      + presets.sorted { $0.key < $1.key }.map { c in
        "\n            <Preset>" + (c.key.isEmpty ? "" : "\n                <category>\(xmlEscaped(c.key))</category>")
          + "\n                <preset>\(xmlEscaped(c.value))</preset>\n            </Preset>"
      }.joined()
      + "\n        </Entry>"
  }
  t.replaceSubrange(open.upperBound..<close.lowerBound, with: inner + "\n    ")
  return t
}

// The patches an emulator lists for a game.
func patchList(_ e: Saver, _ kind: String, _ g: PatchGame) -> [GamePatch] {
  guard let contents = contentsOf(e) else { return [] }
  switch kind {
  case "gopher64":
    guard let exe = appsOf(e.rule).compactMap(program).first, let path = gameFile(URL(fileURLWithPath: library), g.system, g.file)?.path,
          let key = cartKey(path) else { return [] }
    return gopherCheats(exe, key).map { GamePatch(name: $0, section: key) }
  case "dolphin":
    guard let id = g.discId else { return [] }
    let sys = contents.appendingPathComponent("Resources/Sys/GameSettings")
    let texts = ["\(id).ini", "\(id)r\(g.revision).ini"].compactMap { try? String(contentsOf: sys.appendingPathComponent($0), encoding: .utf8) }
      + [settingBytes(e.name, "GameSettings/\(id).ini").flatMap { String(data: $0, encoding: .utf8) }].compactMap { $0 }
    var out: [GamePatch] = []
    for text in texts {
      let sections = iniSections(text)
      for s in dolphinSections {
        for l in sections[s] ?? [] where l.hasPrefix("$") {
          let name = String(l.dropFirst()).trimmingCharacters(in: .whitespaces)
          if !out.contains(where: { $0.name == name && $0.section == s }) { out.append(GamePatch(name: name, section: s)) }
        }
      }
    }
    return out
  case "pcsx2":
    let zip = contents.appendingPathComponent("Resources/patches.zip")
    var out: [GamePatch] = []
    for f in pcsx2Files(zip, g) {
      for name in headings(zipText(zip, f) ?? "") where !out.contains(where: { $0.name == name }) { out.append(GamePatch(name: name, section: "Patches")) }
    }
    return out
  case "duckstation":
    let zip = contents.appendingPathComponent("Resources/patches.zip")
    var out: [GamePatch] = []
    for serial in g.serials {
      for name in headings(zipText(zip, "\(serial).cht") ?? "") where !out.contains(where: { $0.name == name }) { out.append(GamePatch(name: name, section: "Patches")) }
    }
    return out
  case "cemu":
    // Every rules.txt at any depth, as Cemu finds them: a game with many
    // packs keeps them in folders of their own.
    guard let id = g.titleId, let dir = cemuPacks(e), let all = files.subpaths(atPath: dir.path) else { return [] }
    var out: [GamePatch] = []
    for rel in all.filter({ ($0 as NSString).lastPathComponent == "rules.txt" }).sorted() {
      guard let rules = try? String(contentsOf: dir.appendingPathComponent(rel), encoding: .utf8),
            let def = packDefinition(rules), def.titleIds.contains(id), !out.contains(where: { $0.name == def.name }) else { continue }
      out.append(GamePatch(name: def.name, section: "\(packsFolder)/\(rel)"))
    }
    return out
  default: return []
  }
}

// Whether each listed patch is on in this Mac's files now.
func patchesOn(_ e: Saver, _ kind: String, _ g: PatchGame, _ listed: [GamePatch]) -> Set<String> {
  let text = { (rel: String) in settingBytes(e.name, rel).flatMap { String(data: $0, encoding: .utf8) } ?? "" }
  let norm = { (l: String) in l.replacingOccurrences(of: " ", with: "") }
  switch kind {
  case "gopher64":
    guard let key = listed.first?.section,
          let json = try? JSONSerialization.jsonObject(with: Data(text("cheats.json").utf8)) as? [String: Any],
          let mine = (json["cheats"] as? [String: Any])?[key] as? [String: Any] else { return [] }
    return Set(mine.keys)
  case "dolphin":
    guard let id = g.discId else { return [] }
    let sections = iniSections(text("GameSettings/\(id).ini"))
    return Set(listed.filter { p in (sections["\(p.section)_Enabled"] ?? []).contains("$" + p.name) }.map(\.name))
  case "pcsx2", "duckstation":
    let rels = kind == "duckstation" ? g.serials.map { "gamesettings/\($0).ini" }
      : contentsOf(e).map { pcsx2Files($0.appendingPathComponent("Resources/patches.zip"), g) }?.map { "gamesettings/" + $0.replacingOccurrences(of: ".pnach", with: ".ini") } ?? []
    let lines = rels.flatMap { iniSections(text($0))["Patches"] ?? [] }.map(norm)
    return Set(listed.filter { lines.contains(norm("Enable = " + $0.name)) }.map(\.name))
  case "cemu":
    let xml = text("settings.xml")
    return Set(listed.filter { p in
      xml.range(of: "<Entry filename=\"\(NSRegularExpression.escapedPattern(for: xmlEscaped(p.section)))\"(?![^>]*disabled=\"true\")",
                options: .regularExpression) != nil
    }.map(\.name))
  default: return []
  }
}

// Each file a game's chosen patches are written to, with how its text
// changes: every patch the site sends turned on or off, the rest left alone.
func patchWrites(_ e: Saver, _ kind: String, _ g: PatchGame, _ listed: [GamePatch], _ chosen: [String: Bool],
                 _ presets: [String: [String: String]] = [:]) -> [(rel: String, edit: (String) -> String)] {
  guard !chosen.isEmpty else { return [] }
  switch kind {
  case "gopher64":
    guard let key = listed.first?.section else { return [] }
    return [("cheats.json", { text in
      let before = (try? JSONSerialization.jsonObject(with: Data(text.utf8)) as? [String: Any]) ?? [:]
      var all = before["cheats"] as? [String: Any] ?? [:]
      var mine = all[key] as? [String: Any] ?? [:]
      for (name, on) in chosen { mine[name] = on ? NSNull() : nil }
      all[key] = mine.isEmpty ? nil : mine
      var json = before
      json["cheats"] = all
      guard (json as NSDictionary) != (before as NSDictionary),
            let out = try? JSONSerialization.data(withJSONObject: json, options: [.prettyPrinted, .sortedKeys, .withoutEscapingSlashes]) else { return text }
      return String(decoding: out, as: UTF8.self)
    })]
  case "dolphin":
    guard let id = g.discId else { return [] }
    return [("GameSettings/\(id).ini", { text in
      chosen.reduce(text) { t, c in
        guard let p = listed.first(where: { $0.name == c.key }) else { return t }
        let off = iniListed(t, "\(p.section)_Disabled", "$" + p.name, on: false)
        return iniListed(off, "\(p.section)_Enabled", "$" + p.name, on: c.value)
      }
    })]
  case "pcsx2":
    guard let zip = contentsOf(e)?.appendingPathComponent("Resources/patches.zip") else { return [] }
    return pcsx2Files(zip, g).map { f in
      let here = Set(headings(zipText(zip, f) ?? ""))
      return ("gamesettings/" + f.replacingOccurrences(of: ".pnach", with: ".ini"), { text in
        chosen.filter { here.contains($0.key) }.reduce(text) { t, c in iniListed(t, "Patches", "Enable = \(c.key)", on: c.value) }
      })
    }
  case "duckstation":
    return g.serials.map { serial in ("gamesettings/\(serial).ini", { text in
      chosen.reduce(text) { t, c in iniListed(t, "Patches", "Enable = \(c.key)", on: c.value) }
    }) }
  case "cemu":
    return [("settings.xml", { text in
      chosen.reduce(text) { t, c in
        guard let p = listed.first(where: { $0.name == c.key }) else { return t }
        return withPack(t, p.section, on: c.value, presets: presets[c.key] ?? [:])
      }
    })]
  default: return []
  }
}

// A game's patches as this Mac's emulator lists them, each with its words
// and whether it is on here now: the Library's Patches.
func patchesOf(_ q: [String: String]) -> (Int, [String: Any]) {
  guard let g = patchGame(system: q["system"], file: q["file"], discId: q["discId"], revision: q["revision"],
                          serials: listed(q["serials"]), version: q["version"], titleId: q["titleId"]) else { return (400, ["error": "Send a system and a file."]) }
  guard let launch = launches[g.system], let name = emulatorOf(launch.app), let e = saver(name) else {
    return (404, ["error": "No emulator is set for \(g.system)."])
  }
  guard let kind = (e.rule["patches"] as? [String: Any])?["kind"] as? String else { return (200, ["emulator": name, "patches": []]) }
  let list = patchList(e, kind, g)
  let on = patchesOn(e, kind, g, list)
  // A graphic pack is said by the last part of its place in Cemu's list.
  let words = { (p: GamePatch) in kind == "cemu" ? p.name.components(separatedBy: "/").last ?? p.name : p.name }
  return (200, ["emulator": name, "patches": list.map { ["name": $0.name, "words": words($0), "on": on.contains($0.name)] }])
}

// An emulator asked to quit, as the controllers' quit asks it.
func quitPlaying(_ body: Data) -> (Int, [String: Any]) {
  guard let req = try? JSONSerialization.jsonObject(with: body) as? [String: Any],
        let name = req["emulator"] as? String, let e = saver(name) else { return (400, ["error": "Send an emulator Emu knows."]) }
  let apps = appsOf(e.rule)
  guard let target = NSWorkspace.shared.runningApplications.first(where: { apps.contains($0.bundleURL?.lastPathComponent ?? "") }) else {
    return (200, ["quitting": false])
  }
  quitEmulator(target)
  return (200, ["quitting": true])
}

func play(_ body: Data) -> (Int, [String: Any]) {
  guard let req = try? JSONSerialization.jsonObject(with: body) as? [String: Any],
        let system = req["system"] as? String, let file = req["file"] as? String else { return (400, ["error": "Send a system and a file."]) }
  guard let launch = launches[system] else { return (404, ["error": "No emulator is set for \(system)."]) }
  guard let exe = program(launch.app) else { return (409, ["error": "\(launch.app) is not installed."]) }
  let from = NSWorkspace.shared.frontmostApplication
  // A game plays only from this Mac's library.
  guard let target = gameFile(URL(fileURLWithPath: library), system, file) else {
    return (404, ["error": "That game is not on this Mac. Download it first."])
  }
  // Full screen or a window, where the site says which, and the account's
  // choices: the emulator's own settings written first, where emulators.json
  // names them, and its start arguments for either.
  let full = req["full"] as? Bool
  let ids = req["ids"] as? [String: Any] ?? [:]
  let patches = (req["patches"] as? [String: Bool]).flatMap { chosen in
    patchGame(system: system, file: file, discId: ids["discId"] as? String, revision: (ids["revision"] as? NSNumber)?.stringValue,
              serials: ids["serials"] as? [String] ?? [], version: ids["version"] as? String, titleId: ids["titleId"] as? String)
      .map { (game: $0, chosen: chosen, presets: req["presets"] as? [String: [String: String]] ?? [:]) }
  }
  if let name = emulatorOf(launch.app) { setBeforePlay(name, full: full, choices: req["choices"] as? [String: String] ?? [:], patches: patches) }
  let chosen = full.map { $0 ? launch.full : launch.window } ?? []
  let arguments = chosen + launch.args.map { $0 == "{file}" ? target.path : $0 }
  // An emulator macOS must open as an app, as the Finder does: with its
  // arguments, a new copy of it, as Azahar wants; with none, the game handed
  // to it as a file, as Gopher64 takes it in Apple's sandbox.
  if launch.open {
    DispatchQueue.main.sync { opened = emulatorOf(launch.app).map { (system, file, $0) }; asked = from.map { ($0, Date()) } }
    let app = exe.deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
    let config = NSWorkspace.OpenConfiguration()
    config.activates = true
    if launch.args.isEmpty {
      NSWorkspace.shared.open([target], withApplicationAt: app, configuration: config) { _, _ in }
    } else {
      config.arguments = arguments
      config.createsNewApplicationInstance = true
      NSWorkspace.shared.openApplication(at: app, configuration: config) { _, _ in }
    }
    return (200, ["playing": target.lastPathComponent, "with": launch.app])
  }
  let p = Process()
  p.executableURL = exe
  p.arguments = arguments
  p.standardOutput = FileHandle.nullDevice
  p.standardError = FileHandle.nullDevice
  // Its saves are compared with their last carry once it quits.
  p.terminationHandler = { _ in showWaiting() }
  do { try p.run() } catch { return (500, ["error": "\(launch.app) did not start."]) }
  DispatchQueue.main.sync { opened = emulatorOf(launch.app).map { (system, file, $0) }; asked = from.map { ($0, Date()) } }
  // The emulator comes to the front once its window is up.
  DispatchQueue.main.asyncAfter(deadline: .now() + 1) {
    NSRunningApplication(processIdentifier: p.processIdentifier)?.activate()
  }
  return (200, ["playing": target.lastPathComponent, "with": launch.app])
}

// MARK: This Mac

// How this Mac stands: its macOS, each emulator's app and version, each
// place an emulator saves
// to with how many files it holds, and how many files each retired app still
// holds; and each save it keeps itself rather than carrying it. Where each
// emulator keeps saves is `macSaves` in emulators.json: its folder in
// ~/Library, and for each place it saves to, the default and the setting in
// its own settings file that moves it, which wins.

let home = NSHomeDirectory()
let files = FileManager.default
func expand(_ p: String) -> String { p == "~" ? home : p.hasPrefix("~/") ? home + p.dropFirst(1) : p }
func tilde(_ p: String) -> String { p.hasPrefix(home) ? "~" + p.dropFirst(home.count) : p }
// A value for the JSON answer, null where there is none.
func orNull(_ v: Any?) -> Any { v ?? NSNull() }
func exists(_ p: String) -> Bool { files.fileExists(atPath: p) }
func real(_ p: String) -> String {
  guard let r = realpath(p, nil) else { return p }
  defer { free(r) }
  return String(cString: r)
}

// The first capture of a pattern in a text, or nil.
func first(_ pattern: String, _ text: String, lines: Bool = false) -> String? {
  guard let re = try? NSRegularExpression(pattern: pattern, options: lines ? [.anchorsMatchLines] : []),
        let m = re.firstMatch(in: text, range: NSRange(text.startIndex..., in: text)), m.numberOfRanges > 1,
        let r = Range(m.range(at: 1), in: text) else { return nil }
  return String(text[r])
}

// An app by any of its names in either Applications folder, with its
// version: the one its receipt names where the helper installed it, else the
// one its bundle says.
func appOf(_ names: [String], emulator: String? = nil) -> [String: Any]? {
  for dir in ["/Applications", home + "/Applications"] {
    for name in names where exists(dir + "/" + name) {
      let app = dir + "/" + name
      let info = NSDictionary(contentsOfFile: app + "/Contents/Info.plist")
      let receipt = emulator.flatMap { receiptOf($0, app: app) }
      return ["path": tilde(app), "version": orNull(receipt?["version"] as? String ?? info?["CFBundleShortVersionString"] as? String),
              "receipt": orNull(receipt.map { ["installer": orNull($0["installer"]), "installed": orNull($0["installed"])] as [String: Any] })]
    }
  }
  return nil
}

// One setting's value from an emulator's settings file, by its key: an INI
// section and key, a JSON or TOML path, a BML path, or an XML tag.
func setting(_ file: String, _ format: String, _ key: String) -> String? {
  guard var text = try? String(contentsOfFile: file, encoding: .utf8) else { return nil }
  if text.hasPrefix("\u{FEFF}") { text.removeFirst() }
  let clean = { (v: String?) -> String? in
    guard var s = v?.trimmingCharacters(in: .whitespacesAndNewlines) else { return nil }
    if s.count >= 2, s.hasPrefix("\""), s.hasSuffix("\"") { s = String(s.dropFirst().dropLast()).trimmingCharacters(in: .whitespaces) }
    return s.isEmpty ? nil : s
  }
  let parts = key.components(separatedBy: "/")
  switch format {
  case "ini":
    guard let (section, name) = iniKey(key) else { return nil }
    var inSection = false
    for line in text.components(separatedBy: .newlines) {
      let t = line.trimmingCharacters(in: .whitespaces)
      if t.hasPrefix("["), t.hasSuffix("]"), t.count > 2 { inSection = String(t.dropFirst().dropLast()) == section; continue }
      if inSection, let eq = line.firstIndex(of: "="), line[..<eq].trimmingCharacters(in: .whitespaces) == name {
        return clean(String(line[line.index(after: eq)...]))
      }
    }
    return nil
  case "json":
    guard let data = text.data(using: .utf8), var v = try? JSONSerialization.jsonObject(with: data) else { return nil }
    for k in key.components(separatedBy: ".") { guard let next = (v as? [String: Any])?[k] else { return nil }; v = next }
    if let s = v as? String { return clean(s) }
    if let n = v as? NSNumber { return clean(n.stringValue) }
    return nil
  case "toml":
    // A bare key is wherever the file holds it; a dotted one is the last
    // name under the table the rest names, as withSetting writes it.
    let names = key.components(separatedBy: ".")
    guard names.count > 1, let last = names.last else { return clean(first("^\\s*\(NSRegularExpression.escapedPattern(for: key))\\s*=\\s*(.+)$", text, lines: true)) }
    let table = names.dropLast().joined(separator: ".")
    var inTable = false
    for line in text.components(separatedBy: .newlines) {
      let t = line.trimmingCharacters(in: .whitespaces)
      if t.hasPrefix("["), t.hasSuffix("]") { inTable = String(t.dropFirst().dropLast()) == table; continue }
      if inTable, let eq = line.firstIndex(of: "="), line[..<eq].trimmingCharacters(in: .whitespaces) == last {
        // A literal string, in single quotes as xemu writes a path, reads as a quoted one.
        let v = line[line.index(after: eq)...].trimmingCharacters(in: .whitespaces)
        return clean(v.count >= 2 && v.hasPrefix("'") && v.hasSuffix("'") ? String(v.dropFirst().dropLast()) : v)
      }
    }
    return nil
  case "bml":
    // A BML tree: each level indented under its parent, a value after a colon.
    guard parts.count > 1, let re = try? NSRegularExpression(pattern: "^\(parts[0])\\s*$", options: [.anchorsMatchLines]),
          let m = re.firstMatch(in: text, range: NSRange(text.startIndex..., in: text)),
          let r = Range(m.range, in: text) else { return nil }
    return clean(first("^\\s+\(parts[1]):\\s*(.*)$", String(text[r.upperBound...]), lines: true))
  case "xml":
    return clean(first("<\(key)>([^<]*)</\(key)>", text))
  default:
    return nil
  }
}

// Every file under a folder with its size, links and hidden files left out.
func walk(_ dir: String) -> [(path: String, size: Int)] {
  let names = ((try? files.contentsOfDirectory(atPath: dir)) ?? []).filter { !$0.hasPrefix(".") }.sorted()
  return names.flatMap { name -> [(path: String, size: Int)] in
    let p = dir + "/" + name
    guard let a = try? files.attributesOfItem(atPath: p), let type = a[.type] as? FileAttributeType else { return [] }
    if type == .typeSymbolicLink { return [] }
    if type == .typeDirectory { return walk(p) }
    return [(p, (a[.size] as? NSNumber)?.intValue ?? 0)]
  }
}

// Each place an emulator or retired app saves to, its setting winning over its default.
func placesOf(_ where_: [String: Any], _ homeDir: String) -> [(place: [String: Any], dir: String?, from: String)] {
  let config = where_["config"] as? [String: Any]
  let file = (config?["file"] as? String).map { homeDir + "/" + $0 }
  return (where_["places"] as? [[String: Any]] ?? []).map { place in
    if let key = place["key"] as? String, let file, exists(file),
       let v = setting(file, config?["format"] as? String ?? "", key) {
      let e = expand(v)
      return (place, URL(fileURLWithPath: e.hasPrefix("/") ? e : homeDir + "/" + e).standardizedFileURL.path, "setting")
    }
    return (place, (place["path"] as? String).map { homeDir + "/" + $0 }, "default")
  }
}

// An emulator's folder on this Mac: of those it may use, the one whose
// settings file was written last, else the first that is there.
let homeOf = { (w: [String: Any]) -> String? in
  let there = (w["homes"] as? [String] ?? []).map(expand).filter(exists)
  let file = (w["config"] as? [String: Any])?["file"] as? String
  let written = { (home: String) -> Date in
    file.flatMap { (try? files.attributesOfItem(atPath: home + "/" + $0))?[.modificationDate] as? Date } ?? .distantPast
  }
  let last = there.map(written).max()
  return there.first { written($0) == last }
}
let appsOf = { (w: [String: Any]) in w["apps"] as? [String] ?? [] }
let iso: ISO8601DateFormatter = {
  let f = ISO8601DateFormatter()
  f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
  return f
}()

// One place an emulator saves to, by its number in emulators.json.
struct Place { let index: Int; let rule: [String: Any]; let dir: String?; let from: String }
// An emulator as this Mac has it: the systems it plays, its data folder, and its places.
struct Saver { let name: String; let rule: [String: Any]; let plays: [String]; let home: String?; let places: [Place] }

func savers() -> [Saver] {
  let systems = rules["systems"] as? [String: Any] ?? [:]
  return (rules["macSaves"] as? [String: Any] ?? [:]).compactMap { name, value in
    guard let w = value as? [String: Any] else { return nil }
    let home = homeOf(w)
    let plays = systems.compactMap { ($0.value as? [String: Any])?["emulator"] as? String == name ? $0.key : nil }.sorted()
    let places = home.map { placesOf(w, $0).enumerated().map { Place(index: $0.offset, rule: $0.element.place, dir: $0.element.dir, from: $0.element.from) } } ?? []
    return Saver(name: name, rule: w, plays: plays, home: home, places: places)
  }
}

// The saves in one place: each file under 50 MB that its include matches, where it has one.
func saves(in place: Place) -> [(rel: String, path: String, size: Int)] {
  guard let dir = place.dir, exists(dir) else { return [] }
  let include = (place.rule["include"] as? String).flatMap { try? NSRegularExpression(pattern: $0) }
  return walk(dir).compactMap { f in
    guard f.size < 50_000_000 else { return nil }
    let rel = String(f.path.dropFirst(dir.count + 1))
    if let include, !["/" + rel, rel].contains(where: { include.firstMatch(in: $0, range: NSRange($0.startIndex..., in: $0)) != nil }) { return nil }
    return (rel, f.path, f.size)
  }
}

func macReport() -> [String: Any] {
  var emulators: [[String: Any]] = []
  // Every folder an emulator saves to, so a retired app's folder holding them is not counted twice.
  var gathered: [String] = []
  for e in savers() {
    var places: [[String: Any]] = []
    var count = 0, size = 0
    for place in e.places {
      if let dir = place.dir { gathered.append(dir) }
      let found = place.dir.map(exists) ?? false
      // A linked folder, as Ryujinx's may be, is said where the link leads.
      let shown = place.dir.map { found ? real($0) : $0 }
      let held = saves(in: place)
      count += held.count
      size += held.reduce(0) { $0 + $1.size }
      places.append(["dir": orNull(shown.map(tilde)), "from": place.from, "found": found, "files": held.count])
    }
    emulators.append(["emulator": e.name, "systems": e.plays, "app": orNull(appOf(appsOf(e.rule), emulator: e.name)),
                      "data": orNull(e.home.map(tilde)), "places": places, "files": count, "size": size,
                      // A folder in another app's sandbox that macOS refuses this helper, as Gopher64's is without Full Disk Access.
                      "readable": e.home.map { (try? files.contentsOfDirectory(atPath: $0)) != nil } ?? true])
  }

  for (emulator, value) in rules["retired"] as? [String: Any] ?? [:] {
    guard let w = value as? [String: Any] else { continue }
    let homeDir = homeOf(w), app = appOf(appsOf(w))
    if app == nil && homeDir == nil { continue }
    var places: [[String: Any]] = []
    var count = 0, size = 0
    if let homeDir {
      var seen = Set<String>()
      for (_, dir, from) in placesOf(w, homeDir) {
        guard let dir, !seen.contains(dir) else { continue }
        seen.insert(dir)
        let left = exists(dir) ? walk(dir).filter { f in !gathered.contains { f.path.hasPrefix($0 + "/") } } : []
        places.append(["dir": tilde(dir), "from": from, "found": !left.isEmpty, "files": left.count])
        count += left.count
        size += left.reduce(0) { $0 + $1.size }
      }
    }
    emulators.append(["emulator": emulator, "retired": true, "systems": [String](), "app": orNull(app),
                      "data": orNull(homeDir.map(tilde)), "places": places, "files": count, "size": size])
  }

  let v = ProcessInfo.processInfo.operatingSystemVersion
  var u = utsname()
  uname(&u)
  let chip = withUnsafeBytes(of: &u.machine) { String(cString: $0.bindMemory(to: CChar.self).baseAddress!) }
  return [
    "mac": SCDynamicStoreCopyComputerName(nil, nil) as String? ?? ProcessInfo.processInfo.hostName,
    "made": iso.string(from: Date()),
    "macos": "\(v.majorVersion).\(v.minorVersion)" + (v.patchVersion > 0 ? ".\(v.patchVersion)" : ""),
    "chip": chip,
    "emulators": emulators,
  ]
}

// Each save this Mac keeps itself, not carried to Supabase, which holds a
// carried save already: its emulator and the
// systems it plays, its path within its place for matching it to its game,
// `stored` naming it for /mac/save, the folder it came from for restoring
// it, its size, and when it was made and last saved.
func macSaves() -> [[String: Any]] {
  var out: [[String: Any]] = []
  for e in savers() {
    for place in e.places where place.rule["stored"] == nil {
      for f in saves(in: place) {
        let a = try? files.attributesOfItem(atPath: f.path)
        out.append(["emulator": e.name, "systems": e.plays, "rel": f.rel, "stored": "\(e.name)/\(place.index)/\(f.rel)",
                    "from": (f.path as NSString).deletingLastPathComponent, "size": f.size,
                    "created": orNull((a?[.creationDate] as? Date).map(iso.string)),
                    "saved": orNull((a?[.modificationDate] as? Date).map(iso.string))])
      }
    }
  }
  return out
}

// One save /mac/saves lists, by its `stored` name, and nothing else.
func macSavePath(_ stored: String) -> String? {
  let parts = stored.split(separator: "/", maxSplits: 2).map(String.init)
  guard parts.count == 3, let index = Int(parts[1]),
        let place = savers().first(where: { $0.name == parts[0] })?.places.first(where: { $0.index == index }) else { return nil }
  return saves(in: place).first { $0.rel == parts[2] }?.path
}

// MARK: An emulator's settings

// Whether one of an emulator's apps is running.
func running(_ apps: [String]) -> Bool {
  NSWorkspace.shared.runningApplications.contains { a in apps.contains(a.bundleURL?.lastPathComponent ?? "") }
}

// The names in an entry of emulators.json that lists several, as "cheats, patches".
func listed(_ v: Any?) -> [String] { (v as? String)?.components(separatedBy: ",").map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty } ?? [] }

// Each place an emulator keeps settings: its name within the emulator's
// folder, and where it is on this Mac, which a setting may move.
func ownPlaces(_ e: Saver) -> [(rel: String, at: String)] {
  guard let home = e.home else { return [] }
  let config = e.rule["config"] as? [String: Any]
  let file = (config?["file"] as? String).map { home + "/" + $0 }
  var out: [(rel: String, at: String)] = []
  for entry in e.rule["files"] as? [[String: Any]] ?? [] where entry["class"] as? String == "own" {
    let keys = listed(entry["key"])
    for (i, rel) in listed(entry["path"]).enumerated() {
      var at = home + "/" + rel
      if keys.indices.contains(i), let file, exists(file), let v = setting(file, config?["format"] as? String ?? "", keys[i]) {
        let moved = expand(v)
        at = URL(fileURLWithPath: moved.hasPrefix("/") ? moved : home + "/" + moved).standardizedFileURL.path
      }
      out.append((rel, at))
    }
  }
  return out
}

// The names another class holds inside an emulator's folder, which its settings leave out.
func notOwn(_ e: Saver) -> [String] {
  (e.rule["files"] as? [[String: Any]] ?? []).filter { $0["class"] as? String != "own" }.flatMap { listed($0["path"]) }
}
func leftOut(_ rel: String, of place: String, by others: [String]) -> Bool {
  others.contains { $0.count > place.count && (rel == $0 || rel.hasPrefix($0 + "/")) }
}

// Each settings file an emulator has on this Mac, and how many are too large to carry.
func ownFiles(_ e: Saver) -> (files: [(rel: String, path: String)], large: Int) {
  let others = notOwn(e)
  var out: [(rel: String, path: String)] = []
  var large = 0
  for place in ownPlaces(e) where exists(place.at) {
    let found = isFolder(place.at) ? walk(place.at).map { (place.rel + $0.path.dropFirst(place.at.count), $0.path, $0.size) }
      : [(place.rel, place.at, ((try? files.attributesOfItem(atPath: place.at))?[.size] as? NSNumber)?.intValue ?? 0)]
    for (rel, path, size) in found where !leftOut(rel, of: place.rel, by: others) {
      if size > 900_000 { large += 1 } else { out.append((rel, path)) }
    }
  }
  return (out, large)
}

// A settings file as it is stored: a text's home folder written as `~`, and
// in a file of `key = value` lines, each line whose key names a log-in left out.
func stored(_ path: String) -> Data? {
  guard let data = files.contents(atPath: path) else { return nil }
  guard !data.contains(0), var text = String(data: data, encoding: .utf8) else { return data }
  text = text.replacingOccurrences(of: home, with: "~")
  if ["ini", "toml", "cfg", "conf"].contains((path as NSString).pathExtension.lowercased()),
     let secret = try? NSRegularExpression(pattern: "^[^=\\[#;]*(token|password|passwd|secret)[^=]*=.*\\n?", options: [.anchorsMatchLines, .caseInsensitive]) {
    text = secret.stringByReplacingMatches(in: text, range: NSRange(text.startIndex..., in: text), withTemplate: "")
  }
  return Data(text.utf8)
}

// A stored file as this Mac holds it: `~` at the start of a path made its home again.
func restored(_ data: Data) -> Data {
  guard !data.contains(0), let text = String(data: data, encoding: .utf8),
        let tilde = try? NSRegularExpression(pattern: "(?<![A-Za-z0-9_~./-])~(?=/)") else { return data }
  return Data(tilde.stringByReplacingMatches(in: text, range: NSRange(text.startIndex..., in: text), withTemplate: NSRegularExpression.escapedTemplate(for: home)).utf8)
}

func saver(_ name: String) -> Saver? { savers().first { $0.name == name } }

func settingsOf(_ name: String) -> (Int, [String: Any]) {
  guard let e = saver(name) else { return (404, ["error": "\(name) is not an emulator Emu knows."]) }
  let own = ownFiles(e)
  let list: [[String: Any]] = own.files.compactMap { f in
    guard let data = stored(f.path) else { return nil }
    let a = try? files.attributesOfItem(atPath: f.path)
    return ["rel": f.rel, "size": data.count, "sha1": Insecure.SHA1.hash(data: data).map { String(format: "%02x", $0) }.joined(),
            "saved": orNull((a?[.modificationDate] as? Date).map(iso.string))]
  }
  return (200, ["emulator": name, "home": orNull(e.home.map(tilde)), "files": list, "large": own.large, "running": running(appsOf(e.rule))])
}

func settingBytes(_ name: String, _ rel: String) -> Data? {
  guard let e = saver(name), let f = ownFiles(e).files.first(where: { $0.rel == rel }) else { return nil }
  return stored(f.path)
}

// One settings file written at a place the emulator's entries name.
func writeSetting(_ name: String, _ rel: String, _ body: Data) -> (Int, [String: Any]) {
  guard var e = saver(name) else { return (404, ["error": "\(name) is not an emulator Emu knows."]) }
  let app = (appsOf(e.rule).first as NSString?)?.deletingPathExtension ?? name
  // An emulator never opened on this Mac has no folder yet: the first it may
  // use is made, so the settings kept for it start it as on any other Mac.
  if e.home == nil, let first = (e.rule["homes"] as? [String])?.first {
    try? files.createDirectory(atPath: expand(first), withIntermediateDirectories: true)
    guard let made = saver(name), made.home != nil else { return (500, ["error": "The helper could not make \(app)'s folder."]) }
    e = made
  }
  guard !running(appsOf(e.rule)) else { return (409, ["error": "Quit \(app) first: it writes its settings as it quits."]) }
  guard plainName(rel) else { return (400, ["error": "A settings file needs a plain name."]) }
  let others = notOwn(e)
  guard let place = ownPlaces(e).first(where: { rel == $0.rel || rel.hasPrefix($0.rel + "/") }), !leftOut(rel, of: place.rel, by: others),
        rel == place.rel ? !isFolder(place.at) : !exists(place.at) || isFolder(place.at) else {
    return (404, ["error": "\(rel) is not one of \(name)'s settings files."])
  }
  let dest = place.at + rel.dropFirst(place.rel.count)
  guard (try? files.createDirectory(atPath: (dest as NSString).deletingLastPathComponent, withIntermediateDirectories: true)) != nil,
        (try? restored(body).write(to: URL(fileURLWithPath: dest), options: .atomic)) != nil else {
    return (500, ["error": "The helper could not write \(rel)."])
  }
  return (200, ["written": rel])
}

// An INI key as its section and name, split at the last slash, since a
// section may hold one, as PCSX2's EmuCore/GS does.
func iniKey(_ key: String) -> (section: String, name: String)? {
  guard let slash = key.lastIndex(of: "/"), slash != key.startIndex, key.index(after: slash) != key.endIndex else { return nil }
  return (String(key[..<slash]), String(key[key.index(after: slash)...]))
}

// A value set in an INI text, in its section, which is made where it is
// missing, written `key = value` where the file writes its lines so.
func iniSet(_ text: String, _ section: String, _ key: String, _ value: String) -> String {
  let entry = text.contains(" = ") ? "\(key) = \(value)" : "\(key)=\(value)"
  var lines = text.components(separatedBy: "\n")
  var inSection = false, end: Int? = nil
  for (i, line) in lines.enumerated() {
    let t = line.trimmingCharacters(in: .whitespaces)
    if t.hasPrefix("["), t.hasSuffix("]"), t.count > 2 {
      if inSection { break }
      inSection = String(t.dropFirst().dropLast()) == section
      if inSection { end = i }
      continue
    }
    guard inSection else { continue }
    if !t.isEmpty { end = i }
    if let eq = line.firstIndex(of: "="), line[..<eq].trimmingCharacters(in: .whitespaces) == key {
      lines[i] = entry
      return lines.joined(separator: "\n")
    }
  }
  if let end { lines.insert(entry, at: end + 1) }
  else {
    if lines.last == "" { lines.removeLast() }
    lines += (lines.isEmpty ? [] : [""]) + ["[\(section)]", entry, ""]
  }
  return lines.joined(separator: "\n")
}

// A pattern's one match in a text replaced by what `with` makes of its
// captures, or nil where it matches no time or more than once.
func replacedOnce(_ text: String, _ pattern: String, _ with: ([String]) -> String) -> String? {
  guard let re = try? NSRegularExpression(pattern: pattern, options: [.anchorsMatchLines]) else { return nil }
  let all = re.matches(in: text, range: NSRange(text.startIndex..., in: text))
  guard all.count == 1, let whole = Range(all[0].range, in: text) else { return nil }
  let groups = (0..<all[0].numberOfRanges).map { Range(all[0].range(at: $0), in: text).map { String(text[$0]) } ?? "" }
  return text.replacingCharacters(in: whole, with: with(groups))
}

// A text as a quoted string, as JSON and TOML both write one.
func quoted(_ v: String) -> String {
  (try? JSONSerialization.data(withJSONObject: v, options: [.fragmentsAllowed, .withoutEscapingSlashes])).flatMap { String(data: $0, encoding: .utf8) } ?? "\"\""
}

// Where each text, number, yes or no and null sits in a JSON text, by its
// path of keys from the top, an array's items numbered; empty where the text
// is not JSON. A byte order mark before it is passed over.
func jsonValues(_ b: [UInt8]) -> [[String]: Range<Int>] {
  var out: [[String]: Range<Int>] = [:]
  var i = b.starts(with: [0xEF, 0xBB, 0xBF]) ? 3 : 0
  let space: Set<UInt8> = [0x20, 0x09, 0x0A, 0x0D]
  let quote = UInt8(ascii: "\""), slash = UInt8(ascii: "\\")
  func skip() { while i < b.count, space.contains(b[i]) { i += 1 } }
  func string() -> String? {
    guard i < b.count, b[i] == quote else { return nil }
    let start = i + 1
    i += 1
    while i < b.count, b[i] != quote { i += b[i] == slash ? 2 : 1 }
    guard i < b.count else { return nil }
    i += 1
    return (try? JSONSerialization.jsonObject(with: Data(b[(start - 1)..<i]), options: .fragmentsAllowed)) as? String
  }
  func value(_ path: [String]) -> Bool {
    skip()
    guard i < b.count else { return false }
    let open = b[i]
    if open == UInt8(ascii: "{") || open == UInt8(ascii: "[") {
      let close = open == UInt8(ascii: "{") ? UInt8(ascii: "}") : UInt8(ascii: "]")
      i += 1
      skip()
      if i < b.count, b[i] == close { i += 1; return true }
      var n = 0
      while true {
        var name = String(n)
        if open == UInt8(ascii: "{") {
          skip()
          guard let k = string() else { return false }
          skip()
          guard i < b.count, b[i] == UInt8(ascii: ":") else { return false }
          i += 1
          name = k
        }
        guard value(path + [name]) else { return false }
        n += 1
        skip()
        guard i < b.count else { return false }
        if b[i] == UInt8(ascii: ",") { i += 1; continue }
        if b[i] == close { i += 1; return true }
        return false
      }
    }
    let start = i
    if open == quote {
      guard string() != nil else { return false }
    } else {
      while i < b.count, !space.contains(b[i]), ![UInt8(ascii: ","), UInt8(ascii: "}"), UInt8(ascii: "]")].contains(b[i]) { i += 1 }
      guard i > start else { return false }
    }
    out[path] = start..<i
    return true
  }
  return value([]) ? out : [:]
}

// A settings text with one setting given a value, by the key setting() reads
// it by, or nil where the helper cannot place it: an INI section and key; a
// JSON key by its full path from the top, its value a text, a number or a
// yes or no; a TOML key the file holds once, or one under its table; a BML name
// under its heading; an XML tag the file holds once. A value stays the kind
// it was, so a text stays quoted.
func withSetting(_ text: String, _ format: String, _ key: String, _ value: String) -> String? {
  let name = { (k: String) in NSRegularExpression.escapedPattern(for: k) }
  switch format {
  case "ini":
    guard let (section, name) = iniKey(key) else { return nil }
    return iniSet(text, section, name, value)
  case "json":
    // By the whole path, as Mesen 2 holds VideoFilter both under Video and
    // under each console's overrides.
    let bytes = Array(text.utf8)
    guard let range = jsonValues(bytes)[key.components(separatedBy: ".")] else { return nil }
    let old = bytes[range]
    let written = old.first == UInt8(ascii: "\"") ? quoted(value) : value
    return String(decoding: bytes[..<range.lowerBound], as: UTF8.self) + written + String(decoding: bytes[range.upperBound...], as: UTF8.self)
  case "toml":
    // A bare key is wherever the file holds it once; a dotted one is the
    // last name under the table the rest names, added there where missing.
    let parts = key.components(separatedBy: ".")
    let plain = ["true", "false"].contains(value) || Double(value) != nil
    guard parts.count > 1, let last = parts.last else {
      return replacedOnce(text, "^(\\s*\(name(key))\\s*=\\s*)(.*)$") { g in
        g[1] + (g[2].hasPrefix("\"") || g[2].hasPrefix("'") ? quoted(value) : value)
      }
    }
    let table = parts.dropLast().joined(separator: ".")
    var lines = text.components(separatedBy: "\n")
    var inTable = false, end: Int? = nil
    for (i, line) in lines.enumerated() {
      let t = line.trimmingCharacters(in: .whitespaces)
      if t.hasPrefix("["), t.hasSuffix("]") {
        if inTable { break }
        inTable = String(t.dropFirst().dropLast()) == table
        if inTable { end = i }
        continue
      }
      guard inTable else { continue }
      if !t.isEmpty { end = i }
      if let eq = line.firstIndex(of: "="), line[..<eq].trimmingCharacters(in: .whitespaces) == last {
        let old = line[line.index(after: eq)...].trimmingCharacters(in: .whitespaces)
        lines[i] = "\(last) = \(old.hasPrefix("\"") || old.hasPrefix("'") || !plain ? quoted(value) : value)"
        return lines.joined(separator: "\n")
      }
    }
    let entry = "\(last) = \(plain ? value : quoted(value))"
    if let end { lines.insert(entry, at: end + 1) }
    else {
      if lines.last == "" { lines.removeLast() }
      lines += (lines.isEmpty ? [] : [""]) + ["[\(table)]", entry, ""]
    }
    return lines.joined(separator: "\n")
  case "xml":
    let escaped = value.replacingOccurrences(of: "&", with: "&amp;").replacingOccurrences(of: "<", with: "&lt;").replacingOccurrences(of: ">", with: "&gt;")
    return replacedOnce(text, "<\(name(key))>[^<]*</\(name(key))>|<\(name(key))\\s*/>") { _ in "<\(key)>\(escaped)</\(key)>" }
  case "bml":
    let parts = key.components(separatedBy: "/")
    guard parts.count == 2 else { return nil }
    var lines = text.components(separatedBy: "\n")
    var under = false
    for (i, line) in lines.enumerated() {
      if !line.hasPrefix(" ") { under = line.trimmingCharacters(in: .whitespaces) == parts[0]; continue }
      guard under, line.hasPrefix("  "), !line.hasPrefix("   ") else { continue }
      let t = line.dropFirst(2)
      if t == parts[1] || t.hasPrefix(parts[1] + ":") {
        lines[i] = value.isEmpty ? "  \(parts[1])" : "  \(parts[1]): \(value)"
        return lines.joined(separator: "\n")
      }
    }
    return nil
  default: return nil
  }
}

// The settings Emu manages for an emulator written into its settings file:
// each key set, and each left where the helper could not place it.
func manage(_ body: Data) -> (Int, [String: Any]) {
  guard let req = try? JSONSerialization.jsonObject(with: body) as? [String: Any], let name = req["emulator"] as? String,
        let e = saver(name) else { return (404, ["error": "That is not an emulator Emu knows."]) }
  let app = (appsOf(e.rule).first as NSString?)?.deletingPathExtension ?? name
  let manages = e.rule["manages"] as? [[String: Any]] ?? []
  if manages.isEmpty { return (200, ["set": [String](), "left": [String]()]) }
  guard let home = e.home else { return (409, ["error": "Open \(app) once on this Mac first, so it makes its settings folder."]) }
  guard !running(appsOf(e.rule)) else { return (409, ["error": "Quit \(app) first: it writes its settings as it quits."]) }
  let config = e.rule["config"] as? [String: Any]
  var set: [String] = [], left: [String] = []
  guard let file = (config?["file"] as? String).map({ home + "/" + $0 }), let format = config?["format"] as? String else {
    return (200, ["set": set, "left": manages.compactMap { $0["key"] as? String }])
  }
  // A file that opens with a byte order mark, as Mesen 2's does, keeps it.
  let mark = Data([0xEF, 0xBB, 0xBF])
  let raw = files.contents(atPath: file) ?? Data()
  let marked = raw.starts(with: mark)
  var text = String(data: marked ? raw.dropFirst(mark.count) : raw, encoding: .utf8) ?? ""
  for m in manages {
    guard let key = m["key"] as? String, var value = m["value"] as? String else { continue }
    // A folder inside the emulator's own, or a file in one, its folder made
    // so the emulator finds it there.
    if value.hasPrefix("{home}/") {
      value = home + value.dropFirst("{home}".count)
      let folder = (value as NSString).pathExtension.isEmpty ? value : (value as NSString).deletingLastPathComponent
      try? files.createDirectory(atPath: folder, withIntermediateDirectories: true)
    }
    let next = withMark(e.rule, key, value).reduce(Optional(text)) { t, p in t.flatMap { withSetting($0, format, p.key, p.value) } }
    if let next { text = next; set.append(key) } else { left.append(key) }
  }
  guard (try? ((marked ? mark : Data()) + Data(text.utf8)).write(to: URL(fileURLWithPath: file), options: .atomic)) != nil else {
    return (500, ["error": "The helper could not write \(app)'s settings file."])
  }
  return (200, ["set": set, "left": left])
}

// MARK: Carrying saves

// Whether an emulator is playing a game: the process that runs its game,
// where emulators.json names one, since Gopher64 runs each game apart from
// its window, which stays open after; else any of its apps.
func playing(_ rule: [String: Any]) -> Bool {
  if let game = rule["gameProcess"] as? String {
    return NSWorkspace.shared.runningApplications.contains { $0.executableURL?.lastPathComponent == game }
  }
  return running(appsOf(rule))
}

// Each folder of an emulator that Emu carries: its path in Supabase, where
// it is inside the emulator's own folder, whatever its setting says now, and
// which of its files are saves, where it holds other things too.
struct Carried {
  let stored: String, dir: String, include: NSRegularExpression?
  func holds(_ rel: String) -> Bool {
    guard let include else { return true }
    return ["/" + rel, rel].contains { include.firstMatch(in: $0, range: NSRange($0.startIndex..., in: $0)) != nil }
  }
}
func carriedPlaces(_ e: Saver) -> [Carried] {
  guard let home = e.home else { return [] }
  return (e.rule["places"] as? [[String: Any]] ?? []).compactMap { p in
    guard let stored = p["stored"] as? String, let path = p["path"] as? String else { return nil }
    return Carried(stored: stored, dir: home + "/" + path, include: (p["include"] as? String).flatMap { try? NSRegularExpression(pattern: $0) })
  }
}

// Each carried save's SHA-1 at its last carry, by its path in Supabase.
let ledgerFile = home + "/Library/Application Support/Rux Emu Helper/carried.json"
let ledgerLock = NSLock()
func ledger() -> [String: String] {
  ledgerLock.lock(); defer { ledgerLock.unlock() }
  return files.contents(atPath: ledgerFile).flatMap { try? JSONSerialization.jsonObject(with: $0) as? [String: String] } ?? [:]
}
func note(_ path: String, _ sha1: String) {
  ledgerLock.lock()
  var all = files.contents(atPath: ledgerFile).flatMap { try? JSONSerialization.jsonObject(with: $0) as? [String: String] } ?? [:]
  all[path] = sha1
  try? files.createDirectory(atPath: (ledgerFile as NSString).deletingLastPathComponent, withIntermediateDirectories: true)
  try? JSONSerialization.data(withJSONObject: all, options: [.sortedKeys]).write(to: URL(fileURLWithPath: ledgerFile), options: .atomic)
  ledgerLock.unlock()
  showWaiting()
}

func sha1Of(_ path: String) -> String? {
  files.contents(atPath: path).map { Insecure.SHA1.hash(data: $0).map { String(format: "%02x", $0) }.joined() }
}

// Each save in an emulator's carried folders, under 200 MB, which holds a
// console's whole disk image; a file of no bytes, as mGBA makes for a game
// that keeps no save, is none.
func carriedFiles(_ e: Saver) -> [(path: String, at: String, size: Int)] {
  carriedPlaces(e).flatMap { place in
    walk(place.dir).filter { $0.size > 0 && $0.size < 200_000_000 && place.holds(String($0.path.dropFirst(place.dir.count + 1))) }
      .map { (place.stored + $0.path.dropFirst(place.dir.count), $0.path, $0.size) }
  }
}

func carry(_ name: String) -> (Int, [String: Any]) {
  guard let e = saver(name) else { return (404, ["error": "\(name) is not an emulator Emu knows."]) }
  let last = ledger()
  let list: [[String: Any]] = carriedFiles(e).compactMap { f in
    guard let sha1 = sha1Of(f.at) else { return nil }
    let a = try? files.attributesOfItem(atPath: f.at)
    return ["path": f.path, "size": f.size, "sha1": sha1, "carried": orNull(last[f.path]),
            "saved": orNull((a?[.modificationDate] as? Date).map(iso.string))]
  }
  return (200, ["emulator": name, "mac": SCDynamicStoreCopyComputerName(nil, nil) as String? ?? ProcessInfo.processInfo.hostName,
                "carries": !carriedPlaces(e).isEmpty, "running": playing(e.rule), "files": list])
}

// Where a carried save is on this Mac, by its path in Supabase: inside the
// folder with the longest path that holds it, and its emulator.
func carriedAt(_ path: String) -> (e: Saver, at: String, dir: String)? {
  var best: (e: Saver, place: Carried)? = nil
  for e in savers() {
    for place in carriedPlaces(e) where path.hasPrefix(place.stored + "/") && place.stored.count > (best?.place.stored.count ?? -1) {
      best = (e, place)
    }
  }
  guard let best else { return nil }
  let rel = String(path.dropFirst(best.place.stored.count + 1))
  guard plainName(rel), best.place.holds(rel) else { return nil }
  return (best.e, best.place.dir + "/" + rel, best.place.dir)
}

// A carried save just written: given the moment it was saved, and noted as carried.
func carriedWritten(_ path: String, _ at: String, _ saved: String?) {
  if let when = saved.flatMap(iso.date) ?? saved.flatMap({ ISO8601DateFormatter().date(from: $0) }) {
    try? files.setAttributes([.modificationDate: when], ofItemAtPath: at)
  }
  if let sha1 = sha1Of(at) { note(path, sha1) }
}

func markCarried(_ path: String, _ sha1: String) -> (Int, [String: Any]) {
  guard let found = carriedAt(path), sha1Of(found.at) == sha1 else { return (409, ["error": "That save changed since it was read."]) }
  note(path, sha1)
  return (200, ["carried": path])
}

// A carried save taken off this Mac, as a card pulled out of its game is:
// moved to the Trash, never deleted, only while it is the copy the site read
// and its emulator is closed, and its note of a last carry dropped.
func removeCarried(_ path: String, _ sha1: String) -> (Int, [String: Any]) {
  guard let found = carriedAt(path) else { return (404, ["error": "That is not a save Emu carries."]) }
  if playing(found.e.rule) { return (409, ["error": "Quit \(found.e.name) first, so its save can be taken out."]) }
  // One already gone is taken off, so asking twice is no fault.
  if exists(found.at) {
    guard sha1Of(found.at) == sha1 else { return (409, ["error": "That save changed since it was read."]) }
    guard (try? files.trashItem(at: URL(fileURLWithPath: found.at), resultingItemURL: nil)) != nil else {
      return (500, ["error": "The helper could not move that save to the Trash."])
    }
  }
  // Each folder the save leaves holding no file goes too, up to its place,
  // with any empty folders in it, as a console deleting a save leaves no
  // folder: an emulator such as Azahar takes an empty save folder for a
  // broken save, not for none, and a game may make folders it never fills.
  func holdsNoFile(_ dir: String) -> Bool {
    guard let names = try? files.contentsOfDirectory(atPath: dir) else { return false }
    return names.filter { $0 != ".DS_Store" }.allSatisfy { name in
      var isDir: ObjCBool = false
      let at = dir + "/" + name
      return files.fileExists(atPath: at, isDirectory: &isDir) && isDir.boolValue && holdsNoFile(at)
    }
  }
  var folder = (found.at as NSString).deletingLastPathComponent
  while folder.hasPrefix(found.dir + "/"), holdsNoFile(folder) {
    try? files.removeItem(atPath: folder)
    folder = (folder as NSString).deletingLastPathComponent
  }
  ledgerLock.lock()
  var all = files.contents(atPath: ledgerFile).flatMap { try? JSONSerialization.jsonObject(with: $0) as? [String: String] } ?? [:]
  all[path] = nil
  try? JSONSerialization.data(withJSONObject: all, options: [.sortedKeys]).write(to: URL(fileURLWithPath: ledgerFile), options: .atomic)
  ledgerLock.unlock()
  showWaiting()
  return (200, ["removed": path])
}

// Whether any carried save differs from its last carry.
func savesWaiting() -> Bool {
  let last = ledger()
  return savers().contains { e in carriedFiles(e).contains { sha1Of($0.at) != last[$0.path] } }
}

// The menu bar icon filled while saves wait; set once the app is up.
var showWaiting: () -> Void = {}

// MARK: Given files

// Each folder of an emulator that Supabase fills: its path there, and where
// it is inside the emulator's own folder.
// Each folder in Supabase a provided kind of file comes from, one or a list,
// with the folder inside the emulator's own it goes to and the files it
// takes: every one, or those its include matches, as a Switch's keys from
// beside its firmware.
func givenPlaces(_ e: Saver) -> [Carried] {
  guard let home = e.home else { return [] }
  return (e.rule["files"] as? [[String: Any]] ?? []).flatMap { f -> [Carried] in
    guard f["class"] as? String == "provided", let path = f["path"] as? String else { return [] }
    let include = (f["include"] as? String).flatMap { try? NSRegularExpression(pattern: $0) }
    let froms = (f["given"] as? [String]) ?? (f["given"] as? String).map { [$0] } ?? []
    return froms.map { Carried(stored: $0, dir: home + "/" + path, include: include) }
  }
}

func given(_ name: String) -> (Int, [String: Any]) {
  guard let e = saver(name) else { return (404, ["error": "\(name) is not an emulator Emu knows."]) }
  let places = givenPlaces(e)
  let list: [[String: Any]] = places.flatMap { place in
    walk(place.dir).compactMap { f -> [String: Any]? in
      guard place.holds(String(f.path.dropFirst(place.dir.count + 1))), let sha1 = sha1Of(f.path) else { return nil }
      return ["path": place.stored + f.path.dropFirst(place.dir.count), "size": f.size, "sha1": sha1]
    }
  }
  return (200, ["emulator": name, "folders": Array(Set(places.map { $0.stored })).sorted(), "running": playing(e.rule), "files": list])
}

// Where a given file goes on this Mac, by its emulator and its path in Supabase.
func givenAt(_ name: String, _ path: String) -> (e: Saver, at: String)? {
  guard let e = saver(name), let place = givenPlaces(e).first(where: {
    path.hasPrefix($0.stored + "/") && $0.holds(String(path.dropFirst($0.stored.count + 1)))
  }) else { return nil }
  let rel = String(path.dropFirst(place.stored.count + 1))
  return plainName(rel) ? (e, place.dir + "/" + rel) : nil
}

// MARK: Updating itself

// Whether the app at a path is signed as this one is: it meets the
// requirement macOS knows this helper by, its name and its certificate, so
// nothing but a build of this helper takes its place.
func signedLikeMe(_ path: String) -> Bool {
  var me: SecCode?
  var mine: SecStaticCode?
  var req: SecRequirement?
  var other: SecStaticCode?
  guard SecCodeCopySelf([], &me) == errSecSuccess, let me,
        SecCodeCopyStaticCode(me, [], &mine) == errSecSuccess, let mine,
        SecCodeCopyDesignatedRequirement(mine, [], &req) == errSecSuccess, let req,
        SecStaticCodeCreateWithPath(URL(fileURLWithPath: path) as CFURL, [], &other) == errSecSuccess, let other else { return false }
  return SecStaticCodeCheckValidity(other, SecCSFlags(rawValue: kSecCSCheckAllArchitectures), req) == errSecSuccess
}

// A newer helper from Supabase put in this one's place: fetched by the
// site's signed link, checked against the size and SHA-1 the site sends,
// unzipped, and refused unless it is a newer version signed as this one is.
// Once in place, it is started and this one quits.
func update(_ body: Data) -> (Int, [String: Any]) {
  guard let req = try? JSONSerialization.jsonObject(with: body) as? [String: Any],
        let link = req["url"] as? String, let name = req["name"] as? String,
        let size = (req["size"] as? NSNumber)?.intValue, let sha1 = req["sha1"] as? String,
        let wanted = req["version"] as? String else {
    return (400, ["error": "Send the helper's link, name, size and SHA-1, and its version."])
  }
  guard link.hasPrefix(collectionLinks), let url = URL(string: link) else { return (400, ["error": "A helper comes only from the collection in Supabase."]) }
  guard plainName(name), !name.contains("/") else { return (400, ["error": "The helper's zip needs a plain name."]) }
  guard (Int(wanted) ?? 0) > (Int(version) ?? 0) else { return (409, ["error": "This Mac already runs version \(version)."]) }
  let tmp = NSTemporaryDirectory() + "rux-emu-update-" + UUID().uuidString
  guard (try? files.createDirectory(atPath: tmp + "/out", withIntermediateDirectories: true)) != nil else { return (500, ["error": "The helper could not make room to unpack itself."]) }
  defer { try? files.removeItem(atPath: tmp) }
  let file = tmp + "/" + name
  guard fetched(url, to: file) else { return (502, ["error": "The new helper did not arrive from Supabase. Try again."]) }
  guard ((try? files.attributesOfItem(atPath: file))?[.size] as? NSNumber)?.intValue == size,
        (fingerprint(file)?["sha1"] as? String) == sha1.lowercased() else {
    return (502, ["error": "The new helper arrived but is not the file Supabase lists."])
  }
  guard run("/usr/bin/ditto", ["-x", "-k", file, tmp + "/out"]), let found = appUnder(tmp + "/out", ["Rux Emu Helper.app"]) else {
    return (500, ["error": "The zip holds no Rux Emu Helper."])
  }
  guard NSDictionary(contentsOfFile: found.path + "/Contents/Info.plist")?["CFBundleVersion"] as? String == wanted else {
    return (409, ["error": "The zip holds another version than Supabase names."])
  }
  guard signedLikeMe(found.path) else { return (403, ["error": "The new helper is not signed as this one is, so it was not put in its place."]) }
  let dest = Bundle.main.bundlePath
  let staged = (dest as NSString).deletingLastPathComponent + "/.Rux Emu Helper.app.installing"
  try? files.removeItem(atPath: staged)
  guard run("/usr/bin/ditto", ["--noqtn", found.path, staged]) else {
    try? files.removeItem(atPath: staged)
    return (500, ["error": "The helper could not write beside itself."])
  }
  try? files.removeItem(atPath: dest)
  guard (try? files.moveItem(atPath: staged, toPath: dest)) != nil else {
    return (500, ["error": "The helper could not put the new one in its place. Install it from the Status page's Download."])
  }
  // The new one starts a moment after this answer goes, and this one quits.
  DispatchQueue.main.asyncAfter(deadline: .now() + 1) {
    let p = Process()
    p.executableURL = URL(fileURLWithPath: "/bin/sh")
    p.arguments = ["-c", "sleep 1; /usr/bin/open -n \"$0\"", dest]
    try? p.run()
    NSApp.terminate(nil)
  }
  return (200, ["updated": wanted, "was": version])
}

// MARK: Installing an emulator

let receipts = home + "/Library/Application Support/Rux Emu Helper/receipts"
func receiptFile(_ emulator: String) -> String { receipts + "/" + emulator.lowercased().filter { $0.isASCII && ($0.isLetter || $0.isNumber) } + ".json" }

// What an app is known by: its program's size and when it was written.
func stamp(_ app: String) -> String? {
  guard let exe = NSDictionary(contentsOfFile: app + "/Contents/Info.plist")?["CFBundleExecutable"] as? String,
        let a = try? files.attributesOfItem(atPath: app + "/Contents/MacOS/" + exe) else { return nil }
  return "\((a[.size] as? NSNumber)?.intValue ?? 0)-\(Int((a[.modificationDate] as? Date)?.timeIntervalSince1970 ?? 0))"
}

// An emulator's receipt, where the app there is still the one it was written for.
func receiptOf(_ emulator: String, app: String) -> [String: Any]? {
  guard let data = files.contents(atPath: receiptFile(emulator)),
        let r = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
        let was = r["stamp"] as? String, was == stamp(app) else { return nil }
  return r
}

// A tool run to its end: whether it succeeded. `answer` is typed to it, for a disk image that asks to agree.
@discardableResult
func run(_ tool: String, _ args: [String], answer: String? = nil) -> Bool {
  let p = Process()
  p.executableURL = URL(fileURLWithPath: tool)
  p.arguments = args
  p.standardOutput = FileHandle.nullDevice
  p.standardError = FileHandle.nullDevice
  let typed = Pipe()
  p.standardInput = typed
  guard (try? p.run()) != nil else { return false }
  if let answer { typed.fileHandleForWriting.write(Data(answer.utf8)) }
  try? typed.fileHandleForWriting.close()
  p.waitUntilExit()
  return p.terminationStatus == 0
}

// A link's bytes into a file: whether they all came.
func fetched(_ url: URL, to path: String) -> Bool {
  let done = DispatchSemaphore(value: 0)
  var ok = false
  URLSession.shared.downloadTask(with: url) { tmp, response, _ in
    if (response as? HTTPURLResponse)?.statusCode == 200, let tmp {
      ok = (try? files.moveItem(atPath: tmp.path, toPath: path)) != nil
    }
    done.signal()
  }.resume()
  done.wait()
  return ok
}

// The first app of these names under a folder, three folders deep at most:
// where it is, and the name it is installed under. A download may name its
// app with its version after a hyphen, as PCSX2-v2.8.2.app, which is
// installed as PCSX2.app.
func appUnder(_ dir: String, _ names: [String], depth: Int = 3) -> (path: String, name: String)? {
  let entries = ((try? files.contentsOfDirectory(atPath: dir)) ?? []).sorted()
  let apps = entries.filter { $0.hasSuffix(".app") && isFolder(dir + "/" + $0) }
  if let hit = apps.first(where: { names.contains($0) }) { return (dir + "/" + hit, hit) }
  for e in apps {
    if let name = names.first(where: { e.hasPrefix(($0 as NSString).deletingPathExtension + "-") }) { return (dir + "/" + e, name) }
  }
  guard depth > 0 else { return nil }
  for e in entries where !e.hasSuffix(".app") && isFolder(dir + "/" + e) {
    if let hit = appUnder(dir + "/" + e, names, depth: depth - 1) { return hit }
  }
  return nil
}

// One emulator installed from its installer in Supabase: fetched by the
// site's signed link, checked, unpacked, and its app put in Applications in
// place of the one there, with a receipt naming the version.
func install(_ body: Data) -> (Int, [String: Any]) {
  guard let req = try? JSONSerialization.jsonObject(with: body) as? [String: Any],
        let emulator = req["emulator"] as? String, let link = req["url"] as? String,
        let name = req["name"] as? String, let size = (req["size"] as? NSNumber)?.intValue,
        let sha1 = req["sha1"] as? String, let version = req["version"] as? String else {
    return (400, ["error": "Send an emulator, its installer's link, name, size and SHA-1, and its version."])
  }
  guard let rule = (rules["macSaves"] as? [String: Any])?[emulator] as? [String: Any] else { return (404, ["error": "\(emulator) is not an emulator Emu knows."]) }
  guard link.hasPrefix(collectionLinks), let url = URL(string: link) else { return (400, ["error": "An installer comes only from the collection in Supabase."]) }
  guard plainName(name), !name.contains("/") else { return (400, ["error": "The installer needs a plain name."]) }
  let apps = appsOf(rule)

  let tmp = NSTemporaryDirectory() + "rux-emu-install-" + UUID().uuidString
  guard (try? files.createDirectory(atPath: tmp, withIntermediateDirectories: true)) != nil else { return (500, ["error": "The helper could not make room to unpack it."]) }
  defer { try? files.removeItem(atPath: tmp) }
  let file = tmp + "/" + name
  guard fetched(url, to: file) else { return (502, ["error": "The installer did not arrive from Supabase. Try again."]) }
  guard ((try? files.attributesOfItem(atPath: file))?[.size] as? NSNumber)?.intValue == size,
        (fingerprint(file)?["sha1"] as? String) == sha1.lowercased() else {
    return (502, ["error": "The installer arrived but is not the file Supabase lists."])
  }

  // Unpacked layer by layer, since a download may wrap its app twice, as
  // Mesen's zip holds a zip and Cemu's a disk image: each layer is opened
  // into a folder of its own until one holds the app, three layers at most.
  var mounts: [String] = []
  defer { for m in mounts.reversed() { run("/usr/bin/hdiutil", ["detach", m, "-force"]) } }
  func unpack(_ archive: String, into dir: String) -> String? {
    try? files.createDirectory(atPath: dir, withIntermediateDirectories: true)
    let kind = (archive as NSString).lastPathComponent.lowercased()
    if kind.hasSuffix(".zip") {
      return run("/usr/bin/ditto", ["-x", "-k", archive, dir]) ? nil : "The installer did not unzip."
    } else if kind.hasSuffix(".dmg") {
      guard run("/usr/bin/hdiutil", ["attach", archive, "-nobrowse", "-readonly", "-noautoopen", "-mountpoint", dir], answer: "Y\n") else {
        return "The installer's disk image did not open."
      }
      mounts.append(dir)
      return nil
    } else if kind.hasSuffix(".tar.gz") || kind.hasSuffix(".tgz") || kind.hasSuffix(".tar.xz") {
      return run("/usr/bin/tar", ["-xf", archive, "-C", dir]) ? nil : "The installer did not unpack."
    }
    return "The helper does not open that kind of installer."
  }
  let packed = { (p: String) in [".zip", ".dmg", ".tar.gz", ".tgz", ".tar.xz"].contains { p.lowercased().hasSuffix($0) } }
  var out = tmp + "/out"
  if let error = unpack(file, into: out) { return (error.hasPrefix("The helper does not") ? 415 : 500, ["error": error]) }
  for layer in 1...2 where appUnder(out, apps) == nil {
    guard let inner = walk(out).map({ $0.path }).first(where: packed) else { break }
    let next = tmp + "/out\(layer + 1)"
    if let error = unpack(inner, into: next) { return (500, ["error": error]) }
    out = next
  }
  guard let found = appUnder(out, apps) else { return (500, ["error": "The installer holds no \(apps.joined(separator: " or "))."]) }

  let app = found.name
  let dest = "/Applications/" + app
  if NSWorkspace.shared.runningApplications.contains(where: { $0.bundleURL?.resolvingSymlinksInPath().path == dest }) {
    return (409, ["error": "Quit \((app as NSString).deletingPathExtension) first, then install it again."])
  }
  // Copied beside its place first, so the app there goes only once the new one is whole.
  let staged = "/Applications/." + app + ".installing"
  try? files.removeItem(atPath: staged)
  guard run("/usr/bin/ditto", [found.path, staged]) else {
    try? files.removeItem(atPath: staged)
    return (500, ["error": "The helper could not write to Applications."])
  }
  try? files.removeItem(atPath: dest)
  guard (try? files.moveItem(atPath: staged, toPath: dest)) != nil else {
    try? files.removeItem(atPath: staged)
    return (500, ["error": "The helper could not put \(app) in Applications."])
  }

  let made = iso.string(from: Date())
  let receipt: [String: Any] = ["emulator": emulator, "app": app, "version": version, "installer": name, "sha1": sha1.lowercased(),
                                "installed": made, "stamp": orNull(stamp(dest))]
  try? files.createDirectory(atPath: receipts, withIntermediateDirectories: true)
  let written = (try? JSONSerialization.data(withJSONObject: receipt, options: [.prettyPrinted, .sortedKeys]))
    .map { files.createFile(atPath: receiptFile(emulator), contents: $0) } ?? false
  return (200, ["installed": app, "version": version, "receipt": written])
}

// Whether a request failed because its server could not be reached at all:
// no such name, nothing listening, no network, or no answer in time.
func unreachable(_ error: Error) -> Bool {
  guard let e = error as? URLError else { return false }
  return [.cannotFindHost, .cannotConnectToHost, .dnsLookupFailed, .notConnectedToInternet, .timedOut,
          .secureConnectionFailed, .cannotLoadFromNetwork].contains(e.code)
}

// MARK: Removing an emulator

// Everything an emulator leaves on this Mac: its app in either Applications
// folder, each folder emulators.json names for it, the folder in Application
// Support named for its app, and the places macOS gives an app by its bundle
// ID. A folder inside another one listed goes with it.
func leftBy(_ rule: [String: Any]) -> [String] {
  let library = home + "/Library/"
  let apps = ["/Applications", home + "/Applications"].flatMap { dir in appsOf(rule).map { dir + "/" + $0 } }.filter(exists)
  let ids = apps.compactMap { NSDictionary(contentsOfFile: $0 + "/Contents/Info.plist")?["CFBundleIdentifier"] as? String }
  let names = appsOf(rule).map { ($0 as NSString).deletingPathExtension }
  var all = apps + (rule["homes"] as? [String] ?? []).map(expand)
  all += names.flatMap { n in ["Application Support/\(n)", "Caches/\(n)", "Logs/\(n)"].map { library + $0 } }
  all += ids.flatMap { id in ["Containers/\(id)", "Application Scripts/\(id)", "Caches/\(id)", "HTTPStorages/\(id)",
                              "HTTPStorages/\(id).binarycookies", "WebKit/\(id)", "Saved Application State/\(id).savedState",
                              "Logs/\(id)", "Preferences/\(id).plist"].map { library + $0 } }
  // Read without following a link, so a link is moved and never what it leads to.
  let there = Array(Set(all)).filter { (try? files.attributesOfItem(atPath: $0)) != nil }
  return there.filter { p in !there.contains { p != $0 && p.hasPrefix($0 + "/") } }.sorted()
}

// What Remove would move to the Trash, and how many of those files Supabase
// keeps no copy of: a file outside the app, whose installer Supabase holds,
// that is neither a carried save, a kept setting nor a BIOS, key or
// firmware file Supabase gives, such as a cache or a log.
func removal(_ name: String) -> (Int, [String: Any]) {
  guard let e = saver(name) else { return (404, ["error": "\(name) is not an emulator Emu knows."]) }
  let gone = leftBy(e.rule)
  let kept = Set(carriedFiles(e).map { $0.at } + ownFiles(e).files.map { $0.path }
    + givenPlaces(e).flatMap { place in walk(place.dir).filter { place.holds(String($0.path.dropFirst(place.dir.count + 1))) }.map { $0.path } })
  var count = 0, size = 0, restCount = 0, restSize = 0
  var restIn: [String: (files: Int, size: Int)] = [:]
  for p in gone {
    let found = isFolder(p) ? walk(p) : [(path: p, size: ((try? files.attributesOfItem(atPath: p))?[.size] as? NSNumber)?.intValue ?? 0)]
    for f in found {
      count += 1; size += f.size
      guard !kept.contains(f.path), !p.hasSuffix(".app") else { continue }
      restCount += 1; restSize += f.size
      // Said by the folder it sits in, so a cache of many files reads as one.
      let dir = tilde((f.path as NSString).deletingLastPathComponent)
      restIn[dir, default: (0, 0)].files += 1
      restIn[dir, default: (0, 0)].size += f.size
    }
  }
  let largest = restIn.sorted { $0.value.size > $1.value.size }.prefix(5).map { ["dir": $0.key, "files": $0.value.files, "size": $0.value.size] as [String: Any] }
  return (200, ["emulator": name, "running": playing(e.rule) || running(appsOf(e.rule)), "gone": gone.map(tilde),
                "files": count, "size": size, "rest": restCount, "restSize": restSize, "restIn": largest])
}

// An emulator's app and every folder it keeps moved to the Trash, where
// they stay until it is emptied, and its receipt removed. The site keeps its
// saves and settings in Supabase first, so installing it again brings them back.
func removeEmulator(_ body: Data) -> (Int, [String: Any]) {
  guard let req = try? JSONSerialization.jsonObject(with: body) as? [String: Any], let name = req["emulator"] as? String,
        let e = saver(name) else { return (404, ["error": "Send an emulator Emu knows."]) }
  let app = (appsOf(e.rule).first as NSString?)?.deletingPathExtension ?? name
  guard !playing(e.rule), !running(appsOf(e.rule)) else { return (409, ["error": "Quit \(app) first."]) }
  var moved: [String] = [], refused: [String] = []
  for p in leftBy(e.rule) {
    if (try? files.trashItem(at: URL(fileURLWithPath: p), resultingItemURL: nil)) != nil { moved.append(tilde(p)) } else { refused.append(tilde(p)) }
  }
  try? files.removeItem(atPath: receiptFile(name))
  guard refused.isEmpty else { return (500, ["error": "macOS kept \(refused.joined(separator: ", ")) from the Trash.", "moved": moved]) }
  return (200, ["moved": moved])
}

// MARK: Files

func isFolder(_ p: String) -> Bool {
  var dir: ObjCBool = false
  return files.fileExists(atPath: p, isDirectory: &dir) && dir.boolValue
}

// n bytes of a file from `at`, or the whole file.
func bytes(_ p: String, at: UInt64?, n: Int?) -> Data? {
  guard !isFolder(p), let h = FileHandle(forReadingAtPath: p) else { return nil }
  defer { try? h.close() }
  if let at { try? h.seek(toOffset: at) }
  return (n.map { try? h.read(upToCount: $0) } ?? (try? h.readToEnd())) ?? Data()
}

// A file's CRC32, MD5 and SHA-1 in one pass, the two digests of each chunk
// worked at once beside the CRC, so a disc is hashed as fast as it is read.
func fingerprint(_ p: String) -> [String: Any]? {
  guard !isFolder(p), let h = FileHandle(forReadingAtPath: p) else { return nil }
  defer { try? h.close() }
  var md5 = Insecure.MD5(), sha1 = Insecure.SHA1()
  var crc = crc32(0, nil, 0)
  while let chunk = try? h.read(upToCount: 8 << 20), !chunk.isEmpty {
    let both = DispatchGroup()
    DispatchQueue.global(qos: .userInitiated).async(group: both) { md5.update(data: chunk) }
    DispatchQueue.global(qos: .userInitiated).async(group: both) { sha1.update(data: chunk) }
    chunk.withUnsafeBytes { crc = crc32(crc, $0.bindMemory(to: Bytef.self).baseAddress, uInt($0.count)) }
    both.wait()
  }
  let hex = { (d: any Sequence<UInt8>) in d.map { String(format: "%02x", $0) }.joined() }
  return ["crc32": String(format: "%08x", crc), "md5": hex(md5.finalize()), "sha1": hex(sha1.finalize())]
}

// MARK: Downloads from the home server

let library = home + "/Emulation/roms"

// The home server's two addresses, from server.json inside the app.
let servers: (home: String?, public: String?) = {
  guard let url = Bundle.main.url(forResource: "server", withExtension: "json"),
        let data = try? Data(contentsOf: url),
        let json = try? JSONSerialization.jsonObject(with: data) as? [String: String] else { return (nil, nil) }
  return (json["home"], json["public"])
}()

// Whether the server answers `ok` at an address within `wait` seconds, or
// nil where there is no address.
func answering(_ base: String?, within wait: Double) -> Bool? {
  guard let base, let url = URL(string: base + "/") else { return nil }
  var req = URLRequest(url: url, timeoutInterval: wait)
  req.cachePolicy = .reloadIgnoringLocalCacheData
  let done = DispatchSemaphore(value: 0)
  var ok = false
  URLSession.shared.dataTask(with: req) { _, r, _ in ok = (r as? HTTPURLResponse)?.statusCode == 200; done.signal() }.resume()
  done.wait()
  return ok
}

// Both addresses asked at once: home within a second and a half, as a
// download asks it, the public name within five.
func serverNow() -> [String: Any] {
  var home: Bool?, outside: Bool?
  let both = DispatchGroup()
  DispatchQueue.global().async(group: both) { home = answering(servers.home, within: 1.5) }
  DispatchQueue.global().async(group: both) { outside = answering(servers.public, within: 5) }
  both.wait()
  return ["home": orNull(home), "public": orNull(outside)]
}

// A system's folder name and a file's path within it: plain names only, so
// nothing the site sends can write outside the library.
func plainSystem(_ s: String) -> Bool { s.range(of: "^[a-z0-9]+$", options: .regularExpression) != nil }
func plainName(_ n: String) -> Bool {
  let parts = n.split(separator: "/", omittingEmptySubsequences: false)
  return !parts.isEmpty && parts.allSatisfy { !$0.isEmpty && $0 != "." && $0 != ".." && !$0.contains("\0") && !$0.hasPrefix(".") }
}

struct Wanted { let system: String; let name: String; let size: Int64; let sha1: String?; let token: String }

// A file's hidden part beside its place, and that part gone with the
// server's tag kept for resuming it.
func partOf(_ dest: String) -> String { (dest as NSString).deletingLastPathComponent + "/." + (dest as NSString).lastPathComponent + ".part" }
func removePart(_ part: String) { try? files.removeItem(atPath: part); try? files.removeItem(atPath: part + ".etag") }

// Each folder a file's going leaves empty goes too, up to the library itself.
func prune(_ dir: String) {
  var d = dir
  while d.hasPrefix(library + "/"), (try? files.contentsOfDirectory(atPath: d))?.isEmpty == true {
    try? files.removeItem(atPath: d)
    d = (d as NSString).deletingLastPathComponent
  }
}

final class Downloads: NSObject, URLSessionDataDelegate {
  static let shared = Downloads()
  private let lock = NSLock()
  private var jobs: [String: [String: Any]] = [:]
  private var order: [String] = []
  private var waiting: [Wanted] = []
  private var running = false
  private lazy var session: URLSession = {
    let config = URLSessionConfiguration.default
    config.timeoutIntervalForRequest = 60
    config.requestCachePolicy = .reloadIgnoringLocalCacheData
    config.urlCache = nil
    return URLSession(configuration: config, delegate: self, delegateQueue: nil)
  }()
  // The file arriving now.
  private var now: (want: Wanted, key: String, part: String, dest: String, handle: FileHandle?, got: Int64, total: Int64)?
  // Its name and its request, and each file dropped while it arrived: kept
  // under the lock, since Remove asks from another thread.
  private var arriving: String?
  private var fetch: URLSessionDataTask?
  private var dropped = Set<String>()

  // Changes a download still listed; one dropped since stays gone.
  private func set(_ key: String, _ fields: [String: Any]) {
    lock.lock(); defer { lock.unlock() }
    guard jobs[key] != nil else { return }
    jobs[key]?.merge(fields) { _, new in new }
  }

  // The file arriving has ended, however it ended.
  private func ended() {
    lock.lock()
    if let a = arriving { dropped.remove(a) }
    arriving = nil; fetch = nil
    lock.unlock()
    now = nil
  }

  // A file no longer wanted: off the queue and the list, and its part gone.
  // One arriving is stopped, and its part goes when the request ends.
  func drop(_ key: String) {
    lock.lock()
    waiting.removeAll { "\($0.system)/\($0.name)" == key }
    jobs[key] = nil
    order.removeAll { $0 == key }
    let stopping = arriving == key
    if stopping { dropped.insert(key); fetch?.cancel() }
    lock.unlock()
    if !stopping { removePart(partOf("\(library)/\(key)")) }
  }

  func list() -> [[String: Any]] {
    lock.lock(); defer { lock.unlock() }
    return order.compactMap { jobs[$0] }
  }

  // Queues each file not already in the library at its size.
  func add(_ wants: [Wanted]) -> Int {
    lock.lock()
    var added = 0
    for w in wants {
      let key = "\(w.system)/\(w.name)"
      let dest = "\(library)/\(key)"
      if let a = try? files.attributesOfItem(atPath: dest), (a[.size] as? NSNumber)?.int64Value == w.size { continue }
      if let state = jobs[key]?["state"] as? String, state == "waiting" || state == "downloading" { continue }
      if !order.contains(key) { order.append(key) }
      jobs[key] = ["system": w.system, "name": w.name, "state": "waiting", "done": 0, "total": w.size]
      waiting.append(w)
      added += 1
    }
    let start = !running && !waiting.isEmpty
    if start { running = true }
    lock.unlock()
    if start { DispatchQueue.global(qos: .utility).async { self.next() } }
    return added
  }

  // What a download says when the home server answers at neither address.
  let noServer = "The home server did not answer, at home or from outside. Check it is on, then try again."

  // The home address when it answers within a second and a half, else the public name.
  private func base() -> (url: String, from: String)? {
    if let h = servers.home, answering(h, within: 1.5) == true { return (h, "home") }
    return servers.public.map { ($0, "public") }
  }

  private func next() {
    lock.lock()
    guard !waiting.isEmpty else { running = false; lock.unlock(); return }
    let w = waiting.removeFirst()
    let key = "\(w.system)/\(w.name)"
    arriving = key
    lock.unlock()
    let dest = "\(library)/\(key)"
    let dir = (dest as NSString).deletingLastPathComponent
    let part = partOf(dest)
    guard let (url, from) = base() else { return fail(key, "The helper has no address for the home server.") }
    try? files.createDirectory(atPath: dir, withIntermediateDirectories: true)
    // A part only resumes with the server's tag for the file it began from.
    let tag = try? String(contentsOfFile: part + ".etag", encoding: .utf8)
    var have = (try? files.attributesOfItem(atPath: part))?[.size] as? NSNumber
    if tag == nil { try? files.removeItem(atPath: part); have = nil }
    let path = ([w.system] + w.name.split(separator: "/").map(String.init))
      .map { $0.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed.subtracting(CharacterSet(charactersIn: "/?#"))) ?? $0 }
      .joined(separator: "/")
    guard let target = URL(string: "\(url)/roms/\(path)") else { return fail(key, "That file has no address.") }
    var req = URLRequest(url: target)
    req.setValue("Bearer \(w.token)", forHTTPHeaderField: "Authorization")
    if let have, have.int64Value > 0, let tag {
      req.setValue("bytes=\(have.int64Value)-", forHTTPHeaderField: "Range")
      req.setValue(tag, forHTTPHeaderField: "If-Range")
    }
    now = (w, key, part, dest, nil, have?.int64Value ?? 0, w.size)
    set(key, ["state": "downloading", "from": from, "done": have?.int64Value ?? 0])
    let asked = session.dataTask(with: req)
    lock.lock()
    let gone = dropped.remove(key) != nil
    if !gone { fetch = asked }
    lock.unlock()
    if gone { return stopped(part) }
    asked.resume()
  }

  // A part kept for resuming keeps its folder; a folder made for nothing goes.
  private func fail(_ key: String, _ why: String) {
    set(key, ["state": "failed", "error": why])
    prune(("\(library)/\(key)" as NSString).deletingLastPathComponent)
    ended()
    next()
  }

  // A file dropped as it arrived: what came goes, and the queue moves on.
  private func stopped(_ part: String) {
    removePart(part)
    prune((part as NSString).deletingLastPathComponent)
    ended()
    next()
  }

  func urlSession(_ s: URLSession, dataTask: URLSessionDataTask, didReceive response: URLResponse,
                  completionHandler: @escaping (URLSession.ResponseDisposition) -> Void) {
    guard var n = now, let r = response as? HTTPURLResponse else { return completionHandler(.cancel) }
    switch r.statusCode {
    case 200, 206:
      if r.statusCode == 200 { n.got = 0; files.createFile(atPath: n.part, contents: nil) }
      if !files.fileExists(atPath: n.part) { files.createFile(atPath: n.part, contents: nil) }
      if let tag = r.value(forHTTPHeaderField: "ETag") { try? tag.write(toFile: n.part + ".etag", atomically: true, encoding: .utf8) }
      n.handle = FileHandle(forWritingAtPath: n.part)
      _ = try? n.handle?.seek(toOffset: UInt64(n.got))
      try? n.handle?.truncate(atOffset: UInt64(n.got))
      now = n
      set(n.key, ["done": n.got])
      completionHandler(.allow)
    case 401: set(n.key, ["error": "Sign in again, then download it again."]); completionHandler(.cancel)
    case 403: set(n.key, ["error": "This account may not download."]); completionHandler(.cancel)
    case 404: set(n.key, ["error": "The home server does not have that file."]); completionHandler(.cancel)
    case 502, 503, 504: set(n.key, ["error": noServer]); completionHandler(.cancel)
    default: set(n.key, ["error": "The home server answered \(r.statusCode)."]); completionHandler(.cancel)
    }
  }

  func urlSession(_ s: URLSession, dataTask: URLSessionDataTask, didReceive data: Data) {
    guard var n = now, let h = n.handle else { return }
    h.write(data)
    n.got += Int64(data.count)
    now = n
    set(n.key, ["done": n.got])
  }

  func urlSession(_ s: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
    guard let n = now else { return }
    try? n.handle?.close()
    lock.lock(); let gone = dropped.remove(n.key) != nil; let refused = jobs[n.key]?["error"] as? String; lock.unlock()
    if gone { return stopped(n.part) }
    if let refused { return fail(n.key, refused) }
    // Cut short: the part stays, so asking again resumes it.
    if let error {
      return fail(n.key, unreachable(error) ? noServer : "The download stopped: \(error.localizedDescription) Try again to resume it.")
    }
    guard n.got == n.total else {
      removePart(n.part)
      return fail(n.key, "The file arrived at \(n.got) bytes, not \(n.total).")
    }
    set(n.key, ["state": "checking"])
    if let want = n.want.sha1?.lowercased(), (fingerprint(n.part)?["sha1"] as? String) != want {
      removePart(n.part)
      return fail(n.key, "The file arrived but its SHA-1 does not match the collection's.")
    }
    // It takes its place under the lock, so one dropped while it was checked
    // does not, and one dropped after is removed from its place.
    lock.lock()
    let late = dropped.remove(n.key) != nil
    var placed = false
    if !late {
      try? files.removeItem(atPath: n.dest)
      placed = (try? files.moveItem(atPath: n.part, toPath: n.dest)) != nil
      if placed { arriving = nil; fetch = nil }
    }
    lock.unlock()
    if late { return stopped(n.part) }
    guard placed else { return fail(n.key, "The helper could not put the file in place.") }
    try? files.removeItem(atPath: n.part + ".etag")
    set(n.key, ["state": "done", "done": n.total])
    ended()
    next()
  }
}

func download(_ body: Data) -> (Int, [String: Any]) {
  guard let req = try? JSONSerialization.jsonObject(with: body) as? [String: Any],
        let system = req["system"] as? String, plainSystem(system),
        let token = req["token"] as? String, !token.isEmpty,
        let list = req["files"] as? [[String: Any]], !list.isEmpty else { return (400, ["error": "Send a system, its files and a token."]) }
  var wants: [Wanted] = []
  for f in list {
    guard let name = f["name"] as? String, plainName(name), let size = (f["size"] as? NSNumber)?.int64Value else {
      return (400, ["error": "Each file needs a plain name and its size."])
    }
    wants.append(Wanted(system: system, name: name, size: size, sha1: f["sha1"] as? String, token: token))
  }
  if servers.home == nil && servers.public == nil { return (409, ["error": "This helper was built without the home server's addresses."]) }
  return (200, ["queued": Downloads.shared.add(wants)])
}

// Each game file the library holds, its system and its name within it.
func libraryFiles() -> [[String: Any]] {
  guard exists(library) else { return [] }
  return walk(library).compactMap { f in
    let rel = String(f.path.dropFirst(library.count + 1))
    guard let slash = rel.firstIndex(of: "/") else { return nil }
    return ["system": String(rel[..<slash]), "name": String(rel[rel.index(after: slash)...]), "size": f.size]
  }
}

// One file out of the library, by its system and its plain name within it,
// with its download stopped; the game's saves are elsewhere and stay.
func removeFromLibrary(_ path: String) -> (Int, [String: Any]) {
  let parts = path.split(separator: "/", maxSplits: 1, omittingEmptySubsequences: false).map(String.init)
  guard parts.count == 2, plainSystem(parts[0]), plainName(parts[1]) else { return (400, ["error": "Send a system and a plain name within it."]) }
  let dest = "\(library)/\(path)"
  guard !isFolder(dest) else { return (400, ["error": "That is a folder, not a game file."]) }
  Downloads.shared.drop(path)
  if exists(dest), (try? files.removeItem(atPath: dest)) == nil { return (500, ["error": "The helper could not remove that file."]) }
  prune((dest as NSString).deletingLastPathComponent)
  return (200, ["removed": path])
}

// How many bytes the disk under the library has free, as Finder counts them.
func librarySpace() -> [String: Any] {
  let at = URL(fileURLWithPath: real(exists(library) ? library : home))
  let v = try? at.resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey, .volumeAvailableCapacityKey])
  let important = v?.volumeAvailableCapacityForImportantUsage ?? 0
  return ["free": important > 0 ? important : Int64(v?.volumeAvailableCapacity ?? 0)]
}

// MARK: The local server

struct Request {
  let method: String, path: String, query: [String: String], origin: String?, length: Int
  init(_ head: String) {
    let lines = head.split(separator: "\r\n").map(String.init)
    let parts = (lines.first ?? "").split(separator: " ").map(String.init)
    let url = URLComponents(string: parts.count > 1 ? parts[1] : "/")
    let header = { (name: String) in lines.dropFirst().first { $0.lowercased().hasPrefix(name + ":") }
      .map { String($0.dropFirst(name.count + 1)).trimmingCharacters(in: .whitespaces) } }
    method = parts.first ?? ""
    path = url?.path ?? ""
    query = Dictionary((url?.queryItems ?? []).map { ($0.name, $0.value ?? "") }, uniquingKeysWith: { a, _ in a })
    origin = header("origin")
    length = header("content-length").flatMap { Int($0) } ?? 0
  }
}

enum Reply { case json(Int, [String: Any]), list(Int, [[String: Any]]), bytes(Data) }

final class Server {
  let listener: NWListener
  // The library and save folders are read off the menu bar's thread.
  let work = DispatchQueue(label: "rux-emu-helper.work", qos: .userInitiated, attributes: .concurrent)

  init() throws {
    let params = NWParameters.tcp
    params.requiredLocalEndpoint = NWEndpoint.hostPort(host: "127.0.0.1", port: port)
    listener = try NWListener(using: params)
    listener.newConnectionHandler = { [weak self] c in self?.serve(c) }
    listener.start(queue: .main)
  }

  func serve(_ c: NWConnection) {
    c.start(queue: .main)
    read(c, Data())
  }

  // Reads until the headers are in, then the body they announce: a PUT's
  // straight into its file, any other's whole, up to a megabyte.
  func read(_ c: NWConnection, _ sofar: Data) {
    c.receive(minimumIncompleteLength: 1, maximumLength: 65536) { [weak self] data, _, done, error in
      guard let self else { return }
      var all = sofar
      if let data { all.append(data) }
      if let split = all.range(of: Data("\r\n\r\n".utf8)) {
        let req = Request(String(decoding: all[..<split.lowerBound], as: UTF8.self))
        let body = Data(all[split.upperBound...])
        guard let origin = req.origin, allowedOrigins.contains(origin) else {
          return self.send(c, .json(403, ["error": "Only the Rux Emu site may ask."]), origin: nil)
        }
        if req.method == "PUT" { return self.upload(c, req, body, origin) }
        if body.count >= req.length { return self.answer(c, req, body.prefix(req.length), origin) }
      }
      if done || error != nil || all.count > 1_000_000 { c.cancel(); return }
      self.read(c, all)
    }
  }

  func answer(_ c: NWConnection, _ req: Request, _ body: Data, _ origin: String) {
    if req.method == "OPTIONS" { return send(c, nil, origin: origin) }
    let q = req.query
    let off = { (reply: @escaping () -> Reply) in
      self.work.async { let r = reply(); DispatchQueue.main.async { self.send(c, r, origin: origin) } }
    }
    switch (req.method, req.path) {
    case ("GET", "/status"): send(c, .json(200, status()), origin: origin)
    // Off the main thread, since Play may wait for an idle window to quit.
    case ("POST", "/play"): off { let (code, out) = play(body); return .json(code, out) }
    case ("GET", "/playing"): send(c, .json(200, nowPlaying()), origin: origin)
    case ("GET", "/patches"): off { let (code, out) = patchesOf(q); return .json(code, out) }
    case ("POST", "/quit"): let (code, out) = quitPlaying(body); send(c, .json(code, out), origin: origin)
    case ("POST", "/download"): let (code, out) = download(body); send(c, .json(code, out), origin: origin)
    case ("GET", "/downloads"): send(c, .list(200, Downloads.shared.list()), origin: origin)
    case ("GET", "/controllers"): off { controllersReply() }
    case ("GET", "/server"): off { .json(200, serverNow()) }
    case ("POST", "/mac/open"): let (code, out) = openEmulator(body); send(c, .json(code, out), origin: origin)
    case ("GET", "/library"): off { .list(200, libraryFiles()) }
    case ("GET", "/library/space"): off { .json(200, librarySpace()) }
    case ("DELETE", "/library/file"): let (code, out) = removeFromLibrary(q["path"] ?? ""); send(c, .json(code, out), origin: origin)
    case ("GET", "/mac"): off { .json(200, macReport()) }
    case ("POST", "/install"): off { let (code, out) = install(body); return .json(code, out) }
    case ("GET", "/mac/remove"): off { let (code, out) = removal(q["emulator"] ?? ""); return .json(code, out) }
    case ("POST", "/mac/remove"): off { let (code, out) = removeEmulator(body); return .json(code, out) }
    case ("POST", "/update"): off { let (code, out) = update(body); return .json(code, out) }
    case ("GET", "/mac/saves"): off { .list(200, macSaves()) }
    case ("GET", "/mac/settings"): off { let (code, out) = settingsOf(q["emulator"] ?? ""); return .json(code, out) }
    case ("GET", "/mac/setting"):
      off { settingBytes(q["emulator"] ?? "", q["rel"] ?? "").map(Reply.bytes) ?? .json(404, ["error": "That is not a settings file this Mac keeps."]) }
    case ("POST", "/mac/setting"): off { let (code, out) = writeSetting(q["emulator"] ?? "", q["rel"] ?? "", body); return .json(code, out) }
    case ("POST", "/mac/manage"): off { let (code, out) = manage(body); return .json(code, out) }
    case ("GET", "/mac/carry"): off { let (code, out) = carry(q["emulator"] ?? ""); return .json(code, out) }
    case ("GET", "/mac/given"): off { let (code, out) = given(q["emulator"] ?? ""); return .json(code, out) }
    case ("GET", "/mac/carried"):
      off { carriedAt(q["path"] ?? "").flatMap { bytes($0.at, at: nil, n: nil) }.map(Reply.bytes) ?? .json(404, ["error": "That is not a save this Mac keeps."]) }
    case ("POST", "/mac/carried/mark"): off { let (code, out) = markCarried(q["path"] ?? "", q["sha1"] ?? ""); return .json(code, out) }
    case ("POST", "/mac/carried/remove"): off { let (code, out) = removeCarried(q["path"] ?? "", q["sha1"] ?? ""); return .json(code, out) }
    case ("GET", "/mac/save"):
      off { macSavePath(q["stored"] ?? "").flatMap { bytes($0, at: nil, n: nil) }.map(Reply.bytes)
        ?? .json(404, ["error": "That is not a save this Mac keeps."]) }
    default: send(c, .json(404, ["error": "No such call."]), origin: origin)
    }
  }

  // A PUT of a carried save or a given file: the body written beside its
  // file as it arrives, then put in its place, so a write cut short leaves
  // the file as it was.
  func upload(_ c: NWConnection, _ req: Request, _ first: Data, _ origin: String) {
    let path = req.query["path"] ?? ""
    var target: String? = nil
    var written: () -> Void = {}
    switch req.path {
    case "/mac/carried":
      guard let found = carriedAt(path) else { return send(c, .json(404, ["error": "That is not a save Emu carries."]), origin: origin) }
      let app = (appsOf(found.e.rule).first as NSString?)?.deletingPathExtension ?? found.e.name
      guard !playing(found.e.rule) else {
        return send(c, .json(409, ["error": "Quit \(app) first: a save cannot change under a running game."]), origin: origin)
      }
      target = found.at
      written = { carriedWritten(path, found.at, req.query["saved"]) }
    case "/mac/given":
      guard let found = givenAt(req.query["emulator"] ?? "", path) else { return send(c, .json(404, ["error": "That is not a file Emu gives that emulator."]), origin: origin) }
      let app = (appsOf(found.e.rule).first as NSString?)?.deletingPathExtension ?? found.e.name
      guard !playing(found.e.rule) else { return send(c, .json(409, ["error": "Quit \(app) first."]), origin: origin) }
      target = found.at
    default: break
    }
    guard let target else { return send(c, .json(404, ["error": "No such call."]), origin: origin) }
    let dir = (target as NSString).deletingLastPathComponent
    let part = dir + "/." + (target as NSString).lastPathComponent + ".part"
    guard (try? files.createDirectory(atPath: dir, withIntermediateDirectories: true)) != nil,
          files.createFile(atPath: part, contents: nil), let h = FileHandle(forWritingAtPath: part) else {
      return send(c, .json(500, ["error": "The helper could not write that file."]), origin: origin)
    }
    var left = req.length
    let take = { (d: Data) in let piece = d.prefix(left); h.write(piece); left -= piece.count }
    let finish = { (whole: Bool) in
      try? h.close()
      if whole, (try? files.removeItem(atPath: target)) != nil || !exists(target), (try? files.moveItem(atPath: part, toPath: target)) != nil {
        written()
        return self.send(c, .json(200, ["written": path]), origin: origin)
      }
      try? files.removeItem(atPath: part)
      self.send(c, .json(500, ["error": "The write did not finish."]), origin: origin)
    }
    func next() {
      if left <= 0 { return finish(true) }
      c.receive(minimumIncompleteLength: 1, maximumLength: 1 << 20) { data, _, done, error in
        if let data { take(data) }
        if left <= 0 { finish(true) } else if done || error != nil { finish(false) } else { next() }
      }
    }
    take(first)
    next()
  }

  func send(_ c: NWConnection, _ reply: Reply?, origin: String?) {
    var code = 204, type = "application/json", body = Data()
    switch reply {
    case .json(let n, let json)?: code = n; body = (try? JSONSerialization.data(withJSONObject: json)) ?? Data()
    case .list(let n, let json)?: code = n; body = (try? JSONSerialization.data(withJSONObject: json)) ?? Data()
    case .bytes(let data)?: code = 200; type = "application/octet-stream"; body = data
    case nil: break
    }
    var head = "HTTP/1.1 \(code) \(code < 300 ? "OK" : "Refused")\r\nContent-Type: \(type)\r\nContent-Length: \(body.count)\r\nConnection: close\r\n"
    if let origin {
      // Chrome asks before a public site reaches this Mac; these headers say yes.
      head += "Access-Control-Allow-Origin: \(origin)\r\nVary: Origin\r\nAccess-Control-Allow-Methods: GET, POST, PUT, DELETE\r\n"
      head += "Access-Control-Allow-Headers: Content-Type\r\nAccess-Control-Allow-Private-Network: true\r\n"
    }
    c.send(content: Data((head + "\r\n").utf8) + body, completion: .contentProcessed { _ in c.cancel() })
  }
}

// MARK: The quit combo

// Holding + and pressing − on a controller quits the emulator in front, the
// same way in every emulator: it is asked to quit, as ⌘Q asks it, so it
// closes its game and writes its saves, and the site then carries them. An
// emulator Emu knows that is in front is the one; with none in front, the
// only one running. Each emulator quits without asking, as the settings Emu
// manages say, since no controller answers a dialog. Ryujinx answers the
// first ask by stopping its game, which closes its saves, and then stops
// answering, so an emulator still open four seconds later is asked again,
// and one still open twelve seconds after that is made to quit.
// What the quit combo saw and did, in the system log, read with
// `log show --predicate 'subsystem == "io.github.rux-sm.emu-helper"'`.
let comboLog = Logger(subsystem: "io.github.rux-sm.emu-helper", category: "quit-combo")

final class QuitCombo {
  static let shared = QuitCombo()
  private var watched = Set<ObjectIdentifier>()

  func start() {
    NotificationCenter.default.addObserver(forName: .GCControllerDidConnect, object: nil, queue: .main) { [weak self] note in
      if let c = note.object as? GCController { self?.watch(c) }
    }
    GCController.controllers().forEach(watch)
  }

  // Background input is asked for once a controller is connected, since
  // asking before the first one crashes on some macOS versions.
  private func watch(_ c: GCController) {
    GCController.shouldMonitorBackgroundEvents = true
    guard let pad = c.extendedGamepad, watched.insert(ObjectIdentifier(c)).inserted else { return }
    comboLog.log("watching \(c.vendorName ?? "a controller", privacy: .public), \(pad.buttonOptions == nil ? "with no − button" : "with a − button", privacy: .public)")
    pad.buttonOptions?.pressedChangedHandler = { _, _, pressed in
      guard pressed else { return }
      comboLog.log("− pressed, + \(pad.buttonMenu.isPressed ? "held" : "not held", privacy: .public)")
      guard pad.buttonMenu.isPressed else { return }
      DispatchQueue.main.async { quitEmulatorInFront() }
    }
  }
}

func quitEmulatorInFront() {
  let names = Set((rules["macSaves"] as? [String: Any] ?? [:]).values.compactMap { $0 as? [String: Any] }.flatMap(appsOf))
  let isEmulator = { (a: NSRunningApplication) in names.contains(a.bundleURL?.lastPathComponent ?? "") }
  let running = NSWorkspace.shared.runningApplications.filter(isEmulator)
  let front = NSWorkspace.shared.frontmostApplication.flatMap { isEmulator($0) ? $0 : nil }
  guard let target = front ?? (running.count == 1 ? running.first : nil) else {
    comboLog.log("no emulator to quit; in front: \(NSWorkspace.shared.frontmostApplication?.executableURL?.lastPathComponent ?? "nothing", privacy: .public)")
    return
  }
  quitEmulator(target)
}

// An emulator asked to quit, then told again and at last forced, so a game
// that ignores the first still ends.
func quitEmulator(_ target: NSRunningApplication) {
  comboLog.log("quitting \(target.executableURL?.lastPathComponent ?? "?", privacy: .public)")
  // An emulator whose rule says `quit: force` ignores a quit request and
  // writes a save a second after the game does, as Gopher64 does, so the
  // process running its game is ended two seconds after being asked.
  let rule = (rules["macSaves"] as? [String: Any] ?? [:]).values.compactMap { $0 as? [String: Any] }
    .first { appsOf($0).contains(target.bundleURL?.lastPathComponent ?? "") }
  if rule?["quit"] as? String == "force", let game = rule?["gameProcess"] as? String {
    guard let proc = NSWorkspace.shared.runningApplications.first(where: { $0.executableURL?.lastPathComponent == game }) else { return }
    proc.terminate()
    // macOS will not force-quit a process that is no app of its own, as
    // gopher64-cli is not, so it is sent the kill signal itself.
    DispatchQueue.main.asyncAfter(deadline: .now() + 2) {
      guard !proc.isTerminated else { return }
      comboLog.log("ending \(game, privacy: .public)")
      kill(proc.processIdentifier, SIGKILL)
    }
    return
  }
  target.terminate()
  DispatchQueue.main.asyncAfter(deadline: .now() + 4) { if !target.isTerminated { target.terminate() } }
  DispatchQueue.main.asyncAfter(deadline: .now() + 16) { if !target.isTerminated { target.forceTerminate() } }
}

// MARK: The menu bar

final class Helper: NSObject, NSApplicationDelegate, NSMenuDelegate {
  var item: NSStatusItem!
  var server: Server?
  let state = NSMenuItem(title: "", action: nil, keyEquivalent: "")
  let waiting: NSMenuItem = {
    let item = NSMenuItem(title: "Saves waiting: open Rux Emu to carry them", action: nil, keyEquivalent: "")
    item.isHidden = true
    return item
  }()

  func applicationDidFinishLaunching(_ note: Notification) {
    item = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
    item.button?.image = NSImage(systemSymbolName: "gamecontroller", accessibilityDescription: "Rux Emu Helper")
    let menu = NSMenu()
    menu.delegate = self
    menu.addItem(NSMenuItem(title: "Rux Emu Helper", action: nil, keyEquivalent: ""))
    menu.addItem(state)
    menu.addItem(waiting)
    menu.addItem(NSMenuItem(title: "Hold + and press − on a controller to quit a game", action: nil, keyEquivalent: ""))
    menu.addItem(.separator())
    menu.addItem(NSMenuItem(title: "Open Rux Emu", action: #selector(openSite), keyEquivalent: ""))
    menu.addItem(NSMenuItem(title: "Quit Rux Emu Helper", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q"))
    item.menu = menu
    do { server = try Server() } catch { state.title = "Could not listen for the site" }
    showWaiting = { [weak self] in
      DispatchQueue.global().async {
        let waiting = savesWaiting()
        DispatchQueue.main.async {
          self?.waiting.isHidden = !waiting
          self?.item.button?.image = NSImage(systemSymbolName: waiting ? "gamecontroller.fill" : "gamecontroller", accessibilityDescription: "Rux Emu Helper")
        }
      }
    }
    showWaiting()
    QuitCombo.shared.start()
    // The app that asked for a game is in front again once the game quits.
    let apps = NSWorkspace.shared.notificationCenter
    apps.addObserver(forName: NSWorkspace.didActivateApplicationNotification, object: nil, queue: .main) { _ in cameFront = Date() }
    apps.addObserver(forName: NSWorkspace.didTerminateApplicationNotification, object: nil, queue: .main) { note in
      if let app = note.userInfo?[NSWorkspace.applicationUserInfoKey] as? NSRunningApplication, ofAnEmulator(app) { backToAsker() }
    }
    // Starts again at each log-in; macOS lists it in Login Items, where it can be turned off.
    try? SMAppService.mainApp.register()
  }

  func menuWillOpen(_ menu: NSMenu) {
    showWaiting()
    if server == nil { return }
    state.title = exists(library) && !libraryFiles().isEmpty ? "Games on this Mac" : "No games on this Mac yet"
  }

  // Opened by a rux-emu:// link from the site: running is all it asks.
  func application(_ app: NSApplication, open urls: [URL]) {}

  @objc func openSite() { NSWorkspace.shared.open(site) }
}

// MARK: Controllers

// Each connected controller as an SDL library an installed emulator ships
// sees it, so its GUID is the one that emulator writes: Ryujinx's SDL 2, and
// DuckStation's or xemu's SDL 3. SDL's GUID is read from the start of the
// controller's mapping, which SDL hands back as text. A library none of them
// ships is left out.
let arch = { () -> String in
  var info = utsname(); uname(&info)
  return withUnsafeBytes(of: &info.machine) { String(decoding: $0.prefix { $0 != 0 }, as: UTF8.self) }
}()
let sdl2Paths = ["/Applications/Ryujinx.app/Contents/Frameworks/libSDL2.dylib"]
let sdl3Paths = ["/Applications/DuckStation.app/Contents/Frameworks/libSDL3.0.dylib",
                 "/Applications/xemu.app/Contents/Libraries/\(arch)/libSDL3.0.dylib"]

func sdlRead(_ paths: [String], three: Bool) -> [[String: Any]] {
  guard let path = paths.first(where: exists), let lib = dlopen(path, RTLD_NOW | RTLD_LOCAL) else { return [] }
  func fn<T>(_ name: String, _ type: T.Type) -> T? { dlsym(lib, name).map { unsafeBitCast($0, to: type) } }
  typealias Hint = @convention(c) (UnsafePointer<CChar>, UnsafePointer<CChar>) -> Void
  typealias Void0 = @convention(c) () -> Void
  typealias Free = @convention(c) (UnsafeMutableRawPointer?) -> Void
  guard let hint = fn("SDL_SetHint", Hint.self), let quit = fn("SDL_Quit", Void0.self), let free = fn("SDL_free", Free.self) else { return [] }
  hint("SDL_JOYSTICK_ALLOW_BACKGROUND_EVENTS", "1")
  var out: [[String: Any]] = []
  let guid = { (mapping: UnsafeMutablePointer<CChar>?) -> String? in
    guard let mapping else { return nil }
    defer { free(mapping) }
    return String(cString: mapping).split(separator: ",").first.map(String.init)
  }
  if three {
    typealias Init = @convention(c) (UInt32) -> Bool
    typealias List = @convention(c) (UnsafeMutablePointer<Int32>?) -> UnsafeMutablePointer<UInt32>?
    typealias Text = @convention(c) (UInt32) -> UnsafePointer<CChar>?
    typealias Mapping = @convention(c) (UInt32) -> UnsafeMutablePointer<CChar>?
    typealias Number = @convention(c) (UInt32) -> UInt16
    typealias Open = @convention(c) (UInt32) -> OpaquePointer?
    typealias Serial = @convention(c) (OpaquePointer?) -> UnsafePointer<CChar>?
    typealias Power = @convention(c) (OpaquePointer?, UnsafeMutablePointer<Int32>?) -> Int32
    guard let start = fn("SDL_Init", Init.self), let update = fn("SDL_UpdateJoysticks", Void0.self),
          let list = fn("SDL_GetJoysticks", List.self), let name = fn("SDL_GetJoystickNameForID", Text.self),
          let path = fn("SDL_GetJoystickPathForID", Text.self), let mapping = fn("SDL_GetGamepadMappingForID", Mapping.self),
          let vendor = fn("SDL_GetJoystickVendorForID", Number.self), let product = fn("SDL_GetJoystickProductForID", Number.self),
          let open = fn("SDL_OpenJoystick", Open.self), let serial = fn("SDL_GetJoystickSerial", Serial.self),
          start(0x200 | 0x2000) else { return [] }
    for _ in 0..<15 { update(); usleep(100_000) }
    let power = fn("SDL_GetJoystickPowerInfo", Power.self)
    var count: Int32 = 0
    if let ids = list(&count) {
      // Each is opened, then read after a few updates, since SDL learns a
      // wireless controller's battery only once it is open.
      let opened = (0..<Int(count)).map { open(ids[$0]) }
      for _ in 0..<5 { update(); usleep(100_000) }
      for i in 0..<Int(count) {
        let id = ids[i]
        // Its serial is read from the opened controller, as DuckStation reads it to name one.
        let said = serial(opened[i]).map { String(cString: $0) }.flatMap { $0.isEmpty ? nil : $0 }
        var c: [String: Any] = ["name": orNull(name(id).map { String(cString: $0) }), "vendor": String(format: "%04x", vendor(id)),
                    "product": String(format: "%04x", product(id)), "sdl3": orNull(guid(mapping(id))), "sdl3Index": i,
                    "path": orNull(path(id).map { String(cString: $0) }), "serial": orNull(said)]
        // Its battery, in percent, where it runs on one SDL can read; SDL's
        // states are 1 on battery, 3 charging and 4 charged.
        var percent: Int32 = -1
        if let power, let state = Optional(power(opened[i], &percent)), [1, 3, 4].contains(state) {
          if percent >= 0 { c["battery"] = Int(percent) }
          c["charging"] = state != 1
        }
        out.append(c)
      }
      free(ids)
    }
  } else {
    typealias Init = @convention(c) (UInt32) -> Int32
    typealias Count = @convention(c) () -> Int32
    typealias Text = @convention(c) (Int32) -> UnsafePointer<CChar>?
    typealias Mapping = @convention(c) (Int32) -> UnsafeMutablePointer<CChar>?
    typealias Number = @convention(c) (Int32) -> UInt16
    guard let start = fn("SDL_Init", Init.self), let update = fn("SDL_JoystickUpdate", Void0.self),
          let count = fn("SDL_NumJoysticks", Count.self), let name = fn("SDL_JoystickNameForIndex", Text.self),
          let mapping = fn("SDL_GameControllerMappingForDeviceIndex", Mapping.self),
          let vendor = fn("SDL_JoystickGetDeviceVendor", Number.self), let product = fn("SDL_JoystickGetDeviceProduct", Number.self),
          start(0x200 | 0x2000) == 0 else { return [] }
    for _ in 0..<15 { update(); usleep(100_000) }
    for i in 0..<count() {
      out.append(["name": orNull(name(i).map { String(cString: $0) }), "vendor": String(format: "%04x", vendor(i)),
                  "product": String(format: "%04x", product(i)), "sdl2": orNull(guid(mapping(i))), "sdl2Index": Int(i)])
    }
  }
  // SDL closes each controller it opened, so it is left as it was found.
  quit()
  return out
}

// Each controller, its SDL 2 and SDL 3 readings joined by maker and product,
// in the order SDL 3 counts them.
func controllersReport() -> [[String: Any]] {
  let two = sdlRead(sdl2Paths, three: false), three = sdlRead(sdl3Paths, three: true)
  let key = { (c: [String: Any]) in "\(c["vendor"] ?? ""):\(c["product"] ?? "")" }
  var used = Set<Int>()
  var out = three.map { c -> [String: Any] in
    var c = c
    if let i = two.indices.first(where: { !used.contains($0) && key(two[$0]) == key(c) }) { used.insert(i); c["sdl2"] = two[i]["sdl2"]; c["sdl2Index"] = two[i]["sdl2Index"] }
    return c
  }
  out += two.indices.filter { !used.contains($0) }.map { two[$0] }
  return out
}

// The report read in a process of the helper's own, so SDL never stays
// loaded in the helper, and a stuck read is ended after ten seconds.
func controllersNow() -> [[String: Any]] {
  guard let exe = Bundle.main.executableURL else { return [] }
  let p = Process()
  p.executableURL = exe
  p.arguments = ["--controllers"]
  let pipe = Pipe()
  p.standardOutput = pipe
  p.standardError = FileHandle.nullDevice
  do { try p.run() } catch { return [] }
  let stop = DispatchWorkItem { if p.isRunning { p.terminate() } }
  DispatchQueue.global().asyncAfter(deadline: .now() + 10, execute: stop)
  let data = pipe.fileHandleForReading.readDataToEndOfFile()
  p.waitUntilExit()
  stop.cancel()
  return (try? JSONSerialization.jsonObject(with: data)) as? [[String: Any]] ?? []
}

// The report, or why there is none: the helper reads controllers through
// the SDL inside Ryujinx, DuckStation or xemu, so a Mac with none of them
// is told so, where an empty list says no controller is connected.
func controllersReply() -> Reply {
  guard (sdl2Paths + sdl3Paths).contains(where: exists) else {
    return .json(409, ["error": "Rux Emu Helper reads controllers through Ryujinx, DuckStation or xemu, and none of them is on this Mac. Install one in Status, then set up again."])
  }
  return .list(200, controllersNow())
}

// An emulator opened with no game, to change its buttons in its own window.
func openEmulator(_ body: Data) -> (Int, [String: Any]) {
  guard let req = try? JSONSerialization.jsonObject(with: body) as? [String: Any],
        let name = req["emulator"] as? String, let e = saver(name) else { return (400, ["error": "Send an emulator Emu knows."]) }
  guard let found = appOf(appsOf(e.rule)), let path = found["path"] as? String else { return (409, ["error": "\(name) is not installed."]) }
  let config = NSWorkspace.OpenConfiguration()
  config.activates = true
  NSWorkspace.shared.openApplication(at: URL(fileURLWithPath: expand(path)), configuration: config) { _, _ in }
  return (200, ["opened": name])
}

if CommandLine.arguments.contains("--controllers") {
  let data = (try? JSONSerialization.data(withJSONObject: controllersReport())) ?? Data("[]".utf8)
  FileHandle.standardOutput.write(data)
  exit(0)
}

let app = NSApplication.shared
let helper = Helper()
app.delegate = helper
app.setActivationPolicy(.accessory)
app.run()
