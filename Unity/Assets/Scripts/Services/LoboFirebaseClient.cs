using System;
using System.Collections;
using System.Collections.Generic;
using System.Text;
using System.Text.RegularExpressions;
using UnityEngine;
using UnityEngine.Networking;

namespace Lobo.UnityRuntime
{
    [Serializable]
    public sealed class LoboFirebasePublicConfig
    {
        public string projectId;
        public string appId;
        public string apiKey;
        public string authDomain;
        public string storageBucket;
        public string messagingSenderId;
        public string databaseId;
    }

    [Serializable]
    internal sealed class FirebaseAnonymousRequest
    {
        public bool returnSecureToken = true;
    }

    [Serializable]
    internal sealed class FirebaseAnonymousResponse
    {
        public string localId;
        public string idToken;
        public string refreshToken;
        public string expiresIn;
    }

    public sealed class LoboFirebaseIdentity
    {
        public string Uid { get; private set; }
        public string IdToken { get; private set; }

        public LoboFirebaseIdentity(string uid, string idToken)
        {
            Uid = uid;
            IdToken = idToken;
        }
    }

    public sealed class LoboRemotePlayer
    {
        public string Uid = "";
        public string Nick = "";
        public bool IsHost;
        public bool IsSpectator;
    }

    public sealed class LoboRemoteRoomSnapshot
    {
        public string Code = "";
        public string HostUid = "";
        public string Phase = "lobby";
        public string Theme = "prl";
        public string Mode = "party_saboteur";
        public int Round = 1;
        public string GameId = "";
        public string CaseTitle = "";
        public string UpdateTime = "";
        public LoboIntroResponse CaseFile;
        public LoboTwistResponse LatestTwist;
        public List<LoboRemotePlayer> Players = new List<LoboRemotePlayer>();
        public List<string> VotesSubmittedUids = new List<string>();
    }

    /// <summary>
    /// Firebase Identity Toolkit & Cloud Firestore REST client.
    /// Uses only the public Firebase web-app config (zero admin secrets).
    /// Supports per-seat anonymous identities for Pass & Play and multi-device
    /// remote rooms governed by firestore.rules.
    /// </summary>
    public sealed class LoboFirebaseClient : MonoBehaviour
    {
        private const string SignUpEndpoint = "https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=";
        private const string RoomAlphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
        private LoboFirebasePublicConfig _config;

        public bool IsConfigured
        {
            get { return _config != null && !string.IsNullOrEmpty(_config.apiKey); }
        }

        public bool HasProjectId
        {
            get { return _config != null && !string.IsNullOrEmpty(_config.projectId); }
        }

        public void Configure(LoboFirebasePublicConfig config)
        {
            _config = config;
        }

        public static string GenerateRoomCode()
        {
            var chars = new char[5];
            for (int i = 0; i < chars.Length; i++)
                chars[i] = RoomAlphabet[UnityEngine.Random.Range(0, RoomAlphabet.Length)];
            return new string(chars);
        }

        public static bool IsValidRoomCode(string code)
        {
            if (string.IsNullOrWhiteSpace(code)) return false;
            string clean = code.Trim().ToUpperInvariant();
            if (clean.Length != 5) return false;
            for (int i = 0; i < clean.Length; i++)
                if (RoomAlphabet.IndexOf(clean[i]) < 0) return false;
            return true;
        }

        private string FirestoreBaseUrl()
        {
            string dbId = string.IsNullOrWhiteSpace(_config.databaseId) ? "(default)" : _config.databaseId.Trim();
            return "https://firestore.googleapis.com/v1/projects/"
                + UnityWebRequest.EscapeURL(_config.projectId.Trim())
                + "/databases/" + UnityWebRequest.EscapeURL(dbId)
                + "/documents";
        }

