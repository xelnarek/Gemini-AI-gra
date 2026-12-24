using System;
using UnityEngine;

namespace Lobo.UnityRuntime
{
    // Procedural runtime textures for the 3D noir office and UI suspect cards.
    // Eliminates heavy external image assets and guarantees crisp WebGL loading.
    public static class LoboTextures
    {
        public static Texture2D CreateWood(int size = 128)
        {
            var tex = NewTex("LOBO Wood", size, size, TextureWrapMode.Repeat);
            var px = new Color32[size * size];
            for (int y = 0; y < size; y++)
            {
                for (int x = 0; x < size; x++)
                {
                    float u = x / (float)size;
                    float v = y / (float)size;
                    float grain = Mathf.PerlinNoise(u * 3.5f, v * 22f) * 0.6f
                                + Mathf.Sin((v * 28f + Mathf.PerlinNoise(u * 4f, v * 4f) * 4f)) * 0.12f;
                    float streak = Mathf.PerlinNoise(u * 14f, v * 2.5f) * 0.18f;
                    float lum = Mathf.Clamp01(0.28f + grain * 0.45f + streak * 0.35f);
                    px[y * size + x] = new Color32(
                        ToByte(lum * 0.48f),
                        ToByte(lum * 0.29f),
                        ToByte(lum * 0.17f),
                        255);
                }
            }
            tex.SetPixels32(px);
            tex.Apply(false, true);
            return tex;
        }

        public static Texture2D CreateCork(int size = 128)
        {
            var tex = NewTex("LOBO Cork", size, size, TextureWrapMode.Repeat);
            var px = new Color32[size * size];
            for (int y = 0; y < size; y++)
            {
                for (int x = 0; x < size; x++)
                {
                    float u = x / (float)size;
                    float v = y / (float)size;
                    float coarse = Mathf.PerlinNoise(u * 10f, v * 10f);
                    float fine = Hash2(x, y);
                    float v1 = Mathf.Clamp01(0.25f + coarse * 0.42f + fine * 0.22f);
                    px[y * size + x] = new Color32(
                        ToByte(v1 * 0.56f),
                        ToByte(v1 * 0.36f),
                        ToByte(v1 * 0.22f),
                        255);
                }
            }
            tex.SetPixels32(px);
            tex.Apply(false, true);
            return tex;
        }

        public static Texture2D CreatePaper(int size = 128)
        {
            var tex = NewTex("LOBO Paper", size, size, TextureWrapMode.Clamp);
            var px = new Color32[size * size];
            for (int y = 0; y < size; y++)
            {
                bool rule = (y > 14 && y < size - 10 && y % 12 == 0);
                for (int x = 0; x < size; x++)
                {
                    float edge = Mathf.Min(
                        Mathf.Min(x, size - 1 - x),
                        Mathf.Min(y, size - 1 - y)) / 18f;
                    float vignette = Mathf.Lerp(0.76f, 1.0f, Mathf.Clamp01(edge));
                    float fiber = 0.94f + (Hash2(x, y) - 0.5f) * 0.08f;
                    float r = 0.86f * fiber * vignette;
                    float g = 0.80f * fiber * vignette;
                    float b = 0.66f * fiber * vignette;
                    if (rule && x > 10 && x < size - 10)
                    {
                        r *= 0.82f;
                        g *= 0.82f;
                        b *= 0.80f;
                    }
                    px[y * size + x] = new Color32(ToByte(r), ToByte(g), ToByte(b), 255);
                }
            }
            tex.SetPixels32(px);
            tex.Apply(false, true);
            return tex;
        }

        public static Texture2D CreateConcrete(int size = 128)
        {
            var tex = NewTex("LOBO Concrete", size, size, TextureWrapMode.Repeat);
            var px = new Color32[size * size];
            for (int y = 0; y < size; y++)
            {
                for (int x = 0; x < size; x++)
                {
                    float u = x / (float)size;
                    float v = y / (float)size;
                    float patch = Mathf.PerlinNoise(u * 6f, v * 6f);
                    float grit = Hash2(x, y) * 0.14f;
                    float val = Mathf.Clamp01(0.08f + patch * 0.14f + grit);
                    px[y * size + x] = new Color32(
                        ToByte(val * 0.88f),
                        ToByte(val * 0.96f),
                        ToByte(val * 1.12f),
                        255);
                }
            }
            tex.SetPixels32(px);
            tex.Apply(false, true);
            return tex;
        }

