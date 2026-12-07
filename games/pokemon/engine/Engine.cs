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