        public IEnumerator SignInAnonymously(
            Action<LoboFirebaseIdentity> onSuccess,
            Action<string> onError)
        {
            if (!IsConfigured)
            {
                onError?.Invoke("Brak publicznej konfiguracji Firebase.");
                yield break;
            }

            string url = SignUpEndpoint + UnityWebRequest.EscapeURL(_config.apiKey);
            byte[] body = Encoding.UTF8.GetBytes(JsonUtility.ToJson(new FirebaseAnonymousRequest()));

            using (var request = new UnityWebRequest(url, UnityWebRequest.kHttpVerbPOST))
            {
                request.uploadHandler = new UploadHandlerRaw(body);
                request.downloadHandler = new DownloadHandlerBuffer();
                request.timeout = 20;
                request.SetRequestHeader("Content-Type", "application/json");
                request.SetRequestHeader("Accept", "application/json");

                yield return request.SendWebRequest();

                if (request.result != UnityWebRequest.Result.Success)
                {
                    string detail = request.downloadHandler != null ? request.downloadHandler.text : request.error;
                    onError?.Invoke("Firebase Auth " + request.responseCode + ": " + detail);
                    yield break;
                }

                FirebaseAnonymousResponse response =
                    JsonUtility.FromJson<FirebaseAnonymousResponse>(request.downloadHandler.text);

                if (response == null ||
                    string.IsNullOrEmpty(response.localId) ||
                    string.IsNullOrEmpty(response.idToken))
                {
                    onError?.Invoke("Firebase zwrócił niekompletną sesję anonimową.");
                    yield break;
                }

                onSuccess?.Invoke(new LoboFirebaseIdentity(response.localId, response.idToken));
            }
        }

        public IEnumerator CreateRemoteRoom(
            LoboFirebaseIdentity hostIdentity,
            string hostNick,
            string theme,
            string mode,
            Action<LoboRemoteRoomSnapshot> onSuccess,
            Action<string> onError)
        {
            if (!HasProjectId || hostIdentity == null)
            {
                onError?.Invoke("Brak konfiguracji projektu Firebase lub sesji hosta.");
                yield break;
            }

            string code = GenerateRoomCode();
            string cleanNick = SafeNick(hostNick);
            long nowMs = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();

            string roomUrl = FirestoreBaseUrl() + "/rooms/" + code;
            string roomBody = "{\"fields\":{"
                + "\"code\":{\"stringValue\":\"" + Esc(code) + "\"},"
                + "\"hostUid\":{\"stringValue\":\"" + Esc(hostIdentity.Uid) + "\"},"
                + "\"phase\":{\"stringValue\":\"lobby\"},"
                + "\"round\":{\"integerValue\":\"1\"},"
                + "\"gameId\":{\"stringValue\":\"\"},"
                + "\"caseTitle\":{\"stringValue\":\"\"},"
                + "\"createdAt\":{\"integerValue\":\"" + nowMs + "\"},"
                + "\"updatedAt\":{\"integerValue\":\"" + nowMs + "\"},"
                + "\"settings\":{\"mapValue\":{\"fields\":{"
                + "\"theme\":{\"stringValue\":\"" + Esc(theme ?? "prl") + "\"},"
                + "\"mode\":{\"stringValue\":\"" + Esc(mode ?? "party_saboteur") + "\"},"
                + "\"voteStyle\":{\"stringValue\":\"tajne\"}"
                + "}}}}}";

            string roomErr = null;
            yield return FirestoreWrite(roomUrl + "?currentDocument.exists=false", "PATCH", roomBody, hostIdentity.IdToken, _ => { }, e => roomErr = e);
            if (!string.IsNullOrEmpty(roomErr))
            {
                onError?.Invoke(roomErr);
                yield break;
            }

            string playerErr = null;
            yield return UpsertRemotePlayer(code, hostIdentity, cleanNick, true, false, e => playerErr = e);
            if (!string.IsNullOrEmpty(playerErr))
            {
                onError?.Invoke(playerErr);
                yield break;
            }

            // The room and host membership are both confirmed. Expose the code immediately;
            // roster refresh is independent and must not hide a successfully created room.
            var created = new LoboRemoteRoomSnapshot {
                Code = code, HostUid = hostIdentity.Uid, Phase = "lobby", Round = 1,
                Theme = theme ?? "prl", Mode = mode ?? "party_saboteur"
            };
            created.Players.Add(new LoboRemotePlayer { Uid = hostIdentity.Uid, Nick = cleanNick, IsHost = true });
            onSuccess?.Invoke(created);
        }

