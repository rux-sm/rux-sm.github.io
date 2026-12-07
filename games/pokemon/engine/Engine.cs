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

    /// <summary>A boxed Pokémon's bytes. Empty for an empty slot.</summary>
    [JSExport]
    public static byte[] Read(int save, int box, int slot)
    {
        var pk = Saves[save].GetBoxSlotAtIndex(box, slot);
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
