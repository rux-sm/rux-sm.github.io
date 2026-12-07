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

    // A Pokémon arriving in a save is fitted to its trainer and added to
    // its Pokédex. The save's counters of trades and catches stay, because
    // a move from the bank is neither.
    private static readonly EntityImportSettings Arriving =
        EntityImportSettings.FromFlags(EntityImportFlags.All & ~EntityImportFlags.Records);

    // The games' own words in English, for a Pokémon's facts.
    private static readonly GameStrings Words = GameInfo.GetStrings("en");

    // A slot of a box, or of the party where the box is under zero.
    private static PKM At(SaveFile sav, int box, int slot) =>
        box < 0 ? sav.GetPartySlotAtIndex(slot) : sav.GetBoxSlotAtIndex(box, slot);

    // A Game Boy box is a list with no gaps.
    private static bool IsList(SaveFile sav) => sav is SAV1 or SAV2;

    private static int Held(SaveFile sav, int box)
    {
        var n = 0;
        while (n < sav.BoxSlotCount && sav.GetBoxSlotAtIndex(box, n).Species != 0) n++;
        return n;
    }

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
        w.WriteBoolean("list", IsList(sav));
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

    /// <summary>Empties a box slot. In a list the Pokémon after it move up.</summary>
    [JSExport]
    public static string Clear(int save, int box, int slot) => Json(w =>
    {
        var sav = Saves[save];
        if (sav.IsBoxSlotOverwriteProtected(box, slot)) { w.WriteString("error", "locked"); return; }
        if (IsList(sav))
        {
            var held = Held(sav, box);
            for (; slot < held - 1; slot++)
                sav.SetBoxSlotAtIndex(sav.GetBoxSlotAtIndex(box, slot + 1), box, slot, EntityImportSettings.Verbatim);
        }
        sav.SetBoxSlotAtIndex(sav.BlankPKM, box, slot, EntityImportSettings.Verbatim);
        w.WriteBoolean("ok", true);
    });

    /// <summary>What Put would do with these bytes, writing nothing.</summary>
    [JSExport]
    public static string Preview(int save, byte[] data, int context) => Json(w => Arrive(w, Saves[save], data, context, out _));

    /// <summary>
    /// Puts a Pokémon in a box slot, converted to the save's game by the
    /// games' own route, and says the slot it is in. The slot has to be
    /// empty. A list takes it at its end, whatever slot is asked.
    /// </summary>
    [JSExport]
    public static string Put(int save, int box, int slot, byte[] data, int context) => Json(w =>
    {
        var sav = Saves[save];
        if (sav.IsBoxSlotOverwriteProtected(box, slot)) { w.WriteString("error", "locked"); return; }
        if (IsList(sav)) slot = Held(sav, box);
        if (slot >= sav.BoxSlotCount) { w.WriteString("error", "full"); return; }
        if (sav.GetBoxSlotAtIndex(box, slot).Species != 0) { w.WriteString("error", "occupied"); return; }
        if (!Arrive(w, sav, data, context, out var pk)) return;
        sav.SetBoxSlotAtIndex(pk!, box, slot, Arriving);
        w.WriteNumber("slot", slot);
        w.WriteBoolean("ok", true);
    });

    /// <summary>
    /// Moves a Pokémon to an empty box slot of the same save, its bytes as
    /// they are, and says the slot it is in. A list takes it at its end and
    /// closes the gap it leaves.
    /// </summary>
    [JSExport]
    public static string Move(int save, int box, int slot, int toBox, int toSlot) => Json(w =>
    {
        var sav = Saves[save];
        if (sav.IsBoxSlotOverwriteProtected(box, slot) || sav.IsBoxSlotOverwriteProtected(toBox, toSlot)) { w.WriteString("error", "locked"); return; }
        var pk = sav.GetBoxSlotAtIndex(box, slot);
        if (pk.Species == 0) { w.WriteString("error", "empty"); return; }
        if (IsList(sav))
        {
            if (box != toBox && Held(sav, toBox) >= sav.BoxSlotCount) { w.WriteString("error", "full"); return; }
            var held = Held(sav, box);
            for (var n = slot; n < held - 1; n++)
                sav.SetBoxSlotAtIndex(sav.GetBoxSlotAtIndex(box, n + 1), box, n, EntityImportSettings.Verbatim);
            sav.SetBoxSlotAtIndex(sav.BlankPKM, box, held - 1, EntityImportSettings.Verbatim);
            toSlot = Held(sav, toBox);
        }
        else
        {
            if (sav.GetBoxSlotAtIndex(toBox, toSlot).Species != 0) { w.WriteString("error", "occupied"); return; }
            sav.SetBoxSlotAtIndex(sav.BlankPKM, box, slot, EntityImportSettings.Verbatim);
        }
        sav.SetBoxSlotAtIndex(pk, toBox, toSlot, EntityImportSettings.Verbatim);
        w.WriteNumber("slot", toSlot);
        w.WriteBoolean("ok", true);
    });

    /// <summary>Two Pokémon of one save's boxes change places, their bytes as they are.</summary>
    [JSExport]
    public static string Swap(int save, int box, int slot, int toBox, int toSlot) => Json(w =>
    {
        var sav = Saves[save];
        if (sav.IsBoxSlotOverwriteProtected(box, slot) || sav.IsBoxSlotOverwriteProtected(toBox, toSlot)) { w.WriteString("error", "locked"); return; }
        var a = sav.GetBoxSlotAtIndex(box, slot);
        var b = sav.GetBoxSlotAtIndex(toBox, toSlot);
        if (a.Species == 0 || b.Species == 0) { w.WriteString("error", "empty"); return; }
        sav.SetBoxSlotAtIndex(b, box, slot, EntityImportSettings.Verbatim);
        sav.SetBoxSlotAtIndex(a, toBox, toSlot, EntityImportSettings.Verbatim);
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
    // it to the save's. False, with the reason written, when it cannot go.
    private static bool Arrive(Utf8JsonWriter w, SaveFile sav, byte[] data, int context, out PKM? pk)
    {
        pk = EntityFormat.GetFromBytes(data.AsMemory(), (EntityContext)context);
        if (pk is null || pk.Species == 0) { w.WriteString("error", "unreadable"); return false; }
        var from = pk.Format;
        if (pk.GetType() != sav.PKMType)
        {
            pk = EntityConverter.ConvertToType(pk, sav.PKMType, out var result);
            if (pk is null || result != EntityConverterResult.Success)
            {
                w.WriteString("error", result.ToString());
                return false;
            }
        }
        if (pk.Species > sav.MaxSpeciesID) { w.WriteString("error", "IncompatibleSpecies"); return false; }
        w.WriteNumber("from", from);
        w.WritePropertyName("pokemon");
        Summary(w, pk, false);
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
