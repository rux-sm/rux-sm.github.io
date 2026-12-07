// SPDX-License-Identifier: GPL-3.0-or-later
//
// RuxPokemon — the calls the Pokémon page makes into PKHeX.Core.
//
// Each open save has a number. A Pokémon crosses to the page as the bytes
// PKHeX keeps for it, decrypted, with the context of the game it is from,
// which says how to read bytes whose length two formats share. Every
// answer that is not bytes is JSON.

using System;
using System.Buffers;
using System.Collections.Generic;
using System.Linq;
using System.Runtime.InteropServices.JavaScript;
using System.Text;
using System.Text.Json;
using PKHeX.Core;

[assembly: System.Runtime.Versioning.SupportedOSPlatform("browser")]

namespace RuxPokemon;

public static partial class Engine
{
    private static readonly Dictionary<int, SaveFile> Saves = [];
    private static int next = 1;

    // PKHeX is given AES and MD5 of the wrapper's own before any call, since
    // .NET in a browser has neither.
    static Engine()
    {
        RuntimeCryptographyProvider.Aes = new ManagedAes();
        RuntimeCryptographyProvider.Md5 = new ManagedMd5();
    }

    // A Pokémon arriving in a save is fitted to its trainer and added to
    // its Pokédex. The save's counters of trades and catches stay, because
    // a move from the bank is neither.
    private static readonly EntityImportSettings Arriving =
        EntityImportSettings.FromFlags(EntityImportFlags.All & ~EntityImportFlags.Records);

    // The games' own words in English, for a Pokémon's facts.
    private static readonly GameStrings Words = GameInfo.GetStrings("en");
    private static readonly GameDataSource Source = new(Words);

    // THE PARTY is a box under zero to every call: six places, a list with
    // no gaps, as every game keeps it.
    private const int PartySize = 6;

    // A slot of a box, or of the party.
    private static PKM At(SaveFile sav, int box, int slot) =>
        box < 0 ? sav.GetPartySlotAtIndex(slot) : sav.GetBoxSlotAtIndex(box, slot);

    // A Game Boy box is a list with no gaps, and so is every party.
    private static bool IsList(SaveFile sav, int box) => box < 0 || sav is SAV1 or SAV2;

    private static int Room(SaveFile sav, int box) => box < 0 ? PartySize : sav.BoxSlotCount;

    // How many a list holds, from its first slot.
    private static int Held(SaveFile sav, int box)
    {
        if (box < 0) return sav.PartyCount;
        var n = 0;
        while (n < sav.BoxSlotCount && sav.GetBoxSlotAtIndex(box, n).Species != 0) n++;
        return n;
    }

    // The party has no locked slots.
    private static bool Locked(SaveFile sav, int box, int slot) => box >= 0 && sav.IsBoxSlotOverwriteProtected(box, slot);

    // Puts a Pokémon in a slot. One crossing between the party and a box is
    // readied for its new place as the games do, its battle stats worked
    // out on the way in, and one staying in its kind of slot is written as
    // it is.
    private static void Set(SaveFile sav, PKM pk, int box, int slot, bool crossing)
    {
        var how = crossing ? EntityImportSettings.SlotTransition : EntityImportSettings.Verbatim;
        if (box < 0) sav.SetPartySlotAtIndex(pk, slot, how);
        else sav.SetBoxSlotAtIndex(pk, box, slot, how);
    }

    // Empties a slot. In a list the Pokémon after it move up, verbatim.
    private static void Take(SaveFile sav, int box, int slot)
    {
        if (box < 0) { sav.DeletePartySlot(slot); return; }
        if (IsList(sav, box))
        {
            var held = Held(sav, box);
            for (; slot < held - 1; slot++)
                sav.SetBoxSlotAtIndex(sav.GetBoxSlotAtIndex(box, slot + 1), box, slot, EntityImportSettings.Verbatim);
        }
        sav.SetBoxSlotAtIndex(sav.BlankPKM, box, slot, EntityImportSettings.Verbatim);
    }