        public IEnumerator JoinRemoteRoom(
            string roomCode,
            LoboFirebaseIdentity identity,
            string nick,
            Action<LoboRemoteRoomSnapshot> onSuccess,
            Action<string> onError)
        {
            if (!IsValidRoomCode(roomCode))
            {
                onError?.Invoke("Kod pokoju musi mieć 5 znaków (alfabet bez 0/O/1/I/L).");
                yield break;
            }
            if (!HasProjectId || identity == null)
            {
                onError?.Invoke("Brak sesji Firebase.");
                yield break;
            }

            string code = roomCode.Trim().ToUpperInvariant();
            string roomJson = null;
            string err = null;
            yield return FirestoreGet(FirestoreBaseUrl() + "/rooms/" + code, identity.IdToken, j => roomJson = j, e => err = e);
            if (!string.IsNullOrEmpty(err) || string.IsNullOrEmpty(roomJson))
            {
                onError?.Invoke("Nie znaleziono pokoju " + code + ". " + (err ?? ""));
                yield break;
            }

            string phase = ExtractStringField(roomJson, "phase");
            bool isSpectator = !string.Equals(phase, "lobby", StringComparison.Ordinal);
            string membership = null;
            string playerUrl = FirestoreBaseUrl() + "/rooms/" + code + "/players/" + UnityWebRequest.EscapeURL(identity.Uid);
            yield return FirestoreGet(playerUrl, identity.IdToken, json => membership = json, e => err = e);
            if (ExtractStringField(membership, "uid") == identity.Uid)
            {
                yield return FetchRemoteRoom(code, identity, onSuccess, onError);
                yield break;
            }
            if (err != "Firestore 404")
            {
                onError?.Invoke(err ?? "Nie można potwierdzić uczestnictwa w pokoju.");
                yield break;
            }

            string joinErr = null;
            yield return UpsertRemotePlayer(code, identity, SafeNick(nick), false, isSpectator, e => joinErr = e);
            if (!string.IsNullOrEmpty(joinErr))
            {
                onError?.Invoke(joinErr);
                yield break;
            }

            yield return FetchRemoteRoom(code, identity, onSuccess, onError);
        }

        public IEnumerator FetchRemoteRoom(
            string roomCode,
            LoboFirebaseIdentity identity,
            Action<LoboRemoteRoomSnapshot> onSuccess,
            Action<string> onError)
        {
            if (!IsValidRoomCode(roomCode) || identity == null || !HasProjectId)
            {
                onError?.Invoke("Brak poprawnego kodu pokoju lub sesji.");
                yield break;
            }

            string code = roomCode.Trim().ToUpperInvariant();
            string roomJson = null;
            string err = null;
            yield return FirestoreGet(FirestoreBaseUrl() + "/rooms/" + code, identity.IdToken, j => roomJson = j, e => err = e);
            if (!string.IsNullOrEmpty(err) || string.IsNullOrEmpty(roomJson))
            {
                onError?.Invoke(err ?? "Pokój niedostępny.");
                yield break;
            }

            var snapshot = new LoboRemoteRoomSnapshot
            {
                Code = code,
                HostUid = ExtractStringField(roomJson, "hostUid"),
                Phase = ExtractStringField(roomJson, "phase"),
                Theme = ExtractStringField(roomJson, "theme"),
                Mode = ExtractStringField(roomJson, "mode"),
                GameId = ExtractStringField(roomJson, "gameId"),
                CaseTitle = ExtractStringField(roomJson, "caseTitle"),
                Round = ExtractIntField(roomJson, "round", 1),
                UpdateTime = ExtractUpdateTime(roomJson)
            };
            string caseFile = ExtractStringField(roomJson, "unityCaseFile");
            if (!string.IsNullOrEmpty(caseFile))
            {
                try { snapshot.CaseFile = JsonUtility.FromJson<LoboIntroResponse>(Encoding.UTF8.GetString(Convert.FromBase64String(caseFile))); }
                catch (Exception ex) when (ex is FormatException || ex is ArgumentException)
                {
                    onError?.Invoke("Nie można odczytać wspólnych akt pokoju.");
                    yield break;
                }
            }
            string twist = ExtractStringField(roomJson, "unityLatestTwist");
            if (!string.IsNullOrEmpty(twist))
            {
                try { snapshot.LatestTwist = JsonUtility.FromJson<LoboTwistResponse>(Encoding.UTF8.GetString(Convert.FromBase64String(twist))); }
                catch (Exception ex) when (ex is FormatException || ex is ArgumentException)
                {
                    onError?.Invoke("Nie można odczytać komunikatu rundy.");
                    yield break;
                }
            }
            if (string.IsNullOrEmpty(snapshot.Phase)) snapshot.Phase = "lobby";

            string playersJson = null;
            yield return FirestoreWrite(FirestoreBaseUrl() + "/rooms/" + code + ":runQuery", "POST",
                "{\"structuredQuery\":{\"from\":[{\"collectionId\":\"players\"}],\"limit\":20}}",
                identity.IdToken, j => playersJson = j, e => err = e);
            if (!string.IsNullOrEmpty(err))
            {
                onError?.Invoke(err);
                yield break;
            }
            if (!string.IsNullOrEmpty(playersJson))
            {
                foreach (Match docMatch in Regex.Matches(playersJson, "\\\"fields\\\"\\s*:\\s*\\{([\\s\\S]*?)\\}\\s*,\\s*\\\"createTime\\\""))
                {
                    string chunk = docMatch.Groups[1].Value;
                    string uid = ExtractStringField(chunk, "uid");
                    if (string.IsNullOrEmpty(uid)) continue;
                    snapshot.Players.Add(new LoboRemotePlayer
                    {
                        Uid = uid,
                        Nick = ExtractStringField(chunk, "nick"),
                        IsHost = ExtractBoolField(chunk, "isHost"),
                        IsSpectator = ExtractBoolField(chunk, "isSpectator")
                    });
                }
            }

            onSuccess?.Invoke(snapshot);
        }

