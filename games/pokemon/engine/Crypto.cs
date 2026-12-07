// SPDX-License-Identifier: GPL-3.0-or-later
//
// AES and MD5 for PKHeX, which .NET in a browser does not have. PKHeX asks
// RuntimeCryptographyProvider for them: AES to sign a generation 7 save and
// MD5 to check and write a Brilliant Diamond one. These follow FIPS 197 and
// RFC 1321, and agree with .NET's own on the Mac.

using System;
using System.Buffers.Binary;
using System.Security.Cryptography;
using PKHeX.Core;

namespace RuxPokemon;

internal sealed class ManagedAes : IAesCryptographyProvider
{
    public IAesCryptographyProvider.IAes Create(byte[] key, CipherMode mode, PaddingMode padding, byte[]? iv = null)
    {
        // PKHeX hands AES whole blocks, so nothing is padded.
        if (padding != PaddingMode.None) throw new NotSupportedException($"AES padding {padding}");
        if (mode is not (CipherMode.ECB or CipherMode.CBC)) throw new NotSupportedException($"AES mode {mode}");
        return new Session(key, iv);
    }

    private sealed class Session(byte[] key, byte[]? iv) : IAesCryptographyProvider.IAes
    {
        private const int Block = 16;
        private readonly uint[] keys = Expand(key);
        private readonly byte[] iv = iv ?? new byte[Block];

        public void EncryptEcb(ReadOnlySpan<byte> input, Span<byte> output)
        {
            Whole(input, output);
            for (var i = 0; i < input.Length; i += Block) Encrypt(input.Slice(i, Block), output.Slice(i, Block));
        }

        public void DecryptEcb(ReadOnlySpan<byte> input, Span<byte> output)
        {
            Whole(input, output);
            for (var i = 0; i < input.Length; i += Block) Decrypt(input.Slice(i, Block), output.Slice(i, Block));
        }

        // Each call chains from the IV the session was made with, as .NET's
        // one-shot EncryptCbc and DecryptCbc do.
        public void EncryptCbc(ReadOnlySpan<byte> input, Span<byte> output)
        {
            Whole(input, output);
            Span<byte> chain = stackalloc byte[Block];
            iv.CopyTo(chain);
            Span<byte> x = stackalloc byte[Block];
            for (var i = 0; i < input.Length; i += Block)
            {
                for (var j = 0; j < Block; j++) x[j] = (byte)(input[i + j] ^ chain[j]);
                Encrypt(x, output.Slice(i, Block));
                output.Slice(i, Block).CopyTo(chain);
            }
        }

        public void DecryptCbc(ReadOnlySpan<byte> input, Span<byte> output)
        {
            Whole(input, output);
            Span<byte> chain = stackalloc byte[Block];
            iv.CopyTo(chain);
            Span<byte> cipher = stackalloc byte[Block];
            for (var i = 0; i < input.Length; i += Block)
            {
                // Input and output may be the same memory, so the cipher block is kept first.
                input.Slice(i, Block).CopyTo(cipher);
                Decrypt(cipher, output.Slice(i, Block));
                for (var j = 0; j < Block; j++) output[i + j] ^= chain[j];
                cipher.CopyTo(chain);
            }
        }

        public void Dispose() => Array.Clear(keys);

        private static void Whole(ReadOnlySpan<byte> input, Span<byte> output)
        {
            if (input.Length % Block != 0 || output.Length < input.Length)
                throw new ArgumentException("AES works on whole 16-byte blocks");
        }

        private void Encrypt(ReadOnlySpan<byte> input, Span<byte> output)
        {
            Span<byte> s = stackalloc byte[Block];
            input.CopyTo(s);
            var rounds = keys.Length / 4 - 1;
            AddRoundKey(s, 0);
            for (var r = 1; r < rounds; r++)
            {
                SubBytes(s, SBox);
                ShiftRows(s);
                MixColumns(s);
                AddRoundKey(s, r);
            }
            SubBytes(s, SBox);
            ShiftRows(s);
            AddRoundKey(s, rounds);
            s.CopyTo(output);
        }

        private void Decrypt(ReadOnlySpan<byte> input, Span<byte> output)
        {
            Span<byte> s = stackalloc byte[Block];
            input.CopyTo(s);
            var rounds = keys.Length / 4 - 1;
            AddRoundKey(s, rounds);
            for (var r = rounds - 1; r > 0; r--)
            {
                InvShiftRows(s);
                SubBytes(s, InvSBox);
                AddRoundKey(s, r);
                InvMixColumns(s);
            }
            InvShiftRows(s);
            SubBytes(s, InvSBox);
            AddRoundKey(s, 0);
            s.CopyTo(output);
        }