    // True where a party slot would be left, or given one in its place,
    // so the party had no Pokémon that is not an egg, which no game allows.
    private static bool Strands(SaveFile sav, int box, int slot, PKM? coming) =>
        box < 0 && sav.IsPartyAllEggs(slot) && (coming is null || coming.Species == 0 || coming.IsEgg);

    public static void Main() { }

    /// <summary>Opens a save. Zero when PKHeX does not read the bytes as one.</summary>
    [JSExport]
    public static int Open(byte[] data, string name)
    {
        if (!SaveUtil.TryGetSaveFile(data.AsMemory(), out var sav, name))
            return 0;
        Saves[next] = sav;
        return next++;
    }

    /// <summary>
    /// Opens a new, empty save of a game, named as PKHeX names it, such as
    /// `B2` or `X`. Zero for a name it has not. PKHeX makes these to hold
    /// Pokémon in memory, and writes a whole file only for generation 5.
    /// </summary>
    [JSExport]
    public static int Blank(string game)
    {
        if (!Enum.TryParse<GameVersion>(game, out var version) || !version.IsValidSavedVersion())
            return 0;
        Saves[next] = BlankSaveFile.Get(version);
        return next++;
    }

    [JSExport]
    public static void Close(int save) => Saves.Remove(save);

    /// <summary>The game, its trainer and its boxes.</summary>
    [JSExport]
    public static string Info(int save) => Json(w =>
    {
        var sav = Saves[save];
        w.WriteString("game", sav.Version.ToString());
        w.WriteNumber("generation", sav.Generation);
        w.WriteNumber("context", (int)sav.Context);
        w.WriteString("trainer", sav.OT);
        w.WriteBoolean("checksums", sav.ChecksumsValid);
        w.WriteNumber("slots", sav.BoxSlotCount);
        w.WriteNumber("party", sav.PartyCount);
        w.WriteNumber("hours", sav.PlayedHours);
        w.WriteNumber("minutes", sav.PlayedMinutes);
        w.WriteNumber("box", sav.CurrentBox);
        w.WriteBoolean("list", IsList(sav, 0));
        w.WriteStartArray("boxes");
        for (var b = 0; b < sav.BoxCount; b++)
            w.WriteStringValue(sav is IBoxDetailNameRead names ? names.GetBoxName(b) : $"Box {b + 1}");
        w.WriteEndArray();
    });

    /// <summary>Every slot of a box, an empty one as null.</summary>
    [JSExport]
    public static string Box(int save, int box) => Json(w =>
    {
        var sav = Saves[save];
        w.WriteStartArray("slots");
        for (var s = 0; s < sav.BoxSlotCount; s++)
            Summary(w, sav.GetBoxSlotAtIndex(box, s), sav.IsBoxSlotOverwriteProtected(box, s));
        w.WriteEndArray();
    });

    [JSExport]
    public static string Party(int save) => Json(w =>
    {
        var sav = Saves[save];
        w.WriteStartArray("slots");
        for (var s = 0; s < sav.PartyCount; s++)
            Summary(w, sav.GetPartySlotAtIndex(s), false);
        w.WriteEndArray();
    });

    /// <summary>
    /// The facts of the Pokémon in a slot beyond its summary: its nature,
    /// ability, item, trainer, where it was met and its moves. The party's
    /// slots are those of a box under zero.
    /// </summary>
    [JSExport]
    public static string Detail(int save, int box, int slot) => Json(w =>
    {
        var pk = At(Saves[save], box, slot);
        if (pk.Species == 0) { w.WriteString("error", "empty"); return; }
        Facts(w, pk);
    });

    /// <summary>A Pokémon read from its bytes alone, as a bank keeps it: its summary and its facts.</summary>
    [JSExport]
    public static string Describe(byte[] data, int context) => Json(w =>
    {
        var pk = EntityFormat.GetFromBytes(data.AsMemory(), (EntityContext)context);
        if (pk is null || pk.Species == 0) { w.WriteString("error", "unreadable"); return; }
        w.WritePropertyName("pokemon");
        Summary(w, pk, false);
        w.WriteStartObject("facts");
        Facts(w, pk);
        w.WriteEndObject();
    });

