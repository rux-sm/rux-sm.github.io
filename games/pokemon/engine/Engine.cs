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

    // THE PARTY is box -1 to every call: six places, a list with no gaps,
    // as every game keeps it. THE DAYCARE is box -2: the save's first
    // daycare, its slots kept apart, in a game that has one.
    private const int PartyBox = -1;
    private const int DaycareBox = -2;
    private const int PartySize = 6;

    // A slot of a box, the party or the daycare.
    private static PKM At(SaveFile sav, int box, int slot) => box switch
    {
        PartyBox => sav.GetPartySlotAtIndex(slot),
        DaycareBox => InDaycare(sav, slot) ?? sav.BlankPKM,
        _ => sav.GetBoxSlotAtIndex(box, slot),
    };

    // A Game Boy box is a list with no gaps, and so is every party.
    private static bool IsList(SaveFile sav, int box) => box == PartyBox || (box >= 0 && sav is SAV1 or SAV2);

    private static int Room(SaveFile sav, int box) => box switch
    {
        PartyBox => PartySize,
        DaycareBox => DaycareOf(sav)?.DaycareSlotCount ?? 0,
        _ => sav.BoxSlotCount,
    };

    // How many a list holds, from its first slot.
    private static int Held(SaveFile sav, int box)
    {
        if (box == PartyBox) return sav.PartyCount;
        var n = 0;
        while (n < sav.BoxSlotCount && sav.GetBoxSlotAtIndex(box, n).Species != 0) n++;
        return n;
    }

    // The party has no locked slots.
    private static bool Locked(SaveFile sav, int box, int slot) => box >= 0 && sav.IsBoxSlotOverwriteProtected(box, slot);

    // Puts a Pokémon in a slot. One crossing into or out of the party is
    // readied for its new place as the games do, its battle stats worked
    // out on the way in, and one staying in its kind of slot is written as
    // it is.
    private static void Set(SaveFile sav, PKM pk, int box, int slot, bool crossing) =>
        Write(sav, pk, box, slot, crossing ? EntityImportSettings.SlotTransition : EntityImportSettings.Verbatim);

    private static bool Crossing(int box, int toBox) => (box == PartyBox) != (toBox == PartyBox);

    // Writes a Pokémon to a slot of a box, the party or the daycare.
    private static void Write(SaveFile sav, PKM pk, int box, int slot, EntityImportSettings how)
    {
        if (box == PartyBox) sav.SetPartySlotAtIndex(pk, slot, how);
        else if (box == DaycareBox) ToDaycare(sav, pk, slot, how);
        else sav.SetBoxSlotAtIndex(pk, box, slot, how);
    }

    // THE DAYCARE: the save's first, Omega Ruby's and Alpha Sapphire's
    // first of two, or none.
    private static IDaycareStorage? DaycareOf(SaveFile sav) => sav switch
    {
        IDaycareMulti multi => multi[0],
        IDaycareStorage one => one,
        _ => null,
    };

    // A daycare slot keeps its Pokémon as a box does, from generation 3
    // with the box's encryption and in generation 3 with its mail and
    // experience after it, but in generation 5 as the party does.
    private static bool PartyFormed(SaveFile sav, int length) => length == sav.SIZE_PARTY && sav.SIZE_PARTY != sav.SIZE_STORED;

    // The Pokémon in a daycare slot, or null for an empty one.
    private static PKM? InDaycare(SaveFile sav, int slot) =>
        DaycareOf(sav) is { } daycare && slot < daycare.DaycareSlotCount ? InDaycare(sav, daycare, slot) : null;

    private static PKM? InDaycare(SaveFile sav, IDaycareStorage daycare, int slot)
    {
        if (!daycare.IsDaycareOccupied(slot)) return null;
        var data = daycare.GetDaycareSlot(slot).Span;
        var pk = PartyFormed(sav, data.Length) ? sav.GetPartySlot(data) : sav.GetStoredSlot(data[..sav.SIZE_STORED]);
        return pk.Species == 0 ? null : pk;
    }

    // Puts a Pokémon in a daycare slot, or empties it for none. One put in
    // starts with no experience gained there, as the games start it.
    private static void ToDaycare(SaveFile sav, PKM pk, int slot, EntityImportSettings how)
    {
        var daycare = DaycareOf(sav)!;
        var data = daycare.GetDaycareSlot(slot).Span;
        data.Clear();
        if (daycare is IDaycareExperience gained) gained.SetDaycareEXP(slot, 0);
        if (pk.Species == 0) { daycare.SetDaycareOccupied(slot, false); return; }
        if (PartyFormed(sav, data.Length)) sav.SetPartySlot(pk, data, how);
        else if (sav.Generation <= 2) sav.SetSlotFormatStored(pk, data, how);
        else pk.WriteEncryptedDataStored(data[..sav.SIZE_STORED]);
        daycare.SetDaycareOccupied(slot, true);
    }

    // Empties a slot. In a list the Pokémon after it move up, verbatim.
    private static void Take(SaveFile sav, int box, int slot)
    {
        if (box == PartyBox) { sav.DeletePartySlot(slot); return; }
        if (box == DaycareBox) { ToDaycare(sav, sav.BlankPKM, slot, EntityImportSettings.Verbatim); return; }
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
        box == PartyBox && sav.IsPartyAllEggs(slot) && (coming is null || coming.Species == 0 || coming.IsEgg);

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

    /// <summary>
    /// Where a game gives a species, from PKHeX's own encounter lists: each
    /// way once, with its `kind` (`wild`, `met` for one the game sets in
    /// place or hands over, `trade` for one traded for in the game, `egg`,
    /// or `event` for a gift from outside the game), the `species` it is
    /// found as, which is an earlier one where it evolves into this, its
    /// `place` where the game names one, and its levels. The game is named
    /// as PKHeX names it, such as `RD` or `X`, because a Game Boy save does
    /// not say which of its pair it is; one it has not is `{ error }`.
    /// </summary>
    [JSExport]
    public static string Found(string game, int species) => Json(w =>
    {
        if (!Enum.TryParse<GameVersion>(game, out var version) || !version.IsValidSavedVersion())
        { w.WriteString("error", "game"); return; }
        var sav = Template(version);
        var pk = sav.BlankPKM;
        pk.Species = (ushort)species;
        var ways = new Dictionary<(string Kind, ushort Species, string Place), (byte Min, byte Max)>();
        try
        {
            // PKHeX's search is limited to one of its own kinds at a time,
            // which is how each way found knows its kind.
            foreach (var (group, kind) in Kinds)
            {
                EncounterMovesetGenerator.PriorityList = [group];
                foreach (var e in EncounterMovesetGenerator.GenerateEncounters(pk, new ushort[4], version))
                {
                    // PKHeX lists every game a Pokémon could have come from;
                    // only this game's own, or those of its group, are its ways.
                    if (e.Version != version && !e.Version.Contains(version)) continue;
                    var place = kind == "egg" ? "" : Words.GetLocationName(false, e.Location, sav.Generation, e.Generation, e.Version);
                    if (e.Location == 0 || place.StartsWith('(')) place = "";
                    var key = (kind, e.Species, place);
                    ways[key] = ways.TryGetValue(key, out var was)
                        ? ((byte)Math.Min(was.Min, e.LevelMin), (byte)Math.Max(was.Max, e.LevelMax))
                        : (e.LevelMin, e.LevelMax);
                }
            }
        }
        finally { EncounterMovesetGenerator.ResetFilters(); }
        w.WriteStartArray("found");
        foreach (var ((kind, from, place), (min, max)) in ways)
        {
            w.WriteStartObject();
            w.WriteString("kind", kind);
            w.WriteNumber("species", from);
            w.WriteString("name", SpeciesName.GetSpeciesName(from, (int)LanguageID.English));
            if (place.Length > 0) w.WriteString("place", place);
            w.WriteNumber("min", min);
            w.WriteNumber("max", max);
            w.WriteEndObject();
        }
        w.WriteEndArray();
    });

    /// <summary>
    /// A living dex's slots, in National Pokédex order: a slot for each
    /// species of the generation, and with `forms` one for each form its
    /// Pokémon can hold, but not one that lasts only a battle; with
    /// `genders` one for each gender of a species that comes in both; with
    /// `final` only for one that evolves no further in that generation. Each
    /// slot has its `species` and `name`, and its `form` and `gender` (0 male,
    /// 1 female) where it asks for one, with the form's `label`. A generation
    /// the engine does not read is `{ error }`.
    /// </summary>
    [JSExport]
    public static string LivingDex(int generation, bool forms, bool genders, bool final) => Json(w =>
    {
        if (Living(generation, forms, genders, final) is not { } slots) { w.WriteString("error", "generation"); return; }
        w.WriteStartArray("slots");
        foreach (var x in slots)
        {
            w.WriteStartObject();
            w.WriteNumber("species", x.Species);
            w.WriteString("name", SpeciesName.GetSpeciesName(x.Species, (int)LanguageID.English));
            if (x.Form is { } form) { w.WriteNumber("form", form); w.WriteString("label", x.Label); }
            if (x.Gender is { } gender) w.WriteNumber("gender", gender);
            w.WriteEndObject();
        }
        w.WriteEndArray();
    });

    /// <summary>
    /// The slot of a living dex a Pokémon's bytes take, the first that asks
    /// for its species and, where they are asked, its form and gender; or
    /// `{ error }`: `generation` where it is not in one of that generation's
    /// games, `none` where the dex has no slot for it.
    /// </summary>
    [JSExport]
    public static string LivingSlot(int generation, bool forms, bool genders, bool final, byte[] data, int context) => Json(w =>
    {
        if (Living(generation, forms, genders, final) is not { } slots) { w.WriteString("error", "generation"); return; }
        var pk = EntityFormat.GetFromBytes(data.AsMemory(), (EntityContext)context);
        if (pk is null || pk.Species == 0) { w.WriteString("error", "unreadable"); return; }
        if (pk.Context != Template(DexGames[generation - 1]).Context) { w.WriteString("error", "generation"); return; }
        for (var i = 0; i < slots.Count; i++)
        {
            var x = slots[i];
            if (x.Species != pk.Species || (x.Form is { } f && f != pk.Form) || (x.Gender is { } g && g != pk.Gender)) continue;
            w.WriteNumber("slot", i);
            return;
        }
        w.WriteString("error", "none");
    });

    // The game whose Pokémon stand for each generation's, the newest the page
    // reads of it, since a generation's later games add species and forms.
    private static readonly GameVersion[] DexGames =
        [GameVersion.RD, GameVersion.C, GameVersion.E, GameVersion.HG, GameVersion.B2, GameVersion.OR];

    private readonly record struct DexSlot(ushort Species, byte? Form, byte? Gender, string Label);
    private static readonly Dictionary<(int, bool, bool, bool), List<DexSlot>> Dexes = [];

    private static List<DexSlot>? Living(int generation, bool forms, bool genders, bool final)
    {
        if (generation < 1 || generation > DexGames.Length) return null;
        var key = (generation, forms, genders, final);
        if (Dexes.TryGetValue(key, out var made)) return made;
        var sav = Template(DexGames[generation - 1]);
        var max = sav.MaxSpeciesID;
        var personal = sav.Personal;
        var evolves = EvolutionTree.GetEvolutionTree(sav.Context).Forward;
        // A blank Pokémon of the generation, which keeps a form only where
        // its own bytes can hold it: Gen 3 keeps Unown's letter but not
        // Deoxys's form, which is the game's it is in.
        var blank = sav.BlankPKM;
        // No Pokémon has a gender before generation 2.
        var gendered = generation >= 2;
        var slots = new List<DexSlot>();
        for (ushort s = 1; s <= max; s++)
        {
            var labels = FormConverter.GetFormList(s, Words.Types, Words.forms, GameInfo.GenderSymbolASCII, sav.Context);
            // A species whose forms are its genders, which PKHeX names by the
            // gender signs, such as Meowstic: either switch gives each its slot.
            if (labels.Length == 2 && labels[0] == GameInfo.GenderSymbolASCII[0] && labels[1] == GameInfo.GenderSymbolASCII[1])
            {
                if (final && Evolves(s, 0)) continue;
                if (forms || genders) { slots.Add(new(s, 0, 0, labels[0])); slots.Add(new(s, 1, 1, labels[1])); }
                else slots.Add(new(s, null, null, ""));
                continue;
            }
            var held = new List<byte>();
            if (forms)
            {
                blank.Species = s;
                for (byte f = 0; f < Math.Max(1, labels.Length); f++)
                {
                    blank.Form = f;
                    if (blank.Form == f && !FormInfo.IsBattleOnlyForm(s, f, (byte)generation)) held.Add(f);
                }
            }
            else held.Add(0);
            foreach (var f in held)
            {
                if (final && Evolves(s, f)) continue;
                byte? form = forms ? f : null;
                var label = forms && f < labels.Length ? labels[f] : "";
                if (genders && gendered && personal.GetFormEntry(s, f).IsDualGender)
                {
                    slots.Add(new(s, form, 0, label));
                    slots.Add(new(s, form, 1, label));
                }
                else slots.Add(new(s, form, null, label));
            }
        }
        return Dexes[key] = slots;

        // Whether a species evolves into one the generation has.
        bool Evolves(ushort s, byte f) => evolves.GetEvolutions(s, f).Any(e => e.Species <= max);
    }

    // An empty save of each game asked about, kept for its Pokémon blank,
    // personal table and species, and made only when first asked for.
    private static readonly Dictionary<GameVersion, SaveFile> Templates = [];
    private static SaveFile Template(GameVersion version) =>
        Templates.TryGetValue(version, out var sav) ? sav : Templates[version] = BlankSaveFile.Get(version);

    // PKHeX's kinds of encounter, in the order a way is listed, each with
    // the word the page reads.
    private static readonly (EncounterTypeGroup Group, string Kind)[] Kinds =
    [
        (EncounterTypeGroup.Slot, "wild"),
        (EncounterTypeGroup.Static, "met"),
        (EncounterTypeGroup.Trade, "trade"),
        (EncounterTypeGroup.Egg, "egg"),
        (EncounterTypeGroup.Mystery, "event"),
    ];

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
        if (TradeCount(sav) is { } trades) w.WriteNumber("trades", trades);
        w.WriteBoolean("list", IsList(sav, 0));
        w.WriteBoolean("named", sav is IBoxDetailName);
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
    /// The save's daycares, each its slots, a Pokémon as its summary with its
    /// facts or an empty one as null, and whether an egg waits there where
    /// the game keeps one; none for a game without a daycare. Omega Ruby and
    /// Alpha Sapphire keep two.
    /// </summary>
    [JSExport]
    public static string Daycare(int save) => Json(w =>
    {
        var sav = Saves[save];
        IDaycareStorage[] daycares = sav switch
        {
            IDaycareMulti multi => [.. Enumerable.Range(0, multi.DaycareCount).Select(i => multi[i])],
            IDaycareStorage one => [one],
            _ => [],
        };
        w.WriteStartArray("daycares");
        foreach (var daycare in daycares)
        {
            w.WriteStartObject();
            w.WriteStartArray("slots");
            for (var i = 0; i < daycare.DaycareSlotCount; i++)
            {
                var pk = InDaycare(sav, daycare, i);
                if (pk is null) { w.WriteNullValue(); continue; }
                w.WriteStartObject();
                w.WritePropertyName("pokemon");
                Summary(w, pk, false);
                w.WriteStartObject("facts");
                Facts(w, pk);
                w.WriteEndObject();
                w.WriteEndObject();
            }
            w.WriteEndArray();
            if (daycare is IDaycareEggState eggs) w.WriteBoolean("egg", eggs.IsEggAvailable);
            w.WriteEndObject();
        }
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
    /// What tells a Pokémon apart wherever it moves in a save: its bytes as
    /// a box keeps them, with its names, which a move into or out of the
    /// party or the daycare leaves as they are, where its battle stats do
    /// not. Empty for an empty slot.
    /// </summary>
    [JSExport]
    public static string Key(int save, int box, int slot) => KeyOf(At(Saves[save], box, slot));

    /// <summary>The same of a Pokémon's bytes, as Read gives them and the bank keeps them.</summary>
    [JSExport]
    public static string KeyOfBytes(byte[] data, int context) =>
        EntityFormat.GetFromBytes(data.AsMemory(), (EntityContext)context) is { } pk ? KeyOf(pk) : "";

    // A Game Boy Pokémon keeps its battle stats in its box form too, empty
    // in a box and worked out in the party, so they are worked out here
    // alike wherever it is.
    private static string KeyOf(PKM pk)
    {
        if (pk.Species == 0) return "";
        var same = pk.Clone();
        same.ResetPartyStats();
        var stored = new byte[same.SIZE_STORED];
        same.WriteDecryptedDataStored(stored);
        return $"{System.Convert.ToHexString(stored)}|{pk.Nickname}|{pk.OriginalTrainerName}";
    }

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
        if (box == DaycareBox && EntityFormat.GetFromBytes(data.AsMemory(), (EntityContext)context)?.IsEgg == true) { w.WriteString("error", "egg"); return; }
        if (!Arrive(w, sav, data, context, out var pk)) return;
        Write(sav, pk!, box, slot, Arriving);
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
        if (box == DaycareBox && pk!.IsEgg) { w.WriteString("error", "egg"); return; }
        Write(sav, pk!, box, slot, Arriving);
        w.WriteNumber("slot", slot);
        w.WriteBoolean("ok", true);
    });

    /// <summary>
    /// Moves a Pokémon to an empty slot of the same save and says the slot
    /// it is in: as its bytes are inside the boxes, the daycare or the
    /// party, and readied as the games ready one into or out of the party.
    /// A list takes it at its end and closes the gap it leaves; an egg does
    /// not go in the daycare.
    /// </summary>
    [JSExport]
    public static string Move(int save, int box, int slot, int toBox, int toSlot) => Json(w =>
    {
        var sav = Saves[save];
        if (Locked(sav, box, slot) || Locked(sav, toBox, toSlot)) { w.WriteString("error", "locked"); return; }
        var pk = At(sav, box, slot);
        if (pk.Species == 0) { w.WriteString("error", "empty"); return; }
        if (box == PartyBox && toBox == PartyBox)
        {
            var end = Math.Min(toSlot, sav.PartyCount - 1);
            sav.MovePartySlot(slot, end);
            w.WriteNumber("slot", end);
            w.WriteBoolean("ok", true);
            return;
        }
        if (Strands(sav, box, slot, null)) { w.WriteString("error", "last"); return; }
        if (toBox == DaycareBox && pk.IsEgg) { w.WriteString("error", "egg"); return; }
        if (IsList(sav, toBox))
        {
            if (box != toBox && Held(sav, toBox) >= Room(sav, toBox)) { w.WriteString("error", "full"); return; }
        }
        else if (toSlot >= Room(sav, toBox)) { w.WriteString("error", "full"); return; }
        else if (At(sav, toBox, toSlot).Species != 0) { w.WriteString("error", "occupied"); return; }
        Take(sav, box, slot);
        if (IsList(sav, toBox)) toSlot = Held(sav, toBox);
        Set(sav, pk, toBox, toSlot, Crossing(box, toBox));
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
        if (box == PartyBox && toBox == PartyBox) { sav.SwapPartySlots(slot, toSlot); w.WriteBoolean("ok", true); return; }
        if (Strands(sav, box, slot, b) || Strands(sav, toBox, toSlot, a)) { w.WriteString("error", "last"); return; }
        if ((box == DaycareBox && b.IsEgg) || (toBox == DaycareBox && a.IsEgg)) { w.WriteString("error", "egg"); return; }
        var crossing = Crossing(box, toBox);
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

    // THE TRADE: a Pokémon goes from one open save to another as the games
    // trade it, our own call on PKHeX's evolution rules, because PKHeX has
    // the rules but no call that trades.

    /// <summary>
    /// Trades the Pokémon in a slot of one save to a slot of another. Where
    /// that slot holds a Pokémon the two change over, a trade both ways;
    /// where it is empty, or past a list's end, the Pokémon goes alone, to a
    /// list's end. Each arrives converted to its new game, keeps its
    /// original trainer, is fitted to its new one as every arrival is, which
    /// from generation 6 records its new holder, evolves as the new game
    /// evolves one traded to it, and is added to its Pokédex; each save's
    /// count of trades goes up where its game keeps one. Says what arrived
    /// in `to`, and in a trade both ways what came back in `back`: the
    /// `slot`, its summary, and where it evolved, the species it was in
    /// `evolved`, the item it used up in `used`, and the moves its new form
    /// learns at its level in `learns`, `{ id, name }`, which are offered
    /// and not learned. Only games that trade with each other trade; others
    /// are `{ error: 'notrade' }`, and a refused trade changes nothing.
    /// </summary>
    [JSExport]
    public static string Trade(int save, int box, int slot, int other, int toBox, int toSlot) => Json(w =>
    {
        if (save == other) { w.WriteString("error", "same"); return; }
        var a = Saves[save];
        var b = Saves[other];
        if (TradeGroup(a) is 0 || TradeGroup(a) != TradeGroup(b)) { w.WriteString("error", "notrade"); return; }
        if (Locked(a, box, slot) || Locked(b, toBox, toSlot)) { w.WriteString("error", "locked"); return; }
        var given = At(a, box, slot);
        if (given.Species == 0) { w.WriteString("error", "empty"); return; }
        var both = toSlot < Room(b, toBox) && At(b, toBox, toSlot).Species != 0;
        if (!both)
        {
            if (IsList(b, toBox)) toSlot = Held(b, toBox);
            if (toSlot >= Room(b, toBox)) { w.WriteString("error", "full"); return; }
        }
        var taken = both ? At(b, toBox, toSlot) : null;

        // Both are converted and checked before either save changes.
        if (Traded(given, b, out var arriving) is { } why) { w.WriteString("error", why); return; }
        PKM? returning = null;
        if (taken is not null && Traded(taken, a, out returning) is { } whyBack) { w.WriteString("error", whyBack); return; }
        if (Strands(a, box, slot, returning) || (both && Strands(b, toBox, toSlot, arriving))) { w.WriteString("error", "last"); return; }

        // Each count is read first, so one that cannot be read refuses the
        // trade before either save changes.
        TradeCount(a);
        TradeCount(b);
        var evolved = TradeEvolve(arriving!, b, taken?.Species ?? 0);
        var evolvedBack = returning is null ? null : TradeEvolve(returning, a, given.Species);
        if (both)
        {
            Place(a, box, slot, returning!);
            Place(b, toBox, toSlot, arriving!);
        }
        else
        {
            Take(a, box, slot);
            Place(b, toBox, toSlot, arriving!);
        }
        TradeCount(a, 1);
        TradeCount(b, 1);

        w.WriteStartObject("to");
        Arrived(w, b, toBox, toSlot, evolved);
        w.WriteEndObject();
        if (both)
        {
            w.WriteStartObject("back");
            Arrived(w, a, box, slot, evolvedBack);
            w.WriteEndObject();
        }
        w.WriteBoolean("ok", true);
    });

    // Which games trade with each other, a number for each group of them,
    // as the plan's table has it; zero for a game that trades with none of
    // the games the page reads.
    private static int TradeGroup(SaveFile sav) => sav switch
    {
        SAV1 or SAV2 => 1, // the Time Capsule
        SAV3RS or SAV3E or SAV3FRLG => 3,
        SAV4 => 4,
        SAV5 => 5,
        SAV6XY or SAV6AO => 6,
        _ => 0,
    };

    // A copy of a Pokémon converted to another save's game for a trade, its
    // original left as it is. The reason it cannot go, or null. One knowing
    // a move the older game has not is refused, as the Time Capsule refuses
    // one, before PKHeX's conversion would drop the move.
    private static string? Traded(PKM pk, SaveFile to, out PKM? arriving)
    {
        arriving = null;
        Span<ushort> moves = stackalloc ushort[4];
        pk.GetMoves(moves);
        foreach (var m in moves) if (m > to.MaxMoveID) return "IncompatibleMoves";
        arriving = pk.Clone();
        if (arriving.GetType() != to.PKMType)
        {
            arriving = EntityConverter.ConvertToType(arriving, to.PKMType, out var result);
            if (arriving is null || result != EntityConverterResult.Success) return result.ToString();
        }
        return arriving.Species > to.MaxSpeciesID ? "IncompatibleSpecies" : null;
    }

    private static void Place(SaveFile sav, int box, int slot, PKM pk)
    {
        Write(sav, pk, box, slot, Arriving);
    }

    private const ushort Everstone = 229;

    private readonly record struct Evolution(ushort From, int Used, ushort[] Learns);

    // Evolves a Pokémon traded to a save's game as that game does, by
    // PKHeX's evolution rules for it: one that evolves by trade evolves, one
    // that needs a held item uses it up, Karrablast and Shelmet evolve only
    // for each other, and an Everstone stops it from generation 2, since
    // the first games have no held items. An egg does not evolve. Null where
    // it does not evolve.
    private static Evolution? TradeEvolve(PKM pk, SaveFile sav, ushort partner)
    {
        if (pk.IsEgg) return null;
        var held = pk.Format >= 2 ? Modern(pk.HeldItem, pk.Format) : 0;
        var tree = EvolutionTree.GetEvolutionTree(sav.Context).Forward;
        foreach (var e in tree.GetForward(pk.Species, pk.Form).Span)
        {
            if (!e.Method.IsTrade || e.Species > sav.MaxSpeciesID) continue;
            var needs = e.Method == EvolutionType.TradeHeldItem ? Modern(e.Argument, pk.Format)
                : sav.Context == EntityContext.Gen2 ? Gen2TradeItem(pk.Species, e.Species) : 0;
            if (needs != 0 && held != needs) continue;
            if (e.Method == EvolutionType.TradeShelmetKarrablast && partner != (pk.Species == (ushort)Species.Karrablast ? (ushort)Species.Shelmet : (ushort)Species.Karrablast)) continue;
            if (held == Everstone) return null;

            var from = pk.Species;
            var used = needs != 0 ? pk.HeldItem : 0;
            var named = pk.IsNicknamed;
            pk.Species = e.Species;
            pk.Form = e.GetDestinationForm(pk.Form);
            if (used != 0) pk.HeldItem = 0;
            // The ability keeps its place among the new species' own.
            if (pk.Format >= 3) pk.RefreshAbility(pk.AbilityNumber >> 1);
            if (!named) pk.ClearNickname();
            if (pk.PartyStatsPresent) pk.ResetPartyStats();
            pk.RefreshChecksum();
            return new(from, used, EvolutionMoves(pk, sav));
        }
        return null;
    }

    // An item as the games from generation 4 number it; generations 2 and
    // 3 number their items their own way.
    private static int Modern(int item, int format) => format switch
    {
        2 => ItemConverter.GetItemFuture2((byte)item),
        3 => ItemConverter.GetItemFuture3((ushort)item),
        _ => item,
    };

    // The item a Gold, Silver or Crystal trade evolution needs, or zero.
    // PKHeX's generation 2 list marks those evolutions as trades without
    // their item, so the item is taken from its generation 3 list, where
    // each of them needs the same one.
    private static int Gen2TradeItem(ushort species, ushort into)
    {
        foreach (var e in EvolutionTree.Evolves3.Forward.GetForward(species, 0).Span)
            if (e.Species == into && e.Method == EvolutionType.TradeHeldItem) return Modern(e.Argument, 3);
        return 0;
    }

    // The moves a Pokémon's new form learns as it evolves, in the save's
    // game: those its level-up list gives at its level and on evolving,
    // less the moves it knows.
    private static ushort[] EvolutionMoves(PKM pk, SaveFile sav)
    {
        var learnset = GameData.GetLearnSource(sav.Version).GetLearnset(pk.Species, pk.Form);
        var level = pk.CurrentLevel;
        Span<ushort> known = stackalloc ushort[4];
        pk.GetMoves(known);
        var moves = new List<ushort>();
        foreach (var m in learnset.GetMoveRange(0, 0).ToArray().Concat(learnset.GetMoveRange(level, level).ToArray()))
            if (m != 0 && !known.Contains(m) && !moves.Contains(m)) moves.Add(m);
        return [.. moves];
    }

    private static void Arrived(Utf8JsonWriter w, SaveFile sav, int box, int slot, Evolution? evolution)
    {
        w.WriteNumber("slot", slot);
        w.WritePropertyName("pokemon");
        Summary(w, At(sav, box, slot), false);
        if (evolution is not { } e) return;
        w.WriteString("evolved", SpeciesName.GetSpeciesName(e.From, (int)LanguageID.English));
        if (e.Used != 0)
        {
            var names = Words.GetItemStrings(sav.Context, sav.Version);
            w.WriteString("used", e.Used < names.Length ? names[e.Used] : $"Item {e.Used}");
        }
        w.WriteStartArray("learns");
        foreach (var m in e.Learns)
        {
            w.WriteStartObject();
            w.WriteNumber("id", m);
            w.WriteString("name", Words.Move[m]);
            w.WriteEndObject();
        }
        w.WriteEndArray();
    }

    // Each game's own count of trades, where PKHeX or the game's
    // disassembly names it, with `add` added: generation 3's
    // POKEMON_TRADES, Platinum's RECORD_LOCAL_LINK_TRADES from the
    // pokeplatinum disassembly, HeartGold's LocalLinkTrades, and record 12,
    // Link Trades, of generations 5 and 6. Null where none is known: the
    // Game Boy games keep none, and Diamond and Pearl's is not named.
    private static long? TradeCount(SaveFile sav, int add = 0)
    {
        switch (sav)
        {
            case SAV3 s3:
            {
                var i = s3 switch
                {
                    SAV3E => (int)RecID3Emerald.POKEMON_TRADES,
                    SAV3FRLG => (int)RecID3FRLG.POKEMON_TRADES,
                    _ => (int)RecID3RuSa.POKEMON_TRADES,
                };
                var n = s3.GetRecord(i);
                if (add != 0) s3.SetRecord(i, n += (uint)add);
                return n;
            }
            case SAV4Pt or SAV4HGSS:
            {
                var r = ((SAV4)sav).Records;
                var i = sav is SAV4Pt ? PlatinumLocalLinkTrades : (int)Record4.Record4HGSSIndex.LocalLinkTrades;
                var n = r.GetRecord32(i);
                if (add != 0) r.SetRecord32(i, n += (uint)add);
                r.EndAccess();
                return n;
            }
            case SAV5 s5:
            {
                var r = s5.Records;
                var n = r.GetRecord32(LinkTrades);
                if (add != 0) r.SetRecord32(LinkTrades, n += (uint)add);
                r.EndAccess();
                return n;
            }
            case SAV6 s6:
            {
                var n = s6.GetRecord(LinkTrades);
                if (add != 0) s6.SetRecord(LinkTrades, n += add);
                return n;
            }
            default:
                return null;
        }
    }

    private const int PlatinumLocalLinkTrades = 19;
    private const int LinkTrades = 12;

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
        if (box == PartyBox || pk.PartyStatsPresent) pk.ResetPartyStats();
        pk.RefreshChecksum();
        Write(sav, pk, box, slot, EntityImportSettings.Verbatim);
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

    // EVENT GIFTS, from the gifts PKHeX keeps of every event since
    // generation 4: those of a Pokémon the save's own game received.
    private static readonly Dictionary<int, MysteryGift[]> GiftsOf = [];

    private static MysteryGift[] GiftsFor(int save)
    {
        if (GiftsOf.TryGetValue(save, out var list)) return list;
        var sav = Saves[save];
        list = EncounterEvent.GetAllEvents(false)
            .Where(g => g.IsEntity && !g.IsEmpty && g.Context == sav.Context && (g.Version is GameVersion.Any || g.Version.Contains(sav.Version)))
            .OrderBy(g => g.CardTitle, StringComparer.Ordinal).ThenBy(g => g.Species)
            .ToArray();
        return GiftsOf[save] = list;
    }

    /// <summary>The save's game's Pokémon gifts, each `{ index, title, species, name, level, shiny, egg }`.</summary>
    [JSExport]
    public static string Gifts(int save) => Json(w =>
    {
        var list = GiftsFor(save);
        w.WriteStartArray("gifts");
        for (var i = 0; i < list.Length; i++)
        {
            var g = list[i];
            w.WriteStartObject();
            w.WriteNumber("index", i);
            w.WriteString("title", g.CardTitle);
            w.WriteNumber("species", g.Species);
            w.WriteString("name", SpeciesName.GetSpeciesName(g.Species, (int)LanguageID.English));
            w.WriteNumber("level", g.Level);
            w.WriteBoolean("shiny", g.IsShiny);
            w.WriteBoolean("egg", g.IsEgg);
            w.WriteEndObject();
        }
        w.WriteEndArray();
    });

    /// <summary>The Pokémon a gift gives the save's trainer, as Read gives one, or empty.</summary>
    [JSExport]
    public static byte[] Gift(int save, int index)
    {
        var list = GiftsFor(save);
        if (index < 0 || index >= list.Length) return [];
        return PartyBytes(list[index].ConvertToPKM(Saves[save]), Saves[save]);
    }

    // SHOWDOWN TEXT and FILES, a Pokémon in and out.

    /// <summary>A Pokémon of the save's game made from a Showdown set, as Read gives one, or empty where the text is no set.</summary>
    [JSExport]
    public static byte[] FromShowdown(int save, string text)
    {
        var sav = Saves[save];
        if (!ShowdownParsing.TryParseAnyLanguage(text.AsSpan(), out var set) || set is null || set.Species == 0 || set.Species > sav.MaxSpeciesID) return [];
        var pk = EntityBlank.GetBlank(sav);
        pk.Species = set.Species;
        pk.Form = set.Form;
        pk.CurrentLevel = set.Level;
        // The save's trainer is its trainer, as if caught in its game.
        pk.OriginalTrainerName = sav.OT;
        pk.ID32 = sav.ID32;
        if (pk.Format >= 3) { pk.Version = sav.Version; pk.Language = sav.Language; }
        pk.ApplySetDetails(set);
        pk.HealPP();
        pk.ResetPartyStats();
        return PartyBytes(pk, sav);
    }

    /// <summary>A Pokémon from its bytes and its game's context as a Showdown set.</summary>
    [JSExport]
    public static string ToShowdown(byte[] data, int context)
    {
        var pk = EntityFormat.GetFromBytes(data.AsMemory(), (EntityContext)context);
        return pk is null || pk.Species == 0 ? "" : ShowdownParsing.GetShowdownText(pk);
    }

    /// <summary>A Pokémon as the file PKHeX and PKSM keep one in: `{ name, data }`, its bytes in base 64.</summary>
    [JSExport]
    public static string ToFile(byte[] data, int context) => Json(w =>
    {
        var pk = EntityFormat.GetFromBytes(data.AsMemory(), (EntityContext)context);
        if (pk is null || pk.Species == 0) { w.WriteString("error", "unreadable"); return; }
        var bytes = new byte[pk.SIZE_STORED];
        pk.WriteDecryptedDataStored(bytes);
        w.WriteString("name", pk.FileName);
        w.WriteString("data", System.Convert.ToBase64String(bytes));
    });

    /// <summary>
    /// A Pokémon file read: `{ context, data }`, its bytes as Read gives them
    /// in base 64 and the context of its game, which its name's extension
    /// settles where two games share a size; or `{ error }`.
    /// </summary>
    [JSExport]
    public static string FromFile(byte[] data, string name) => Json(w =>
    {
        var ext = System.IO.Path.GetExtension(name).TrimStart('.');
        var prefer = EntityFileExtension.GetContextFromExtension(ext.AsSpan(), EntityContext.None);
        var pk = EntityFormat.GetFromBytes(data.AsMemory(), prefer);
        if (pk is null || pk.Species == 0 || !pk.ChecksumValid) { w.WriteString("error", "unreadable"); return; }
        var bytes = new byte[pk.SIZE_PARTY];
        pk.WriteDecryptedDataParty(bytes);
        w.WriteNumber("context", (int)pk.Context);
        w.WriteString("data", System.Convert.ToBase64String(bytes));
    });

    private static byte[] PartyBytes(PKM pk, SaveFile sav)
    {
        if (pk.GetType() != sav.PKMType && EntityConverter.ConvertToType(pk, sav.PKMType, out _) is { } fit) pk = fit;
        if (pk.Species == 0) return [];
        var bytes = new byte[pk.SIZE_PARTY];
        pk.WriteDecryptedDataParty(bytes);
        return bytes;
    }

    // THE TRAINER and THE POKÉDEX.

    /// <summary>
    /// The trainer: `name` and the most letters it takes, `gender` from
    /// generation 2, `id` and from generation 3 `sid` as the game shows them
    /// with the most each takes, and the time played.
    /// </summary>
    [JSExport]
    public static string Trainer(int save) => Json(w =>
    {
        var sav = Saves[save];
        w.WriteString("name", sav.OT);
        w.WriteNumber("maxName", sav.MaxStringLengthTrainer);
        if (sav.Generation >= 2) w.WriteNumber("gender", sav.Gender);
        var six = sav.TrainerIDDisplayFormat == TrainerIDFormat.SixDigit;
        w.WriteNumber("id", sav.DisplayTID);
        w.WriteNumber("maxId", six ? 999_999 : 65_535);
        if (sav.Generation >= 3)
        {
            w.WriteNumber("sid", sav.DisplaySID);
            w.WriteNumber("maxSid", six ? 4_294 : 65_535);
        }
        w.WriteNumber("hours", sav.PlayedHours);
        w.WriteNumber("minutes", sav.PlayedMinutes);
        w.WriteNumber("seconds", sav.PlayedSeconds);
    });

    /// <summary>
    /// The trainer card's facts beyond Info and Trainer, each only where the
    /// game keeps it: `money`; the badges as `badges`, the count earned,
    /// and `earned`, one `{ earned, name }` for each badge in the game's
    /// order, Johto's then Kanto's in Gold, Silver, Crystal, HeartGold and
    /// SoulSilver, the name only where PKHeX has it, which is generation 3;
    /// the Pokédex's `seen` and `caught` counts; and `started`, the date
    /// the adventure began, from generation 4, left out while it is unset.
    /// </summary>
    [JSExport]
    public static string Card(int save) => Json(w =>
    {
        var sav = Saves[save];
        w.WriteNumber("money", sav.Money);
        var (bits, count) = Badges(sav);
        if (count > 0)
        {
            var names = BadgeNames(sav);
            w.WriteNumber("badges", System.Numerics.BitOperations.PopCount((uint)bits));
            w.WriteStartArray("earned");
            for (var i = 0; i < count; i++)
            {
                w.WriteStartObject();
                w.WriteBoolean("earned", (bits >> i & 1) != 0);
                if (names?[i] is { } name) w.WriteString("name", name);
                w.WriteEndObject();
            }
            w.WriteEndArray();
        }
        if (sav.HasPokeDex)
        {
            w.WriteNumber("seen", sav.SeenCount);
            w.WriteNumber("caught", sav.CaughtCount);
        }
        if (sav.Generation >= 4 && sav.SecondsToStart != 0)
        {
            DateUtil.GetDateTime2000(sav.SecondsToStart, out var date, out _);
            w.WriteString("started", date.ToString("yyyy-MM-dd"));
        }
    });

    // A save's badges, a bit for each in the game's order, and how many the
    // game has; none for a game whose badges PKHeX does not read.
    private static (int Bits, int Count) Badges(SaveFile sav) => sav switch
    {
        SAV1 s => (s.Badges, 8),
        SAV2 s => (s.Badges, 16),
        SAV3RS or SAV3E or SAV3FRLG => (((SAV3)sav).Badges, 8),
        SAV4HGSS s => (s.Badges | s.Badges16 << 8, 16),
        SAV4 s => (s.Badges, 8),
        SAV5 s => (s.Misc.Badges, 8),
        SAV6 s => (s.Badges, 8),
        _ => (0, 0),
    };

    // The badges' names from PKHeX's labels of generation 3's event flags,
    // "Received Stone Badge" for the flag of each, without a note in
    // brackets after the name, or null.
    private static string?[]? BadgeNames(SaveFile sav)
    {
        if (sav is not SAV3 s3 || sav is not (SAV3RS or SAV3E or SAV3FRLG)) return null;
        var game = sav switch { SAV3E => "e", SAV3FRLG => "frlg", _ => "rs" };
        var flags = new EventLabelCollection(game).Flag;
        var start = s3.LargeBlock.BadgeFlagStart;
        var names = new string?[8];
        for (var i = 0; i < 8; i++)
            names[i] = flags.FirstOrDefault(f => f.Index == start + i)?.Name.Replace("Received ", "").Split(" (")[0];
        return names;
    }

    /// <summary>Sets any of what Trainer gives.</summary>
    [JSExport]
    public static string SetTrainer(int save, string json) => Json(w =>
    {
        var sav = Saves[save];
        using var doc = JsonDocument.Parse(json);
        var c = doc.RootElement;
        if (c.TryGetProperty("name", out var name) && name.GetString() is { Length: > 0 } ot) sav.OT = ot.Length > sav.MaxStringLengthTrainer ? ot[..sav.MaxStringLengthTrainer] : ot;
        if (c.TryGetProperty("gender", out var gender) && sav.Generation >= 2) sav.Gender = (byte)Math.Clamp(gender.GetInt32(), 0, 1);
        if (c.TryGetProperty("id", out var id)) sav.DisplayTID = id.GetUInt32();
        if (c.TryGetProperty("sid", out var sid) && sav.Generation >= 3) sav.DisplaySID = sid.GetUInt32();
        if (c.TryGetProperty("hours", out var h)) sav.PlayedHours = Math.Clamp(h.GetInt32(), 0, 999);
        if (c.TryGetProperty("minutes", out var m)) sav.PlayedMinutes = Math.Clamp(m.GetInt32(), 0, 59);
        if (c.TryGetProperty("seconds", out var s)) sav.PlayedSeconds = Math.Clamp(s.GetInt32(), 0, 59);
        w.WriteBoolean("ok", true);
    });

    /// <summary>
    /// The Pokédex, where the game keeps one: each species' name to the
    /// game's last, and which are seen and caught, a `1` or `0` for each.
    /// </summary>
    [JSExport]
    public static string Dex(int save) => Json(w =>
    {
        var sav = Saves[save];
        if (!sav.HasPokeDex) { w.WriteString("error", "none"); return; }
        var seen = new StringBuilder();
        var caught = new StringBuilder();
        w.WriteStartArray("names");
        for (ushort s = 1; s <= sav.MaxSpeciesID; s++)
        {
            w.WriteStringValue(SpeciesName.GetSpeciesName(s, (int)LanguageID.English));
            seen.Append(sav.GetSeen(s) ? '1' : '0');
            caught.Append(sav.GetCaught(s) ? '1' : '0');
        }
        w.WriteEndArray();
        w.WriteString("seen", seen.ToString());
        w.WriteString("caught", caught.ToString());
    });

    /// <summary>Sets the Pokédex as Dex gives it; a species caught is seen.</summary>
    [JSExport]
    public static string SetDex(int save, string seen, string caught) => Json(w =>
    {
        var sav = Saves[save];
        if (!sav.HasPokeDex) { w.WriteString("error", "none"); return; }
        for (ushort s = 1; s <= sav.MaxSpeciesID && s <= seen.Length && s <= caught.Length; s++)
        {
            bool c = caught[s - 1] == '1', n = c || seen[s - 1] == '1';
            if (sav.GetSeen(s) != n || sav.GetCaught(s) != c) SetEntry(sav, s, n, c);
        }
        w.WriteBoolean("ok", true);
    });

    // One species' Pokédex entry. Diamond, Black, Sun and Brilliant Diamond
    // keep it in a Pokédex of their own, where the save's SetSeen and
    // SetCaught do nothing, so the entry is cleared and filled again there;
    // the other games keep the save's own two flags.
    private static void SetEntry(SaveFile sav, ushort s, bool seen, bool caught)
    {
        switch (sav)
        {
            case SAV4 { Dex: var d }:
                d.ClearDexEntryAll(s);
                if (seen) d.SetDexEntryAll(s, false);
                if (seen && !caught) d.SetCaught(s, false);
                break;
            case SAV5 { Zukan: var d }:
                d.ClearSeen(s);
                d.ClearDisplayed(s);
                d.SetAllLanguage(s, false);
                if (seen)
                {
                    var pi = sav.Personal[s];
                    byte g = pi.Genderless ? (byte)2 : pi.OnlyFemale ? (byte)1 : (byte)0;
                    d.SetSeen(s, g, false, true);
                    d.SetDisplayed(s, g, false, true);
                }
                d.SetCaught(s, caught);
                if (caught) d.SetLanguageFlag(s, (LanguageID)sav.Language, true);
                break;
            case SAV7 { Zukan: var d }:
                d.ClearDexEntryAll(s);
                if (seen) d.SetDexEntryAll(s, false);
                if (seen && !caught) d.SetCaught(s, false);
                break;
            case SAV8BS { Zukan: var d }:
                d.ClearDexEntryAll(s);
                if (caught) d.SetDexEntryAll(s, false);
                else if (seen) d.SetState(s, ZukanState8b.Seen);
                break;
            default:
                sav.SetSeen(s, seen);
                sav.SetCaught(s, caught);
                break;
        }
    }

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
        if (!la.Valid) w.WriteString("why", Why(la, pk));
        if (locked) w.WriteBoolean("locked", true);
        w.WriteEndObject();
    }

    // Why the games would not accept a Pokémon, a line a reason. PKHeX says a
    // move it rejects only by its slot, "Invalid Move 1", so a move is named
    // here; every other reason is PKHeX's own, without the severity before it,
    // which the pane's verdict already says.
    private static string Why(LegalityAnalysis la, PKM pk)
    {
        var ctx = LegalityLocalizationContext.Create(la, "en");
        var species = SpeciesName.GetSpeciesName(pk.Species, (int)LanguageID.English);
        var lines = new List<string>();
        var moves = la.Info.Moves;
        for (var i = 0; i < moves.Length; i++)
        {
            var m = moves[i];
            if (m.Judgement != Severity.Invalid) continue;
            var move = ctx.GetMoveName(pk.GetMove(i));
            lines.Add(m.Info.Method switch
            {
                LearnMethod.Duplicate => $"{move} is known twice.",
                LearnMethod.EmptyInvalid => $"Move {i + 1} is empty where the games would give one.",
                LearnMethod.None or LearnMethod.Unobtainable => $"{species} cannot learn {move} by any route the games allow.",
                _ => $"{move}: {m.Summary(in ctx)}",
            });
        }
        var relearn = la.Info.Relearn;
        for (var i = 0; i < relearn.Length; i++)
            if (relearn[i].Judgement == Severity.Invalid) lines.Add($"Relearn move {i + 1}: {relearn[i].Summary(in ctx)}");
        var prefix = $"{ctx.Settings.Description(Severity.Invalid)}: ";
        foreach (var r in la.Results)
        {
            if (r.Judgement != Severity.Invalid) continue;
            var line = ctx.Humanize(in r, false);
            lines.Add(line.StartsWith(prefix, StringComparison.Ordinal) ? line[prefix.Length..] : line);
        }
        return string.Join('\n', lines);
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
        // From generation 6 a Pokémon records the trainer holding it now, where that is not its own.
        if (pk.Format >= 6 && pk.CurrentHandler == 1) w.WriteString("holder", pk.HandlingTrainerName);
        var met =Words.GetLocationName(false, pk.MetLocation, pk.Format, pk.Generation, pk.Version);
        if (met.Length > 0) w.WriteString("met", met);
        if (pk.MetLevel > 0) w.WriteNumber("metLevel", pk.MetLevel);
        if (pk.Format >= 3) w.WriteString("from", GameInfo.GetVersionName(pk.Version));
        Span<ushort> moves = stackalloc ushort[4];
        pk.GetMoves(moves);
        w.WriteStartArray("moves");
        foreach (var move in moves)
            if (In(Words.Move, move) is { } name) w.WriteStringValue(name);
        w.WriteEndArray();
        // Its stats at its level in PKHeX's order, each with its IV and EV; a Game Boy Pokémon has one Special.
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
            w.WriteEndObject();
        }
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
