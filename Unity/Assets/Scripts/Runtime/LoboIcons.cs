using System;
using System.Collections.Generic;
using UnityEngine;

namespace Lobo.UnityRuntime
{
    // Procedural evidence-category glyphs and world illustration loader with gradient fallback.
    public static class LoboIcons
    {
        private static readonly Dictionary<string, Texture2D> IconCache = new Dictionary<string, Texture2D>(StringComparer.Ordinal);
        private static readonly Dictionary<string, Texture2D> BackdropCache = new Dictionary<string, Texture2D>(StringComparer.Ordinal);

        public static Texture2D GetCategoryIcon(string rawCategory)
        {
            string cat = LoboLabEngine.NormalizeCategory(rawCategory);
            if (IconCache.TryGetValue(cat, out var cached) && cached != null) return cached;

            const int size = 48;
            var tex = new Texture2D(size, size, TextureFormat.RGBA32, false);
            tex.wrapMode = TextureWrapMode.Clamp;
            tex.filterMode = FilterMode.Bilinear;

            var bg = new Color(0.11f, 0.095f, 0.085f, 1f);
            var border = new Color(0.68f, 0.50f, 0.25f, 0.78f);
            var ink = new Color(0.95f, 0.84f, 0.62f, 1f);
            var accent = new Color(0.76f, 0.28f, 0.22f, 1f);

            var pixels = new Color[size * size];
            for (int y = 0; y < size; y++)
            {
                for (int x = 0; x < size; x++)
                {
                    bool frame = x < 2 || x >= size - 2 || y < 2 || y >= size - 2;
                    pixels[y * size + x] = frame ? border : bg;
                }
            }
            tex.SetPixels(pixels);

            switch (cat)
            {
                case "klucz":
                    DrawRing(tex, 15, 24, 7, 2.2f, ink);
                    DrawRect(tex, 22, 22, 16, 4, ink);
                    DrawRect(tex, 31, 16, 3, 6, ink);
                    DrawRect(tex, 36, 17, 3, 5, ink);
                    break;
                case "koperta":
                    DrawRect(tex, 9, 14, 30, 20, ink);
                    DrawRect(tex, 11, 16, 26, 16, bg);
                    DrawLine(tex, 10, 32, 24, 21, ink, 1.8f);
                    DrawLine(tex, 38, 32, 24, 21, ink, 1.8f);
                    DrawDisc(tex, 24, 21, 3.2f, accent);
                    break;
                case "telefon":
                    DrawRect(tex, 16, 9, 16, 30, ink);
                    DrawRect(tex, 18, 13, 12, 22, bg);
                    DrawDisc(tex, 24, 11, 1.6f, accent);
                    DrawRect(tex, 21, 36, 6, 2, border);
                    break;
                case "butelka":
                case "flask":
                    DrawRect(tex, 20, 30, 8, 9, ink);
                    DrawRect(tex, 14, 10, 20, 20, ink);
                    DrawRect(tex, 16, 12, 16, 16, bg);
                    DrawRect(tex, 17, 13, 14, 7, accent);
                    break;
                case "paragon":
                case "ticket":
                    DrawRect(tex, 13, 9, 22, 30, ink);
                    DrawRect(tex, 16, 31, 16, 2, bg);
                    DrawRect(tex, 16, 25, 12, 2, bg);
                    DrawRect(tex, 16, 19, 16, 2, bg);
                    DrawRect(tex, 16, 13, 10, 2, accent);
                    break;
                case "noz":
                    DrawLine(tex, 12, 12, 21, 21, accent, 3.5f);
                    DrawLine(tex, 19, 25, 25, 19, border, 2.5f);
                    DrawLine(tex, 22, 22, 37, 37, ink, 2.8f);
                    break;
                case "dysk":
                    DrawRect(tex, 11, 11, 26, 26, ink);
                    DrawRect(tex, 16, 28, 16, 7, bg);
                    DrawRect(tex, 16, 13, 16, 10, bg);
                    DrawRect(tex, 20, 15, 8, 3, accent);
                    break;
                case "zdjecie":
                    DrawRect(tex, 9, 12, 30, 24, ink);
                    DrawRect(tex, 12, 15, 24, 18, bg);
                    DrawDisc(tex, 30, 27, 3.2f, accent);
                    DrawLine(tex, 13, 16, 21, 25, ink, 2f);
                    DrawLine(tex, 21, 25, 34, 16, ink, 2f);
                    break;
                case "badge":
                    DrawRect(tex, 10, 12, 28, 24, ink);
                    DrawRect(tex, 12, 14, 24, 20, bg);
                    DrawRect(tex, 20, 34, 8, 5, accent);
                    DrawDisc(tex, 19, 24, 3.5f, ink);
                    DrawRect(tex, 25, 25, 9, 2, ink);
                    DrawRect(tex, 25, 20, 7, 2, border);
                    break;
                default: // notatka
                    DrawRect(tex, 12, 9, 24, 30, ink);
                    DrawRect(tex, 16, 30, 16, 2, bg);
                    DrawRect(tex, 16, 24, 16, 2, bg);
                    DrawRect(tex, 16, 18, 12, 2, bg);
                    DrawRect(tex, 16, 12, 8, 2, accent);
                    break;
            }

            tex.Apply(false, false);
            IconCache[cat] = tex;
            return tex;
        }