    /// <summary>
    /// The bytes of the Pokémon in a slot, the party's slots those of a box
    /// under zero. Empty for an empty slot.
    /// </summary>
    [JSExport]
    public static byte[] Read(int save, int box, int slot)
    {
        var pk = At(Saves[save], box, slot);
        if (pk.Species == 0) return [];
        var bytes = new byte[pk.SIZE_PARTY];
        pk.WriteDecryptedDataParty(bytes);
        return bytes;
    }

    /// <summary>
    /// A Pokémon of a species as the save's game could give it, with the
    /// save's trainer, from PKHeX's list of the games' encounters: its bytes,
    /// as Read gives them, or empty where the game gives none.
    /// </summary>
    [JSExport]
    public static byte[] Make(int save, int species)
    {
        var sav = Saves[save];
        var blank = EntityBlank.GetBlank(sav);
        blank.Species = (ushort)species;
        foreach (var enc in EncounterMovesetGenerator.GenerateEncounters(blank, sav, ReadOnlyMemory<ushort>.Empty, sav.Version))
        {
            var pk = enc.ConvertToPKM(sav);
            if (pk.GetType() != sav.PKMType) pk = EntityConverter.ConvertToType(pk, sav.PKMType, out _);
            if (pk is null) continue;
            var bytes = new byte[pk.SIZE_PARTY];
            pk.WriteDecryptedDataParty(bytes);
            return bytes;
        }
        return [];
    }

    /// <summary>
    /// Empties a slot. In a list the Pokémon after it move up. The party's
    /// last Pokémon that is not an egg stays.
    /// </summary>
    [JSExport]
    public static string Clear(int save, int box, int slot) => Json(w =>
    {
        var sav = Saves[save];
        if (Locked(sav, box, slot)) { w.WriteString("error", "locked"); return; }
        if (At(sav, box, slot).Species == 0) { w.WriteString("error", "empty"); return; }
        if (Strands(sav, box, slot, null)) { w.WriteString("error", "last"); return; }
        Take(sav, box, slot);
        w.WriteBoolean("ok", true);
    });

    /// <summary>What Put would do with these bytes, writing nothing.</summary>
    [JSExport]
    public static string Preview(int save, byte[] data, int context) => Json(w => Arrive(w, Saves[save], data, context, out _));

    /// <summary>
    /// Puts a Pokémon in a slot, converted to the save's game by the
    /// games' own route, and says the slot it is in. The slot has to be
    /// empty. A list takes it at its end, whatever slot is asked.
    /// </summary>
    [JSExport]
    public static string Put(int save, int box, int slot, byte[] data, int context) => Json(w =>
    {
        var sav = Saves[save];
        if (Locked(sav, box, slot)) { w.WriteString("error", "locked"); return; }
        if (IsList(sav, box)) slot = Held(sav, box);
        if (slot >= Room(sav, box)) { w.WriteString("error", "full"); return; }
        if (At(sav, box, slot).Species != 0) { w.WriteString("error", "occupied"); return; }
        if (!Arrive(w, sav, data, context, out var pk)) return;
        if (box < 0) sav.SetPartySlotAtIndex(pk!, slot, Arriving);
        else sav.SetBoxSlotAtIndex(pk!, box, slot, Arriving);
        w.WriteNumber("slot", slot);
        w.WriteBoolean("ok", true);
    });