        // The state is column by column, as the bytes come: byte c*4+r is row r of column c.
        private void AddRoundKey(Span<byte> s, int round)
        {
            for (var c = 0; c < 4; c++)
            {
                var k = keys[round * 4 + c];
                s[c * 4] ^= (byte)(k >> 24);
                s[c * 4 + 1] ^= (byte)(k >> 16);
                s[c * 4 + 2] ^= (byte)(k >> 8);
                s[c * 4 + 3] ^= (byte)k;
            }
        }

        private static void SubBytes(Span<byte> s, byte[] box)
        {
            for (var i = 0; i < Block; i++) s[i] = box[s[i]];
        }

        private static void ShiftRows(Span<byte> s)
        {
            Span<byte> t = stackalloc byte[Block];
            for (var c = 0; c < 4; c++)
                for (var r = 0; r < 4; r++) t[c * 4 + r] = s[(c + r) % 4 * 4 + r];
            t.CopyTo(s);
        }

        private static void InvShiftRows(Span<byte> s)
        {
            Span<byte> t = stackalloc byte[Block];
            for (var c = 0; c < 4; c++)
                for (var r = 0; r < 4; r++) t[(c + r) % 4 * 4 + r] = s[c * 4 + r];
            t.CopyTo(s);
        }

        private static void MixColumns(Span<byte> s)
        {
            for (var c = 0; c < 4; c++)
            {
                var col = s.Slice(c * 4, 4);
                byte a0 = col[0], a1 = col[1], a2 = col[2], a3 = col[3];
                col[0] = (byte)(Mul(a0, 2) ^ Mul(a1, 3) ^ a2 ^ a3);
                col[1] = (byte)(a0 ^ Mul(a1, 2) ^ Mul(a2, 3) ^ a3);
                col[2] = (byte)(a0 ^ a1 ^ Mul(a2, 2) ^ Mul(a3, 3));
                col[3] = (byte)(Mul(a0, 3) ^ a1 ^ a2 ^ Mul(a3, 2));
            }
        }

        private static void InvMixColumns(Span<byte> s)
        {
            for (var c = 0; c < 4; c++)
            {
                var col = s.Slice(c * 4, 4);
                byte a0 = col[0], a1 = col[1], a2 = col[2], a3 = col[3];
                col[0] = (byte)(Mul(a0, 14) ^ Mul(a1, 11) ^ Mul(a2, 13) ^ Mul(a3, 9));
                col[1] = (byte)(Mul(a0, 9) ^ Mul(a1, 14) ^ Mul(a2, 11) ^ Mul(a3, 13));
                col[2] = (byte)(Mul(a0, 13) ^ Mul(a1, 9) ^ Mul(a2, 14) ^ Mul(a3, 11));
                col[3] = (byte)(Mul(a0, 11) ^ Mul(a1, 13) ^ Mul(a2, 9) ^ Mul(a3, 14));
            }
        }

        // The round keys, a word each, for a 128, 192 or 256-bit key.
        private static uint[] Expand(byte[] key)
        {
            if (key.Length is not (16 or 24 or 32)) throw new ArgumentException("AES key must be 16, 24 or 32 bytes");
            var nk = key.Length / 4;
            var words = new uint[4 * (nk + 7)];
            for (var i = 0; i < nk; i++) words[i] = BinaryPrimitives.ReadUInt32BigEndian(key.AsSpan(i * 4));
            byte rcon = 1;
            for (var i = nk; i < words.Length; i++)
            {
                var t = words[i - 1];
                if (i % nk == 0)
                {
                    t = Sub((t << 8) | (t >> 24)) ^ ((uint)rcon << 24);
                    rcon = Mul(rcon, 2);
                }
                else if (nk > 6 && i % nk == 4) t = Sub(t);
                words[i] = words[i - nk] ^ t;
            }
            return words;
        }

        private static uint Sub(uint w) =>
            (uint)SBox[w >> 24] << 24 | (uint)SBox[(w >> 16) & 0xFF] << 16 | (uint)SBox[(w >> 8) & 0xFF] << 8 | SBox[w & 0xFF];
    }