        private static string ExtractUpdateTime(string json)
        {
            return Regex.Match(json, "\"updateTime\"\\s*:\\s*\"([^\"]+)\"").Groups[1].Value;
        }

        public IEnumerator PublishRemoteCase(LoboRemoteRoomSnapshot room, LoboFirebaseIdentity host,
            LoboIntroResponse dossier, Dictionary<string, string> roles, Action onSuccess, Action<string> onError)
        {
            if (room.Phase != "lobby" || room.HostUid != host.Uid || string.IsNullOrEmpty(room.UpdateTime))
            {
                onError?.Invoke("Odśwież stan poczekalni przed rozpoczęciem sprawy.");
                yield break;
            }

            var baseUrl = FirestoreBaseUrl();
            var roomPath = Uri.UnescapeDataString(new Uri(baseUrl).AbsolutePath.Substring("/v1/".Length)) + "/rooms/" + room.Code;
            var encoded = Convert.ToBase64String(Encoding.UTF8.GetBytes(JsonUtility.ToJson(dossier)));
            var writes = new List<string>();
            foreach (var role in roles)
            {
                var name = roomPath + "/secrets/" + role.Key;
                var fields = StringField("gameId", dossier.gameId) + "," + StringField("sealedRole", role.Value);
                writes.Add("{\"update\":{\"name\":\"" + Esc(name) + "\",\"fields\":{" + fields + "}}}");
            }
            var roomFields = StringField("phase", "round") + "," + StringField("gameId", dossier.gameId)
                + "," + StringField("caseTitle", dossier.title) + "," + StringField("unityCaseFile", encoded);
            writes.Add("{\"update\":{\"name\":\"" + Esc(roomPath) + "\",\"fields\":{" + roomFields
                + "}},\"updateMask\":{\"fieldPaths\":[\"phase\",\"gameId\",\"caseTitle\",\"unityCaseFile\"]},"
                + "\"currentDocument\":{\"updateTime\":\"" + Esc(room.UpdateTime) + "\"}}");
            yield return FirestoreWrite(baseUrl + ":commit", "POST", "{\"writes\":[" + string.Join(",", writes) + "]}",
                host.IdToken, _ => onSuccess(), onError);
        }

        private static string StringField(string key, string value)
        {
            return "\"" + key + "\":{\"stringValue\":\"" + Esc(value) + "\"}";
        }