    /// <summary>
    /// Puts a Pokémon in a slot in place of the one there, converted as Put
    /// converts it. The bytes of the one it replaces are read first, with Read.
    /// </summary>
    [JSExport]
    public static string Replace(int save, int box, int slot, byte[] data, int context) => Json(w =>
    {
        var sav = Saves[save];
        if (Locked(sav, box, slot)) { w.WriteString("error", "locked"); return; }
        if (At(sav, box, slot).Species == 0) { w.WriteString("error", "empty"); return; }
        if (Convert(sav, data, context, out var pk) is { } why) { w.WriteString("error", why); return; }
        if (Strands(sav, box, slot, pk)) { w.WriteString("error", "last"); return; }
        if (box < 0) sav.SetPartySlotAtIndex(pk!, slot, Arriving);
        else sav.SetBoxSlotAtIndex(pk!, box, slot, Arriving);
        w.WriteNumber("slot", slot);
        w.WriteBoolean("ok", true);
    });

    /// <summary>
    /// Moves a Pokémon to an empty slot of the same save and says the slot
    /// it is in: as its bytes are inside the boxes or inside the party, and
    /// readied as the games ready one between them. A list takes it at its
    /// end and closes the gap it leaves.
    /// </summary>
    [JSExport]
    public static string Move(int save, int box, int slot, int toBox, int toSlot) => Json(w =>
    {
        var sav = Saves[save];
        if (Locked(sav, box, slot) || Locked(sav, toBox, toSlot)) { w.WriteString("error", "locked"); return; }
        var pk = At(sav, box, slot);
        if (pk.Species == 0) { w.WriteString("error", "empty"); return; }
        if (box < 0 && toBox < 0)
        {
            var end = Math.Min(toSlot, sav.PartyCount - 1);
            sav.MovePartySlot(slot, end);
            w.WriteNumber("slot", end);
            w.WriteBoolean("ok", true);
            return;
        }
        if (Strands(sav, box, slot, null)) { w.WriteString("error", "last"); return; }
        if (IsList(sav, toBox))
        {
            if (box != toBox && Held(sav, toBox) >= Room(sav, toBox)) { w.WriteString("error", "full"); return; }
        }
        else if (At(sav, toBox, toSlot).Species != 0) { w.WriteString("error", "occupied"); return; }
        Take(sav, box, slot);
        if (IsList(sav, toBox)) toSlot = Held(sav, toBox);
        Set(sav, pk, toBox, toSlot, (box < 0) != (toBox < 0));
        w.WriteNumber("slot", toSlot);
        w.WriteBoolean("ok", true);
    });

    /// <summary>
    /// Two Pokémon of one save change places, as Move moves each, and the
    /// party keeps a Pokémon that is not an egg.
    /// </summary>
    [JSExport]
    public static string Swap(int save, int box, int slot, int toBox, int toSlot) => Json(w =>
    {
        var sav = Saves[save];
        if (Locked(sav, box, slot) || Locked(sav, toBox, toSlot)) { w.WriteString("error", "locked"); return; }
        var a = At(sav, box, slot);
        var b = At(sav, toBox, toSlot);
        if (a.Species == 0 || b.Species == 0) { w.WriteString("error", "empty"); return; }
        if (box < 0 && toBox < 0) { sav.SwapPartySlots(slot, toSlot); w.WriteBoolean("ok", true); return; }
        if (Strands(sav, box, slot, b) || Strands(sav, toBox, toSlot, a)) { w.WriteString("error", "last"); return; }
        var crossing = (box < 0) != (toBox < 0);
        Set(sav, b, box, slot, crossing);
        Set(sav, a, toBox, toSlot, crossing);
        w.WriteBoolean("ok", true);
    });

    /// <summary>
    /// Names a box, as far as the game's own length allows, and says the
    /// name it keeps. A game whose boxes have no names of their own says so.
    /// </summary>
    [JSExport]
    public static string Name(int save, int box, string name) => Json(w =>
    {
        if (Saves[save] is not IBoxDetailName names) { w.WriteString("error", "unnamed"); return; }
        names.SetBoxName(box, name);
        w.WriteString("name", names.GetBoxName(box));
    });

    // THE EDITOR. Lists gives the choices a save's game has, once; Editable
    // a Pokémon's values with the abilities its species has and the moves
    // it can learn; Edit sets any of them. An edit the games would not
    // accept is made all the same, and the Pokémon's legality says so.