        public static Texture2D CreateRainStreaks(int width = 128, int height = 256)
        {
            var tex = NewTex("LOBO Rain", width, height, TextureWrapMode.Repeat);
            var px = new Color32[width * height];
            for (int y = 0; y < height; y++)
            {
                for (int x = 0; x < width; x++)
                {
                    float colSeed = Hash2(x / 2, 13);
                    float streak = 0f;
                    if (colSeed > 0.72f)
                    {
                        float phase = ((y + Mathf.RoundToInt(colSeed * height * 2f)) % 64) / 64f;
                        if (phase > 0.35f) streak = Mathf.InverseLerp(0.35f, 0.98f, phase);
                    }
                    float shimmer = Hash2(x, y) * 0.08f;
                    byte a = ToByte(Mathf.Clamp01(streak * 0.72f + shimmer));
                    px[y * width + x] = new Color32(190, 224, 240, a);
                }
            }
            tex.SetPixels32(px);
            tex.Apply(false, true);
            return tex;
        }

        public static Texture2D CreatePortrait(string seed, Color accent, int size = 72)
        {
            var tex = NewTex("LOBO Portrait " + (seed ?? "x"), size, size, TextureWrapMode.Clamp);
            var px = new Color32[size * size];
            int h = StableHash(seed);
            float headWidth = 0.16f + (h % 5) * 0.012f;
            float headHeight = 0.21f + ((h / 7) % 4) * 0.012f;
            float shoulderWidth = 0.36f + ((h / 13) % 4) * 0.025f;
            bool hasHat = (h % 3) == 0;
            bool hasCollar = ((h / 5) % 2) == 0;
            Color bgTop = new Color(0.06f, 0.07f, 0.09f);
            Color bgBot = new Color(accent.r * 0.22f, accent.g * 0.22f, accent.b * 0.24f);
            Color silhouette = new Color(0.03f, 0.03f, 0.04f);
            Color rim = Color.Lerp(new Color(0.85f, 0.82f, 0.75f), accent, 0.55f);

            for (int y = 0; y < size; y++)
            {
                float ny = y / (float)(size - 1);
                bool stripe = (y % 9 == 0) && (ny > 0.12f && ny < 0.88f);
                for (int x = 0; x < size; x++)
                {
                    float nx = x / (float)(size - 1);
                    float dx = nx - 0.5f;
                    Color c = Color.Lerp(bgBot, bgTop, ny);
                    if (stripe) c = Color.Lerp(c, new Color(1f, 1f, 1f), 0.035f);

                    // Radial rim halo behind suspect
                    float distCenter = Vector2.Distance(new Vector2(nx, ny), new Vector2(0.5f, 0.58f));
                    c = Color.Lerp(c, rim * 0.35f, Mathf.Clamp01(1f - distCenter * 2.1f) * 0.55f);

                    // Shoulders
                    float sy = ny / 0.38f;
                    bool inBody = ny < 0.38f && Mathf.Abs(dx) < shoulderWidth * (1.0f - sy * 0.35f);
                    // Head oval
                    float hx = dx / headWidth;
                    float hy = (ny - 0.60f) / headHeight;
                    float headDist = hx * hx + hy * hy;
                    bool inHead = headDist < 1.0f;
                    bool inHat = hasHat && ((ny > 0.74f && ny < 0.79f && Mathf.Abs(dx) < headWidth * 1.48f)
                                         || (ny >= 0.79f && ny < 0.88f && Mathf.Abs(dx) < headWidth * 0.92f));
                    bool inCollar = hasCollar && ny > 0.25f && ny < 0.40f && Mathf.Abs(dx) < 0.11f;

                    if (inBody || inHead || inHat)
                    {
                        c = silhouette;
                        if (inHead && dx > headWidth * 0.45f && headDist > 0.62f)
                            c = Color.Lerp(silhouette, rim, 0.72f);
                        if (inCollar)
                            c = Color.Lerp(silhouette, new Color(0.84f, 0.82f, 0.78f), 0.65f);
                    }

                    // Thin sepia border frame
                    if (x < 2 || y < 2 || x >= size - 2 || y >= size - 2)
                        c = Color.Lerp(accent, new Color(0.18f, 0.15f, 0.12f), 0.55f);

                    px[y * size + x] = new Color32(ToByte(c.r), ToByte(c.g), ToByte(c.b), 255);
                }
            }
            tex.SetPixels32(px);
            tex.Apply(false, true);
            return tex;
        }

        private static Texture2D NewTex(string name, int w, int h, TextureWrapMode wrap)
        {
            var tex = new Texture2D(w, h, TextureFormat.RGBA32, false, false);
            tex.name = name;
            tex.wrapMode = wrap;
            tex.filterMode = FilterMode.Bilinear;
            return tex;
        }

        private static byte ToByte(float v) => (byte)Mathf.Clamp(Mathf.RoundToInt(v * 255f), 0, 255);

        private static float Hash2(int x, int y)
        {
            int n = x * 374761393 + y * 668265263;
            n = (n ^ (n >> 13)) * 1274126177;
            return ((n ^ (n >> 16)) & 0x7fffffff) / 2147483647f;
        }

        private static int StableHash(string text)
        {
            unchecked
            {
                int hash = 23;
                foreach (char ch in text ?? "") hash = hash * 31 + ch;
                return Math.Abs(hash == int.MinValue ? 17 : hash);
            }
        }
    }
}
