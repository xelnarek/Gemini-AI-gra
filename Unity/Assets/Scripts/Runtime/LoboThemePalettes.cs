using System;
using System.Collections.Generic;

namespace Lobo.UnityRuntime
{
    public struct LoboRgb
    {
        public float R;
        public float G;
        public float B;

        public LoboRgb(float r, float g, float b)
        {
            R = r;
            G = g;
            B = b;
        }
    }

    public sealed class LoboThemePalette
    {
        public string Id { get; }
        public string Label { get; }
        public string District { get; }
        public string Tagline { get; }
        public string NewspaperName { get; }
        public string StampCode { get; }
        public string DeskMood { get; }
        public float RainIntensity { get; }
        public float FogDensity { get; }
        public LoboRgb Background { get; }
        public LoboRgb WindowGlow { get; }
        public LoboRgb KeyLight { get; }
        public LoboRgb LampLight { get; }
        public LoboRgb Fog { get; }
        public LoboRgb Dust { get; }
        public LoboRgb Accent { get; }
        public LoboRgb Stamp { get; }
        public LoboRgb Thread { get; }
        public LoboRgb Panel { get; }
        public LoboRgb Paper { get; }
        public LoboRgb Muted { get; }

        public LoboThemePalette(
            string id,
            string label,
            string district,
            string tagline,
            string newspaperName,
            string stampCode,
            string deskMood,
            float rainIntensity,
            float fogDensity,
            LoboRgb background,
            LoboRgb windowGlow,
            LoboRgb keyLight,
            LoboRgb lampLight,
            LoboRgb fog,
            LoboRgb dust,
            LoboRgb accent,
            LoboRgb stamp,
            LoboRgb thread,
            LoboRgb panel,
            LoboRgb paper,
            LoboRgb muted)
        {
            Id = id;
            Label = label;
            District = district;
            Tagline = tagline;
            NewspaperName = newspaperName;
            StampCode = stampCode;
            DeskMood = deskMood;
            RainIntensity = rainIntensity;
            FogDensity = fogDensity;
            Background = background;
            WindowGlow = windowGlow;
            KeyLight = keyLight;
            LampLight = lampLight;
            Fog = fog;
            Dust = dust;
            Accent = accent;
            Stamp = stamp;
            Thread = thread;
            Panel = panel;
            Paper = paper;
            Muted = muted;
        }
    }

    // Pure C# palette registry compiled in both Unity 6 and .NET 8 SmokeTests.
    public static class LoboThemePalettes
    {
        public static readonly string[] OrderedIds =
        {
            "prl", "classic", "spy", "wesele", "biuro", "rod", "hotel",
            "horror", "occult", "scifi", "cyber", "fantasy", "custom"
        };