    /// <summary>The natures, items a Pokémon holds and moves the save's game has, each `{ id, name }`.</summary>
    [JSExport]
    public static string Lists(int save) => Json(w =>
    {
        var sav = Saves[save];
        var lists = new FilteredGameDataSource(sav, Source);
        void List(string name, IEnumerable<ComboItem> items)
        {
            w.WriteStartArray(name);
            foreach (var c in items)
            {
                w.WriteStartObject();
                w.WriteNumber("id", c.Value);
                w.WriteString("name", c.Text);
                w.WriteEndObject();
            }
            w.WriteEndArray();
        }
        if (sav.Generation >= 3) List("natures", lists.Natures);
        if (sav.Generation >= 2) List("items", lists.Items);
        List("moves", lists.Moves);
    });

    /// <summary>
    /// The values of the Pokémon in a slot that the editor changes: its
    /// nickname, level, nature, ability, item, moves, shininess, and each
    /// stat's value, IV and EV, with the most each holds; the abilities its
    /// species has, and the moves it can learn.
    /// </summary>
    [JSExport]
    public static string Editable(int save, int box, int slot) => Json(w =>
    {
        var sav = Saves[save];
        var pk = At(sav, box, slot);
        if (pk.Species == 0) { w.WriteString("error", "empty"); return; }
        w.WriteString("nickname", pk.IsNicknamed ? pk.Nickname : "");
        w.WriteString("species", SpeciesName.GetSpeciesName(pk.Species, (int)LanguageID.English));
        w.WriteNumber("level", pk.CurrentLevel);
        w.WriteBoolean("egg", pk.IsEgg);
        if (pk.Format >= 2) w.WriteBoolean("shiny", pk.IsShiny);
        if (pk.Format >= 2) w.WriteNumber("item", pk.HeldItem);
        if (pk.Format >= 3)
        {
            // From generation 8 a mint sets the nature its stats follow, apart from the one it was born with.
            w.WriteNumber("nature", (int)(pk.Format >= 8 ? pk.StatAlignment : pk.Nature));
            // An ability is chosen by its place among the species' own: first, second or hidden.
            w.WriteNumber("ability", pk.AbilityNumber >> 1);
            w.WriteStartArray("abilities");
            var personal = pk.PersonalInfo;
            for (var i = 0; i < personal.AbilityCount; i++)
            {
                w.WriteStartObject();
                w.WriteNumber("id", i);
                w.WriteString("name", Words.Ability[personal.GetAbilityAtIndex(i)] + (i == 2 ? " (hidden)" : ""));
                w.WriteEndObject();
            }
            w.WriteEndArray();
        }
        Span<ushort> moves = stackalloc ushort[4];
        pk.GetMoves(moves);
        w.WriteStartArray("moves");
        foreach (var m in moves) w.WriteNumberValue(m);
        w.WriteEndArray();
        var la = new LegalityAnalysis(pk);
        var learn = LearnPossible.Get(pk, la.EncounterOriginal, la.Info.EvoChainsAllGens, MoveSourceType.All);
        w.WriteStartArray("learns");
        for (var m = 1; m < learn.Length; m++) if (learn[m]) w.WriteNumberValue(m);
        w.WriteEndArray();

        // The stats in PKHeX's order; a Game Boy Pokémon has one Special, and its HP's IV follows from the others.
        var gb = pk.Format <= 2;
        string[] names = gb ? ["HP", "Attack", "Defense", "Speed", "Special"] : ["HP", "Attack", "Defense", "Speed", "Sp. Atk", "Sp. Def"];
        Span<int> ivs = stackalloc int[6];
        Span<int> evs = stackalloc int[6];
        pk.GetIVs(ivs);
        pk.GetEVs(evs);
        var values = pk.GetStats(pk.PersonalInfo);
        w.WriteStartArray("stats");
        for (var i = 0; i < names.Length; i++)
        {
            w.WriteStartObject();
            w.WriteString("name", names[i]);
            w.WriteNumber("value", values[i]);
            w.WriteNumber("iv", ivs[i]);
            w.WriteNumber("ev", evs[i]);
            w.WriteNumber("maxIv", pk.MaxIV);
            w.WriteNumber("maxEv", pk.MaxEV);
            if (gb && i == 0) w.WriteBoolean("ivFixed", true);
            w.WriteEndObject();
        }
        w.WriteEndArray();
        if (!gb) w.WriteNumber("evTotal", 510);
    });

