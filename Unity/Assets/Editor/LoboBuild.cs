using System.IO;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEngine;

namespace Lobo.UnityEditor
{
    public static class LoboBuild
    {
        [MenuItem("LOBO/Build/WebGL")]
        public static void BuildWebGl()
        {
            string unityProject = Directory.GetParent(Application.dataPath).FullName;
            string repositoryRoot = Directory.GetParent(unityProject).FullName;
            string outputPath = Path.Combine(repositoryRoot, "public", "unity");

            Directory.CreateDirectory(outputPath);

            // The scene is created at runtime. Keep both Standard shader variants
            // in the WebGL build even when the editor scene has no mesh renderers.
            var standard = Shader.Find("Standard");
            if (standard == null) throw new BuildFailedException("Missing Standard shader");
            foreach (string name in new[] { "LoboSurface", "LoboGlow" })
            {
                string path = "Assets/Resources/" + name + ".mat";
                var mat = AssetDatabase.LoadAssetAtPath<Material>(path);
                if (mat == null)
                {
                    mat = new Material(standard);
                    if (name == "LoboGlow")
                    {
                        mat.EnableKeyword("_EMISSION");
                        mat.SetColor("_EmissionColor", Color.white);
                    }
                    AssetDatabase.CreateAsset(mat, path);
                }
            }
            AssetDatabase.SaveAssets();

            // Netlify serves static player files. Development builds
            // are uncompressed; keep release builds on the same safe MIME path
            // until the host is configured for pre-compressed .br/.gz assets.
            PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Disabled;
            PlayerSettings.WebGL.decompressionFallback = true;
            PlayerSettings.productName = "LOBO — Tajne Akta";

            var options = new BuildPlayerOptions
            {
                scenes = new[] { "Assets/Scenes/LOBO.unity" },
                locationPathName = outputPath,
                target = BuildTarget.WebGL,
                // Public preview uses the server finale and no debugger.
                options = BuildOptions.None
            };

            BuildReport report = BuildPipeline.BuildPlayer(options);
            if (report.summary.result != BuildResult.Succeeded)
            {
                throw new BuildFailedException(
                    $"LOBO WebGL build failed: {report.summary.result}; " +
                    $"errors={report.summary.totalErrors}; warnings={report.summary.totalWarnings}");
            }

            string coverSource = Path.Combine(Application.dataPath, "Resources", "Art", "unity_loading_cover.jpg");
            if (File.Exists(coverSource))
            {
                File.Copy(coverSource, Path.Combine(outputPath, "cover.jpg"), true);
            }

            // The /unity rewrite has no trailing slash. Resolve Build and
            // TemplateData relative to the player directory on both URLs.
            string index = Path.Combine(outputPath, "index.html");
            string html = File.ReadAllText(index);
            if (!html.Contains("<head>"))
                throw new BuildFailedException("Unexpected WebGL HTML template");
            string css = File.ReadAllText(Path.Combine(Application.dataPath, "Editor", "Player.css.txt"));
            string resolutionJs = File.ReadAllText(Path.Combine(Application.dataPath, "Editor", "PlayerResolution.js.txt"));
            string inviteJs = File.ReadAllText(Path.Combine(Application.dataPath, "Editor", "PlayerInvite.js.txt"));
            if (!html.Contains("var script = document.createElement"))
                throw new BuildFailedException("Unexpected Unity loader initialization");
            html = html.Replace("</head>", "<style>" + css + "</style></head>")
                .Replace("en-us", "pl")
                .Replace("var script = document.createElement",
                    resolutionJs + "\n" + inviteJs + "\nconfig.devicePixelRatio = window.loboRenderScale; var script = document.createElement");
            File.WriteAllText(index, html.Replace("<head>", "<head><base href=\"/unity/\">"));

            Debug.Log($"LOBO WebGL ready: {outputPath} ({report.summary.totalSize / 1024 / 1024} MB)");
        }
    }
}