        private static readonly Dictionary<string, LoboThemePalette> Registry =
            new Dictionary<string, LoboThemePalette>(StringComparer.OrdinalIgnoreCase)
            {
                ["prl"] = new LoboThemePalette(
                    "prl", "PRL", "Komenda Dzielnicowa IV · Warszawa",
                    "Rtęciówka mruga nad blokiem. Telefoniczna centrala milczy od drugiej siedemnaście.",
                    "KURIER NOCNY", "MO-1983", "Wilgotny szmer świetlówki i zapach kalafonii.",
                    0.72f, 0.030f,
                    new LoboRgb(0.015f, 0.025f, 0.032f),
                    new LoboRgb(0.09f, 0.17f, 0.18f),
                    new LoboRgb(0.62f, 0.71f, 0.76f),
                    new LoboRgb(1.00f, 0.56f, 0.22f),
                    new LoboRgb(0.020f, 0.030f, 0.036f),
                    new LoboRgb(0.92f, 0.68f, 0.36f),
                    new LoboRgb(0.96f, 0.62f, 0.24f),
                    new LoboRgb(0.84f, 0.20f, 0.16f),
                    new LoboRgb(0.76f, 0.11f, 0.09f),
                    new LoboRgb(0.045f, 0.056f, 0.064f),
                    new LoboRgb(0.91f, 0.87f, 0.79f),
                    new LoboRgb(0.68f, 0.69f, 0.66f)),

                ["classic"] = new LoboThemePalette(
                    "classic", "Klasyczny kryminał", "Biuro Detektywa · Śródmieście",
                    "Deszcz bębni w witrynę. Popielniczka pełna, a jedyny świadek zniknął bez śladu.",
                    "GAZETA ŚLEDCZA", "AKTA-47", "Dym tytoniowy, mosiądz i cichy tyk zegara.",
                    0.82f, 0.028f,
                    new LoboRgb(0.018f, 0.016f, 0.014f),
                    new LoboRgb(0.11f, 0.14f, 0.20f),
                    new LoboRgb(0.68f, 0.72f, 0.82f),
                    new LoboRgb(0.96f, 0.68f, 0.30f),
                    new LoboRgb(0.022f, 0.020f, 0.018f),
                    new LoboRgb(0.90f, 0.74f, 0.44f),
                    new LoboRgb(0.86f, 0.68f, 0.30f),
                    new LoboRgb(0.78f, 0.16f, 0.14f),
                    new LoboRgb(0.72f, 0.10f, 0.09f),
                    new LoboRgb(0.055f, 0.048f, 0.042f),
                    new LoboRgb(0.93f, 0.89f, 0.81f),
                    new LoboRgb(0.70f, 0.66f, 0.60f)),

                ["spy"] = new LoboThemePalette(
                    "spy", "Szpiegowski", "Punkt Nasłuchu · Sektor B",
                    "Krótki sygnał na falach długich przerwał ciszę. Ktoś wynosi mikrofilm z ambasady.",
                    "BIULETYN ZAHORIZONT", "KOD-0217", "Chłodny odblask oscyloskopu i metaliczne kliknięcia.",
                    0.58f, 0.032f,
                    new LoboRgb(0.010f, 0.024f, 0.030f),
                    new LoboRgb(0.06f, 0.22f, 0.26f),
                    new LoboRgb(0.50f, 0.76f, 0.82f),
                    new LoboRgb(0.28f, 0.86f, 0.76f),
                    new LoboRgb(0.012f, 0.028f, 0.035f),
                    new LoboRgb(0.32f, 0.88f, 0.78f),
                    new LoboRgb(0.20f, 0.82f, 0.74f),
                    new LoboRgb(0.90f, 0.26f, 0.24f),
                    new LoboRgb(0.90f, 0.20f, 0.18f),
                    new LoboRgb(0.036f, 0.062f, 0.072f),
                    new LoboRgb(0.88f, 0.93f, 0.94f),
                    new LoboRgb(0.58f, 0.70f, 0.74f)),

                ["wesele"] = new LoboThemePalette(
                    "wesele", "Wesele", "Sala Bankietowa · Piętro I",
                    "Orkiestra umilkła w środku toastu. Koperta z życzeniami ma świeżą pieczęć lakową.",
                    "ECHO PORANNY", "STÓŁ-09", "Ciepłe złoto kandelabrów i zapach rozlanego szampana.",
                    0.35f, 0.024f,
                    new LoboRgb(0.026f, 0.014f, 0.022f),
                    new LoboRgb(0.19f, 0.10f, 0.14f),
                    new LoboRgb(0.82f, 0.68f, 0.64f),
                    new LoboRgb(1.00f, 0.64f, 0.30f),
                    new LoboRgb(0.030f, 0.016f, 0.024f),
                    new LoboRgb(0.96f, 0.76f, 0.36f),
                    new LoboRgb(0.88f, 0.66f, 0.28f),
                    new LoboRgb(0.76f, 0.14f, 0.28f),
                    new LoboRgb(0.82f, 0.15f, 0.28f),
                    new LoboRgb(0.064f, 0.044f, 0.056f),
                    new LoboRgb(0.95f, 0.90f, 0.86f),
                    new LoboRgb(0.74f, 0.65f, 0.66f)),

                ["biuro"] = new LoboThemePalette(
                    "biuro", "Biuro", "24. Piętro · Wieżowiec Centralny",
                    "Drukarka wypluła arkusz bez zlecenia. Karta dostępu odbiła się pięć minut po północy.",
                    "RAPORT GIEŁDOWY", "CORP-404", "Chłód szkła, buczenie serwerowni i pusty open space.",
                    0.48f, 0.026f,
                    new LoboRgb(0.012f, 0.020f, 0.026f),
                    new LoboRgb(0.08f, 0.19f, 0.24f),
                    new LoboRgb(0.62f, 0.78f, 0.86f),
                    new LoboRgb(0.42f, 0.82f, 0.78f),
                    new LoboRgb(0.016f, 0.025f, 0.032f),
                    new LoboRgb(0.56f, 0.84f, 0.82f),
                    new LoboRgb(0.18f, 0.76f, 0.72f),
                    new LoboRgb(0.86f, 0.34f, 0.16f),
                    new LoboRgb(0.86f, 0.28f, 0.14f),
                    new LoboRgb(0.042f, 0.058f, 0.068f),
                    new LoboRgb(0.90f, 0.93f, 0.94f),
                    new LoboRgb(0.60f, 0.69f, 0.72f)),

                ["rod"] = new LoboThemePalette(
                    "rod", "Działki ROD", "Aleja Gruszkowa · Altana nr 12",
                    "Ktoś przestawił kłódkę w szklarni. W beczce na deszczówkę leży niepodpisany dziennik.",
                    "GŁOS DZIAŁKOWCA", "ALT-012", "Wilgotna ziemia, nafta z latarenki i szept wiatru w liściach.",
                    0.66f, 0.034f,
                    new LoboRgb(0.015f, 0.022f, 0.014f),
                    new LoboRgb(0.09f, 0.15f, 0.09f),
                    new LoboRgb(0.66f, 0.76f, 0.58f),
                    new LoboRgb(0.96f, 0.70f, 0.24f),
                    new LoboRgb(0.018f, 0.026f, 0.016f),
                    new LoboRgb(0.76f, 0.86f, 0.38f),
                    new LoboRgb(0.84f, 0.66f, 0.16f),
                    new LoboRgb(0.76f, 0.26f, 0.12f),
                    new LoboRgb(0.80f, 0.20f, 0.12f),
                    new LoboRgb(0.046f, 0.058f, 0.042f),
                    new LoboRgb(0.92f, 0.91f, 0.85f),
                    new LoboRgb(0.64f, 0.68f, 0.59f)),

                ["hotel"] = new LoboThemePalette(
                    "hotel", "Grand Hotel", "Apartament 412 · Skrzydło Wschodnie",
                    "Portier przysięga, że winda nie zjeżdżała. Na dywanie została jedna złota spinka.",
                    "GAZETA HOTELOWA", "POK-412", "Bordowy aksamit, mosiądz klamki i echo korytarza.",
                    0.42f, 0.025f,
                    new LoboRgb(0.024f, 0.014f, 0.016f),
                    new LoboRgb(0.16f, 0.10f, 0.10f),
                    new LoboRgb(0.78f, 0.68f, 0.58f),
                    new LoboRgb(0.98f, 0.64f, 0.24f),
                    new LoboRgb(0.026f, 0.016f, 0.018f),
                    new LoboRgb(0.92f, 0.72f, 0.32f),
                    new LoboRgb(0.84f, 0.62f, 0.18f),
                    new LoboRgb(0.74f, 0.14f, 0.14f),
                    new LoboRgb(0.78f, 0.12f, 0.12f),
                    new LoboRgb(0.062f, 0.044f, 0.046f),
                    new LoboRgb(0.94f, 0.90f, 0.84f),
                    new LoboRgb(0.72f, 0.64f, 0.61f)),

                ["horror"] = new LoboThemePalette(
                    "horror", "Horror", "Izolatka · Skrzydło Zamknięte",
                    "Magnetofon sam ruszył o drugiej siedemnaście. Na taśmie słychać czyjś oddech za plecami.",
                    "KRONIKA MROKU", "KOD-666", "Zimna wilgoć, rdza na kratach i pulsowanie żarówki.",
                    0.92f, 0.040f,
                    new LoboRgb(0.016f, 0.010f, 0.010f),
                    new LoboRgb(0.14f, 0.05f, 0.05f),
                    new LoboRgb(0.62f, 0.56f, 0.56f),
                    new LoboRgb(0.92f, 0.22f, 0.18f),
                    new LoboRgb(0.024f, 0.010f, 0.010f),
                    new LoboRgb(0.86f, 0.24f, 0.20f),
                    new LoboRgb(0.88f, 0.26f, 0.22f),
                    new LoboRgb(0.88f, 0.14f, 0.14f),
                    new LoboRgb(0.92f, 0.12f, 0.12f),
                    new LoboRgb(0.056f, 0.034f, 0.036f),
                    new LoboRgb(0.91f, 0.88f, 0.86f),
                    new LoboRgb(0.66f, 0.58f, 0.58f)),

                ["occult"] = new LoboThemePalette(
                    "occult", "Okultyzm", "Czytelnia Zakazana · Podziemia",
                    "Świeca zgasła pod kloszem bez przeciągu. W księdze parafialnej wyrwano jedną noc.",
                    "ALMANACH CIENI", "SIG-013", "Kadzielnica, stary pergamin i drżenie złotych cieni.",
                    0.50f, 0.038f,
                    new LoboRgb(0.018f, 0.012f, 0.009f),
                    new LoboRgb(0.14f, 0.10f, 0.05f),
                    new LoboRgb(0.72f, 0.62f, 0.44f),
                    new LoboRgb(0.98f, 0.58f, 0.16f),
                    new LoboRgb(0.024f, 0.016f, 0.010f),
                    new LoboRgb(0.92f, 0.68f, 0.20f),
                    new LoboRgb(0.86f, 0.58f, 0.16f),
                    new LoboRgb(0.72f, 0.14f, 0.14f),
                    new LoboRgb(0.80f, 0.16f, 0.12f),
                    new LoboRgb(0.058f, 0.044f, 0.032f),
                    new LoboRgb(0.93f, 0.88f, 0.78f),
                    new LoboRgb(0.68f, 0.60f, 0.50f)),

                ["scifi"] = new LoboThemePalette(
                    "scifi", "Sci-fi", "Stacja Orbitalna · Moduł Kepler-7",
                    "Śluza otworzyła się na dwie sekundy mimo blokady. Czarna skrzynka ma lukę w zapisie.",
                    "DEPESZA ORBITALNA", "ORB-07", "Czysty błękit paneli, rezonans kadłuba i cisza próżni.",
                    0.20f, 0.022f,
                    new LoboRgb(0.008f, 0.018f, 0.032f),
                    new LoboRgb(0.05f, 0.20f, 0.34f),
                    new LoboRgb(0.56f, 0.78f, 0.96f),
                    new LoboRgb(0.24f, 0.72f, 1.00f),
                    new LoboRgb(0.010f, 0.024f, 0.042f),
                    new LoboRgb(0.38f, 0.78f, 1.00f),
                    new LoboRgb(0.22f, 0.72f, 0.98f),
                    new LoboRgb(0.92f, 0.22f, 0.34f),
                    new LoboRgb(0.94f, 0.24f, 0.36f),
                    new LoboRgb(0.032f, 0.054f, 0.082f),
                    new LoboRgb(0.90f, 0.94f, 0.98f),
                    new LoboRgb(0.58f, 0.68f, 0.80f)),

                ["cyber"] = new LoboThemePalette(
                    "cyber", "Cyberpunk", "Sektor Neon-9 · Piętro Podziemne",
                    "Zhakowana kamera przez minutę pokazywała pustą ulicę. Wszczep świadka nadaje błędny czas.",
                    "NET-FLASH 2089", "ICE-909", "Neonowy deszcz, przesterowana elektronika i mokry asfalt.",
                    0.95f, 0.034f,
                    new LoboRgb(0.010f, 0.016f, 0.028f),
                    new LoboRgb(0.04f, 0.28f, 0.36f),
                    new LoboRgb(0.34f, 0.82f, 0.94f),
                    new LoboRgb(0.96f, 0.22f, 0.48f),
                    new LoboRgb(0.012f, 0.022f, 0.038f),
                    new LoboRgb(0.20f, 0.88f, 0.98f),
                    new LoboRgb(0.14f, 0.84f, 0.96f),
                    new LoboRgb(0.96f, 0.20f, 0.44f),
                    new LoboRgb(0.98f, 0.20f, 0.50f),
                    new LoboRgb(0.034f, 0.052f, 0.080f),
                    new LoboRgb(0.89f, 0.95f, 0.99f),
                    new LoboRgb(0.56f, 0.71f, 0.82f)),

                ["fantasy"] = new LoboThemePalette(
                    "fantasy", "Fantasy", "Wieża Archiwum · Cytadela",
                    "Pieczęć Gildii pękła bez śladu ognia. Kruk wrócił na parapet z pustym zwojem.",
                    "HEROLD KRÓLEWSKI", "PIE-VII", "Lampion na haku, pergamin i chłód kamiennych łuków.",
                    0.54f, 0.030f,
                    new LoboRgb(0.018f, 0.014f, 0.030f),
                    new LoboRgb(0.14f, 0.11f, 0.24f),
                    new LoboRgb(0.72f, 0.68f, 0.90f),
                    new LoboRgb(0.98f, 0.74f, 0.22f),
                    new LoboRgb(0.020f, 0.016f, 0.036f),
                    new LoboRgb(0.96f, 0.80f, 0.28f),
                    new LoboRgb(0.94f, 0.76f, 0.22f),
                    new LoboRgb(0.82f, 0.18f, 0.34f),
                    new LoboRgb(0.84f, 0.20f, 0.34f),
                    new LoboRgb(0.052f, 0.044f, 0.078f),
                    new LoboRgb(0.94f, 0.91f, 0.86f),
                    new LoboRgb(0.68f, 0.64f, 0.76f)),

                ["custom"] = new LoboThemePalette(
                    "custom", "Własny świat", "Strefa Nieznana · Akta Otwarte",
                    "Wybrałeś własne miejsce zbrodni. Światło lampy dopasuje się do tajemnicy w kopercie.",
                    "DZIENNIK SPECJALNY", "SPEC-01", "Surowa żarówka nad blatem i cichy szum taśmy.",
                    0.65f, 0.029f,
                    new LoboRgb(0.016f, 0.016f, 0.020f),
                    new LoboRgb(0.16f, 0.11f, 0.08f),
                    new LoboRgb(0.76f, 0.70f, 0.64f),
                    new LoboRgb(1.00f, 0.50f, 0.16f),
                    new LoboRgb(0.020f, 0.018f, 0.022f),
                    new LoboRgb(1.00f, 0.56f, 0.22f),
                    new LoboRgb(0.98f, 0.50f, 0.16f),
                    new LoboRgb(0.88f, 0.22f, 0.18f),
                    new LoboRgb(0.88f, 0.18f, 0.14f),
                    new LoboRgb(0.050f, 0.048f, 0.056f),
                    new LoboRgb(0.93f, 0.91f, 0.88f),
                    new LoboRgb(0.68f, 0.66f, 0.68f)),
            };

        public static LoboThemePalette Get(string themeId)
        {
            if (!string.IsNullOrWhiteSpace(themeId) && Registry.TryGetValue(themeId.Trim(), out var palette))
                return palette;
            return Registry["prl"];
        }

        public static int Count => OrderedIds.Length;
    }
}