    /// <summary>
    /// Sets the values given, as Editable names them, on the Pokémon in a
    /// slot, and says its summary. An empty nickname gives back the
    /// species' name; a stat is `{ index, iv, ev }`, either left out to keep it.
    /// </summary>
    [JSExport]
    public static string Edit(int save, int box, int slot, string changes) => Json(w =>
    {
        var sav = Saves[save];
        if (Locked(sav, box, slot)) { w.WriteString("error", "locked"); return; }
        var pk = At(sav, box, slot);
        if (pk.Species == 0) { w.WriteString("error", "empty"); return; }
        using var doc = JsonDocument.Parse(changes);
        var c = doc.RootElement;
        if (c.TryGetProperty("level", out var level)) pk.CurrentLevel = (byte)Math.Clamp(level.GetInt32(), 1, 100);
        if (c.TryGetProperty("nature", out var nature) && pk.Format >= 3) pk.SetNature((Nature)nature.GetInt32());
        if (c.TryGetProperty("ability", out var ability) && pk.Format >= 3) pk.SetAbilityIndex(ability.GetInt32());
        if (c.TryGetProperty("item", out var item) && pk.Format >= 2) pk.ApplyHeldItem(item.GetInt32(), pk.Context);
        if (c.TryGetProperty("moves", out var list))
        {
            Span<ushort> moves = stackalloc ushort[4];
            var n = 0;
            foreach (var m in list.EnumerateArray()) if (n < 4 && m.GetInt32() is > 0 and var id && id <= pk.MaxMoveID) moves[n++] = (ushort)id;
            pk.SetMoves(moves, true);
            pk.HealPP();
        }
        if (c.TryGetProperty("stats", out var stats))
        {
            foreach (var s in stats.EnumerateArray())
            {
                var i = s.GetProperty("index").GetInt32();
                if (s.TryGetProperty("iv", out var iv)) pk.SetIV(i, iv.GetInt32());
                if (s.TryGetProperty("ev", out var ev)) pk.SetEV(i, ev.GetInt32());
            }
        }
        // Shininess last: in the older games it comes from the same number as the nature.
        if (c.TryGetProperty("shiny", out var shiny) && pk.Format >= 2) pk.SetIsShiny(shiny.GetBoolean());
        if (c.TryGetProperty("nickname", out var nick))
        {
            var name = nick.GetString() ?? "";
            if (name.Length == 0) pk.ClearNickname();
            else pk.SetNickname(name);
        }
        if (box < 0 || pk.PartyStatsPresent) pk.ResetPartyStats();
        pk.RefreshChecksum();
        if (box < 0) sav.SetPartySlotAtIndex(pk, slot, EntityImportSettings.Verbatim);
        else sav.SetBoxSlotAtIndex(pk, box, slot, EntityImportSettings.Verbatim);
        w.WritePropertyName("pokemon");
        Summary(w, At(sav, box, slot), false);
    });

    // THE BAG: its pockets as the game keeps them, each with the items it
    // holds and the items it can, and the trainer's money.