        public IEnumerator PublishRemoteRound(LoboRemoteRoomSnapshot room, LoboFirebaseIdentity host,
            LoboIntroResponse dossier, LoboTwistResponse twist, Action onSuccess, Action<string> onError)
        {
            if (room.Phase != "round" || room.HostUid != host.Uid || room.Round >= 5 || string.IsNullOrEmpty(room.UpdateTime))
            {
                onError("Nie można teraz otworzyć kolejnej rundy.");
                yield break;
            }
            var url = FirestoreBaseUrl() + "/rooms/" + room.Code
                + "?updateMask.fieldPaths=round&updateMask.fieldPaths=unityCaseFile&updateMask.fieldPaths=unityLatestTwist"
                + "&currentDocument.updateTime=" + Uri.EscapeDataString(room.UpdateTime);
            var caseData = Convert.ToBase64String(Encoding.UTF8.GetBytes(JsonUtility.ToJson(dossier)));
            var twistData = Convert.ToBase64String(Encoding.UTF8.GetBytes(JsonUtility.ToJson(twist)));
            var fields = "\"round\":{\"integerValue\":\"" + (room.Round + 1) + "\"},"
                + StringField("unityCaseFile", caseData) + "," + StringField("unityLatestTwist", twistData);
            yield return FirestoreWrite(url, "PATCH", "{\"fields\":{" + fields + "}}", host.IdToken, _ => onSuccess(), onError);
        }

        public IEnumerator PublishRemoteEvidence(LoboRemoteRoomSnapshot room, LoboFirebaseIdentity host,
            LoboIntroResponse dossier, Action onSuccess, Action<string> onError)
        {
            if (room.Phase != "round" || room.HostUid != host.Uid || string.IsNullOrEmpty(room.UpdateTime))
            {
                onError("Nie można teraz odtajnić dowodu.");
                yield break;
            }
            var url = FirestoreBaseUrl() + "/rooms/" + room.Code + "?updateMask.fieldPaths=unityCaseFile"
                + "&currentDocument.updateTime=" + Uri.EscapeDataString(room.UpdateTime);
            var encoded = Convert.ToBase64String(Encoding.UTF8.GetBytes(JsonUtility.ToJson(dossier)));
            yield return FirestoreWrite(url, "PATCH", "{\"fields\":{" + StringField("unityCaseFile", encoded) + "}}",
                host.IdToken, _ => onSuccess(), onError);
        }

        public IEnumerator FetchOwnRemoteRole(string code, LoboFirebaseIdentity identity, string gameId,
            Action<string> onSuccess, Action<string> onError)
        {
            if (!IsValidRoomCode(code))
            {
                onError("Nieprawidłowy kod pokoju.");
                yield break;
            }
            var url = FirestoreBaseUrl() + "/rooms/" + code + "/secrets/" + UnityWebRequest.EscapeURL(identity.Uid);
            yield return FirestoreGet(url, identity.IdToken, json =>
            {
                var sealedRole = ExtractStringField(json, "sealedRole");
                if (ExtractStringField(json, "gameId") != gameId || string.IsNullOrEmpty(sealedRole))
                    onError("Brak roli dla tej sprawy.");
                else
                    onSuccess(sealedRole);
            }, onError);
        }

        public IEnumerator UpdateRemoteRoomPhase(
            string roomCode,
            LoboFirebaseIdentity hostIdentity,
            string phase,
            int round,
            string caseTitle,
            Action onSuccess,
            Action<string> onError)
        {
            string code = (roomCode ?? "").Trim().ToUpperInvariant();
            string url = FirestoreBaseUrl() + "/rooms/" + code
                + "?updateMask.fieldPaths=phase&updateMask.fieldPaths=round&updateMask.fieldPaths=caseTitle";
            string body = "{\"fields\":{"
                + "\"phase\":{\"stringValue\":\"" + Esc(phase) + "\"},"
                + "\"round\":{\"integerValue\":\"" + Math.Max(1, round) + "\"},"
                + "\"caseTitle\":{\"stringValue\":\"" + Esc(caseTitle ?? "") + "\"}"
                + "}}";
            yield return FirestoreWrite(url, "PATCH", body, hostIdentity.IdToken, _ => onSuccess?.Invoke(), onError);
        }

        public IEnumerator SubmitRemoteVote(
            string roomCode,
            LoboFirebaseIdentity identity,
            string targetUid,
            Action onSuccess,
            Action<string> onError)
        {
            string code = (roomCode ?? "").Trim().ToUpperInvariant();
            long nowMs = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
            string url = FirestoreBaseUrl() + "/rooms/" + code + "/votes/" + UnityWebRequest.EscapeURL(identity.Uid);
            string body = "{\"fields\":{"
                + "\"targetUid\":{\"stringValue\":\"" + Esc(targetUid ?? "") + "\"},"
                + "\"answers\":{\"mapValue\":{\"fields\":{}}},"
                + "\"updatedAt\":{\"integerValue\":\"" + nowMs + "\"}"
                + "}}";
            yield return FirestoreWrite(url, "PATCH", body, identity.IdToken, _ => onSuccess?.Invoke(), onError);
        }

