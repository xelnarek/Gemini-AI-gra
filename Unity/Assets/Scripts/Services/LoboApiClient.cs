using System;
using System.Collections;
using System.Text;
using UnityEngine;
using UnityEngine.Networking;

namespace Lobo.UnityRuntime
{
    /// <summary>
    /// Thin client for the existing Next.js game API.
    /// No Gemini/OpenAI/Firebase admin secrets belong in the Unity player.
    /// Solo endpoints are public; room endpoints pass a Firebase ID token.
    /// </summary>
    public sealed class LoboApiClient : MonoBehaviour
    {
        [SerializeField] private string apiBaseOverride = "";
        [SerializeField] private int requestTimeoutSeconds = 65;

        public string ApiBaseUrl
        {
            get
            {
                if (!string.IsNullOrWhiteSpace(apiBaseOverride))
                    return apiBaseOverride.TrimEnd('/') + "/";

#if UNITY_WEBGL && !UNITY_EDITOR
                if (!string.IsNullOrWhiteSpace(Application.absoluteURL))
                {
                    var current = new Uri(Application.absoluteURL);
                    return current.GetLeftPart(UriPartial.Authority) + "/";
                }
#endif
                return "https://lobo-gam-1506803969.netlify.app/";
            }
        }

        public IEnumerator GetCatalog(Action<string> onSuccess, Action<string> onError)
        {
            using (var request = UnityWebRequest.Get(new Uri(new Uri(ApiBaseUrl), "api/gm/catalog").ToString())) {
                request.timeout = 20;
                request.SetRequestHeader("Accept", "application/json");
                yield return request.SendWebRequest();
                if (request.result == UnityWebRequest.Result.Success) onSuccess?.Invoke(request.downloadHandler.text);
                else onError?.Invoke("Archiwum scenariuszy jest chwilowo niedostępne.");
            }
        }

        public IEnumerator CreateCase(
            string introRequestJson,
            Action<string> onSuccess,
            Action<string> onError,
            string firebaseIdToken = null)
        {
            yield return PostJson("api/gm/intro", introRequestJson, onSuccess, onError, firebaseIdToken);
        }

        public IEnumerator RequestTwist(
            string twistRequestJson,
            Action<string> onSuccess,
            Action<string> onError,
            string firebaseIdToken = null)
        {
            yield return PostJson("api/gm/twist", twistRequestJson, onSuccess, onError, firebaseIdToken);
        }

        public IEnumerator SubmitFinale(
            string finaleRequestJson,
            Action<string> onSuccess,
            Action<string> onError,
            string firebaseIdToken = null)
        {
            yield return PostJson("api/gm/finale", finaleRequestJson, onSuccess, onError, firebaseIdToken);
        }

        public IEnumerator GetArchive(Action<string> onSuccess, Action<string> onError, string firebaseIdToken = null)
        {
            string path = string.IsNullOrWhiteSpace(firebaseIdToken) ? "api/archive?scope=leaderboard" : "api/archive";
            yield return GetJson(path, onSuccess, onError, firebaseIdToken);
        }

        public IEnumerator GetLeaderboard(Action<string> onSuccess, Action<string> onError)
        {
            yield return GetJson("api/archive?scope=leaderboard", onSuccess, onError, null);
        }

        public IEnumerator SaveArchive(string json, Action<string> onSuccess, Action<string> onError, string firebaseIdToken)
        {
            yield return PostJson("api/archive", json, onSuccess, onError, firebaseIdToken);
        }

        public IEnumerator ClearArchive(Action<string> onSuccess, Action<string> onError, string firebaseIdToken)
        {
            yield return DeleteJson("api/archive", onSuccess, onError, firebaseIdToken);
        }

        public IEnumerator GetJson(
            string relativePath,
            Action<string> onSuccess,
            Action<string> onError,
            string firebaseIdToken = null)
        {
            string normalizedPath = (relativePath ?? string.Empty).TrimStart('/');
            string url = new Uri(new Uri(ApiBaseUrl), normalizedPath).ToString();

            using (var request = UnityWebRequest.Get(url))
            {
                request.timeout = 20;
                request.SetRequestHeader("Accept", "application/json");
                if (!string.IsNullOrWhiteSpace(firebaseIdToken))
                    request.SetRequestHeader("Authorization", "Bearer " + firebaseIdToken.Trim());

                yield return request.SendWebRequest();

                if (request.result != UnityWebRequest.Result.Success)
                {
                    onError?.Invoke(LoboClientRules.ApiFailureMessage(request.responseCode));
                    yield break;
                }

                onSuccess?.Invoke(request.downloadHandler.text);
            }
        }

        public IEnumerator DeleteJson(
            string relativePath,
            Action<string> onSuccess,
            Action<string> onError,
            string firebaseIdToken = null)
        {
            string normalizedPath = (relativePath ?? string.Empty).TrimStart('/');
            string url = new Uri(new Uri(ApiBaseUrl), normalizedPath).ToString();

            using (var request = UnityWebRequest.Delete(url))
            {
                request.downloadHandler = new DownloadHandlerBuffer();
                request.timeout = 20;
                request.SetRequestHeader("Accept", "application/json");
                if (!string.IsNullOrWhiteSpace(firebaseIdToken))
                    request.SetRequestHeader("Authorization", "Bearer " + firebaseIdToken.Trim());

                yield return request.SendWebRequest();

                if (request.result != UnityWebRequest.Result.Success)
                {
                    onError?.Invoke(LoboClientRules.ApiFailureMessage(request.responseCode));
                    yield break;
                }

                onSuccess?.Invoke(request.downloadHandler.text);
            }
        }

        public IEnumerator PostJson(
            string relativePath,
            string json,
            Action<string> onSuccess,
            Action<string> onError,
            string firebaseIdToken = null)
        {
            if (string.IsNullOrWhiteSpace(json))
            {
                onError?.Invoke("Brak danych żądania.");
                yield break;
            }

            string normalizedPath = (relativePath ?? string.Empty).TrimStart('/');
            string url = new Uri(new Uri(ApiBaseUrl), normalizedPath).ToString();
            byte[] body = Encoding.UTF8.GetBytes(json);

            using (var request = new UnityWebRequest(url, UnityWebRequest.kHttpVerbPOST))
            {
                request.uploadHandler = new UploadHandlerRaw(body);
                request.downloadHandler = new DownloadHandlerBuffer();
                request.timeout = Mathf.Clamp(requestTimeoutSeconds, 5, 90);
                request.SetRequestHeader("Content-Type", "application/json");
                request.SetRequestHeader("Accept", "application/json");

                if (!string.IsNullOrWhiteSpace(firebaseIdToken))
                    request.SetRequestHeader("Authorization", "Bearer " + firebaseIdToken.Trim());

                yield return request.SendWebRequest();

                if (request.result != UnityWebRequest.Result.Success)
                {
                    onError?.Invoke(LoboClientRules.ApiFailureMessage(request.responseCode));
                    yield break;
                }

                onSuccess?.Invoke(request.downloadHandler.text);
            }
        }
    }
}