    /// <summary>
    /// The save's bag: `money` and its most, and each pocket's `type`, the
    /// most of one item it holds, its items `{ id, name, count }`, and the
    /// items it can hold, `{ id, name }`, by name.
    /// </summary>
    [JSExport]
    public static string Bag(int save) => Json(w =>
    {
        var sav = Saves[save];
        w.WriteNumber("money", sav.Money);
        w.WriteNumber("maxMoney", sav.MaxMoney);
        var bag = sav.Inventory;
        var names = Words.GetItemStrings(sav.Context, sav.Version);
        string NameOf(int id) => id < names.Length && names[id].Length > 0 ? names[id] : $"Item {id}";
        w.WriteStartArray("pockets");
        foreach (var pouch in bag.Pouches)
        {
            w.WriteStartObject();
            w.WriteString("type", pouch.Type.ToString());
            w.WriteNumber("max", pouch.MaxCount);
            w.WriteNumber("room", pouch.Items.Length);
            w.WriteStartArray("items");
            foreach (var it in pouch.Items)
            {
                if (it.Index == 0 || it.Count == 0) continue;
                w.WriteStartObject();
                w.WriteNumber("id", it.Index);
                w.WriteString("name", NameOf(it.Index));
                w.WriteNumber("count", it.Count);
                w.WriteEndObject();
            }
            w.WriteEndArray();
            w.WriteStartArray("can");
            foreach (var id in pouch.GetAllItems().ToArray().Where(id => id != 0).OrderBy(id => NameOf(id), StringComparer.Ordinal))
            {
                w.WriteStartObject();
                w.WriteNumber("id", id);
                w.WriteString("name", NameOf(id));
                w.WriteEndObject();
            }
            w.WriteEndArray();
            w.WriteEndObject();
        }
        w.WriteEndArray();
    });

    /// <summary>
    /// Sets the bag as Bag gives it: `money`, and `pockets`, each a `type`
    /// with its `items` in order. A pocket left out stays as it is. A count
    /// is kept to what its pocket holds; an item a pocket cannot hold, or
    /// more items than it has room for, changes nothing and says which.
    /// </summary>
    [JSExport]
    public static string SetBag(int save, string json) => Json(w =>
    {
        var sav = Saves[save];
        using var doc = JsonDocument.Parse(json);
        var c = doc.RootElement;
        var bag = sav.Inventory;
        if (c.TryGetProperty("pockets", out var pockets))
        {
            foreach (var p in pockets.EnumerateArray())
            {
                var type = p.GetProperty("type").GetString();
                var pouch = bag.Pouches.FirstOrDefault(x => x.Type.ToString() == type);
                if (pouch is null) { w.WriteString("error", $"pocket {type}"); return; }
                var items = p.GetProperty("items").EnumerateArray().Select(x => (id: x.GetProperty("id").GetInt32(), count: x.GetProperty("count").GetInt32())).Where(x => x.id > 0 && x.count > 0).ToList();
                if (items.Count > pouch.Items.Length) { w.WriteString("error", "room"); w.WriteString("pocket", type); return; }
                if (items.FirstOrDefault(x => !pouch.CanContain((ushort)x.id)) is { id: > 0 } no) { w.WriteString("error", "pocket"); w.WriteNumber("item", no.id); return; }
                pouch.RemoveAll();
                for (var i = 0; i < items.Count; i++)
                {
                    pouch.Items[i].Index = items[i].id;
                    pouch.Items[i].Count = bag.Clamp(pouch.Type, items[i].id, items[i].count);
                }
            }
        }
        bag.CopyTo(sav);
        if (c.TryGetProperty("money", out var money)) sav.Money = (uint)Math.Clamp(money.GetInt64(), 0, sav.MaxMoney);
        w.WriteBoolean("ok", true);
    });

    /// <summary>The whole save as its file.</summary>
    [JSExport]
    public static byte[] Write(int save) => Saves[save].Write().ToArray();

    // Reads the bytes as a Pokémon of the game they came from and converts
    // it to the save's. The reason it cannot go, or null.
    private static string? Convert(SaveFile sav, byte[] data, int context, out PKM? pk)
    {
        pk = EntityFormat.GetFromBytes(data.AsMemory(), (EntityContext)context);
        if (pk is null || pk.Species == 0) return "unreadable";
        if (pk.GetType() != sav.PKMType)
        {
            pk = EntityConverter.ConvertToType(pk, sav.PKMType, out var result);
            if (pk is null || result != EntityConverterResult.Success) return result.ToString();
        }
        return pk.Species > sav.MaxSpeciesID ? "IncompatibleSpecies" : null;
    }