    // Multiplication in AES's field, GF(2^8) modulo x^8 + x^4 + x^3 + x + 1.
    private static byte Mul(byte a, byte b)
    {
        byte p = 0;
        while (b != 0)
        {
            if ((b & 1) != 0) p ^= a;
            a = (byte)((a << 1) ^ ((a & 0x80) != 0 ? 0x1B : 0));
            b >>= 1;
        }
        return p;
    }

    // The S-box worked out from its definition, each byte's inverse in the
    // field put through AES's affine map, and its inverse from it.
    private static readonly byte[] SBox = MakeSBox();
    private static readonly byte[] InvSBox = Invert(SBox);

    private static byte[] MakeSBox()
    {
        var box = new byte[256];
        for (var x = 0; x < 256; x++)
        {
            byte inv = 0;
            if (x != 0)
                for (var y = 1; y < 256; y++)
                    if (Mul((byte)x, (byte)y) == 1) { inv = (byte)y; break; }
            static byte Rotl(byte v, int n) => (byte)((v << n) | (v >> (8 - n)));
            box[x] = (byte)(inv ^ Rotl(inv, 1) ^ Rotl(inv, 2) ^ Rotl(inv, 3) ^ Rotl(inv, 4) ^ 0x63);
        }
        return box;
    }

    private static byte[] Invert(byte[] box)
    {
        var inv = new byte[256];
        for (var i = 0; i < 256; i++) inv[box[i]] = (byte)i;
        return inv;
    }
}

internal sealed class ManagedMd5 : IMd5Provider
{
    private static readonly int[] Shift =
    [
        7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
        5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
        4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
        6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
    ];

    // K[i], the integer part of 2^32 times |sin(i + 1)|, as RFC 1321 defines it.
    private static readonly uint[] K = MakeK();

    private static uint[] MakeK()
    {
        var k = new uint[64];
        for (var i = 0; i < 64; i++) k[i] = (uint)(long)Math.Floor(Math.Abs(Math.Sin(i + 1)) * 4294967296.0);
        return k;
    }

    public void HashData(ReadOnlySpan<byte> source, Span<byte> destination)
    {
        uint a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
        var whole = source.Length / 64 * 64;
        for (var i = 0; i < whole; i += 64) Chunk(source.Slice(i, 64), ref a0, ref b0, ref c0, ref d0);

        // The rest, a 1 bit, zeros, and the length in bits, to a whole chunk or two.
        Span<byte> tail = stackalloc byte[128];
        tail.Clear();
        var rest = source.Length - whole;
        source[whole..].CopyTo(tail);
        tail[rest] = 0x80;
        var end = rest < 56 ? 64 : 128;
        BinaryPrimitives.WriteUInt64LittleEndian(tail[(end - 8)..], (ulong)source.Length * 8);
        for (var i = 0; i < end; i += 64) Chunk(tail.Slice(i, 64), ref a0, ref b0, ref c0, ref d0);

        BinaryPrimitives.WriteUInt32LittleEndian(destination, a0);
        BinaryPrimitives.WriteUInt32LittleEndian(destination[4..], b0);
        BinaryPrimitives.WriteUInt32LittleEndian(destination[8..], c0);
        BinaryPrimitives.WriteUInt32LittleEndian(destination[12..], d0);
    }

    private static void Chunk(ReadOnlySpan<byte> chunk, ref uint a0, ref uint b0, ref uint c0, ref uint d0)
    {
        Span<uint> m = stackalloc uint[16];
        for (var i = 0; i < 16; i++) m[i] = BinaryPrimitives.ReadUInt32LittleEndian(chunk[(i * 4)..]);
        uint a = a0, b = b0, c = c0, d = d0;
        for (var i = 0; i < 64; i++)
        {
            uint f;
            int g;
            switch (i / 16)
            {
                case 0: f = (b & c) | (~b & d); g = i; break;
                case 1: f = (d & b) | (~d & c); g = (5 * i + 1) % 16; break;
                case 2: f = b ^ c ^ d; g = (3 * i + 5) % 16; break;
                default: f = c ^ (b | ~d); g = 7 * i % 16; break;
            }
            f += a + K[i] + m[g];
            a = d;
            d = c;
            c = b;
            b += (f << Shift[i]) | (f >> (32 - Shift[i]));
        }
        a0 += a;
        b0 += b;
        c0 += c;
        d0 += d;
    }
}