        private IEnumerator UpsertRemotePlayer(
            string code,
            LoboFirebaseIdentity identity,
            string nick,
            bool isHost,
            bool isSpectator,
            Action<string> onError)
        {
            string url = FirestoreBaseUrl() + "/rooms/" + code + "/players/" + UnityWebRequest.EscapeURL(identity.Uid);
            string body = "{\"fields\":{"
                + "\"uid\":{\"stringValue\":\"" + Esc(identity.Uid) + "\"},"
                + "\"nick\":{\"stringValue\":\"" + Esc(nick) + "\"},"
                + "\"isHost\":{\"booleanValue\":" + (isHost ? "true" : "false") + "},"
                + "\"isSpectator\":{\"booleanValue\":" + (isSpectator ? "true" : "false") + "},"
                + "\"itemUsed\":{\"booleanValue\":false},"
                + "\"abilityUsed\":{\"booleanValue\":false}"
                + "}}";
            yield return FirestoreWrite(url, "PATCH", body, identity.IdToken, _ => { }, onError);
        }

        private IEnumerator FirestoreGet(string url, string idToken, Action<string> onSuccess, Action<string> onError)
        {
            using (var request = UnityWebRequest.Get(url))
            {
                request.timeout = 20;
                request.SetRequestHeader("Accept", "application/json");
                if (!string.IsNullOrWhiteSpace(idToken))
                    request.SetRequestHeader("Authorization", "Bearer " + idToken.Trim());
                yield return request.SendWebRequest();
                if (request.result != UnityWebRequest.Result.Success)
                {
                    onError?.Invoke("Firestore " + request.responseCode);
                    yield break;
                }
                onSuccess?.Invoke(request.downloadHandler.text);
            }
        }

        private IEnumerator FirestoreWrite(string url, string method, string jsonBody, string idToken, Action<string> onSuccess, Action<string> onError)
        {
            byte[] body = Encoding.UTF8.GetBytes(jsonBody);
            using (var request = new UnityWebRequest(url, method))
            {
                request.uploadHandler = new UploadHandlerRaw(body);
                request.downloadHandler = new DownloadHandlerBuffer();
                request.timeout = 20;
                request.SetRequestHeader("Content-Type", "application/json");
                request.SetRequestHeader("Accept", "application/json");
                if (!string.IsNullOrWhiteSpace(idToken))
                    request.SetRequestHeader("Authorization", "Bearer " + idToken.Trim());
                yield return request.SendWebRequest();
                if (request.result != UnityWebRequest.Result.Success)
                {
                    onError?.Invoke("Firestore " + request.responseCode + ": " + (request.downloadHandler?.text ?? request.error));
                    yield break;
                }
                onSuccess?.Invoke(request.downloadHandler.text);
            }
        }

        private static string SafeNick(string value)
        {
            string trimmed = string.IsNullOrWhiteSpace(value) ? "Śledczy" : value.Trim();
            return trimmed.Length <= 40 ? trimmed : trimmed.Substring(0, 40);
        }

        private static string Esc(string value)
        {
            return (value ?? "").Replace("\\", "\\\\").Replace("\"", "\\\"").Replace("\n", " ").Replace("\r", "");
        }

        private static string ExtractStringField(string json, string field)
        {
            Match m = Regex.Match(json ?? "", "\"" + Regex.Escape(field) + "\"\\s*:\\s*\\{\\s*\"stringValue\"\\s*:\\s*\"([^\"]*)\"");
            return m.Success ? m.Groups[1].Value : "";
        }

        private static bool ExtractBoolField(string json, string field)
        {
            Match m = Regex.Match(json ?? "", "\"" + Regex.Escape(field) + "\"\\s*:\\s*\\{\\s*\"booleanValue\"\\s*:\\s*(true|false)");
            return m.Success && m.Groups[1].Value == "true";
        }

        private static int ExtractIntField(string json, string field, int fallback)
        {
            Match m = Regex.Match(json ?? "", "\"" + Regex.Escape(field) + "\"\\s*:\\s*\\{\\s*\"integerValue\"\\s*:\\s*\"?(-?\\d+)\"?");
            int parsed;
            return m.Success && int.TryParse(m.Groups[1].Value, out parsed) ? parsed : fallback;
        }
    }
}