    // Convert, with the generation it came from and what it arrives as
    // written. False, with the reason written, when it cannot go.
    private static bool Arrive(Utf8JsonWriter w, SaveFile sav, byte[] data, int context, out PKM? pk)
    {
        var from = EntityFormat.GetFromBytes(data.AsMemory(), (EntityContext)context)?.Format ?? 0;
        if (Convert(sav, data, context, out pk) is { } why) { w.WriteString("error", why); return false; }
        w.WriteNumber("from", from);
        w.WritePropertyName("pokemon");
        Summary(w, pk!, false);
        return true;
    }

    private static void Summary(Utf8JsonWriter w, PKM pk, bool locked)
    {
        if (pk.Species == 0) { w.WriteNullValue(); return; }
        var la = new LegalityAnalysis(pk);
        w.WriteStartObject();
        w.WriteNumber("species", pk.Species);
        w.WriteNumber("form", pk.Form);
        w.WriteString("name", SpeciesName.GetSpeciesName(pk.Species, (int)LanguageID.English));
        w.WriteString("nickname", pk.Nickname);
        w.WriteNumber("level", pk.CurrentLevel);
        w.WriteBoolean("egg", pk.IsEgg);
        w.WriteBoolean("shiny", pk.IsShiny);
        w.WriteNumber("format", pk.Format);
        w.WriteBoolean("legal", la.Valid);
        if (!la.Valid) w.WriteString("why", la.Report());
        if (locked) w.WriteBoolean("locked", true);
        w.WriteEndObject();
    }

    // A fact is written only where the Pokémon's game has it: no nature or
    // ability before generation 3, no item before generation 2, and no game
    // it is from before generation 3, since a Game Boy Pokémon records none.
    private static void Facts(Utf8JsonWriter w, PKM pk)
    {
        static string? In(IReadOnlyList<string> list, int at) => at > 0 && at < list.Count && list[at].Length > 0 ? list[at] : null;
        if (pk.Format >= 3)
        {
            w.WriteString("nature", Words.Natures[(int)pk.Nature % Words.Natures.Count]);
            if (In(Words.Ability, pk.Ability) is { } ability) w.WriteString("ability", ability);
        }
        if (pk.Format >= 2 && In(Words.GetItemStrings(pk.Context, pk.Version), pk.HeldItem) is { } item) w.WriteString("item", item);
        w.WriteNumber("gender", pk.Gender);
        w.WriteString("trainer", pk.OriginalTrainerName);
        w.WriteNumber("id", pk.DisplayTID);
        var met = Words.GetLocationName(false, pk.MetLocation, pk.Format, pk.Generation, pk.Version);
        if (met.Length > 0) w.WriteString("met", met);
        if (pk.MetLevel > 0) w.WriteNumber("metLevel", pk.MetLevel);
        if (pk.Format >= 3) w.WriteString("from", GameInfo.GetVersionName(pk.Version));
        Span<ushort> moves = stackalloc ushort[4];
        pk.GetMoves(moves);
        w.WriteStartArray("moves");
        foreach (var move in moves)
            if (In(Words.Move, move) is { } name) w.WriteStringValue(name);
        w.WriteEndArray();
    }

    private static string Json(Action<Utf8JsonWriter> write)
    {
        var buffer = new ArrayBufferWriter<byte>();
        using (var w = new Utf8JsonWriter(buffer))
        {
            w.WriteStartObject();
            try { write(w); }
            catch (Exception e)
            {
                buffer.Clear();
                using var failed = new Utf8JsonWriter(buffer);
                failed.WriteStartObject();
                failed.WriteString("error", e.GetType().Name + ": " + e.Message);
                failed.WriteEndObject();
                failed.Flush();
                return Encoding.UTF8.GetString(buffer.WrittenSpan);
            }
            w.WriteEndObject();
        }
        return Encoding.UTF8.GetString(buffer.WrittenSpan);
    }
}