        public static Texture2D LoadThemeBackdrop(string themeId)
        {
            string key = string.IsNullOrWhiteSpace(themeId) ? "hero" : themeId.Trim().ToLowerInvariant();
            if (BackdropCache.TryGetValue(key, out var cached) && cached != null) return cached;

            string resourceName;
            switch (key)
            {
                case "prl": resourceName = "Art/theme_prl"; break;
                case "classic": resourceName = "Art/theme_classic"; break;
                case "cyber": resourceName = "Art/theme_cyber"; break;
                case "spy": resourceName = "Art/theme_spy"; break;
                case "wesele": resourceName = "Art/theme_wesele"; break;
                case "horror": resourceName = "Art/theme_horror"; break;
                case "scifi": resourceName = "Art/theme_scifi"; break;
                case "hotel": resourceName = "Art/theme_hotel"; break;
                case "occult": resourceName = "Art/theme_occult"; break;
                case "fantasy": resourceName = "Art/theme_fantasy"; break;
                case "cover": resourceName = "Art/unity_loading_cover"; break;
                default: resourceName = "Art/hero_noir_desk"; break;
            }

            var loaded = Resources.Load<Texture2D>(resourceName);
            if (loaded == null && resourceName != "Art/hero_noir_desk")
                loaded = Resources.Load<Texture2D>("Art/hero_noir_desk");
            if (loaded == null)
                loaded = BuildFallbackBackdrop(key);

            BackdropCache[key] = loaded;
            return loaded;
        }

        private static Texture2D BuildFallbackBackdrop(string themeId)
        {
            var palette = LoboThemePalettes.Get(themeId);
            var tex = new Texture2D(64, 36, TextureFormat.RGBA32, false);
            Color top = new Color(palette.Fog.R, palette.Fog.G, palette.Fog.B);
            Color bottom = Color.Lerp(top, Color.black, 0.55f);
            Color glow = new Color(palette.Accent.R, palette.Accent.G, palette.Accent.B);
            for (int y = 0; y < 36; y++)
            {
                float ty = y / 35f;
                for (int x = 0; x < 64; x++)
                {
                    float tx = x / 63f;
                    float dist = Vector2.Distance(new Vector2(tx, ty), new Vector2(0.75f, 0.72f));
                    float halo = Mathf.Clamp01(1f - dist * 1.45f) * 0.25f;
                    tex.SetPixel(x, y, Color.Lerp(bottom, top, ty) + glow * halo);
                }
            }
            tex.Apply(false, false);
            return tex;
        }

        private static void DrawRect(Texture2D tex, int x0, int y0, int w, int h, Color c)
        {
            for (int y = y0; y < y0 + h; y++)
                for (int x = x0; x < x0 + w; x++)
                    if (x >= 0 && x < tex.width && y >= 0 && y < tex.height)
                        tex.SetPixel(x, y, c);
        }

        private static void DrawDisc(Texture2D tex, float cx, float cy, float r, Color c)
        {
            float r2 = r * r;
            for (int y = Mathf.FloorToInt(cy - r); y <= Mathf.CeilToInt(cy + r); y++)
                for (int x = Mathf.FloorToInt(cx - r); x <= Mathf.CeilToInt(cx + r); x++)
                    if (x >= 0 && x < tex.width && y >= 0 && y < tex.height)
                        if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r2)
                            tex.SetPixel(x, y, c);
        }

        private static void DrawRing(Texture2D tex, float cx, float cy, float r, float thickness, Color c)
        {
            float outer = r + thickness * 0.5f;
            float inner = Mathf.Max(0f, r - thickness * 0.5f);
            for (int y = Mathf.FloorToInt(cy - outer); y <= Mathf.CeilToInt(cy + outer); y++)
                for (int x = Mathf.FloorToInt(cx - outer); x <= Mathf.CeilToInt(cx + outer); x++)
                    if (x >= 0 && x < tex.width && y >= 0 && y < tex.height)
                    {
                        float d = Mathf.Sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
                        if (d >= inner && d <= outer) tex.SetPixel(x, y, c);
                    }
        }

        private static void DrawLine(Texture2D tex, float x0, float y0, float x1, float y1, Color c, float thickness)
        {
            int steps = Mathf.Max(12, Mathf.CeilToInt(Vector2.Distance(new Vector2(x0, y0), new Vector2(x1, y1)) * 2f));
            float r = thickness * 0.5f;
            for (int i = 0; i <= steps; i++)
            {
                float t = i / (float)steps;
                DrawDisc(tex, Mathf.Lerp(x0, x1, t), Mathf.Lerp(y0, y1, t), r, c);
            }
        }
    }
}
